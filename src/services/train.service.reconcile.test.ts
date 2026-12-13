/**
 * @jest-environment node
 */

const BASE_ID = 'vehicle_journey:SNC:FR:ServiceJourney::SN874130FERRE_13558591';
const REALTIME_ID = `${BASE_ID}:RealTime:5a0372d4-c897-41cf-9c8a-0d1a969f5529`;

/** Paris-local `YYYYMMDDTHHMMSS`, the format the SNCF API returns. */
function parisStamp(offsetSeconds: number): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Paris',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        hourCycle: 'h23',
    }).formatToParts(new Date(Date.now() + offsetSeconds * 1000));

    const value = (type: string) => parts.find(part => part.type === type)?.value ?? '00';
    return `${value('year')}${value('month')}${value('day')}T${value('hour')}${value('minute')}${value('second')}`;
}

function departure(options: {
    trainNumber: string;
    direction: string;
    journeyLinkId: string;
    baseTime: string;
    time: string;
    freshness: 'realtime' | 'base_schedule';
}) {
    return {
        stop_date_time: {
            departure_date_time: options.time,
            arrival_date_time: options.time,
            base_departure_date_time: options.baseTime,
            data_freshness: options.freshness,
        },
        display_informations: {
            trip_short_name: options.trainNumber,
            direction: options.direction,
            headsign: options.direction,
            commercial_mode: 'TER',
            physical_mode: 'LocalTrain',
            links: [{ rel: 'origins', id: 'stop_area:SNC:FR::LMO:origin' }],
        },
        links: [{ type: 'vehicle_journey', id: options.journeyLinkId }],
    };
}

