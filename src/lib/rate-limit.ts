interface RateLimitRecord {
  count: number;
  expiresAt: number;
}

const tokenCache = new Map<string, RateLimitRecord>();

export const RATE_LIMIT_MAX_TOKENS = 10_000;
const CLEANUP_INTERVAL_MS = 3_600_000; // 1 hour
/**
 * Fraction of the cache dropped at once when it is full. Evicting in batches
 * keeps the amortized cost per request low under a burst of distinct tokens.
 */
const EVICTION_BATCH_RATIO = 0.1;

let lastCleanup = Date.now();

function pruneExpired(now: number): void {
  for (const [key, record] of tokenCache) {
    if (record.expiresAt <= now) {
      tokenCache.delete(key);
    }
  }
}

/**
 * Map iteration order is insertion order, which is a good enough approximation
 * of expiry order (windows are usually identical per scope).
 */
function evictOldest(count: number): void {
  let removed = 0;
  for (const key of tokenCache.keys()) {
    if (removed >= count) break;
    tokenCache.delete(key);
    removed++;
  }
}

/**
 * Keep the cache bounded even under a burst of distinct tokens (e.g. spoofed
 * `X-Forwarded-For` values). Without this, the limit was only enforced during
 * the hourly cleanup, so memory could grow freely for up to an hour.
 */
function enforceCapacity(now: number): void {
  if (tokenCache.size < RATE_LIMIT_MAX_TOKENS) return;

  pruneExpired(now);
  if (tokenCache.size < RATE_LIMIT_MAX_TOKENS) return;

  const batch = Math.max(1, Math.ceil(RATE_LIMIT_MAX_TOKENS * EVICTION_BATCH_RATIO));
  evictOldest(tokenCache.size - RATE_LIMIT_MAX_TOKENS + batch);
}

/**
 * Number of tokens currently tracked. Useful for diagnostics/health checks.
 */
export function getRateLimitCacheSize(): number {
  return tokenCache.size;
}

/**
 * Simple in-memory rate limiter.
 * @param token Unique identifier (e.g., IP address)
 * @param limit Maximum number of requests allowed within the interval
 * @param interval Duration of the rate limit window in milliseconds
 * @returns boolean true if the request is allowed, false if rate limited
 */
export function rateLimit(token: string, limit: number, interval: number): boolean {
  if (limit <= 0) return false;

  const now = Date.now();

  // Periodic cleanup of expired entries to prevent memory leaks
  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    pruneExpired(now);
    lastCleanup = now;
  }

  const record = tokenCache.get(token);

  if (!record) {
    enforceCapacity(now);
    tokenCache.set(token, {
      count: 1,
      expiresAt: now + interval,
    });
    return true;
  }

  if (now > record.expiresAt) {
    record.count = 1;
    record.expiresAt = now + interval;
    return true;
  }

  if (record.count >= limit) {
    return false;
  }

  record.count++;
  return true;
}
