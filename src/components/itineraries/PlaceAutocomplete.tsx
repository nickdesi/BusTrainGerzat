'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Accessibility, Bus, Crosshair, Loader2, MapPin, Navigation, X } from 'lucide-react';
import { usePlaceSuggestions } from '@/hooks/useItinerarySearch';
import type { PlaceSuggestion } from '@/types/itinerary';

interface PlaceAutocompleteProps {
  prefixLabel: string;
  placeholder?: string;
  value: PlaceSuggestion | null;
  onChange: (place: PlaceSuggestion | null) => void;
  ariaLabel: string;
  showLocateButton?: boolean;
  locating?: boolean;
  onLocate?: () => void;
}

export default function PlaceAutocomplete({
  prefixLabel,
  placeholder = 'Lieu, arrêt, adresse',
  value,
  onChange,
  ariaLabel,
  showLocateButton = false,
  locating = false,
  onLocate,
}: PlaceAutocompleteProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [inputText, setInputText] = useState(value?.label ?? '');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [prevValueId, setPrevValueId] = useState<string | null>(value?.id ?? null);

  // Sync display text when parent updates value externally (swap, preset, GPS)
  if ((value?.id ?? null) !== prevValueId) {
    setPrevValueId(value?.id ?? null);
    setInputText(value?.label ?? '');
  }

  const shouldSearch = isOpen && (!value || inputText !== value.label) && inputText.trim().length >= 2;
  const { data, isFetching, isError } = usePlaceSuggestions(inputText, shouldSearch);
  const suggestions = shouldSearch ? (data?.places ?? []) : [];

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelect = (place: PlaceSuggestion) => {
    setInputText(place.label);
    setPrevValueId(place.id);
    onChange(place);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleClear = () => {
    setInputText('');
    setPrevValueId(null);
    onChange(null);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) {
      if (event.key === 'ArrowDown' && inputText.trim().length >= 2) {
        setIsOpen(true);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      const selected = suggestions.at(highlightedIndex >= 0 ? highlightedIndex : 0);
      if (selected) {
        event.preventDefault();
        handleSelect(selected);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const showDropdown = isOpen && shouldSearch;

  return (
    <div ref={containerRef} className={`relative w-full ${showDropdown ? 'z-40' : 'z-0'}`}>
      <div
        className={`flex h-13 items-center rounded-2xl border bg-black/45 px-3 transition-all duration-200 focus-within:border-yellow-400 focus-within:bg-black/65 focus-within:ring-2 focus-within:ring-yellow-400/20 ${
          value ? 'border-white/20' : 'border-white/12'
        }`}
      >
        <label
          htmlFor={inputId}
          className="w-8 shrink-0 text-sm font-semibold text-zinc-300 select-none"
        >
          {prefixLabel}
        </label>
        <span className="mr-3 h-6 w-px shrink-0 bg-white/15" aria-hidden="true" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-label={ariaLabel}
          value={inputText}
          onChange={(e) => {
            const next = e.target.value;
            setInputText(next);
            setIsOpen(true);
            setHighlightedIndex(-1);
            if (value && next !== value.label) {
              setPrevValueId(null);
              onChange(null);
            }
          }}
          onFocus={() => {
            if (inputText.trim().length >= 2 && (!value || inputText !== value.label)) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent pr-2 text-sm text-white placeholder-zinc-500 focus:outline-none sm:text-base"
        />

        {inputText && (
          <button
            type="button"
            onClick={handleClear}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            aria-label={`Effacer ${ariaLabel.toLowerCase()}`}
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {showLocateButton && (
          <button
            type="button"
            onClick={onLocate}
            disabled={locating}
            title="Utiliser ma position actuelle"
            aria-label="Utiliser ma position actuelle"
            className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sky-400 transition-colors hover:bg-sky-400/15 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Crosshair className="h-5 w-5" />
            )}
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+0.4rem)] z-[var(--z-overlay)] max-h-72 overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl"
        >
          {isFetching && suggestions.length === 0 ? (
            <div className="flex items-center gap-2.5 px-3 py-3 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-yellow-400" />
              <span>Recherche d’arrêts et d’adresses…</span>
            </div>
          ) : isError ? (
            <div className="px-3 py-3 text-sm text-rose-300">
              Impossible de charger les suggestions.
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-3 py-3 text-sm text-zinc-400">
              Aucun arrêt ou lieu trouvé à Clermont Auvergne.
            </div>
          ) : (
            suggestions.map((place, index) => {
              const isHighlighted = index === highlightedIndex;
              const isStop = place.type === 'stop';
              const isPosition = place.type === 'position';
              return (
                <button
                  key={place.id}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => handleSelect(place)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    isHighlighted ? 'bg-yellow-400/15 text-white' : 'text-zinc-200 hover:bg-white/8'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                      isStop
                        ? 'border-yellow-400/25 bg-yellow-400/10 text-yellow-300'
                        : isPosition
                          ? 'border-sky-400/25 bg-sky-400/10 text-sky-300'
                          : 'border-white/10 bg-white/5 text-zinc-300'
                    }`}
                    aria-hidden="true"
                  >
                    {isStop ? (
                      <Bus className="h-4 w-4" />
                    ) : isPosition ? (
                      <Navigation className="h-4 w-4" />
                    ) : (
                      <MapPin className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{place.label}</span>
                    <span className="flex items-center gap-1.5 truncate text-xs text-zinc-400">
                      <span>{place.subtitle}</span>
                      {place.wheelchairBoarding === 1 && (
                        <Accessibility className="h-3 w-3 shrink-0 text-emerald-400" aria-label="Accessible PMR" />
                      )}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
