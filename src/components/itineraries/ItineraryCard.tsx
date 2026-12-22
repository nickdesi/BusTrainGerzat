'use client';

import dynamic from 'next/dynamic';
import {
  Accessibility,
  AlertTriangle,
  ArrowRight,
  Bus,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Map as MapIcon,
  TramFront,
  Wifi,
} from 'lucide-react';
import type { ItineraryOption, ItineraryRealtimeStatus } from '@/types/itinerary';

const ItineraryMap = dynamic(() => import('./ItineraryMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-60 w-full items-center justify-center rounded-2xl border border-white/10 bg-zinc-900/70 text-xs text-zinc-400 sm:h-72">
      <MapIcon className="mr-2 h-4 w-4 animate-pulse text-yellow-400" />
      Chargement du tracé…
    </div>
  ),
});

function formatDurationMinutes(seconds: number): string {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} h ${String(mins).padStart(2, '0')}` : `${hours} h`;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

function RealtimeStatusBadge({
  status,
  delayMinutes,
  compact = false,
}: {
  status: ItineraryRealtimeStatus;
  delayMinutes?: number;
  compact?: boolean;
}) {
  if (status === 'scheduled') return null;

  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        <span>Supprimé</span>
      </span>
    );
  }

  if (status === 'delayed') {
    const label = delayMinutes && delayMinutes > 0 ? `+${delayMinutes} min` : 'Retard';
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
        <Wifi className="h-3 w-3 text-amber-300" aria-hidden="true" />
        <span>{compact ? label : `Temps réel · ${label}`}</span>
      </span>
    );
  }

  if (status === 'early') {
    const label = delayMinutes && delayMinutes < 0 ? `${delayMinutes} min` : 'Avance';
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-400/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-200">
        <Wifi className="h-3 w-3 text-sky-300" aria-hidden="true" />
        <span>{compact ? label : `Temps réel · ${label}`}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
      <Wifi className="h-3 w-3 text-emerald-300" aria-hidden="true" />
      <span>{compact ? 'À l’heure' : 'Temps réel · À l’heure'}</span>
    </span>
  );
}

interface ItineraryCardProps {
  itinerary: ItineraryOption;
  isExpanded: boolean;
  isFastest: boolean;
  onToggle: () => void;
}

export default function ItineraryCard({
  itinerary,
  isExpanded,
  isFastest,
  onToggle,
}: ItineraryCardProps) {
  const hasAlerts = itinerary.alerts.length > 0;
  const walkMinutes = Math.round(itinerary.walkTimeS / 60);
  const hasCoords = itinerary.steps.some((step) => step.coordinates.length >= 2);

  return (
    <article
      className={`overflow-hidden rounded-3xl border transition-all duration-200 ${
        isExpanded
          ? 'border-yellow-400/45 bg-zinc-950/90 shadow-2xl shadow-black/50'
          : 'border-white/10 bg-zinc-950/65 hover:border-white/25 hover:bg-zinc-950/80'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="flex w-full flex-col gap-3 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-yellow-400 sm:p-5"
      >
        {/* Top row: departure -> arrival + duration */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-baseline gap-1.5 font-mono">
              {itinerary.realtimeDepartureTime ? (
                <>
                  <span className="text-sm font-semibold text-zinc-500 line-through">
                    {itinerary.departureTime}
                  </span>
                  <span className="text-xl font-black text-white sm:text-2xl">
                    {itinerary.realtimeDepartureTime}
                  </span>
                </>
              ) : (
                <span className="text-xl font-black text-white sm:text-2xl">
                  {itinerary.departureTime}
                </span>
              )}
            </span>
            <ArrowRight className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            <span className="inline-flex items-baseline gap-1.5 font-mono">
              {itinerary.realtimeArrivalTime ? (
                <>
                  <span className="text-sm font-semibold text-zinc-500 line-through">
                    {itinerary.arrivalTime}
                  </span>
                  <span className="text-xl font-black text-white sm:text-2xl">
                    {itinerary.realtimeArrivalTime}
                  </span>
                </>
              ) : (
                <span className="text-xl font-black text-white sm:text-2xl">
                  {itinerary.arrivalTime}
                </span>
              )}
            </span>

            {itinerary.hasRealtimeData && itinerary.realtimeStatus && (
              <RealtimeStatusBadge
                status={itinerary.realtimeStatus}
                delayMinutes={itinerary.primaryDelayMinutes}
                compact
              />
            )}

            {isFastest && (
              <span className="rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                Le plus rapide
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-400/30 bg-yellow-400/15 px-3 py-1 font-mono text-sm font-bold text-yellow-300">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDurationMinutes(itinerary.durationSeconds)}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300">
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </div>
        </div>

        {/* Middle row: line pills */}
        <div className="flex flex-wrap items-center gap-2">
          {itinerary.lines.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-zinc-200">
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              À pied uniquement
            </span>
          ) : (
            itinerary.lines.map((line, index) => (
              <div key={`${itinerary.id}-line-${index}`} className="flex items-center gap-2">
                {index > 0 && (
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-600" aria-hidden="true" />
                )}
                <span
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-black shadow-sm"
                  style={{
                    backgroundColor: line.colorHex,
                    color: line.textColorHex,
                  }}
                >
                  {line.routeType === 0 ? (
                    <TramFront className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{line.shortName}</span>
                </span>
              </div>
            ))
          )}
        </div>

        {/* Bottom metadata row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-400">
          <span className="font-medium text-zinc-300">
            {itinerary.transferCount === 0
              ? 'Direct (sans correspondance)'
              : itinerary.transferCount === 1
                ? '1 correspondance'
                : `${itinerary.transferCount} correspondances`}
          </span>

          {itinerary.walkDistanceM > 0 && (
            <span className="inline-flex items-center gap-1">
              <Footprints className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              <span>
                {formatDistance(itinerary.walkDistanceM)}
                {walkMinutes > 0 ? ` (~${walkMinutes} min)` : ''}
              </span>
            </span>
          )}

          {itinerary.isWheelchairAccessible && (
            <span className="inline-flex items-center gap-1 text-emerald-300/90">
              <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Arrêts PMR</span>
            </span>
          )}

          {hasAlerts && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 font-semibold text-amber-300">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              <span>
                {itinerary.alerts.length === 1
                  ? '1 perturbation trafic'
                  : `${itinerary.alerts.length} perturbations trafic`}
              </span>
            </span>
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-white/10 bg-black/30 p-4 sm:p-5">
          {/* Active alerts panel */}
          {hasAlerts && (
            <div className="mb-4 space-y-2">
              {itinerary.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-100"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-bold text-amber-200">
                        [{alert.affectedRoutes.join(', ')}] {alert.title}
                      </p>
                      {alert.summary && (
                        <p className="mt-1 leading-relaxed text-amber-100/85">{alert.summary}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Step-by-step timeline */}
            <ol className="space-y-3" aria-label="Étapes de l’itinéraire">
              {itinerary.steps.map((step, idx) => {
                if (step.type === 'walk') {
                  const mins = Math.max(1, Math.round(step.durationS / 60));
                  return (
                    <li
                      key={`step-${idx}`}
                      className="flex items-start gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-sm"
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-300">
                        <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-zinc-200">{step.label}</p>
                        <p className="text-xs text-zinc-400">
                          {formatDistance(step.distanceM)} · ~{mins} min
                        </p>
                      </div>
                    </li>
                  );
                }

                return (
                  <li
                    key={`step-${idx}`}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-black"
                        style={{
                          backgroundColor: step.lineColorHex,
                          color: step.lineTextColorHex,
                        }}
                      >
                        {step.routeType === 0 ? (
                          <TramFront className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Bus className="h-3 w-3" aria-hidden="true" />
                        )}
                        {step.lineShortName}
                      </span>
                      <span className="text-xs font-medium text-zinc-300">
                        {step.lineDirection ? `Direction ${step.lineDirection}` : step.lineName}
                      </span>
                      {step.isRealtime && (
                        <RealtimeStatusBadge
                          status={
                            step.isCancelled
                              ? 'cancelled'
                              : (step.delaySeconds ?? 0) >= 60
                                ? 'delayed'
                                : (step.delaySeconds ?? 0) <= -60
                                  ? 'early'
                                  : 'on_time'
                          }
                          delayMinutes={Math.round((step.delaySeconds ?? 0) / 60)}
                        />
                      )}
                      {step.durationMinutes > 0 && (
                        <span className="ml-auto text-xs font-semibold text-zinc-400">
                          {step.durationMinutes} min
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 space-y-1.5 border-l-2 pl-3 text-sm" style={{ borderColor: step.lineColorHex }}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-white">{step.departureStopName}</span>
                        <span className="inline-flex items-baseline gap-1.5 font-mono text-xs font-bold text-zinc-200">
                          {step.realtimeDepartureTime ? (
                            <>
                              <span className="text-zinc-500 line-through">{step.departureTime}</span>
                              <span className="text-white">{step.realtimeDepartureTime}</span>
                            </>
                          ) : (
                            step.departureTime
                          )}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-zinc-200">{step.arrivalStopName}</span>
                        <span className="inline-flex items-baseline gap-1.5 font-mono text-xs font-bold text-zinc-300">
                          {step.realtimeArrivalTime ? (
                            <>
                              <span className="text-zinc-500 line-through">{step.arrivalTime}</span>
                              <span className="text-zinc-100">{step.realtimeArrivalTime}</span>
                            </>
                          ) : (
                            step.arrivalTime
                          )}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Map visualization */}
            {hasCoords && (
              <div className="flex flex-col gap-2">
                <ItineraryMap itinerary={itinerary} />
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Départ
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Arrivée
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t-2 border-dashed border-zinc-400" /> Marche
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
