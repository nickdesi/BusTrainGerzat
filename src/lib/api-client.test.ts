/**
 * @jest-environment node
 */
import { ApiError, fetchBinaryWithRetry, fetchWithRetry, isRetryableError } from './api-client';

const FAST_CONFIG = { baseDelay: 0, maxDelay: 0, timeout: 1000 };

describe('api-client', () => {
    describe('isRetryableError', () => {
        it('returns true for network errors (undefined status)', () => {
            expect(isRetryableError(undefined)).toBe(true);
        });

        it('returns true for network errors (status 0)', () => {
            expect(isRetryableError(0)).toBe(true);
        });

        it('returns true for 5xx server errors', () => {
            expect(isRetryableError(500)).toBe(true);
            expect(isRetryableError(503)).toBe(true);
        });

        it('returns true for 429 rate limit errors', () => {
            expect(isRetryableError(429)).toBe(true);
        });

        it('returns false for other 4xx client errors', () => {
            expect(isRetryableError(400)).toBe(false);
            expect(isRetryableError(404)).toBe(false);
        });

        it('returns false for 2xx success statuses', () => {
            expect(isRetryableError(200)).toBe(false);
        });
    });

    describe('fetchWithRetry', () => {
        let fetchMock: jest.Mock;
        let warnSpy: jest.SpyInstance;

        beforeEach(() => {
            fetchMock = jest.fn();
            global.fetch = fetchMock as unknown as typeof fetch;
            warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
        });

        afterEach(() => {
            warnSpy.mockRestore();
            jest.restoreAllMocks();
        });

        it('returns parsed JSON on the first successful attempt', async () => {
            fetchMock.mockResolvedValueOnce(
                new Response(JSON.stringify({ ok: true }), { status: 200 })
            );

            await expect(fetchWithRetry<{ ok: boolean }>('https://example.test/data', {}, FAST_CONFIG))
                .resolves.toEqual({ ok: true });
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it('retries transient 5xx errors and succeeds', async () => {
            fetchMock
                .mockResolvedValueOnce(new Response('boom', { status: 503, statusText: 'Service Unavailable' }))
                .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

            await expect(fetchWithRetry<{ ok: boolean }>('https://example.test/data', {}, FAST_CONFIG))
                .resolves.toEqual({ ok: true });
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        it('fails fast on a non-retryable 404', async () => {
            fetchMock.mockResolvedValue(new Response('missing', { status: 404, statusText: 'Not Found' }));

            await expect(fetchWithRetry('https://example.test/data', {}, FAST_CONFIG))
                .rejects.toMatchObject({ name: 'ApiError', status: 404 });
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it('throws the last error once retries are exhausted', async () => {
            fetchMock.mockResolvedValue(
                new Response('down', { status: 500, statusText: 'Internal Server Error' })
            );

            await expect(fetchWithRetry('https://example.test/data', { retries: 2 }, FAST_CONFIG))
                .rejects.toBeInstanceOf(ApiError);
            expect(fetchMock).toHaveBeenCalledTimes(3);
            expect(warnSpy).toHaveBeenCalledTimes(2);
        });

        it('aborts a stalled response body using the per-call timeout', async () => {
            // fetch() itself resolves; only the body read hangs. This is the case
            // that a timeout cleared before parse() would miss.
            fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
                const signal = init.signal as AbortSignal;
                const stalledBody = {
                    ok: true,
                    status: 200,
                    statusText: 'OK',
                    json: () => new Promise((_resolve, reject) => {
                        signal.addEventListener('abort', () => {
                            reject(new DOMException('The operation was aborted.', 'AbortError'));
                        });
                    }),
                };
                return Promise.resolve(stalledBody as unknown as Response);
            });

            const startedAt = Date.now();
            await expect(
                fetchWithRetry('https://example.test/data', { retries: 0, timeout: 25 }, FAST_CONFIG)
            ).rejects.toBeDefined();
            const elapsed = Date.now() - startedAt;

            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(elapsed).toBeGreaterThanOrEqual(20);
        });
    });

    describe('fetchBinaryWithRetry', () => {
        let fetchMock: jest.Mock;

        beforeEach(() => {
            fetchMock = jest.fn();
            global.fetch = fetchMock as unknown as typeof fetch;
            jest.spyOn(console, 'warn').mockImplementation(() => {});
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('returns an ArrayBuffer on success', async () => {
            fetchMock.mockResolvedValueOnce(
                new Response(new Uint8Array([1, 2, 3]), { status: 200 })
            );

            const buffer = await fetchBinaryWithRetry('https://example.test/gtfs.pb', {}, FAST_CONFIG);

            expect(buffer).toBeInstanceOf(ArrayBuffer);
            expect(new Uint8Array(buffer)).toEqual(new Uint8Array([1, 2, 3]));
        });

        it('throws an ApiError for a non-retryable client error', async () => {
            fetchMock.mockResolvedValue(new Response('nope', { status: 400, statusText: 'Bad Request' }));

            await expect(fetchBinaryWithRetry('https://example.test/gtfs.pb', {}, FAST_CONFIG))
                .rejects.toMatchObject({ name: 'ApiError', status: 400 });
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });
    });
});
