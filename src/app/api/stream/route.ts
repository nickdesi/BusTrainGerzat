import { getBusData, getTrainData } from '@/lib/data-source';
import { checkSameOriginRequest, getClientIp } from '@/lib/api-protection';
import { rateLimit } from '@/lib/rate-limit';
import { apiLogger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

const HEARTBEAT_INTERVAL_MS = 25_000;
// Push every 30s so bus GTFS-RT stays fresh; train data stays protected by its
// 120s server cache + in-flight deduplication (0 extra SNCF quota calls).
const REFRESH_INTERVAL_MS = 30_000;

export async function GET(request: Request) {
    // 1. Basic Rate Limiting (Max 10 new SSE connections per minute per IP)
    const ip = getClientIp(request);
    if (!rateLimit(`sse-${ip}`, 10, 60000)) {
        return new Response('Too Many Requests', { status: 429 });
    }

    // 2. Basic Cross-Origin Protection
    const blocked = checkSameOriginRequest(request);
    if (blocked) return blocked;

    const encoder = new TextEncoder();

    let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let refresh: ReturnType<typeof setInterval> | null = null;
    let closed = false;

    const stop = () => {
        if (closed) return;
        closed = true;

        if (heartbeat) {
            clearInterval(heartbeat);
            heartbeat = null;
        }
        if (refresh) {
            clearInterval(refresh);
            refresh = null;
        }

        try {
            controller?.close();
        } catch {
            // Connection may already be closed by the client/proxy.
        }
        controller = null;
    };

    /**
     * Enqueue a chunk if the stream is still writable. Returns false when the
     * client has gone away, so callers can stop early instead of throwing.
     */
    const send = (payload: string): boolean => {
        if (closed || !controller) return false;

        try {
            controller.enqueue(encoder.encode(payload));
            return true;
        } catch {
            stop();
            return false;
        }
    };

    const sendUpdate = async () => {
        try {
            const [busSettled, trainSettled] = await Promise.allSettled([
                getBusData(),
                getTrainData(),
            ]);

            const payload: Record<string, unknown> = { timestamp: Date.now() };
            let hasAnyData = false;

            if (busSettled.status === 'fulfilled') {
                payload.bus = busSettled.value;
                hasAnyData = true;
            } else {
                apiLogger.error('SSE Bus Error', undefined, busSettled.reason instanceof Error ? busSettled.reason : new Error(String(busSettled.reason)));
            }

            if (trainSettled.status === 'fulfilled') {
                payload.train = trainSettled.value;
                hasAnyData = true;
            } else {
                apiLogger.error('SSE Train Error', undefined, trainSettled.reason instanceof Error ? trainSettled.reason : new Error(String(trainSettled.reason)));
            }

            if (hasAnyData) {
                send(`data: ${JSON.stringify(payload)}\n\n`);
            } else {
                send(`event: transport-error\ndata: ${JSON.stringify({ message: 'Unable to refresh transport data' })}\n\n`);
            }
        } catch (error) {
            apiLogger.error('SSE Error', undefined, error instanceof Error ? error : new Error(String(error)));
            send(`event: transport-error\ndata: ${JSON.stringify({ message: 'Unable to refresh transport data' })}\n\n`);
        }
    };

    const stream = new ReadableStream<Uint8Array>({
        async start(streamController) {
            controller = streamController;

            // Next aborts the request signal when the client disconnects.
            request.signal.addEventListener('abort', stop, { once: true });

            send(': connected\n\n');

            // Send initial data immediately
            await sendUpdate();

            // The client is already gone: skip scheduling any work.
            if (closed) return;

            // Keep the connection alive through proxies/CDNs between data refreshes.
            heartbeat = setInterval(() => {
                send(': heartbeat\n\n');
            }, HEARTBEAT_INTERVAL_MS);

            // Then send updates every 2 minutes (matches server cache TTL)
            refresh = setInterval(() => {
                // sendUpdate never rejects: it handles its own errors.
                void sendUpdate();
            }, REFRESH_INTERVAL_MS);
        },
        cancel() {
            stop();
        },
    });

    return new Response(stream, {
        headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    });
}
