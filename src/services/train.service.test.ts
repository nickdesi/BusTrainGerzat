import { buildTrainFreshnessStatus, extractSncfLinks, normalizeSncfJourneyId } from './train.service';

describe('SNCF journey id normalization', () => {
    const baseId = 'vehicle_journey:SNC:FR:ServiceJourney::SN874130FERRE_13558591';
    const realtimeId = `${baseId}:RealTime:5a0372d4-c897-41cf-9c8a-0d1a969f5529`;

    it('strips the realtime suffix so both feeds resolve to the same trip', () => {
        expect(normalizeSncfJourneyId(realtimeId)).toBe(baseId);
    });

    it('leaves a base schedule id untouched', () => {
        expect(normalizeSncfJourneyId(baseId)).toBe(baseId);
    });

    it('handles missing ids', () => {
        expect(normalizeSncfJourneyId(undefined)).toBeUndefined();
        expect(normalizeSncfJourneyId('')).toBeUndefined();
    });

    it('makes the same train match across base and realtime links', () => {
        const base = extractSncfLinks([{ type: 'vehicle_journey', id: baseId }]);
        const realtime = extractSncfLinks([{ type: 'vehicle_journey', id: realtimeId }]);

        expect(base.vehicleJourneyId).toBeDefined();
        expect(base.vehicleJourneyId).toBe(realtime.vehicleJourneyId);
    });

    it('still extracts the origin link', () => {
        const links = extractSncfLinks([
            { type: 'vehicle_journey', id: realtimeId },
            { rel: 'origins', id: 'stop_area:SNC:FR::LMO:origin' },
        ]);

        expect(links.vehicleJourneyId).toBe(baseId);
        expect(links.originLinkId).toBe('stop_area:SNC:FR::LMO:origin');
    });
});

describe('train.service freshness', () => {
    const nowMs = 1_700_000_000_000;
    const nowSec = Math.floor(nowMs / 1000);

    it('reports critical status when SNCF API key is missing', () => {
        const status = buildTrainFreshnessStatus({
            hasApiKey: false,
            hasCachedResponse: false,
            cacheExpiry: 0,
            cachedTimestamp: null,
            nowMs,
        });

        expect(status.isValid).toBe(false);
        expect(status.warningLevel).toBe('critical');
    });

    it('reports info status before first on-demand fetch', () => {
        const status = buildTrainFreshnessStatus({
            hasApiKey: true,
            hasCachedResponse: false,
            cacheExpiry: 0,
            cachedTimestamp: null,
            nowMs,
        });

        expect(status.isValid).toBe(true);
        expect(status.warningLevel).toBe('info');
        expect(status.lastFetchAge).toBeNull();
    });

    it('reports a warning when the last SNCF fetch failed', () => {
        const status = buildTrainFreshnessStatus({
            hasApiKey: true,
            hasCachedResponse: true,
            cacheExpiry: nowMs + 60_000,
            cachedTimestamp: nowSec - 30,
            lastFetchFailed: true,
            nowMs,
        });

        expect(status.isValid).toBe(false);
        expect(status.warningLevel).toBe('warning');
        expect(status.message).toContain('SNCF');
    });

    it('reports valid cached data while cache is fresh', () => {
        const status = buildTrainFreshnessStatus({
            hasApiKey: true,
            hasCachedResponse: true,
            cacheExpiry: nowMs + 60_000,
            cachedTimestamp: nowSec - 30,
            nowMs,
        });

        expect(status.isValid).toBe(true);
        expect(status.isCached).toBe(true);
        expect(status.cacheExpiresIn).toBe(60);
        expect(status.lastFetchAge).toBe(30);
        expect(status.warningLevel).toBe('none');
    });

    it('warns when last SNCF fetch is old', () => {
        const status = buildTrainFreshnessStatus({
            hasApiKey: true,
            hasCachedResponse: true,
            cacheExpiry: nowMs - 1,
            cachedTimestamp: nowSec - 601,
            nowMs,
        });

        expect(status.isValid).toBe(false);
        expect(status.isCached).toBe(false);
        expect(status.warningLevel).toBe('warning');
    });
});
