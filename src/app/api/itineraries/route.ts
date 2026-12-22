import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectApiRequest } from '@/lib/api-protection';
import { apiLogger } from '@/lib/logger';
import { calculateItineraries } from '@/services/t2c-planner.service';

export const dynamic = 'force-dynamic';

const ItineraryQuerySchema = z.object({
  fromLat: z.coerce.number().min(45.0).max(46.5),
  fromLon: z.coerce.number().min(2.2).max(3.9),
  toLat: z.coerce.number().min(45.0).max(46.5),
  toLon: z.coerce.number().min(2.2).max(3.9),
  mode: z.enum(['departure', 'arrival']).default('departure'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  pmr: z.enum(['0', '1', 'true', 'false']).optional().default('0'),
  direct: z.enum(['0', '1', 'true', 'false']).optional().default('0'),
});

export async function GET(request: Request) {
  const blocked = protectApiRequest(request, 'itineraries');
  if (blocked) return blocked;

  const { searchParams } = new URL(request.url);
  const parsed = ItineraryQuerySchema.safeParse({
    fromLat: searchParams.get('fromLat'),
    fromLon: searchParams.get('fromLon'),
    toLat: searchParams.get('toLat'),
    toLon: searchParams.get('toLon'),
    mode: searchParams.get('mode') ?? 'departure',
    date: searchParams.get('date'),
    time: searchParams.get('time'),
    pmr: searchParams.get('pmr') ?? '0',
    direct: searchParams.get('direct') ?? '0',
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Paramètres d’itinéraire invalides.', details: parsed.error.flatten().fieldErrors },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const data = await calculateItineraries({
      fromLat: parsed.data.fromLat,
      fromLon: parsed.data.fromLon,
      toLat: parsed.data.toLat,
      toLon: parsed.data.toLon,
      mode: parsed.data.mode,
      date: parsed.data.date,
      time: parsed.data.time,
      pmrOnly: parsed.data.pmr === '1' || parsed.data.pmr === 'true',
      directOnly: parsed.data.direct === '1' || parsed.data.direct === 'true',
    });

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    apiLogger.error('Itinerary calculation failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Le calcul d’itinéraire T2C est temporairement indisponible. Réessayez dans un instant.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
