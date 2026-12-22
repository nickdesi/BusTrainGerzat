import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import { gtfsLogger } from './logger';

// --- Constants ---
import gtfsConfig from '@/data/gtfs_config.json';
export const LINE_E1_ROUTE_IDS = new Set(gtfsConfig.routeIds);
export const GTFS_RT_TRIP_UPDATE_URLS = [
    'https://opendata.clermontmetropole.eu/api/v2/catalog/datasets/gtfs-smtc/alternative_exports/gtfs_rt',
    'https://opendata.clermontmetropole.eu/api/v2/catalog/datasets/gtfsrt_tripupdates/alternative_exports/gtfs_rt',
    'https://proxy.transport.data.gouv.fr/resource/t2c-clermont-gtfs-rt-trip-update',
];
const GTFS_RT_VEHICLE_POSITION_URL = process.env.T2C_GTFS_RT_VEHICLE_POSITION_URL;

// --- Types ---
export interface RTStopUpdate {
    stopId: string;
    predictedArrival?: number;
    predictedDeparture?: number;
    /** Convenience getter: predictedArrival || predictedDeparture */
    predictedTime?: number;
    delay: number;
    isSkipped: boolean;
}

export interface RTTripUpdate {
    tripId: string;
    routeId: string;
    directionId: number;
    startDate?: string;
    isCancelled: boolean;
    isAdded: boolean;
    stopUpdates: Map<string, RTStopUpdate>;
    tripDelay: number; // Last known delay for the trip
}

export interface RTVehiclePosition {
    tripId: string;
    routeId: string;
    lat: number;
    lon: number;
    bearing: number;
    timestamp: number;
}

// --- GTFS-RT Schedule Relationship Enum ---
enum ScheduleRelationship {
    SCHEDULED = 0,
    ADDED = 1,
    UNSCHEDULED = 2,
    CANCELED = 3
}

// --- Fetching Functions ---

import { fetchBinaryWithRetry } from './api-client';
import { getNowUnix, isT2COperatingHours } from '@/utils/date';

const GTFS_RT_FETCH_CONFIG = {
    baseRetries: 1,
    baseDelay: 300,
    maxDelay: 1_200,
    timeout: 4_500,
};

const GTFS_RT_CACHE_TTL_MS = 15_000;
const GTFS_RT_STALE_FALLBACK_MAX_AGE_MS = 5 * 60_000;
const MAX_FUTURE_CLOCK_SKEW_SECONDS = 300;

/**
 * Result of a GTFS-RT Trip Updates fetch, including availability status.
 *
 * `rtAvailable` distinguishes "feed fetched successfully" from "fetch failed or
 * feed too stale to use". An empty `updates` map alone is ambiguous (no buses vs.
 * outage); this flag lets callers surface a real-time degradation to the UI.
 */
export interface TripUpdatesResult {
    updates: Map<string, RTTripUpdate>;
    rtAvailable: boolean;
}

let cachedTripUpdates: {
    allResult: TripUpdatesResult;
    e1Result: TripUpdatesResult;
    fetchedAtMs: number;
} | null = null;
let inFlightTripUpdates: Promise<{
    allResult: TripUpdatesResult;
    e1Result: TripUpdatesResult;
}> | null = null;

/** Reset module cache (used in unit tests). */
export function resetGtfsRtCache(): void {
    cachedTripUpdates = null;
    inFlightTripUpdates = null;
}

function filterE1Updates(allUpdates: Map<string, RTTripUpdate>): Map<string, RTTripUpdate> {
    const filtered = new Map<string, RTTripUpdate>();
    for (const [tripId, update] of allUpdates) {
        if (LINE_E1_ROUTE_IDS.has(update.routeId)) {
            filtered.set(tripId, update);
        }
    }
    return filtered;
}

