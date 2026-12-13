'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Activity, AlertTriangle, Bus, ExternalLink, RefreshCw, Sparkles, Star, Train, WifiOff } from 'lucide-react';
import ClockWidget from '@/components/ClockWidget';
import { DataFreshnessWarning } from '@/components/DataFreshnessWarning';
import { RealtimeStatusWarning } from '@/components/RealtimeStatusWarning';
import DeparturesBoard from '@/components/DeparturesBoard';
import DeparturesList from '@/components/DeparturesList';
import RelativeTime from '@/components/RelativeTime';
import SearchWidget from '@/components/SearchWidget';
import { useDelayNotifications } from '@/hooks/useDelayNotifications';
import { useDepartures } from '@/hooks/useDepartures';
import { useFavorites } from '@/hooks/useFavorites';
import NextDepartureHero from '@/components/NextDepartureHero';
import { usePredictiveDelay } from '@/hooks/usePredictiveDelay';
import { APP_VERSION } from '@/lib/app-version';
import { TransportFilter } from '@/types';

export interface TransitBoardPageTheme {
    main: string;
    skipFocus: string;
    topLine: string;
    headerBorder: string;
    headerGlow: string;
    badge: string;
    title: string;
    logoShadow: string;
    subtitle: string;
    activityIcon: string;
    fetchingPing: string;
    fetchingDot: string;
    allFilterActive: string;
    refreshButton: string;
    boardBorder: string;
    boardHeader: string;
    boardTitle: string;
    boardPulseDot: string;
    boardFilterBadge: string;
}

interface TransitBoardPageProps {
    boardType: 'departures' | 'arrivals';
    title: string;
    badgeLabel: string;
    skipHref: string;
    skipLabel: string;
    boardTitle: string;
    primaryStatLabel: string;
    theme: TransitBoardPageTheme;
    enableSmartAlert?: boolean;
    showTicker?: boolean;
}

