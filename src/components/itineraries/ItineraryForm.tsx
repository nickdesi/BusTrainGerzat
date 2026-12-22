'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  Route,
  Sparkles,
} from 'lucide-react';
import PlaceAutocomplete from './PlaceAutocomplete';
import { fetchReversePlace } from '@/hooks/useItinerarySearch';
import type { ItinerarySearchMode, PlaceSuggestion } from '@/types/itinerary';

export interface ItineraryFormState {
  origin: PlaceSuggestion | null;
  destination: PlaceSuggestion | null;
  mode: ItinerarySearchMode;
  date: string;
  time: string;
  pmrOnly: boolean;
  directOnly: boolean;
}

export interface ItineraryPreset {
  id: string;
  label: string;
  origin: PlaceSuggestion;
  destination: PlaceSuggestion;
}

export const GERZAT_PRESETS: ItineraryPreset[] = [
  {
    id: 'champfleuri-jaude',
    label: 'Champfleuri → Jaude',
    origin: {
      id: 't2c-GECH',
      label: 'GERZAT Champfleuri',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.835345,
      lon: 3.147658,
      type: 'stop',
      stopId: 'GECH',
      wheelchairBoarding: 1,
    },
    destination: {
      id: 't2c-JAUD',
      label: 'Jaude',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.776944,
      lon: 3.081643,
      type: 'stop',
      stopId: 'JAUD',
      wheelchairBoarding: 1,
    },
  },
  {
    id: 'champfleuri-1er-mai',
    label: 'Champfleuri → 1er Mai',
    origin: {
      id: 't2c-GECH',
      label: 'GERZAT Champfleuri',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.835345,
      lon: 3.147658,
      type: 'stop',
      stopId: 'GECH',
      wheelchairBoarding: 1,
    },
    destination: {
      id: 't2c-1MAI',
      label: '1er Mai',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.784756,
      lon: 3.100587,
      type: 'stop',
      stopId: '1MAI',
      wheelchairBoarding: 1,
    },
  },
  {
    id: 'gare-gerzat-clermont',
    label: 'Gare Gerzat → Gare SNCF',
    origin: {
      id: 't2c-GAGE',
      label: 'Gare de Gerzat',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.833705,
      lon: 3.143445,
      type: 'stop',
      stopId: 'GAGE',
      wheelchairBoarding: 1,
    },
    destination: {
      id: 't2c-GACF',
      label: 'Gare SNCF Clermont-Ferrand',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.7789,
      lon: 3.1008,
      type: 'stop',
      stopId: 'GACF',
      wheelchairBoarding: 1,
    },
  },
  {
    id: 'patural-universite',
    label: 'Patural → Ballainvilliers',
    origin: {
      id: 't2c-PATU',
      label: 'GERZAT Patural',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.825836,
      lon: 3.145781,
      type: 'stop',
      stopId: 'PATU',
      wheelchairBoarding: 1,
    },
    destination: {
      id: 't2c-BALL',
      label: 'Ballainvilliers',
      subtitle: 'Arrêt T2C · Accessible PMR',
      lat: 45.776478,
      lon: 3.087028,
      type: 'stop',
      stopId: 'BALL',
      wheelchairBoarding: 1,
    },
  },
];

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  icon?: React.ReactNode;
}