function decodeTripUpdatesFeed(
    feedToUse: ReturnType<typeof GtfsRealtimeBindings.transit_realtime.FeedMessage.decode>,
    routeFilter?: Set<string>
): Map<string, RTTripUpdate> {
    const updates = new Map<string, RTTripUpdate>();

    for (const entity of feedToUse.entity || []) {
        if (!entity.tripUpdate) continue;
        const tu = entity.tripUpdate;
        if (!tu.trip?.routeId) continue;
        if (routeFilter && !routeFilter.has(tu.trip.routeId)) continue;

        const tripId = tu.trip.tripId as string | undefined;
        if (!tripId) continue;

        const scheduleRelationship = tu.trip.scheduleRelationship ?? ScheduleRelationship.SCHEDULED;
        const isAdded = scheduleRelationship === ScheduleRelationship.ADDED || scheduleRelationship === ScheduleRelationship.UNSCHEDULED;
        let isCancelled = scheduleRelationship === ScheduleRelationship.CANCELED;

        // Ghost Cancellation Check: if marked cancelled but has valid stop updates
        if (isCancelled) {
            const stus = tu.stopTimeUpdate || [];
            const hasValidStops = stus.some(s => s.scheduleRelationship !== 1) && stus.length > 5;
            if (hasValidStops) isCancelled = false;
        }

        const stopUpdates = new Map<string, RTStopUpdate>();
        let tripDelay = 0;

        for (const stu of tu.stopTimeUpdate || []) {
            const stopId = stu.stopId as string | undefined;
            if (!stopId) continue;

            const rawArrival = stu.arrival?.time != null ? Number(stu.arrival.time) : undefined;
            const rawDeparture = stu.departure?.time != null ? Number(stu.departure.time) : undefined;
            const predictedArrival = rawArrival && Number.isFinite(rawArrival) && rawArrival > 0 ? rawArrival : undefined;
            const predictedDeparture = rawDeparture && Number.isFinite(rawDeparture) && rawDeparture > 0 ? rawDeparture : undefined;

            const rawDelay = stu.arrival?.delay ?? stu.departure?.delay;
            const delay = rawDelay != null && Number.isFinite(Number(rawDelay)) ? Number(rawDelay) : 0;
            const hasExplicitDelay = rawDelay != null && Number.isFinite(Number(rawDelay));
            const isSkipped = stu.scheduleRelationship === 1; // SKIPPED

            if (predictedArrival || predictedDeparture || isSkipped || hasExplicitDelay) {
                const predictedTime = predictedArrival || predictedDeparture;
                stopUpdates.set(stopId, { stopId, predictedArrival, predictedDeparture, predictedTime, delay, isSkipped });
                if (hasExplicitDelay) {
                    tripDelay = delay;
                }
            }
        }

        updates.set(tripId, {
            tripId,
            routeId: tu.trip.routeId || gtfsConfig.routeIds[0],
            directionId: tu.trip.directionId ?? 0,
            startDate: tu.trip.startDate as string | undefined,
            isCancelled,
            isAdded,
            stopUpdates,
            tripDelay
        });
    }

    return updates;
}

async function fetchTripUpdatesUncached(): Promise<{
    allResult: TripUpdatesResult;
    e1Result: TripUpdatesResult;
}> {
    const now = getNowUnix();
    const nowMs = Date.now();
    const inService = isT2COperatingHours();
    const maxAge = inService ? 1800 : 86400; // Tolerate up to 30 min latency in service, 24h outside operating hours

    let feedToUse: ReturnType<typeof GtfsRealtimeBindings.transit_realtime.FeedMessage.decode> | null = null;
    let fallbackFeed: ReturnType<typeof GtfsRealtimeBindings.transit_realtime.FeedMessage.decode> | null = null;

    for (const url of GTFS_RT_TRIP_UPDATE_URLS) {
        try {
            const buffer = await fetchBinaryWithRetry(
                url,
                { cache: 'no-store' },
                GTFS_RT_FETCH_CONFIG
            );
            if (buffer && buffer.byteLength > 0) {
                const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(new Uint8Array(buffer));
                const rawFeedTs = Number(feed.header?.timestamp || 0);
                const feedTs = Number.isFinite(rawFeedTs) ? rawFeedTs : 0;
                const age = feedTs > 0 ? (now - feedTs) : 0;

                if (age >= -MAX_FUTURE_CLOCK_SKEW_SECONDS && age <= maxAge) {
                    feedToUse = feed;
                    break;
                } else {
                    gtfsLogger.warn(`GTFS-RT URL ${url} returned stale/invalid feed (age: ${age}s, maxAge: ${maxAge}s), trying next fallback...`, { url, age, maxAge });
                    if (!fallbackFeed) {
                        fallbackFeed = feed;
                    }
                }
            }
        } catch (e) {
            gtfsLogger.warn(`GTFS-RT URL ${url} failed, trying fallback...`, { error: (e as Error).message });
        }
    }

    if (!feedToUse) {
        if (!inService && fallbackFeed) {
            feedToUse = fallbackFeed;
        } else {
            gtfsLogger.error('Failed to fetch fresh GTFS-RT trip updates from all endpoints');
            if (
                cachedTripUpdates &&
                cachedTripUpdates.allResult.updates.size > 0 &&
                (nowMs - cachedTripUpdates.fetchedAtMs) <= GTFS_RT_STALE_FALLBACK_MAX_AGE_MS
            ) {
                return {
                    allResult: {
                        updates: cachedTripUpdates.allResult.updates,
                        rtAvailable: !inService,
                    },
                    e1Result: {
                        updates: cachedTripUpdates.e1Result.updates,
                        rtAvailable: !inService,
                    },
                };
            }
            const emptyResult: TripUpdatesResult = {
                updates: new Map<string, RTTripUpdate>(),
                rtAvailable: !inService,
            };
            return { allResult: emptyResult, e1Result: emptyResult };
        }
    }

    try {
        const allUpdates = decodeTripUpdatesFeed(feedToUse);
        const allResult: TripUpdatesResult = { updates: allUpdates, rtAvailable: true };
        const e1Result: TripUpdatesResult = { updates: filterE1Updates(allUpdates), rtAvailable: true };
        cachedTripUpdates = { allResult, e1Result, fetchedAtMs: nowMs };
        return { allResult, e1Result };
    } catch (e) {
        gtfsLogger.error('Failed to parse trip updates', {}, e as Error);
        const emptyResult: TripUpdatesResult = {
            updates: new Map<string, RTTripUpdate>(),
            rtAvailable: !inService,
        };
        return { allResult: emptyResult, e1Result: emptyResult };
    }
}

