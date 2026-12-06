type RateLimitModule = typeof import('./rate-limit');

// Captured before fake timers exist, so every test starts from a realistic clock.
const START = Date.now();

// The limiter stores everything in module scope: load a fresh copy per test so
// each one is independent of the order the suite runs in.
function loadLimiter(): RateLimitModule {
    jest.resetModules();
    return require('./rate-limit') as RateLimitModule;
}

let rateLimit!: RateLimitModule['rateLimit'];
let getRateLimitCacheSize!: RateLimitModule['getRateLimitCacheSize'];
let RATE_LIMIT_MAX_TOKENS!: number;

describe('rateLimit', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(START);

        const limiter = loadLimiter();
        rateLimit = limiter.rateLimit;
        getRateLimitCacheSize = limiter.getRateLimitCacheSize;
        RATE_LIMIT_MAX_TOKENS = limiter.RATE_LIMIT_MAX_TOKENS;
    });

    afterEach(() => {
        jest.resetModules();
        jest.useRealTimers();
    });

    it('allows requests up to the limit and blocks the next one', () => {
        const token = 'allow-up-to-limit';

        expect(rateLimit(token, 3, 60_000)).toBe(true);
        expect(rateLimit(token, 3, 60_000)).toBe(true);
        expect(rateLimit(token, 3, 60_000)).toBe(true);
        expect(rateLimit(token, 3, 60_000)).toBe(false);
        expect(rateLimit(token, 3, 60_000)).toBe(false);
    });

    it('tracks each token independently', () => {
        expect(rateLimit('independent-a', 1, 60_000)).toBe(true);
        expect(rateLimit('independent-a', 1, 60_000)).toBe(false);

        expect(rateLimit('independent-b', 1, 60_000)).toBe(true);
        expect(rateLimit('independent-b', 1, 60_000)).toBe(false);
    });

    it('starts a new window once the interval has elapsed', () => {
        const token = 'window-reset';
        expect(rateLimit(token, 1, 60_000)).toBe(true);
        expect(rateLimit(token, 1, 60_000)).toBe(false);

        jest.setSystemTime(START + 60_000 + 1);

        expect(rateLimit(token, 1, 60_000)).toBe(true);
    });

    it('blocks everything when the limit is not positive', () => {
        expect(rateLimit('no-limit-zero', 0, 60_000)).toBe(false);
        expect(rateLimit('negative-limit', -5, 60_000)).toBe(false);
    });

    it('keeps the cache bounded when many distinct tokens arrive', () => {
        for (let i = 0; i < RATE_LIMIT_MAX_TOKENS + 500; i++) {
            expect(rateLimit(`flood-${i}`, 5, 60_000)).toBe(true);
        }

        expect(getRateLimitCacheSize()).toBeLessThanOrEqual(RATE_LIMIT_MAX_TOKENS);

        // The limiter still works for a brand new token after evictions.
        expect(rateLimit('after-flood', 1, 60_000)).toBe(true);
        expect(rateLimit('after-flood', 1, 60_000)).toBe(false);
    });

    it('drops expired entries during the hourly sweep', () => {
        for (let i = 0; i < 50; i++) {
            rateLimit(`sweep-${i}`, 5, 60_000);
        }
        expect(getRateLimitCacheSize()).toBe(50);

        // Cross the hourly threshold: every window above expired at START + 60s.
        jest.setSystemTime(START + 3_600_001);

        expect(rateLimit('post-sweep', 1, 60_000)).toBe(true);
        expect(getRateLimitCacheSize()).toBe(1);
    });
});