function ToggleSwitch({ checked, onChange, label, icon }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group inline-flex items-center gap-2.5 rounded-full py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
    >
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 ${
          checked
            ? 'border-yellow-300/60 bg-yellow-400'
            : 'border-white/15 bg-zinc-700/80 group-hover:bg-zinc-600/80'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full shadow-md transition-transform duration-200 ${
            checked ? 'translate-x-6 bg-zinc-950' : 'translate-x-1 bg-white'
          }`}
        />
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-100">
        {icon}
        <span>{label}</span>
      </span>
    </button>
  );
}

interface ItineraryFormProps {
  value: ItineraryFormState;
  onChange: (next: ItineraryFormState) => void;
  onSubmit: (override?: ItineraryFormState) => void;
  isLoading: boolean;
}

export default function ItineraryForm({
  value,
  onChange,
  onSubmit,
  isLoading,
}: ItineraryFormProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const modeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!modeMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(event.target as Node)) {
        setModeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [modeMenuOpen]);

  const canSubmit = Boolean(value.origin && value.destination && value.date && value.time);

  const handleSwap = () => {
    onChange({
      ...value,
      origin: value.destination,
      destination: value.origin,
    });
  };

  const handleLocate = () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('La géolocalisation n’est pas disponible sur ce navigateur.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const place = await fetchReversePlace(pos.coords.latitude, pos.coords.longitude);
          onChange({ ...value, origin: place });
        } catch (err) {
          setGeoError(err instanceof Error ? err.message : 'Position hors de la zone T2C.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setGeoError('Impossible d’accéder à votre position GPS.');
      },
      { enableHighAccuracy: false, timeout: 6_000, maximumAge: 60_000 }
    );
  };

  const handlePreset = (preset: ItineraryPreset) => {
    const nextState: ItineraryFormState = {
      ...value,
      origin: preset.origin,
      destination: preset.destination,
    };
    onChange(nextState);
    onSubmit(nextState);
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || isLoading) return;
    onSubmit();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="relative overflow-visible rounded-[1.75rem] border border-white/12 bg-zinc-950/75 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-6"
    >
      {/* Top Origin / Destination stack + connector + floating swap */}
      <div className="relative flex items-stretch gap-3">
        {/* Route dot -> dotted line -> pin connector */}
        <div className="flex w-7 shrink-0 flex-col items-center justify-between py-4" aria-hidden="true">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/25 ring-2 ring-sky-400/25">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
          </span>
          <span className="my-1.5 flex-1 border-l-2 border-dotted border-zinc-500/70" />
          <MapPin className="h-5 w-5 fill-sky-400 text-sky-400" />
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col gap-3 pr-1">
          <PlaceAutocomplete
            prefixLabel="De"
            ariaLabel="Lieu, arrêt ou adresse de départ"
            value={value.origin}
            onChange={(origin) => onChange({ ...value, origin })}
            showLocateButton
            locating={locating}
            onLocate={handleLocate}
          />
          <PlaceAutocomplete
            prefixLabel="à"
            ariaLabel="Lieu, arrêt ou adresse d’arrivée"
            value={value.destination}
            onChange={(destination) => onChange({ ...value, destination })}
          />

          {/* Floating swap button on right seam */}
          <button
            type="button"
            onClick={handleSwap}
            title="Inverser départ et arrivée"
            aria-label="Inverser le départ et l’arrivée"
            className="absolute right-[-0.85rem] top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-rose-700 text-white shadow-lg shadow-black/50 transition-all duration-200 hover:scale-105 hover:bg-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 active:scale-95"
          >
            <ArrowUpDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {geoError && (
        <p className="mt-2.5 pl-10 text-xs font-medium text-rose-300" role="alert">
          {geoError}
        </p>
      )}

      {/* Departure / Arrival selector */}
      <div ref={modeMenuRef} className={`relative mt-5 ${modeMenuOpen ? 'z-30' : 'z-0'}`}>
        <span
          id="itinerary-mode-label"
          className="pointer-events-none absolute -top-2.5 left-3.5 z-10 rounded bg-zinc-950 px-1.5 text-xs font-medium text-zinc-400"
        >
          Départ / Arrivée*
        </span>
        <button
          id="itinerary-mode"
          type="button"
          aria-labelledby="itinerary-mode-label itinerary-mode"
          aria-haspopup="listbox"
          aria-expanded={modeMenuOpen}
          onClick={() => setModeMenuOpen((open) => !open)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setModeMenuOpen(false);
          }}
          className="flex h-12 w-full items-center justify-between rounded-2xl border border-white/12 bg-black/45 px-4 text-sm font-medium text-white transition-colors hover:border-white/25 focus:border-yellow-400 focus:bg-black/65 focus:outline-none focus:ring-2 focus:ring-yellow-400/20 sm:text-base"
        >
          <span>{value.mode === 'arrival' ? 'Arriver le' : 'Partir le'}</span>
          <ChevronDown
            className={`h-4 w-4 text-zinc-400 transition-transform duration-150 ${modeMenuOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {modeMenuOpen && (
          <div
            role="listbox"
            aria-labelledby="itinerary-mode-label"
            className="absolute inset-x-0 top-[calc(100%+0.4rem)] overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl"
          >
            {(
              [
                { id: 'departure', label: 'Partir le' },
                { id: 'arrival', label: 'Arriver le' },
              ] as const
            ).map((opt) => {
              const selected = value.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange({ ...value, mode: opt.id });
                    setModeMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    selected
                      ? 'bg-yellow-400/15 text-yellow-200'
                      : 'text-zinc-200 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && <Check className="h-4 w-4 text-yellow-400" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Date & Time row */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="relative">
          <label
            htmlFor="itinerary-date"
            className="absolute -top-2.5 left-3.5 z-10 bg-zinc-950 px-1.5 text-xs font-medium text-zinc-400"
          >
            Date*
          </label>
          <div className="flex h-12 items-center rounded-2xl border border-white/12 bg-black/45 px-3.5 transition-colors focus-within:border-yellow-400 focus-within:bg-black/65 focus-within:ring-2 focus-within:ring-yellow-400/20">
            <Calendar className="mr-2.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            <input
              id="itinerary-date"
              type="date"
              required
              value={value.date}
              onChange={(e) => onChange({ ...value, date: e.target.value })}
              className="w-full bg-transparent text-sm font-medium text-white focus:outline-none sm:text-base [color-scheme:dark]"
            />
          </div>
        </div>

        <div className="relative">
          <label
            htmlFor="itinerary-time"
            className="absolute -top-2.5 left-3.5 z-10 bg-zinc-950 px-1.5 text-xs font-medium text-zinc-400"
          >
            Heure*
          </label>
          <div className="flex h-12 items-center rounded-2xl border border-white/12 bg-black/45 px-3.5 transition-colors focus-within:border-yellow-400 focus-within:bg-black/65 focus-within:ring-2 focus-within:ring-yellow-400/20">
            <Clock className="mr-2.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            <input
              id="itinerary-time"
              type="time"
              required
              value={value.time}
              onChange={(e) => onChange({ ...value, time: e.target.value })}
              className="w-full bg-transparent text-sm font-medium text-white focus:outline-none sm:text-base [color-scheme:dark]"
            />
          </div>
        </div>
      </div>

      {/* PMR & Direct toggles */}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <ToggleSwitch
          checked={value.pmrOnly}
          onChange={(pmrOnly) => onChange({ ...value, pmrOnly })}
          label="Accès PMR"
          icon={<Accessibility className="h-4 w-4 text-emerald-400" aria-hidden="true" />}
        />
        <ToggleSwitch
          checked={value.directOnly}
          onChange={(directOnly) => onChange({ ...value, directOnly })}
          label="Sans correspondance"
        />
      </div>

      {/* Submit CTA */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!canSubmit || isLoading}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-yellow-400 px-7 text-sm font-bold text-black shadow-lg shadow-yellow-500/20 transition-all duration-200 hover:bg-yellow-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:cursor-not-allowed disabled:border disabled:border-white/15 disabled:bg-zinc-800 disabled:text-zinc-300 disabled:shadow-none sm:text-base"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Calcul en cours…</span>
            </>
          ) : (
            <>
              <Route className="h-4 w-4" aria-hidden="true" />
              <span>Calculer mon itinéraire</span>
            </>
          )}
        </button>
      </div>

      {/* Quick Gerzat presets */}
      <div className="mt-5 border-t border-white/10 pt-4">
        <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
          <Sparkles className="h-3.5 w-3.5 text-yellow-400" aria-hidden="true" />
          <span>Trajets rapides depuis Gerzat</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {GERZAT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePreset(preset)}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-yellow-400/40 hover:bg-yellow-400/10 hover:text-yellow-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