async function fetchBothTripUpdates(): Promise<{
    allResult: TripUpdatesResult;
    e1Result: TripUpdatesResult;
}> {
    const nowMs = Date.now();
    if (cachedTripUpdates && (nowMs - cachedTripUpdates.fetchedAtMs) < GTFS_RT_CACHE_TTL_MS) {
        return {
            allResult: cachedTripUpdates.allResult,
            e1Result: cachedTripUpdates.e1Result,
        };
    }

    if (!inFlightTripUpdates) {
        inFlightTripUpdates = fetchTripUpdatesUncached().finally(() => {
            inFlightTripUpdates = null;
        });
    }

    return inFlightTripUpdates;
}

/**
 * Fetch and decode GTFS-RT Trip Updates for all T2C routes, reporting availability.
 * Shares the same short in-memory cache and in-flight deduplication as Line E1.
 */
export async function fetchAllTripUpdatesWithStatus(): Promise<TripUpdatesResult> {
    return (await fetchBothTripUpdates()).allResult;
}

/**
 * Fetch and decode GTFS-RT Trip Updates for Line E1, reporting availability.
 * Uses a short in-memory cache and in-flight deduplication to avoid hammering
 * upstream endpoints on concurrent API/SSE requests.
 */
export async function fetchTripUpdatesWithStatus(): Promise<TripUpdatesResult> {
    return (await fetchBothTripUpdates()).e1Result;
}

/**
 * Fetch and decode GTFS-RT Trip Updates for Line E1.
 *
 * Backwards-compatible wrapper returning only the updates map. Callers that need
 * to know whether real-time data is actually available should use
 * {@link fetchTripUpdatesWithStatus} instead.
 */
export async function fetchTripUpdates(): Promise<Map<string, RTTripUpdate>> {
    return (await fetchTripUpdatesWithStatus()).updates;
}

/**
 * Fetch and decode GTFS-RT Vehicle Positions for Line E1.
 *
 * T2C currently publishes official GTFS-RT Trip Updates only. No official
 * VehiclePositions feed is listed on transport.data.gouv.fr / Clermont OpenData.
 * Keep this optional to avoid repeatedly fetching the old 404 proxy URL and to
 * allow enabling a verified GPS feed later through T2C_GTFS_RT_VEHICLE_POSITION_URL.
 */
export async function fetchVehiclePositions(): Promise<Map<string, RTVehiclePosition>> {
    const positions = new Map<string, RTVehiclePosition>();

    if (!GTFS_RT_VEHICLE_POSITION_URL) {
        return positions;
    }

    try {
        // Use fetchBinaryWithRetry for resilience (bypass Next.js Data Cache to avoid stale-while-revalidate feeds)
        const buffer = await fetchBinaryWithRetry(GTFS_RT_VEHICLE_POSITION_URL, {
            cache: 'no-store',
        });

        const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(new Uint8Array(buffer));

        const now = getNowUnix();
        if (feed.header?.timestamp) {
            const age = now - Number(feed.header.timestamp);
            if (age > 300) {
                gtfsLogger.warn('Stale vehicle positions feed ignored', { age, maxAge: 300 });
                return positions;
            }
        }

        for (const entity of feed.entity) {
            if (!entity.vehicle) continue;
            const v = entity.vehicle;
            if (!v.trip?.routeId || !LINE_E1_ROUTE_IDS.has(v.trip.routeId)) continue;

            const tripId = v.trip?.tripId;
            if (tripId && v.position) {
                positions.set(tripId, {
                    tripId,
                    routeId: v.trip.routeId,
                    lat: v.position.latitude,
                    lon: v.position.longitude,
                    bearing: v.position.bearing || 0,
                    timestamp: Number(v.timestamp) || 0
                });
            }
        }
    } catch (e) {
        gtfsLogger.error('Failed to fetch configured vehicle positions feed', {}, e as Error);
    }
    return positions;
}
