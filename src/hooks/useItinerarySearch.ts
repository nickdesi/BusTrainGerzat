'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  ItineraryResponse,
  ItinerarySearchParams,
  PlaceSuggestion,
  PlacesResponse,
  ReversePlaceResponse,
} from '@/types/itinerary';

export function usePlaceSuggestions(query: string, enabled = true) {
  const [debouncedQuery, setDebouncedQuery] = useState(query.trim());

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 240);
    return () => clearTimeout(timer);
  }, [query]);

  return useQuery<PlacesResponse>({
    queryKey: ['places', debouncedQuery],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ q: debouncedQuery });
      const res = await fetch(`/api/places?${params.toString()}`, { signal });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Recherche de lieu indisponible');
      }
      return (await res.json()) as PlacesResponse;
    },
    enabled: enabled && debouncedQuery.length >= 2,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: 1,
  });
}

export async function fetchReversePlace(lat: number, lon: number): Promise<PlaceSuggestion> {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
  const res = await fetch(`/api/places?${params.toString()}`);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Position hors de la zone couverte');
  }
  const data = (await res.json()) as ReversePlaceResponse;
  return data.place;
}

export function useItineraryQuery(params: ItinerarySearchParams | null, requestSeq: number) {
  return useQuery<ItineraryResponse>({
    queryKey: [
      'itineraries',
      requestSeq,
      params?.fromLat,
      params?.fromLon,
      params?.toLat,
      params?.toLon,
      params?.mode,
      params?.date,
      params?.time,
      params?.pmrOnly,
      params?.directOnly,
    ],
    queryFn: async ({ signal }) => {
      if (!params) throw new Error('Paramètres manquants');
      const query = new URLSearchParams({
        fromLat: String(params.fromLat),
        fromLon: String(params.fromLon),
        toLat: String(params.toLat),
        toLon: String(params.toLon),
        mode: params.mode,
        date: params.date,
        time: params.time,
        pmr: params.pmrOnly ? '1' : '0',
        direct: params.directOnly ? '1' : '0',
      });

      const res = await fetch(`/api/itineraries?${query.toString()}`, { signal });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Impossible de calculer l’itinéraire');
      }
      return (await res.json()) as ItineraryResponse;
    },
    enabled: Boolean(params && requestSeq > 0),
    staleTime: 45_000,
    gcTime: 5 * 60_000,
    retry: 1,
  });
}
