'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Accessibility,
  AlertCircle,
  ArrowRight,
  Clock,
  Info,
  Loader2,
  Route,
  TrainFront,
  Wifi,
} from 'lucide-react';
import ItineraryForm, { type ItineraryFormState } from '@/components/itineraries/ItineraryForm';
import ItineraryCard from '@/components/itineraries/ItineraryCard';
import { useItineraryQuery } from '@/hooks/useItinerarySearch';
import type { ItinerarySearchParams } from '@/types/itinerary';

const PARIS_PARTS_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  hour12: false,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function getDefaultParisDateTime(): { date: string; time: string } {
  const parts = PARIS_PARTS_FORMATTER.formatToParts(new Date());
  let year = '2026';
  let month = '01';
  let day = '01';
  let hour = '12';
  let minute = '00';

  for (const part of parts) {
    if (part.type === 'year') year = part.value;
    else if (part.type === 'month') month = part.value;
    else if (part.type === 'day') day = part.value;
    else if (part.type === 'hour') hour = part.value;
    else if (part.type === 'minute') minute = part.value;
  }

  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}`,
  };
}

export default function ItinerairesClientPage() {
  const [formState, setFormState] = useState<ItineraryFormState>(() => {
    const { date, time } = getDefaultParisDateTime();
    return {
      origin: null,
      destination: null,
      mode: 'departure',
      date,
      time,
      pmrOnly: false,
      directOnly: false,
    };
  });

  const [submittedParams, setSubmittedParams] = useState<ItinerarySearchParams | null>(null);
  const [requestSeq, setRequestSeq] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isFetching, isError, error } = useItineraryQuery(submittedParams, requestSeq);

  const handleSubmit = (override?: ItineraryFormState) => {
    const target = override ?? formState;
    if (!target.origin || !target.destination || !target.date || !target.time) return;

    setExpandedId(null);
    setSubmittedParams({
      fromLat: target.origin.lat,
      fromLon: target.origin.lon,
      toLat: target.destination.lat,
      toLon: target.destination.lon,
      mode: target.mode,
      date: target.date,
      time: target.time,
      pmrOnly: target.pmrOnly,
      directOnly: target.directOnly,
    });
    setRequestSeq((prev) => prev + 1);
  };

  const handleRelaxDirect = () => {
    const nextState: ItineraryFormState = { ...formState, directOnly: false };
    setFormState(nextState);
    handleSubmit(nextState);
  };

  const itineraries = useMemo(() => data?.itineraries ?? [], [data?.itineraries]);

  const fastestId = useMemo(() => {
    if (itineraries.length <= 1) return null;
    let best = itineraries[0];
    for (const item of itineraries) {
      if (item.durationSeconds > 0 && item.durationSeconds < best.durationSeconds) {
        best = item;
      }
    }
    return best.id;
  }, [itineraries]);

  const activeExpandedId = useMemo(() => {
    if (expandedId === '__none__') return null;
    if (expandedId && itineraries.some((it) => it.id === expandedId)) return expandedId;
    return itineraries[0]?.id ?? null;
  }, [expandedId, itineraries]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-10 pt-5 sm:px-6 md:pt-6">
      {/* Header */}
      <header className="mb-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-yellow-400/25 bg-yellow-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-yellow-300">
          <Route className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Calculateur T2C &amp; TER</span>
        </div>
        <h1 className="font-display mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
          Planifier un itinéraire
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-400 sm:text-base">
          Trouvez le meilleur trajet sur tout le réseau T2C (bus &amp; tram) avec alertes trafic en direct et suggestions TER SNCF depuis la gare de Gerzat.
        </p>
      </header>

      {/* Search Card */}
      <ItineraryForm
        value={formState}
        onChange={setFormState}
        onSubmit={handleSubmit}
        isLoading={isFetching}
      />

      {/* Results section */}
      {requestSeq > 0 && (
        <section className="mt-8 space-y-4" aria-live="polite" aria-label="Résultats d’itinéraires">
          {/* Loading state */}
          {isFetching && (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-zinc-950/60 px-6 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-yellow-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-white">
                Recherche des meilleurs itinéraires T2C…
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Vérification des correspondances, temps de marche et perturbations trafic.
              </p>
            </div>
          )}

          {/* Error state */}
          {!isFetching && isError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-3xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-100"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
              <div>
                <p className="font-bold text-rose-200">Impossible de calculer l’itinéraire</p>
                <p className="mt-1 text-rose-100/85">
                  {error instanceof Error ? error.message : 'Erreur inattendue. Veuillez réessayer.'}
                </p>
              </div>
            </div>
          )}

          {/* Loaded content */}
          {!isFetching && !isError && data && (
            <>
              {/* TER SNCF Express alternative banner */}
              {data.terSuggestion && (
                <div className="overflow-hidden rounded-3xl border border-sky-400/30 bg-gradient-to-br from-sky-500/15 via-blue-950/40 to-zinc-950/80 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-400/15 text-sky-300">
                        <TrainFront className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-sky-100">{data.terSuggestion.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-sky-100/75">
                          {data.terSuggestion.description}
                        </p>
                        {data.terSuggestion.departures.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {data.terSuggestion.departures.map((dep) => (
                              <span
                                key={dep.tripId}
                                className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-black/35 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                <Clock className="h-3 w-3 text-sky-300" aria-hidden="true" />
                                <span className="font-mono">{dep.time}</span>
                                {dep.isRealtime && (
                                  <Wifi className="h-3 w-3 text-emerald-400" aria-label="Temps réel" />
                                )}
                                {dep.delayMinutes > 0 && (
                                  <span className="text-amber-300">+{dep.delayMinutes} min</span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <Link
                      href={data.terSuggestion.href}
                      className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/35 bg-sky-400/20 px-4 py-2 text-xs font-bold text-sky-100 transition-colors hover:bg-sky-400/30"
                    >
                      <span>Voir les TER</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}

              {/* PMR transparency note */}
              {data.pmrNote && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-xs text-emerald-100/90">
                  <Accessibility className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  <span>{data.pmrNote}</span>
                </div>
              )}

              {/* Results summary header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-base font-bold text-white sm:text-lg">
                  {itineraries.length === 0
                    ? 'Aucun itinéraire trouvé'
                    : itineraries.length === 1
                      ? '1 itinéraire proposé'
                      : `${itineraries.length} itinéraires proposés`}
                </h2>
                <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                  {data.hasRealtimeData ? (
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {data.appliedFilters.mode === 'arrival' ? 'Arrivée avant' : 'Départ à partir de'}{' '}
                    {data.appliedFilters.time} ·{' '}
                    {data.hasRealtimeData
                      ? 'Temps réel T2C (GTFS-RT)'
                      : 'Horaires théoriques T2C SIV'}
                  </span>
                </span>
              </div>

              {/* Empty state with direct filter relaxation */}
              {itineraries.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-zinc-950/60 p-8 text-center">
                  <p className="text-sm font-semibold text-zinc-200">
                    {data.appliedFilters.directOnly && data.totalBeforeFilter > 0
                      ? `Aucun trajet direct disponible, mais ${data.totalBeforeFilter} itinéraire(s) avec correspondance existent.`
                      : 'Aucun trajet T2C ne correspond à cette recherche pour cet horaire.'}
                  </p>
                  {data.appliedFilters.directOnly && data.totalBeforeFilter > 0 && (
                    <button
                      type="button"
                      onClick={handleRelaxDirect}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-xs font-bold text-black transition-colors hover:bg-yellow-300"
                    >
                      <span>Afficher les trajets avec correspondance</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {itineraries.map((itinerary) => (
                    <ItineraryCard
                      key={`${requestSeq}-${itinerary.id}`}
                      itinerary={itinerary}
                      isFastest={fastestId === itinerary.id}
                      isExpanded={activeExpandedId === itinerary.id}
                      onToggle={() =>
                        setExpandedId(activeExpandedId === itinerary.id ? '__none__' : itinerary.id)
                      }
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
