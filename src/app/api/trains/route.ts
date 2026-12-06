import { NextResponse } from 'next/server';
import { getTrainData } from '@/lib/data-source';
import { protectApiRequest } from '@/lib/api-protection';

export const dynamic = 'force-dynamic';
// The SNCF fetch is bounded (~2 × 6s + backoff). Keep the function alive long
// enough to return the stale-cache payload instead of a platform timeout.
export const maxDuration = 30;

export async function GET(request: Request) {
    const blocked = protectApiRequest(request, 'trains');
    if (blocked) return blocked;

    const data = await getTrainData();

    if (data.error) {
        // A stale snapshot is still useful to the UI (and is flagged as such),
        // but "no data at all" must be visible to uptime monitoring: a 200 told
        // every probe the feed was healthy while the board was empty.
        return NextResponse.json(data, {
            status: data.stale ? 200 : 503,
            headers: { 'Cache-Control': 'no-store' },
        });
    }

    return NextResponse.json(data, {
        // `s-maxage` lets a shared CDN (the Vercel one) serve the same payload to
        // every serverless instance; the in-memory cache is per instance. Kept at
        // 60s so an upstream outage becomes visible within a minute. The browser
        // revalidates every time (`max-age=0`) so it cannot add a second minute
        // of staleness on top of the CDN copy.
        headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' }
    });
}
