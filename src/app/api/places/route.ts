import { NextResponse } from 'next/server';
import { z } from 'zod';
import { protectApiRequest } from '@/lib/api-protection';
import { reverseGeocode, searchPlaces } from '@/services/t2c-planner.service';

export const dynamic = 'force-dynamic';

const SearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(120),
});

const ReverseQuerySchema = z.object({
  lat: z.coerce.number().min(45.0).max(46.5),
  lon: z.coerce.number().min(2.2).max(3.9),
});

export async function GET(request: Request) {
  const blocked = protectApiRequest(request, 'places');
  if (blocked) return blocked;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  if (q !== null) {
    const parsed = SearchQuerySchema.safeParse({ q });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Paramètre de recherche invalide (2 à 120 caractères).' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const places = await searchPlaces(parsed.data.q);
    return NextResponse.json(
      { places, query: parsed.data.q },
      { headers: { 'Cache-Control': 'private, max-age=60' } }
    );
  }

  const lat = searchParams.get('lat');
  const lon = searchParams.get('lon');
  if (lat !== null && lon !== null) {
    const parsed = ReverseQuerySchema.safeParse({ lat, lon });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Coordonnées hors de la zone Clermont Auvergne / Puy-de-Dôme.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const place = await reverseGeocode(parsed.data.lat, parsed.data.lon);
    return NextResponse.json(
      { place },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    { error: 'Paramètre q ou couple lat/lon requis.' },
    { status: 400, headers: { 'Cache-Control': 'no-store' } }
  );
}
