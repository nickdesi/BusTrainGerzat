import { TrainUpdate } from '@/types/transport';
import { z } from 'zod';
import { apiLogger } from '@/lib/logger';

// The API key must come from the environment: never commit credentials.
// Without it the service reports SNCF_API_KEY_MISSING and the UI warns,
// instead of silently querying SNCF with a shared (and now dead) key.
const SNCF_API_KEY = process.env.SNCF_API_KEY;
// SNCF migrated its Navitia referential: the historical id
// `stop_area:SNCF:87734046` now answers 404 ("unknown_object") and the whole
// train board went empty. Kept overridable so the next rename needs no deploy.
const GERZAT_STOP_AREA =
    process.env.SNCF_STOP_AREA || 'stop_area:SNC:FR::LMO:68f5a280-cb0a-11e8-8bfa-f784c1c7c611:';

// --- SNCF API Types with Zod Validation ---

const SncfLinkSchema = z.object({
    type: z.string().optional(),
    rel: z.string().optional(),
    id: z.string().optional()
});

const SncfDepartureSchema = z.object({
    stop_date_time: z.object({
        departure_date_time: z.string(),
        arrival_date_time: z.string(),
        base_departure_date_time: z.string(),
        data_freshness: z.string().optional()
    }),
    display_informations: z.object({
        trip_short_name: z.string().optional(),
        headsign: z.string().optional(),
        direction: z.string().optional(),
        physical_mode: z.string().optional(),
        commercial_mode: z.string().optional(),
        links: z.array(SncfLinkSchema).optional()
    }),
    links: z.array(SncfLinkSchema).optional(),
    stop_point: z.object({
        label: z.string().optional()
    }).optional()
});

const SncfOriginSchema = z.object({
    id: z.string(),
    name: z.string()
});

const SncfApiResponseSchema = z.object({
    // `departures` is always present on a valid Navitia departures response.
    // Requiring it turns a silently drifted payload into a validation failure.
    departures: z.array(SncfDepartureSchema),
    origins: z.array(SncfOriginSchema).optional()
});

type SncfLink = z.infer<typeof SncfLinkSchema>;
type SncfDeparture = z.infer<typeof SncfDepartureSchema>;
// SncfApiResponse type is inferred directly in safeParse usage

// --- Helpers ---

/**
 * The realtime feed suffixes a vehicle journey with `:RealTime:<uuid>` while
 * the base schedule keeps the bare id. Comparing raw ids made every train look
 * "missing from realtime" (so it was inferred cancelled) *and* like an extra
 * realtime train (so it was appended): each departure showed twice, once
 * marked as cancelled. Strip the suffix before any comparison or lookup.
 */
export function normalizeSncfJourneyId(id: string | undefined): string | undefined {
    if (!id) return undefined;
    return id.replace(/:RealTime:[^:]+$/, '');
}

export function extractSncfLinks(links?: SncfLink[]): { vehicleJourneyId?: string, originLinkId?: string } {
    if (!links) return {};
    let vehicleJourneyId: string | undefined;
    let originLinkId: string | undefined;

    for (const l of links) {
        if (!vehicleJourneyId && l.type === 'vehicle_journey') {
            vehicleJourneyId = normalizeSncfJourneyId(l.id);
        } else if (!originLinkId && l.rel === 'origins') {
            originLinkId = l.id;
        }
        if (vehicleJourneyId && originLinkId) break;
    }
    return { vehicleJourneyId, originLinkId };
}

import { parseParisTime } from '@/utils/date';

import { fetchWithRetry, ApiError } from '@/lib/api-client';

const MAX_REASONABLE_TRAIN_DELAY_SECONDS = 12 * 60 * 60;

// The train feed is cached for 2 minutes: fail fast so a hung SNCF cannot delay
// the stale-cache warning by ~30 seconds. Two attempts, 6s each.
const SNCF_FETCH_CONFIG = { baseRetries: 1, baseDelay: 500, maxDelay: 2_000, timeout: 6_000 };

function isValidUnixTimestamp(value: number): boolean {
    return Number.isFinite(value) && value > 0;
}

