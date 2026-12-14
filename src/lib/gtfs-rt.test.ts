/**
 * @jest-environment node
 */

import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import gtfsConfig from '@/data/gtfs_config.json';

function encodeFeed(feedObj: Parameters<typeof GtfsRealtimeBindings.transit_realtime.FeedMessage.create>[0]): ArrayBuffer {
    const message = GtfsRealtimeBindings.transit_realtime.FeedMessage.create(feedObj);
    const bytes = GtfsRealtimeBindings.transit_realtime.FeedMessage.encode(message).finish();
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe('gtfs-rt fetchTripUpdatesWithStatus', () => {
    const routeId = gtfsConfig.routeIds[0];

    beforeEach(() => {
        jest.resetModules();
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.resetModules();
    });

    it('preserves SKIPPED stops without timestamps and delay-only stop updates', async () => {
        const now = Math.floor(Date.now() / 1000);
        const buffer = encodeFeed({
            header: { gtfsRealtimeVersion: '2.0', timestamp: now },
            entity: [
                {
                    id: 'tu-1',
                    tripUpdate: {
                        trip: { tripId: 'trip-1', routeId, directionId: 0 },
                        stopTimeUpdate: [
                            { stopId: 'GECHR', scheduleRelationship: 1 }, // SKIPPED without time
                            { stopId: 'PATU', arrival: { delay: 180 } }, // delay-only without time
                        ],
                    },
                },
            ],
        });

        const fetchBinaryWithRetry = jest.fn().mockResolvedValue(buffer);
        jest.doMock('./api-client', () => ({
            fetchBinaryWithRetry,
        }));
        jest.doMock('@/utils/date', () => ({
            getNowUnix: () => now,
            isT2COperatingHours: () => true,
        }));

        const { fetchTripUpdatesWithStatus, resetGtfsRtCache } = require('./gtfs-rt') as typeof import('./gtfs-rt');
        resetGtfsRtCache();

        const result = await fetchTripUpdatesWithStatus();
        expect(result.rtAvailable).toBe(true);
        expect(fetchBinaryWithRetry).toHaveBeenCalledWith(
            expect.any(String),
            { cache: 'no-store' },
            expect.any(Object)
        );

        const trip = result.updates.get('trip-1');
        expect(trip).toBeDefined();
        expect(trip?.stopUpdates.get('GECHR')).toMatchObject({
            stopId: 'GECHR',
            isSkipped: true,
            predictedTime: undefined,
        });
        expect(trip?.stopUpdates.get('PATU')).toMatchObject({
            stopId: 'PATU',
            delay: 180,
            isSkipped: false,
            predictedTime: undefined,
        });
    });

    it('coalesces concurrent fetches and caches valid GTFS-RT responses', async () => {
        const now = Math.floor(Date.now() / 1000);
        const buffer = encodeFeed({
            header: { gtfsRealtimeVersion: '2.0', timestamp: now },
            entity: [
                {
                    id: 'tu-1',
                    tripUpdate: {
                        trip: { tripId: 'trip-cache', routeId, directionId: 0 },
                        stopTimeUpdate: [
                            { stopId: 'GECHR', arrival: { time: now + 300, delay: 60 } },
                        ],
                    },
                },
            ],
        });

        const fetchBinaryWithRetry = jest.fn().mockImplementation(
            () => new Promise(resolve => setTimeout(() => resolve(buffer), 20))
        );
        jest.doMock('./api-client', () => ({ fetchBinaryWithRetry }));
        jest.doMock('@/utils/date', () => ({
            getNowUnix: () => now,
            isT2COperatingHours: () => true,
        }));

        const { fetchTripUpdatesWithStatus, resetGtfsRtCache } = require('./gtfs-rt') as typeof import('./gtfs-rt');
        resetGtfsRtCache();

        const [r1, r2] = await Promise.all([
            fetchTripUpdatesWithStatus(),
            fetchTripUpdatesWithStatus(),
        ]);

        expect(fetchBinaryWithRetry).toHaveBeenCalledTimes(1);
        expect(r1.updates.has('trip-cache')).toBe(true);
        expect(r2.updates.has('trip-cache')).toBe(true);

        // Subsequent call within 15s TTL hits cache
        const r3 = await fetchTripUpdatesWithStatus();
        expect(fetchBinaryWithRetry).toHaveBeenCalledTimes(1);
        expect(r3.updates.has('trip-cache')).toBe(true);
    });

    it('falls back to recent cached updates with rtAvailable=false when all endpoints fail', async () => {
        const baseNowMs = Date.now();
        const baseNowSec = Math.floor(baseNowMs / 1000);
        jest.spyOn(Date, 'now').mockReturnValue(baseNowMs);

        const buffer = encodeFeed({
            header: { gtfsRealtimeVersion: '2.0', timestamp: baseNowSec },
            entity: [
                {
                    id: 'tu-1',
                    tripUpdate: {
                        trip: { tripId: 'trip-lkg', routeId, directionId: 0 },
                        stopTimeUpdate: [
                            { stopId: 'GECHR', arrival: { time: baseNowSec + 600, delay: 120 } },
                        ],
                    },
                },
            ],
        });

        const fetchBinaryWithRetry = jest.fn().mockResolvedValueOnce(buffer);
        jest.doMock('./api-client', () => ({ fetchBinaryWithRetry }));
        jest.doMock('@/utils/date', () => ({
            getNowUnix: () => Math.floor(Date.now() / 1000),
            isT2COperatingHours: () => true,
        }));

        const { fetchTripUpdatesWithStatus, resetGtfsRtCache } = require('./gtfs-rt') as typeof import('./gtfs-rt');
        resetGtfsRtCache();

        const fresh = await fetchTripUpdatesWithStatus();
        expect(fresh.rtAvailable).toBe(true);
        expect(fresh.updates.has('trip-lkg')).toBe(true);

        // Advance 30s (past 15s cache TTL, within 5m stale fallback) and fail all 3 URLs
        jest.spyOn(Date, 'now').mockReturnValue(baseNowMs + 30_000);
        fetchBinaryWithRetry.mockRejectedValue(new Error('Network down'));

        const degraded = await fetchTripUpdatesWithStatus();
        expect(degraded.rtAvailable).toBe(false);
        expect(degraded.updates.has('trip-lkg')).toBe(true);
    });
});
