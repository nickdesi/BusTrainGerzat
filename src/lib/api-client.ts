/**
 * API Client with retry logic and error handling
 * Provides resilient HTTP fetching with exponential backoff
 */

interface FetchOptions extends RequestInit {
    retries?: number;
    timeout?: number;
}

interface ApiClientConfig {
    baseRetries: number;
    baseDelay: number;
    maxDelay: number;
    timeout: number;
}

const defaultConfig: ApiClientConfig = {
    baseRetries: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    timeout: 8000, // Reduced to 8s for faster fail-over on mobile
};

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status?: number,
        public readonly code?: string,
        public readonly retryable: boolean = false
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

/**
 * Sleep utility for retry delays
 */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Calculate exponential backoff delay with jitter
 */
const getBackoffDelay = (attempt: number, baseDelay: number, maxDelay: number): number => {
    const exponentialDelay = baseDelay * Math.pow(2, attempt);
    const jitter = Math.random() * 0.3 * exponentialDelay; // 0-30% jitter
    return Math.min(exponentialDelay + jitter, maxDelay);
};

/**
 * Determine if an error is retryable
 */
export const isRetryableError = (status?: number): boolean => {
    if (!status) return true; // Network errors are retryable
    // Retry on 5xx errors and 429 (rate limit)
    return status >= 500 || status === 429;
};

/**
 * Shared retry loop for all transports.
 *
 * - Retries only transient failures (network errors, 5xx, 429) and fails fast
 *   on other 4xx responses.
 * - Clears the timeout timer on every path so it never fires after the fact.
 * - `options.timeout` overrides the configured default for a single call.
 */
async function requestWithRetry<T>(
    url: string,
    options: FetchOptions,
    config: Partial<ApiClientConfig>,
    parse: (response: Response) => Promise<T>
): Promise<T> {
    const baseRetries = config.baseRetries ?? defaultConfig.baseRetries;
    const baseDelay = config.baseDelay ?? defaultConfig.baseDelay;
    const maxDelay = config.maxDelay ?? defaultConfig.maxDelay;
    const defaultTimeout = config.timeout ?? defaultConfig.timeout;

    const { retries = baseRetries, timeout = defaultTimeout, ...fetchOptions } = options;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
            // The timeout covers the whole attempt: connect, headers *and* body
            // read. Otherwise a stalled GTFS-RT/SNCF body would hang for
            // undici's default socket timeout, defeating the 8s fail-over.
            try {
                const response = await fetch(url, {
                    ...fetchOptions,
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new ApiError(
                        `HTTP ${response.status}: ${response.statusText}`,
                        response.status,
                        'HTTP_ERROR',
                        isRetryableError(response.status)
                    );
                }

                return await parse(response);
            } finally {
                clearTimeout(timeoutId);
            }
        } catch (error) {
            lastError = error as Error;

            const isApiError = error instanceof ApiError;
            const shouldRetry = attempt < retries && (!isApiError || error.retryable);
            if (!shouldRetry) break;

            const delay = getBackoffDelay(attempt, baseDelay, maxDelay);
            console.warn(
                `[api-client] Attempt ${attempt + 1}/${retries + 1} failed for ${url}. ` +
                `Retrying in ${Math.round(delay)}ms...`
            );
            await sleep(delay);
        }
    }

    throw lastError || new ApiError('Unknown error', undefined, 'UNKNOWN_ERROR');
}

/**
 * Fetch with retry logic and exponential backoff
 */
export function fetchWithRetry<T>(
    url: string,
    options: FetchOptions = {},
    config: Partial<ApiClientConfig> = {}
): Promise<T> {
    return requestWithRetry(url, options, config, response => response.json() as Promise<T>);
}

/**
 * Fetch binary data (e.g., for protobuf) with retry logic
 */
export function fetchBinaryWithRetry(
    url: string,
    options: FetchOptions = {},
    config: Partial<ApiClientConfig> = {}
): Promise<ArrayBuffer> {
    return requestWithRetry(url, options, config, response => response.arrayBuffer());
}