function clampTrainDelay(delay: number): number {
    if (!Number.isFinite(delay)) return 0;
    return Math.max(-MAX_REASONABLE_TRAIN_DELAY_SECONDS, Math.min(MAX_REASONABLE_TRAIN_DELAY_SECONDS, delay));
}

function processSncfDeparture(dep: SncfDeparture, originsMap: Map<string, string>, isRealtimeSource: boolean, vehicleJourneyId?: string): TrainUpdate {
    const stopDateTime = dep.stop_date_time;
    const displayInfo = dep.display_informations;

    // Parse times
    const departureTime = parseParisTime(stopDateTime.departure_date_time);
    const arrivalTime = parseParisTime(stopDateTime.arrival_date_time);
    const baseDepartureTime = parseParisTime(stopDateTime.base_departure_date_time);
    const hasValidDeparture = isValidUnixTimestamp(departureTime);
    const hasValidArrival = isValidUnixTimestamp(arrivalTime);
    const hasValidBaseDeparture = isValidUnixTimestamp(baseDepartureTime);

    const safeDepartureTime = hasValidDeparture
        ? departureTime
        : (hasValidBaseDeparture ? baseDepartureTime : (hasValidArrival ? arrivalTime : 0));
    const safeArrivalTime = hasValidArrival ? arrivalTime : safeDepartureTime;

    // Calculate delay (only valid for realtime source, otherwise 0)
    const delay = isRealtimeSource && hasValidDeparture && hasValidBaseDeparture
        ? clampTrainDelay(departureTime - baseDepartureTime)
        : 0;

    const { originLinkId } = extractSncfLinks(displayInfo.links);
    const journeyId = vehicleJourneyId || extractSncfLinks(dep.links).vehicleJourneyId;

    // Find Origin (⚡ Bolt: O(1) Map lookup instead of O(N) array search inside loop)
    let origin = 'Inconnu';
    if (originLinkId) {
        const originName = originsMap.get(originLinkId);
        if (originName) origin = originName;
    }

    // Determine Cancellation status
    // For realtime: check explicit status flags
    // For base_schedule: caller logic determines (missing from realtime = cancelled)
    const isCancelledSpecific =
        stopDateTime.data_freshness === 'deleted' ||
        displayInfo.physical_mode === 'Cancelled' ||
        displayInfo.commercial_mode === 'Supprimé';

    return {
        tripId: journeyId || '',
        trainNumber: displayInfo.trip_short_name || displayInfo.headsign || 'Inconnu',
        direction: displayInfo.direction?.replace(/ \([^)]+\)$/, '') || 'Inconnu',
        origin: origin,
        arrival: { time: safeArrivalTime.toString(), delay },
        departure: { time: safeDepartureTime.toString(), delay },
        delay,
        isRealtime: isRealtimeSource,
        isCancelled: isCancelledSpecific
    };
}

// --- Cache to avoid SNCF API rate limiting (429) ---
// SNCF API has a 5000 req/day limit. At 2 min cache with 2 calls per refresh:
// (24*60*60)/120 * 2 = 1440 calls/day - safely under the limit
const CACHE_TTL_MS = 120000; // 2 minutes cache
const INCLUDE_DEBUG = process.env.NODE_ENV !== 'production';
export type TrainDataResponse = { updates: TrainUpdate[], timestamp: number, error?: string, stale?: boolean, debug?: Record<string, unknown> };
let cachedResponse: { updates: TrainUpdate[], timestamp: number, debug?: Record<string, unknown> } | null = null;
let cacheExpiry = 0;
/** True when the last SNCF query failed (network, 429 or upstream error). */
let lastFetchFailed = false;

function buildCachedTrainResponse(reason: 'rateLimited' | 'fetchFailed'): TrainDataResponse | null {
    if (!cachedResponse) return null;

    return stripProductionDebug({
        ...cachedResponse,
        // This snapshot is no longer refreshed: flag it (and stop claiming the
        // rows are live) so the board warns instead of showing old departures
        // with green "live" icons and no explanation.
        stale: true,
        error: 'STALE_CACHE',
        updates: cachedResponse.updates.map(update => ({ ...update, isRealtime: false })),
        debug: {
            ...cachedResponse.debug,
            cached: true,
            stale: Date.now() >= cacheExpiry,
            [reason]: true,
        },
    });
}

