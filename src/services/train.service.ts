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
const FAILURE_COOLDOWN_MS = 30_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;
const STALE_PAST_GRACE_SECONDS = 300;
const INCLUDE_DEBUG = process.env.NODE_ENV !== 'production';
export type TrainDataResponse = { updates: TrainUpdate[], timestamp: number, error?: string, stale?: boolean, debug?: Record<string, unknown> };
let cachedResponse: { updates: TrainUpdate[], timestamp: number, debug?: Record<string, unknown> } | null = null;
let cacheExpiry = 0;
let nextRetryAt = 0;
let inFlightTrainRequest: Promise<TrainDataResponse> | null = null;
/** True when the last SNCF query failed (network, 429 or upstream error). */
let lastFetchFailed = false;

function buildCachedTrainResponse(reason: 'rateLimited' | 'fetchFailed' | 'cooldown', nowSec = Math.floor(Date.now() / 1000)): TrainDataResponse | null {
    if (!cachedResponse) return null;

    const upcomingUpdates = cachedResponse.updates
        .filter(update => Number(update.departure.time) > nowSec - STALE_PAST_GRACE_SECONDS)
        .map(update => ({ ...update, isRealtime: false }));

    return stripProductionDebug({
        ...cachedResponse,
        // This snapshot is no longer refreshed: flag it (and stop claiming the
        // rows are live) so the board warns instead of showing old departures
        // with green "live" icons and no explanation.
        stale: true,
        error: 'STALE_CACHE',
        updates: upcomingUpdates,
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

function isExplicitlyCancelled(dep: SncfDeparture): boolean {
    return (
        dep.stop_date_time.data_freshness === 'deleted' ||
        dep.display_informations.commercial_mode === 'Supprimé' ||
        dep.display_informations.physical_mode === 'Cancelled'
    );
}

async function fetchAndReconcileTrainData(): Promise<TrainDataResponse> {
    try {
        const now = Math.floor(Date.now() / 1000);
        const nowMs = Date.now();

        const authHeader = `Basic ${Buffer.from(SNCF_API_KEY + ':').toString('base64')}`;
        const fetchOptions = {
            headers: { 'Authorization': authHeader },
            cache: 'no-store' as RequestCache
        };

        // 1. Fetch BOTH Base Schedule (Theory) and Realtime Data in parallel with partial-degradation support
        const [realtimeSettled, baseSettled] = await Promise.allSettled([
            fetchWithRetry(`https://api.sncf.com/v1/coverage/sncf/stop_areas/${GERZAT_STOP_AREA}/departures?count=30&data_freshness=realtime`, fetchOptions, SNCF_FETCH_CONFIG),
            fetchWithRetry(`https://api.sncf.com/v1/coverage/sncf/stop_areas/${GERZAT_STOP_AREA}/departures?count=30&data_freshness=base_schedule`, fetchOptions, SNCF_FETCH_CONFIG),
        ]);

        const realtimeResult = realtimeSettled.status === 'fulfilled'
            ? SncfApiResponseSchema.safeParse(realtimeSettled.value)
            : null;
        const baseResult = baseSettled.status === 'fulfilled'
            ? SncfApiResponseSchema.safeParse(baseSettled.value)
            : null;

        const realtimeData = realtimeResult?.success ? realtimeResult.data : null;
        const baseData = baseResult?.success ? baseResult.data : null;

        // If BOTH feeds failed or drifted, fall back to stale cache or return error
        if (!realtimeData && !baseData) {
            const firstErr = realtimeSettled.status === 'rejected'
                ? realtimeSettled.reason
                : (baseSettled.status === 'rejected' ? baseSettled.reason : null);

            const isRateLimited =
                (realtimeSettled.status === 'rejected' && realtimeSettled.reason instanceof ApiError && realtimeSettled.reason.status === 429) ||
                (baseSettled.status === 'rejected' && baseSettled.reason instanceof ApiError && baseSettled.reason.status === 429);

            lastFetchFailed = true;
            nextRetryAt = nowMs + (isRateLimited ? RATE_LIMIT_COOLDOWN_MS : FAILURE_COOLDOWN_MS);

            if (isRateLimited) {
                const cached = buildCachedTrainResponse('rateLimited', now);
                if (cached) return cached;
                return stripProductionDebug({
                    updates: [],
                    timestamp: now,
                    error: 'RATE_LIMITED',
                    debug: { error: firstErr instanceof Error ? firstErr.message : 'Rate limited' }
                });
            }

            if (firstErr instanceof Error) {
                throw firstErr;
            }
            throw new ApiError(
                'Unexpected SNCF departures payload (schema mismatch)',
                undefined,
                'SCHEMA_MISMATCH',
                false
            );
        }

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

        // 3. Reconcile: Iterate over Base Schedule (when available)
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
                    isCancelled = isExplicitlyCancelled(realtimeDep);

                    const time = parseParisTime(realtimeDep.stop_date_time.departure_date_time);
                    const base = parseParisTime(realtimeDep.stop_date_time.base_departure_date_time);
                    delay = isValidUnixTimestamp(time) && isValidUnixTimestamp(base)
                        ? clampTrainDelay(time - base)
                        : 0;

                    // Navitia can return far-future departures in the realtime endpoint
                    // with data_freshness === 'base_schedule': only mark live when SNCF
                    // actually reports realtime freshness or a computed delay.
                    isRealtime = realtimeDep.stop_date_time.data_freshness !== 'base_schedule' || delay !== 0;
                }
                // Scenario B: Train MISSING from Realtime -> Infer Status (only when realtime feed succeeded)
                else {
                    if (isExplicitlyCancelled(baseDep)) {
                        isCancelled = true;
                    }
                    // INFERENCE LOGIC:
                    // Only infer cancellations when the realtime feed itself was fetched and valid.
                    else if (realtimeData && minRealtimeTime !== Infinity && maxRealtimeTime !== -Infinity) {
                        if (baseTime >= minRealtimeTime && baseTime <= maxRealtimeTime) {
                            isCancelled = true; // Was supposed to be here, but is gone. Deleted.
                        } else {
                            // Outside window (e.g. 07:36 train when Realtime starts at 08:30)
                            // Treat as valid theoretical train
                            isCancelled = false;
                        }
                    } else {
                        // No realtime data available: default to theoretical.
                        isCancelled = false;
                    }
                }

                const processed = processSncfDeparture(finalDep, originsMap, isRealtime, journeyId);
                processed.isCancelled = isCancelled;
                processed.delay = clampTrainDelay(delay);
                processed.departure.delay = processed.delay;
                processed.arrival.delay = processed.delay;

                if (!isRealtime && !isCancelled) {
                    processed.isRealtime = false;
                }

                // Filter past trains (keep recent past 60s)
                if (Number(processed.departure.time) > now - 60) {
                    updates.push(processed);
                }
            }
        }

        // 4. Add any "extra" trains from Realtime that weren't in Base Schedule
        // (also handles the partial-degradation case where only the realtime feed succeeded)
        if (realtimeData?.departures) {
            for (const rtDep of realtimeData.departures) {
                const { vehicleJourneyId: journeyId } = extractSncfLinks(rtDep.links);

                if (journeyId && !processedTripIds.has(journeyId)) {
                    const time = parseParisTime(rtDep.stop_date_time.departure_date_time);
                    const base = parseParisTime(rtDep.stop_date_time.base_departure_date_time);
                    const delay = isValidUnixTimestamp(time) && isValidUnixTimestamp(base)
                        ? clampTrainDelay(time - base)
                        : 0;
                    const isLive = rtDep.stop_date_time.data_freshness !== 'base_schedule' || delay !== 0;

                    const processed = processSncfDeparture(rtDep, originsMap, isLive, journeyId);
                    processed.isCancelled = isExplicitlyCancelled(rtDep);
                    processed.delay = delay;
                    processed.departure.delay = delay;
                    processed.arrival.delay = delay;

                    // Filter past trains (keep recent past 60s)
                    if (Number(processed.departure.time) > now - 60) {
                        updates.push(processed);
                    }
                }
            }
        }

        updates.sort((a, b) => Number(a.departure.time) - Number(b.departure.time));

        const partialFeed = !baseData ? 'realtime_only' : (!realtimeData ? 'base_only' : undefined);

        // Update cache (shorter TTL if partial so we recover full reconciliation faster)
        const result: { updates: TrainUpdate[]; timestamp: number; debug?: Record<string, unknown> } = {
            updates,
            timestamp: now,
            debug: {
                baseCount: baseData?.departures?.length ?? 0,
                realtimeCount: realtimeData?.departures?.length ?? 0,
                ...(partialFeed ? { partialFeed } : {}),
            },
        };
        cachedResponse = result;
        cacheExpiry = Date.now() + (partialFeed ? Math.floor(CACHE_TTL_MS / 2) : CACHE_TTL_MS);
        nextRetryAt = 0;
        lastFetchFailed = partialFeed === 'base_only';

        if (partialFeed === 'base_only') {
            return stripProductionDebug({
                ...result,
                stale: true,
                error: 'REALTIME_UNAVAILABLE',
            });
        }

        return stripProductionDebug(result);
    } catch (e) {
        apiLogger.error('getTrainData error', undefined, e instanceof Error ? e : new Error(String(e)));

        lastFetchFailed = true;
        const nowMs = Date.now();
        if (nextRetryAt <= nowMs) {
            nextRetryAt = nowMs + FAILURE_COOLDOWN_MS;
        }

        const cached = buildCachedTrainResponse('fetchFailed');
        if (cached) return cached;

        return { updates: [], timestamp: Math.floor(nowMs / 1000), error: 'FETCH_FAILED' };
    }
}

export async function getTrainData(): Promise<TrainDataResponse> {
    const now = Math.floor(Date.now() / 1000);
    const nowMs = Date.now();

    // Return cached response if still valid
    if (cachedResponse && nowMs < cacheExpiry) {
        return stripProductionDebug({ ...cachedResponse, debug: { ...cachedResponse.debug, cached: true } });
    }

    if (!SNCF_API_KEY) {
        return { updates: [], timestamp: now, error: 'SNCF_API_KEY_MISSING' };
    }

    // Respect short cooldown after upstream failure / 429 to avoid hammering SNCF
    if (nextRetryAt > nowMs) {
        const cached = buildCachedTrainResponse('cooldown', now);
        if (cached) return cached;
    }

    // Deduplicate concurrent refreshes (thundering-herd protection for SNCF quota)
    if (!inFlightTrainRequest) {
        inFlightTrainRequest = fetchAndReconcileTrainData().finally(() => {
            inFlightTrainRequest = null;
        });
    }

    return inFlightTrainRequest;
}