export default function TransitBoardPage({
    boardType,
    title,
    badgeLabel,
    skipHref,
    skipLabel,
    boardTitle,
    primaryStatLabel,
    theme,
    enableSmartAlert = false,
    showTicker = false,
}: TransitBoardPageProps) {
    const { departures, arrivals, isLoading, isFetching, error, busError, trainError, trainStale, lastUpdated, refetch } = useDepartures();
    const [filter, setFilter] = useState<TransportFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [directionFilter, setDirectionFilter] = useState<'all' | 'clermont' | 'gerzat'>('all');
    const { favorites, toggleFavorite } = useFavorites();
    const { getPrediction } = usePredictiveDelay();

    const entries = boardType === 'arrivals' ? arrivals : departures;
    // ⚡ Bolt: Cache favorites Set to prevent O(N) recreations and O(N*M) lookups
    const favoriteIdsSet = useMemo(() => {
        const set = new Set<string>();
        for (const f of favorites) {
            set.add(f.id);
        }
        return set;
    }, [favorites]);

    const handleToggleFavorite = useCallback((id: string, line: string, dest: string, type: 'BUS' | 'TER') => {
        toggleFavorite({ id, line, destination: dest, type });
    }, [toggleFavorite]);

    useDelayNotifications(departures, arrivals, favoriteIdsSet);

    const filteredEntries = useMemo(() => {
        if (filter === 'all' && !searchQuery && directionFilter === 'all') return entries;

        const q = searchQuery ? searchQuery.toLowerCase() : '';
        const result = [];

        // ⚡ Bolt: Replaced entries.filter() with a single-pass for...of loop
        // to avoid unnecessary intermediate array allocations inside this frequently called useMemo block.
        for (const entry of entries) {
            if (filter === 'bus' && entry.type !== 'BUS') continue;
            if (filter === 'train' && entry.type !== 'TER') continue;

            const loc = (boardType === 'arrivals' ? entry.provenance : entry.destination)?.toLowerCase() || '';
            if (directionFilter === 'clermont') {
                const isClermont = loc.includes('aubière') || loc.includes('clermont') || loc.includes('romagnat') || loc.includes('issoire') || loc.includes('vic');
                if (!isClermont) continue;
            } else if (directionFilter === 'gerzat') {
                const isGerzat = loc.includes('gerzat') || loc.includes('patural') || loc.includes('gannat') || loc.includes('riom') || loc.includes('saint-germain');
                if (!isGerzat) continue;
            }

            if (q) {
                const location = boardType === 'arrivals'
                    ? entry.provenance ?? ''
                    : entry.destination;

                if (!entry.line.toLowerCase().includes(q) && !location.toLowerCase().includes(q)) {
                    continue;
                }
            }

            result.push(entry);
        }

        return result;
    }, [boardType, entries, filter, searchQuery, directionFilter]);

    const stats = useMemo(() => {
        let realtimeCount = 0;
        let favoritesCount = 0;

        for (const entry of filteredEntries) {
            if (entry.isRealtime) realtimeCount++;
            if (favoriteIdsSet.has(entry.id)) favoritesCount++;
        }

        return {
            total: filteredEntries.length,
            realtime: realtimeCount,
            favorites: favoritesCount,
        };
    }, [favoriteIdsSet, filteredEntries]);

    const smartAlert = useMemo(() => {
        if (!enableSmartAlert || favoriteIdsSet.size === 0) return null;

        for (const departure of departures) {
            if (!favoriteIdsSet.has(departure.id)) continue;

            const dTime = new Date(departure.departureTime * 1000);
            const prediction = getPrediction(departure.line, dTime.getHours(), dTime.getDay());

            if (prediction.probability === 'HIGH') {
                return {
                    line: departure.line,
                    destination: departure.destination,
                    delay: prediction.estimatedDelay,
                    reason: prediction.reason,
                };
            }
        }

        return null;
    }, [departures, enableSmartAlert, favoriteIdsSet, getPrediction]);

    return (
        <main id="main-content" className={theme.main}>
            <a href={skipHref} className={theme.skipFocus}>{skipLabel}</a>
            <div className="relative max-w-7xl mx-auto px-4 py-5 md:py-8">
                <div className={theme.topLine} aria-hidden="true" />

                {error && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/50 rounded-lg flex items-center gap-3">
                        <WifiOff className="w-5 h-5 text-red-400 flex-shrink-0" />
                        <div className="flex-1">
                            <p className="text-red-400 font-medium">Connexion impossible</p>
                            <p className="text-red-400/70 text-sm">Les données affichées peuvent être obsolètes.</p>
                        </div>
                        <button onClick={() => refetch()} className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 rounded text-red-400 text-sm transition-colors">
                            Réessayer
                        </button>
                    </div>
                )}

                {!error && trainError && filter !== 'bus' && (
                    <div className="mb-6 p-3.5 bg-amber-500/10 border border-amber-500/40 rounded-lg flex items-center gap-3 text-sm text-amber-300">
                        <WifiOff className="w-4 h-4 text-amber-400 flex-shrink-0" />
                        <span className="flex-1">
                            {trainError.message === 'REALTIME_UNAVAILABLE'
                                ? 'Temps réel TER indisponible : horaires théoriques SNCF affichés.'
                                : trainStale
                                    ? 'Horaires TER figés : la SNCF ne répond plus, dernières données connues affichées.'
                                    : 'Horaires TER temporairement indisponibles. Les horaires et le direct des bus restent actifs.'}
                        </span>
                    </div>
                )}

                {!error && busError && filter !== 'train' && (
                    <div className="mb-6 p-3.5 bg-amber-500/10 border border-amber-500/40 rounded-lg flex items-center gap-3 text-sm text-amber-300">
                        <WifiOff className="w-4 h-4 text-amber-400 flex-shrink-0" />
                        <span className="flex-1">Horaires Bus temporairement indisponibles. Les horaires et le direct des TER restent actifs.</span>
                    </div>
                )}

                <DataFreshnessWarning />
                <RealtimeStatusWarning />

                <header className={theme.headerBorder}>
                    <div className={theme.headerGlow} aria-hidden="true" />
                    <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="text-center lg:text-left">
                            <div className={theme.badge}>
                                <Sparkles className="h-2.5 w-2.5 md:h-3 md:w-3" aria-hidden="true" />
                                {badgeLabel}
                            </div>
                            <h1 className={theme.title}>
                                <Image src="/icon-512.png" alt="Logo Gerzat Live" width={32} height={32} priority className={theme.logoShadow} />
                                {title}
                            </h1>
                            <p className={theme.subtitle}>Gare SNCF • Bus Champfleuri / Patural (Express)</p>
                        </div>
                        <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[260px] lg:items-end">
                            <ClockWidget />
                            <SearchWidget
                                onSearch={setSearchQuery}
                                placeholder={boardType === 'arrivals' ? 'Rechercher ligne, provenance...' : 'Rechercher ligne, destination...'}
                                ariaLabel={boardType === 'arrivals' ? 'Rechercher une ligne ou une provenance' : 'Rechercher une ligne ou une destination'}
                            />
                        </div>
                    </div>

                    <div className="mt-3 hidden sm:grid grid-cols-3 gap-1.5 md:gap-2">
                        <div className="hover-lift flex items-center justify-between rounded-xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.015] px-2 py-1.5 shadow-[var(--elev-2)] md:px-3 md:py-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-gray-400 md:text-[10px]"><Activity className={theme.activityIcon} /> {primaryStatLabel}</div>
                            <p className="text-lg font-black leading-none tabular-nums text-white md:text-2xl">{stats.total}</p>
                        </div>
                        <div className="hover-lift flex items-center justify-between rounded-xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.015] px-2 py-1.5 shadow-[var(--elev-2)] md:px-3 md:py-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-gray-400 md:text-[10px]"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400/70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" /></span> Live</div>
                            <p className="text-lg font-black leading-none tabular-nums text-white md:text-2xl">{stats.realtime}</p>
                        </div>
                        <div className="hover-lift flex items-center justify-between rounded-xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.015] px-2 py-1.5 shadow-[var(--elev-2)] md:px-3 md:py-2.5">
                            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-gray-400 md:text-[10px]"><Star className="h-3 w-3 fill-yellow-300 text-yellow-300" /> Favoris</div>
                            <p className="text-lg font-black leading-none tabular-nums text-white md:text-2xl">{stats.favorites}</p>
                        </div>
                    </div>

                    {smartAlert && (
                        <div className="mt-6 p-4 rounded-xl bg-amber-900/30 border border-amber-500/40 shadow-[var(--elev-2)] flex items-start gap-4 animate-in fade-in slide-in-from-top-2 duration-500">
                            <div className="p-2 bg-amber-900/50 rounded-full shrink-0">
                                <AlertTriangle className="w-6 h-6 text-amber-400" />
                            </div>
                            <div>
                                <h3 className="text-amber-100 font-bold flex items-center gap-2">
                                    Perturbation probable sur vos favoris
                                    <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 border border-amber-500/30 uppercase">Prévision</span>
                                </h3>
                                <p className="text-amber-200/80 text-sm mt-1">
                                    Ligne <span className="font-bold text-white">{smartAlert.line}</span> vers {smartAlert.destination} : Risque de <span className="font-bold text-white">+{smartAlert.delay} min</span> ({smartAlert.reason})
                                </p>
                            </div>
                        </div>
                    )}

                    <div className="mt-3 flex flex-col sm:flex-row justify-between items-center gap-2 rounded-xl border border-white/10 bg-black/35 p-2 shadow-inner shadow-black/30 md:mt-4">
                        <div className="flex items-center gap-2 text-sm text-gray-400 min-w-[180px]" role="status" aria-live="polite">
                            <div className="flex h-2 w-2 relative">
                                <span className={`absolute inline-flex h-2 w-2 rounded-full opacity-75 ${isFetching ? theme.fetchingPing : 'bg-green-400'}`} />
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${isFetching ? theme.fetchingDot : 'bg-green-500'}`} />
                            </div>
                            <span className="font-medium whitespace-nowrap">MAJ : <RelativeTime timestamp={lastUpdated} /></span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex rounded-xl overflow-hidden border border-white/10 bg-black/40 p-0.5 gap-0.5">
                                <button onClick={() => setFilter('all')} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all duration-200 ${filter === 'all' ? `${theme.allFilterActive} shadow-[var(--elev-2)]` : 'text-gray-400 hover:bg-white/5 hover:text-white'}`} aria-pressed={filter === 'all'}>TOUS</button>
                                <button onClick={() => setFilter('bus')} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1 transition-all duration-200 ${filter === 'bus' ? 'bg-yellow-500 text-black shadow-[var(--elev-2)]' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`} aria-pressed={filter === 'bus'}><Bus className="w-3 h-3" /> BUS</button>
                                <button onClick={() => setFilter('train')} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1 transition-all duration-200 ${filter === 'train' ? 'bg-blue-600 text-white shadow-[var(--elev-2)]' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`} aria-pressed={filter === 'train'}><Train className="w-3 h-3" /> TER</button>
                            </div>

                            <div className="flex rounded-xl overflow-hidden border border-white/10 bg-black/40 p-0.5 gap-0.5 text-xs">
                                <button onClick={() => setDirectionFilter('all')} aria-pressed={directionFilter === 'all'} className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition-all ${directionFilter === 'all' ? 'bg-white/20 text-white' : 'text-gray-400 hover:text-white'}`}>Toutes dir.</button>
                                <button onClick={() => setDirectionFilter('clermont')} aria-pressed={directionFilter === 'clermont'} className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition-all ${directionFilter === 'clermont' ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/30' : 'text-gray-400 hover:text-white'}`}>→ Clermont/Aubière</button>
                                <button onClick={() => setDirectionFilter('gerzat')} aria-pressed={directionFilter === 'gerzat'} className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition-all ${directionFilter === 'gerzat' ? 'bg-yellow-500/25 text-yellow-300 border border-yellow-500/30' : 'text-gray-400 hover:text-white'}`}>→ Gerzat</button>
                            </div>
                        </div>

                        <button onClick={refetch} disabled={isFetching} aria-label="Actualiser les données" className={`flex cursor-pointer items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all duration-200 ${theme.refreshButton} ${isFetching ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.03] active:scale-95 shadow-[var(--elev-2)]'}`}>
                            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
                            <span>{isFetching ? 'ACTUALISATION...' : 'ACTUALISER'}</span>
                        </button>
                    </div>
                </header>

                <NextDepartureHero
                    entry={filteredEntries.find(e => !e.isCancelled) ?? filteredEntries[0] ?? null}
                    boardType={boardType}
                />

                <div id={skipHref.slice(1)} className={theme.boardBorder}>
                    <div className={theme.boardHeader}>
                        <h2 className={theme.boardTitle}>
                            <div className={theme.boardPulseDot} aria-hidden="true" />
                            {boardTitle}
                            {filter !== 'all' && <span className={theme.boardFilterBadge}>{filter === 'bus' ? 'Bus uniquement' : 'TER uniquement'}</span>}
                        </h2>
                    </div>
                    <DeparturesBoard departures={filteredEntries} loading={isLoading} boardType={boardType} favorites={favoriteIdsSet} onToggleFavorite={handleToggleFavorite} />
                    <DeparturesList departures={filteredEntries} loading={isLoading} boardType={boardType} favorites={favoriteIdsSet} onToggleFavorite={handleToggleFavorite} />
                </div>

                {showTicker && (
                    <div className="mt-8 overflow-hidden rounded-2xl border border-blue-500/20 bg-blue-500/10 py-3 shadow-lg shadow-black/20 group" role="marquee" aria-label="Informations défilantes">
                        <div className="animate-marquee group-hover:pause whitespace-nowrap text-blue-400 font-mono text-lg font-bold tracking-widest uppercase flex items-center gap-12">
                            <span>Bienvenue en Gare de Gerzat</span>
                            <span aria-hidden="true">•</span>
                            <span>Retrouvez vos proches sur le quai</span>
                            <span aria-hidden="true">•</span>
                            <span>Stationnement minute disponible</span>
                            <span aria-hidden="true">•</span>
                            <span>T2C & SNCF vous souhaitent une agréable journée</span>
                        </div>
                    </div>
                )}

                <div className="w-full text-center py-4 mt-8 opacity-40 hover:opacity-100 transition-opacity duration-300">
                    <div className="flex flex-col items-center gap-2">
                        <Link href="https://github.com/nickdesi/BusTrainGerzat" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 transition-colors border border-white/5 hover:border-white/20 group">
                            <ExternalLink className="w-4 h-4 text-white/50 group-hover:text-white transition-colors" />
                            <span className="text-xs font-medium text-white/50 group-hover:text-white transition-colors">Code source sur GitHub</span>
                        </Link>
                        <p className="text-[10px] font-mono text-white/30 tracking-widest uppercase mt-2">Gerzat Live v{APP_VERSION} • 2026</p>
                    </div>
                </div>
            </div>
        </main>
    );
}