function stripProductionDebug(response: TrainDataResponse): TrainDataResponse {
    if (INCLUDE_DEBUG || !('debug' in response)) return response;
    const publicResponse = { ...response };
    delete publicResponse.debug;
    return publicResponse;
}

type TrainFreshnessStatus = {
    isValid: boolean;
    hasApiKey: boolean;
    isCached: boolean;
    cacheExpiresIn: number;
    lastFetchAge: number | null;
    warningLevel: 'none' | 'info' | 'warning' | 'critical';
    message?: string;
};

export function buildTrainFreshnessStatus({
    hasApiKey,
    hasCachedResponse,
    cacheExpiry,
    cachedTimestamp,
    lastFetchFailed = false,
    nowMs = Date.now(),
}: {
    hasApiKey: boolean;
    hasCachedResponse: boolean;
    cacheExpiry: number;
    cachedTimestamp: number | null;
    lastFetchFailed?: boolean;
    nowMs?: number;
}): TrainFreshnessStatus {
    const isCached = hasCachedResponse && nowMs < cacheExpiry;
    const cacheExpiresIn = Math.max(0, Math.ceil((cacheExpiry - nowMs) / 1000));
    const lastFetchAge = cachedTimestamp === null ? null : Math.max(0, Math.floor(nowMs / 1000) - cachedTimestamp);

    if (!hasApiKey) {
        return {
            isValid: false,
            hasApiKey,
            isCached,
            cacheExpiresIn,
            lastFetchAge,
            warningLevel: 'critical',
            message: 'Clé API SNCF manquante'
        };
    }

    if (lastFetchFailed) {
        return {
            isValid: false,
            hasApiKey,
            isCached,
            cacheExpiresIn,
            lastFetchAge,
            warningLevel: hasCachedResponse ? 'warning' : 'critical',
            message: hasCachedResponse
                ? 'La SNCF ne répond pas, dernières données connues affichées'
                : 'La SNCF ne répond pas'
        };
    }

    if (!hasCachedResponse) {
        return {
            isValid: true,
            hasApiKey,
            isCached,
            cacheExpiresIn,
            lastFetchAge,
            warningLevel: 'info',
            message: 'Données SNCF chargées à la demande'
        };
    }

    if (lastFetchAge !== null && lastFetchAge > 600) {
        return {
            isValid: false,
            hasApiKey,
            isCached,
            cacheExpiresIn,
            lastFetchAge,
            warningLevel: 'warning',
            message: 'Dernières données SNCF anciennes'
        };
    }

    return {
        isValid: true,
        hasApiKey,
        isCached,
        cacheExpiresIn,
        lastFetchAge,
        warningLevel: isCached ? 'none' : 'info',
        message: isCached ? undefined : 'Cache SNCF expiré, prochain appel rafraîchira les données'
    };
}

export function getTrainFreshnessStatus(): TrainFreshnessStatus {
    return buildTrainFreshnessStatus({
        hasApiKey: Boolean(SNCF_API_KEY),
        hasCachedResponse: Boolean(cachedResponse),
        cacheExpiry,
        cachedTimestamp: cachedResponse?.timestamp ?? null,
        lastFetchFailed,
    });
}