describe('getTrainData reconciliation', () => {
    const originalKey = process.env.SNCF_API_KEY;

    beforeEach(() => {
        jest.resetModules();
        process.env.SNCF_API_KEY = 'test-key';
        jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.resetModules();
        process.env.SNCF_API_KEY = originalKey;
        delete process.env.SNCF_STOP_AREA;
    });

    function mockFeeds(realtime: unknown, base: unknown) {
        global.fetch = jest.fn()
            .mockResolvedValueOnce(new Response(JSON.stringify(realtime), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify(base), { status: 200 })) as unknown as typeof fetch;
    }

    it('queries the configured Gerzat stop area for both feeds', async () => {
        mockFeeds({ departures: [], origins: [] }, { departures: [], origins: [] });

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        await getTrainData();

        const urls = (global.fetch as jest.Mock).mock.calls.map(call => String(call[0]));
        expect(urls).toHaveLength(2);
        expect(urls.every(url => url.includes('stop_areas/stop_area:SNC:FR::LMO:68f5a280-cb0a-11e8-8bfa-f784c1c7c611:'))).toBe(true);
        expect(urls.some(url => url.includes('data_freshness=realtime'))).toBe(true);
        expect(urls.some(url => url.includes('data_freshness=base_schedule'))).toBe(true);
    });

    it('honours the SNCF_STOP_AREA override', async () => {
        process.env.SNCF_STOP_AREA = 'stop_area:TEST:42';
        mockFeeds({ departures: [], origins: [] }, { departures: [], origins: [] });

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        await getTrainData();

        const urls = (global.fetch as jest.Mock).mock.calls.map(call => String(call[0]));
        expect(urls.every(url => url.includes('stop_areas/stop_area:TEST:42'))).toBe(true);
    });

    it('flags the cached snapshot as stale when SNCF stops answering', async () => {
        const baseTime = parisStamp(30 * 60);
        const liveDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: REALTIME_ID,
            baseTime, time: baseTime, freshness: 'realtime',
        });

        mockFeeds(
            { departures: [liveDeparture], origins: [] },
            { departures: [liveDeparture], origins: [] }
        );

        const trainService = require('./train.service') as typeof import('./train.service');
        const fresh = await trainService.getTrainData();
        expect(fresh.error).toBeUndefined();
        expect(fresh.updates[0].isRealtime).toBe(true);

        // Cache is 2 minutes wide: move past it, then make the upstream 404.
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3 * 60 * 1000);
        (global.fetch as jest.Mock).mockReset().mockResolvedValue(
            new Response('unknown_object', { status: 404, statusText: 'Not Found' })
        );

        const stale = await trainService.getTrainData();

        expect(stale.error).toBe('STALE_CACHE');
        expect(stale.stale).toBe(true);
        expect(stale.timestamp).toBe(fresh.timestamp);
        expect(stale.updates).toHaveLength(fresh.updates.length);
        expect(stale.updates.every(update => update.isRealtime === false)).toBe(true);
        expect(trainService.getTrainFreshnessStatus().warningLevel).toBe('warning');
    });

    it('treats a drifted 200 payload as a failure and keeps the previous snapshot', async () => {
        const baseTime = parisStamp(30 * 60);
        const liveDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: REALTIME_ID,
            baseTime, time: baseTime, freshness: 'realtime',
        });

        mockFeeds(
            { departures: [liveDeparture], origins: [] },
            { departures: [liveDeparture], origins: [] }
        );

        const trainService = require('./train.service') as typeof import('./train.service');
        const fresh = await trainService.getTrainData();
        expect(fresh.error).toBeUndefined();

        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3 * 60 * 1000);
        // 200 OK, but the body no longer looks like a Navitia departures feed.
        // A fresh Response per attempt: a body can only be read once.
        (global.fetch as jest.Mock).mockReset().mockImplementation(() =>
            Promise.resolve(new Response(JSON.stringify({ unexpected: { shape: true } }), { status: 200 }))
        );

        const drifted = await trainService.getTrainData();

        expect(drifted.error).toBe('STALE_CACHE');
        expect(drifted.updates).toHaveLength(fresh.updates.length);
    });

    it('reports a failure when a drifted payload arrives with no cache to fall back on', async () => {
        global.fetch = jest.fn().mockImplementation(() =>
            Promise.resolve(new Response(JSON.stringify({ unexpected: { shape: true } }), { status: 200 }))
        ) as unknown as typeof fetch;

        const trainService = require('./train.service') as typeof import('./train.service');
        const result = await trainService.getTrainData();

        expect(result.error).toBe('FETCH_FAILED');
        expect(result.updates).toEqual([]);
        expect(trainService.getTrainFreshnessStatus().warningLevel).toBe('critical');
    });

    it('merges a train present in both feeds instead of duplicating it', async () => {
        const baseTime = parisStamp(30 * 60);
        const realtimeTime = parisStamp(30 * 60 + 120);

        const baseDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: BASE_ID,
            baseTime, time: baseTime, freshness: 'base_schedule',
        });
        const realtimeDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: REALTIME_ID,
            baseTime, time: realtimeTime, freshness: 'realtime',
        });

        mockFeeds(
            { departures: [realtimeDeparture], origins: [] },
            { departures: [baseDeparture], origins: [] }
        );

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        const result = await getTrainData();

        expect(result.error).toBeUndefined();
        expect(result.updates).toHaveLength(1);
        expect(result.updates[0]).toMatchObject({
            trainNumber: '874130',
            isRealtime: true,
            isCancelled: false,
            delay: 120,
        });
    });

    it('infers a cancellation only for a train missing inside the realtime window', async () => {
        const windowStart = parisStamp(20 * 60);
        const missingBaseTime = parisStamp(40 * 60);
        const windowEndTime = parisStamp(50 * 60);

        const realtimeFirst = departure({
            trainNumber: '875504', direction: 'Clermont-Ferrand',
            journeyLinkId: 'vehicle_journey:SNC:FR:ServiceJourney::SN875504FERRE_13558585:RealTime:7328a2cd-9afe-478a-8d1a-f44fd488a514',
            baseTime: windowStart, time: windowStart, freshness: 'realtime',
        });
        const realtimeLast = departure({
            trainNumber: '873420', direction: 'Riom',
            journeyLinkId: 'vehicle_journey:SNC:FR:ServiceJourney::SN873420FERRE_13558660',
            baseTime: windowEndTime, time: windowEndTime, freshness: 'realtime',
        });
        const missingBaseDeparture = departure({
            trainNumber: '874131', direction: 'Vic-le-Comte',
            journeyLinkId: 'vehicle_journey:SNC:FR:ServiceJourney::SN874131FERRE_13558590',
            baseTime: missingBaseTime, time: missingBaseTime, freshness: 'base_schedule',
        });

        mockFeeds(
            { departures: [realtimeFirst, realtimeLast], origins: [] },
            { departures: [missingBaseDeparture], origins: [] }
        );

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        const result = await getTrainData();

        const cancelled = result.updates.find(update => update.trainNumber === '874131');
        expect(cancelled).toMatchObject({ isRealtime: false, isCancelled: true });
        expect(result.updates.filter(update => update.isCancelled)).toHaveLength(1);
        expect(result.updates).toHaveLength(3);
    });

    it('serves live trains when base_schedule fails (partial degradation)', async () => {
        const baseTime = parisStamp(30 * 60);
        const liveDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: REALTIME_ID,
            baseTime, time: parisStamp(30 * 60 + 180), freshness: 'realtime',
        });

        global.fetch = jest.fn().mockImplementation((url: string) => {
            if (url.includes('data_freshness=realtime')) {
                return Promise.resolve(new Response(JSON.stringify({ departures: [liveDeparture], origins: [] }), { status: 200 }));
            }
            return Promise.resolve(new Response('Service Unavailable', { status: 503 }));
        }) as unknown as typeof fetch;

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        const result = await getTrainData();

        expect(result.error).toBeUndefined();
        expect(result.updates).toHaveLength(1);
        expect(result.updates[0]).toMatchObject({
            trainNumber: '874130',
            isRealtime: true,
            isCancelled: false,
            delay: 180,
        });
    });

    it('serves theoretical schedule without false cancellations when realtime fails', async () => {
        const baseTime = parisStamp(30 * 60);
        const baseDeparture = departure({
            trainNumber: '874131', direction: 'Clermont-Ferrand', journeyLinkId: BASE_ID,
            baseTime, time: baseTime, freshness: 'base_schedule',
        });

        global.fetch = jest.fn().mockImplementation((url: string) => {
            if (url.includes('data_freshness=base_schedule')) {
                return Promise.resolve(new Response(JSON.stringify({ departures: [baseDeparture], origins: [] }), { status: 200 }));
            }
            return Promise.resolve(new Response('Bad Gateway', { status: 502 }));
        }) as unknown as typeof fetch;

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        const result = await getTrainData();

        expect(result.error).toBe('REALTIME_UNAVAILABLE');
        expect(result.stale).toBe(true);
        expect(result.updates).toHaveLength(1);
        expect(result.updates[0]).toMatchObject({
            trainNumber: '874131',
            isRealtime: false,
            isCancelled: false,
        });
    });

    it('deduplicates concurrent getTrainData calls (in-flight coalescing)', async () => {
        const baseTime = parisStamp(30 * 60);
        const liveDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: REALTIME_ID,
            baseTime, time: baseTime, freshness: 'realtime',
        });

        global.fetch = jest.fn().mockImplementation(() =>
            new Promise(resolve => setTimeout(() => resolve(new Response(JSON.stringify({ departures: [liveDeparture], origins: [] }), { status: 200 })), 20))
        ) as unknown as typeof fetch;

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        const [r1, r2, r3] = await Promise.all([getTrainData(), getTrainData(), getTrainData()]);

        expect((global.fetch as jest.Mock).mock.calls).toHaveLength(2);
        expect(r1.updates).toHaveLength(1);
        expect(r2.updates).toHaveLength(1);
        expect(r3.updates).toHaveLength(1);
    });

    it('does not mark far-future base_schedule departures in realtime feed as live', async () => {
        const baseTime = parisStamp(180 * 60);
        const theoreticalInRealtime = departure({
            trainNumber: '874199', direction: 'Gannat', journeyLinkId: BASE_ID,
            baseTime, time: baseTime, freshness: 'base_schedule',
        });

        mockFeeds(
            { departures: [theoreticalInRealtime], origins: [] },
            { departures: [theoreticalInRealtime], origins: [] }
        );

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        const result = await getTrainData();

        expect(result.updates).toHaveLength(1);
        expect(result.updates[0]).toMatchObject({
            trainNumber: '874199',
            isRealtime: false,
            isCancelled: false,
        });
    });

    it('respects failure cooldown before hammering SNCF again', async () => {
        const baseTime = parisStamp(30 * 60);
        const liveDeparture = departure({
            trainNumber: '874130', direction: 'Gannat', journeyLinkId: REALTIME_ID,
            baseTime, time: baseTime, freshness: 'realtime',
        });

        mockFeeds(
            { departures: [liveDeparture], origins: [] },
            { departures: [liveDeparture], origins: [] }
        );

        const { getTrainData } = require('./train.service') as typeof import('./train.service');
        await getTrainData();

        const later = Date.now() + 3 * 60 * 1000;
        jest.spyOn(Date, 'now').mockReturnValue(later);
        (global.fetch as jest.Mock).mockReset().mockResolvedValue(
            new Response('Not Found', { status: 404, statusText: 'Not Found' })
        );

        const firstFailed = await getTrainData();
        expect(firstFailed.error).toBe('STALE_CACHE');
        const callsAfterFirstFailure = (global.fetch as jest.Mock).mock.calls.length;

        // Second call 5s later (inside 30s cooldown) must serve stale cache without hitting upstream
        jest.spyOn(Date, 'now').mockReturnValue(later + 5_000);
        const duringCooldown = await getTrainData();
        expect(duringCooldown.error).toBe('STALE_CACHE');
        expect((global.fetch as jest.Mock).mock.calls.length).toBe(callsAfterFirstFailure);
    });
});