export async function getTrainData(): Promise<TrainDataResponse> {
    try {
        const now = Math.floor(Date.now() / 1000);
        const nowMs = Date.now();

        // Return cached response if still valid
        if (cachedResponse && nowMs < cacheExpiry) {
            return stripProductionDebug({ ...cachedResponse, debug: { ...cachedResponse.debug, cached: true } });
        }

        if (!SNCF_API_KEY) {
            return { updates: [], timestamp: now, error: 'SNCF_API_KEY_MISSING' };
        }

        const authHeader = `Basic ${Buffer.from(SNCF_API_KEY + ':').toString('base64')}`;
        const fetchOptions = {
            headers: { 'Authorization': authHeader },
            cache: 'no-store' as RequestCache
        };

        // 1. Fetch BOTH Base Schedule (Theory) and Realtime Data in parallel
        // fetchWithRetry handles 429 internally with backoff
        // If it still fails with 429 after retries, it throws ApiError
        let realtimeDataRaw: unknown = null;
        let baseDataRaw: unknown = null;

        try {
            [realtimeDataRaw, baseDataRaw] = await Promise.all([
                fetchWithRetry(`https://api.sncf.com/v1/coverage/sncf/stop_areas/${GERZAT_STOP_AREA}/departures?count=30&data_freshness=realtime`, fetchOptions, SNCF_FETCH_CONFIG),
                fetchWithRetry(`https://api.sncf.com/v1/coverage/sncf/stop_areas/${GERZAT_STOP_AREA}/departures?count=30&data_freshness=base_schedule`, fetchOptions, SNCF_FETCH_CONFIG),
            ]);
        } catch (err) {
            if (err instanceof ApiError && err.status === 429) {
                lastFetchFailed = true;
                const cached = buildCachedTrainResponse('rateLimited');
                if (cached) return cached;

                return stripProductionDebug({ updates: [], timestamp: now, error: 'RATE_LIMITED', debug: { error: err.message } });
            }
            throw err; // Re-throw other errors to outer catch
        }

        // Parse and validate API responses with Zod.
        // A 200 with an unexpected body (schema/referential drift) must not be
        // mistaken for "no trains": that cached an empty result and destroyed
        // the last good snapshot. Fail like a transport error so the
        // stale-cache path and the UI warning run instead.
        const baseResult = SncfApiResponseSchema.safeParse(baseDataRaw);
        const realtimeResult = SncfApiResponseSchema.safeParse(realtimeDataRaw);

        if (!baseResult.success || !realtimeResult.success) {
            throw new ApiError(
                'Unexpected SNCF departures payload (schema mismatch)',
                undefined,
                'SCHEMA_MISMATCH',
                false
            );
        }

        const baseData = baseResult.data;
        const realtimeData = realtimeResult.data;

        // ⚡ Bolt: Pre-compute origins Map for O(1) lookups inside the departures loop
        const originsMap = new Map<string, string>();
        if (baseData?.origins) {
            for (const o of baseData.origins) {
                originsMap.set(o.id, o.name);
            }
        }
        if (realtimeData?.origins) {
            for (const o of realtimeData.origins) {
                originsMap.set(o.id, o.name);
            }
        }

        // 2. Index Realtime Data for Fast Lookup and Window Calculation
        const realtimeMap = new Map<string, SncfDeparture>();
        let minRealtimeTime = Infinity;
        let maxRealtimeTime = -Infinity;

        if (realtimeData?.departures) {
            for (const dep of realtimeData.departures) {
                const depTime = parseParisTime(dep.stop_date_time.departure_date_time);

                if (!isValidUnixTimestamp(depTime)) continue;

                // Track time window of realtime data
                if (depTime < minRealtimeTime) minRealtimeTime = depTime;
                if (depTime > maxRealtimeTime) maxRealtimeTime = depTime;

                // Index by vehicle_journey_id
                const { vehicleJourneyId: journeyId } = extractSncfLinks(dep.links);

                if (journeyId) {
                    realtimeMap.set(journeyId, dep);
                }
            }
        }

        const updates: TrainUpdate[] = [];
        const processedTripIds = new Set<string>();

        // 3. Reconcile: Iterate over Base Schedule (The Truth of what SHOULD exist)
        if (baseData?.departures) {
            for (const baseDep of baseData.departures) {
                const { vehicleJourneyId: journeyId } = extractSncfLinks(baseDep.links);
                if (!journeyId) continue;

                // Processed ID tracking
                processedTripIds.add(journeyId);

                const realtimeDep = realtimeMap.get(journeyId);
                const baseTime = parseParisTime(baseDep.stop_date_time.base_departure_date_time); // Use base time for comparison

                let finalDep = baseDep;
                let isRealtime = false;
                let isCancelled = false;
                let delay = 0;

                // Scenario A: Train exists in Realtime -> Use Realtime data
                if (realtimeDep) {
                    finalDep = realtimeDep;
                    isRealtime = true;
                    // Check explicit cancellation in realtime data
                    isCancelled =
                        realtimeDep.stop_date_time.data_freshness === 'deleted' ||
                        realtimeDep.display_informations.commercial_mode === 'Supprimé' ||
                        realtimeDep.display_informations.physical_mode === 'Cancelled';

                    const time = parseParisTime(realtimeDep.stop_date_time.departure_date_time);
                    const base = parseParisTime(realtimeDep.stop_date_time.base_departure_date_time);
                    delay = isValidUnixTimestamp(time) && isValidUnixTimestamp(base)
                        ? clampTrainDelay(time - base)
                        : 0;
                }
                // Scenario B: Train MISSING from Realtime -> Infer Status
                else {
                    // Check if explicit cancellation in Base (rare but possible)
                    if (baseDep.stop_date_time.data_freshness === 'deleted' || baseDep.display_informations.commercial_mode === 'Supprimé') {
                        isCancelled = true;
                    }
                    // INFERENCE LOGIC:
                    // If we have a valid realtime window, and this train enters that window but is missing -> It's likely cancelled.
                    // If it's outside the window (e.g. earlier morning trains that scroll off, or later trains not yet loaded) -> It's likely just "No Data" / Theoretical.
                    else if (minRealtimeTime !== Infinity && maxRealtimeTime !== -Infinity) {
                        if (baseTime >= minRealtimeTime && baseTime <= maxRealtimeTime) {
                            isCancelled = true; // Was supposed to be here, but is gone. Deleted.
                        } else {
                            // Outside window (e.g. 07:36 train when Realtime starts at 08:30)
                            // Treat as valid theoretical train
                            isCancelled = false;
                        }
                    } else {
                        // No realtime data at all? Default to theoretical.
                        isCancelled = false;
                    }
                }

                const processed = processSncfDeparture(finalDep, originsMap, isRealtime, journeyId);
                processed.isCancelled = isCancelled;
                processed.delay = clampTrainDelay(delay);
                processed.departure.delay = processed.delay;
                processed.arrival.delay = processed.delay;

                // If theoretical (no realtime match and not cancelled), explicitly mark as not realtime
                // This will show the "offline" or "theoretical" icon in UI
                if (!isRealtime && !isCancelled) {
                    processed.isRealtime = false;
                }

                // Filter past trains (keep recent past 60s)
                if (Number(processed.departure.time) > now - 60) {
                    updates.push(processed);
                }
            }
        }

        // 4. Add any "extra" trains from Realtime that weren't in Base Schedule (e.g. added trains)
        if (realtimeData?.departures) {
            for (const rtDep of realtimeData.departures) {
                const { vehicleJourneyId: journeyId } = extractSncfLinks(rtDep.links);

                if (journeyId && !processedTripIds.has(journeyId)) {
                    // This is an unexpected extra train
                    const processed = processSncfDeparture(rtDep, originsMap, true, journeyId);
                    // Check explicit cancellation
                    processed.isCancelled =
                        rtDep.stop_date_time.data_freshness === 'deleted' ||
                        rtDep.display_informations.commercial_mode === 'Supprimé' ||
                        rtDep.display_informations.physical_mode === 'Cancelled';

                    // Filter past trains (keep recent past 60s)
                    if (Number(processed.departure.time) > now - 60) {
                        updates.push(processed);
                    }
                }
            }
        }

        updates.sort((a, b) => Number(a.departure.time) - Number(b.departure.time));

        // Update cache
        const result = { updates: updates, timestamp: now, debug: { baseCount: baseData?.departures?.length ?? 0, realtimeCount: realtimeData?.departures?.length ?? 0 } };
        cachedResponse = result;
        cacheExpiry = Date.now() + CACHE_TTL_MS;
        lastFetchFailed = false;

        return stripProductionDebug(result);
    } catch (e) {
        apiLogger.error('getTrainData error', undefined, e instanceof Error ? e : new Error(String(e)));

        lastFetchFailed = true;
        const cached = buildCachedTrainResponse('fetchFailed');
        if (cached) return cached;

        return { updates: [], timestamp: Math.floor(Date.now() / 1000), error: 'FETCH_FAILED' };
    }
}
