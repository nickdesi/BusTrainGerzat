'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLineE1Data, Stop } from '@/hooks/useLineE1Data';
import { useVehiclePositions, VehiclePosition } from '@/hooks/useVehiclePositions';
import { AlertCircle, Crosshair, LocateFixed, Maximize2 } from 'lucide-react';
import StopMarker from './StopMarker';
import BusMarker from './BusMarker';
import MapLegend from './map/MapLegend';
import MapStatus from './map/MapStatus';
import MapEmptyState from './map/MapEmptyState';
import BusMapSkeleton from './BusMapSkeleton';
import type { MapPanTarget } from './map/LeafletMapClient';

const LeafletMapClient = dynamic(() => import('./map/LeafletMapClient'), {
    ssr: false,
    loading: () => <BusMapSkeleton />,
});

const MAIN_TERMINI = new Set([
    'GERZAT Champfleuri',
    "ROMAGNAT La Gazelle",
    "AUBIÈRE Pl. des Ramacles"
]);

// Calculate distance between two coordinates in meters (Haversine formula)
const getDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// Center of the Line E1 route (approximately)
const MAP_CENTER: [number, number] = [45.78, 3.10]; // Centered between Gerzat and Romagnat
const MAP_ZOOM = 12;

// Stable empty array reference to prevent unnecessary re-renders when data is missing
const EMPTY_VEHICLES_ARRAY: VehiclePosition[] = [];
const EMPTY_STOPS_ARRAY: Stop[] = [];

interface BusMapProps {
    showStops?: boolean;
    focusedTarget?: MapPanTarget | null;
}

export default function BusMap({ showStops = true, focusedTarget = null }: BusMapProps) {
    const { data: lineData, isLoading: lineLoading, error: lineError } = useLineE1Data();
    const { data: vehicleData, isLoading: vehiclesLoading, isFetching } = useVehiclePositions();
    const [currentZoom, setCurrentZoom] = useState(MAP_ZOOM);
    const [localPanTarget, setLocalPanTarget] = useState<MapPanTarget | null>(null);
    const [locating, setLocating] = useState(false);

    const panTarget = useMemo(() => {
        if (!focusedTarget) return localPanTarget;
        if (!localPanTarget) return focusedTarget;
        return focusedTarget.seq >= localPanTarget.seq ? focusedTarget : localPanTarget;
    }, [focusedTarget, localPanTarget]);

    const handleCenterGerzat = () => {
        setLocalPanTarget({ coords: [45.8335, 3.1432], zoom: 14, seq: Date.now() });
    };

    const handleCenterOverview = () => {
        setLocalPanTarget({ coords: MAP_CENTER, zoom: MAP_ZOOM, seq: Date.now() });
    };

    const handleLocateMe = () => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) return;
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setLocating(false);
                setLocalPanTarget({
                    coords: [pos.coords.latitude, pos.coords.longitude],
                    zoom: 15,
                    seq: Date.now(),
                });
            },
            () => {
                setLocating(false);
            },
            { enableHighAccuracy: false, timeout: 5000, maximumAge: 60_000 }
        );
    };
    const [isDarkMode, setIsDarkMode] = useState(true); // Default to Dark Mode
    const [isLegendOpen, setIsLegendOpen] = useState(false); // Mobile legend toggle
    const [routeDirection, setRouteDirection] = useState<'all' | '0' | '1'>('all');

    // Identify terminus stops (only main termini)
    const terminusStopIds = useMemo(() => {
        if (!lineData) return new Set<string>();
        const ids = new Set<string>();

        for (const stop of lineData.stops) {
            if (MAIN_TERMINI.has(stop.stopName)) {
                ids.add(stop.stopId);
            }
        }

        return ids;
    }, [lineData]);

    // Deduplicate stops only if they have same name AND are very close (< 5m)
    // Keep both stops if they're on opposite sides of the road (> 5m apart)
    const uniqueStops = useMemo(() => {
        if (!lineData) return [];
        const result: Stop[] = [];
        const seenByName = new Map<string, Stop[]>();

        // ⚡ Bolt: Combined grouping and deduplication into a single-pass loop.
        // This avoids creating intermediate arrays for grouping and eliminates the need
        // for a second loop over Map values and the closure overhead of .some().
        for (const stop of lineData.stops) {
            const existingStops = seenByName.get(stop.stopName);
            if (existingStops) {
                let isDuplicate = false;
                for (const existing of existingStops) {
                    if (getDistanceMeters(existing.lat, existing.lon, stop.lat, stop.lon) < 5) {
                        isDuplicate = true;
                        break;
                    }
                }

                if (!isDuplicate) {
                    existingStops.push(stop);
                    result.push(stop);
                }
            } else {
                seenByName.set(stop.stopName, [stop]);
                result.push(stop);
            }
        }

        return result;
    }, [lineData]);

    const visibleStops = useMemo(() => {
        if (!showStops) return EMPTY_STOPS_ARRAY;
        if (currentZoom >= 14) return uniqueStops;

        const filteredStops: Stop[] = [];
        for (const stop of uniqueStops) {
            if (terminusStopIds.has(stop.stopId)) {
                filteredStops.push(stop);
            }
        }
        return filteredStops;
    }, [currentZoom, showStops, terminusStopIds, uniqueStops]);

    // Vehicle markers with collision detection
    const vehicleMarkers = useMemo(() => {
        const vehicles = vehicleData?.vehicles || EMPTY_VEHICLES_ARRAY;
        const selectedVehicles: VehiclePosition[] = [];

        for (const vehicle of vehicles) {
            if (routeDirection === 'all' || String(vehicle.direction) === routeDirection) {
                selectedVehicles.push(vehicle);
            }
        }

        selectedVehicles.sort((a, b) => a.lat - b.lat || a.lon - b.lon);
        const positions = new Map<string, number>();

        return selectedVehicles.map((vehicle: VehiclePosition) => {
            const key = `${vehicle.lat}-${vehicle.lon}`;
            const count = positions.get(key) || 0;
            positions.set(key, count + 1);

            if (count === 0) {
                return <BusMarker key={vehicle.tripId} vehicle={vehicle} />;
            }

            // Circular offset pattern (0°, 90°, 180°, 270°) for even distribution when vehicles overlap
            const angle = (count * 90) * Math.PI / 180;
            const offset = 0.00012; // ~13m offset
            const displayVehicle: VehiclePosition = {
                ...vehicle,
                lat: vehicle.lat + offset * Math.cos(angle),
                lon: vehicle.lon + offset * Math.sin(angle),
            };

            return <BusMarker key={vehicle.tripId} vehicle={displayVehicle} />;
        });
    }, [routeDirection, vehicleData?.vehicles]);

    const routeColor = lineData?.route?.routeColor ? `#${lineData.route.routeColor}` : '#fdc300';
    const direction0Shape = lineData?.shapes['0'] as [number, number][] | undefined;
    const direction1Shape = lineData?.shapes['1'] as [number, number][] | undefined;
    const visiblePrimaryShape = routeDirection === '1' ? direction1Shape : direction0Shape;
    const visibleSecondaryShape = routeDirection === 'all' ? direction1Shape : undefined;
    const visibleBranchShapes = routeDirection === 'all' ? lineData?.shapes.branches : undefined;
    const tileUrl = isDarkMode
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    if (lineLoading) {
        return <BusMapSkeleton />;
    }

    if (lineError) {
        return (
            <div className="flex items-center justify-center h-full bg-gray-900">
                <div className="text-center text-red-400">
                    <AlertCircle className="w-12 h-12 mx-auto mb-4" />
                    <p>Erreur lors du chargement des données</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative h-full min-h-[min(72dvh,720px)] w-full overflow-hidden rounded-[1.25rem] border border-white/10 bg-slate-950 shadow-[0_16px_45px_rgba(0,0,0,0.34)] ring-1 ring-white/5 md:min-h-[420px] md:rounded-[2rem] md:shadow-[0_28px_90px_rgba(0,0,0,0.45)] ${isDarkMode ? 'map-dark' : 'map-light'}`}>
            <div className="pointer-events-none absolute inset-x-0 top-0 z-[calc(var(--z-ui-base)+1)] h-16 bg-gradient-to-b from-slate-950/60 to-transparent md:h-20" />
            <div className="pointer-events-none absolute left-4 top-20 z-[calc(var(--z-modal)+1)] hidden rounded-full border border-white/10 bg-slate-950/70 px-3 py-1.5 shadow-lg shadow-black/30 backdrop-blur-xl md:block">
                <span className="font-display text-[10px] font-black uppercase tracking-[0.28em] text-white/80">Carte temps réel</span>
            </div>

            <LeafletMapClient
                center={MAP_CENTER}
                panTarget={panTarget}
                zoom={MAP_ZOOM}
                tileUrl={tileUrl}
                routeColor={routeColor}
                isDarkMode={isDarkMode}
                primaryShape={visiblePrimaryShape}
                secondaryShape={visibleSecondaryShape}
                branchShapes={visibleBranchShapes}
                onZoomChange={setCurrentZoom}
            >
                {/* Stop markers - Only show standard stops when zoomed in */}
                {visibleStops.map((stop) => {
                    const isTerminus = terminusStopIds.has(stop.stopId);

                    return (
                        <StopMarker
                            key={stop.stopId}
                            stop={stop}
                            isTerminus={isTerminus}
                            routeColor={routeColor}
                        />
                    );
                })}

                {/* Vehicle markers with collision detection */}
                {vehicleMarkers}
            </LeafletMapClient>

            {/* Quick Center Floating Controls */}
            <div className="absolute left-3 bottom-8 md:bottom-6 z-[calc(var(--z-modal)+1)] flex items-center gap-1.5">
                <button
                    onClick={handleCenterGerzat}
                    className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/85 px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300 shadow-xl shadow-black/40 backdrop-blur-xl transition-all hover:scale-105 hover:bg-slate-900 active:scale-95 cursor-pointer"
                    aria-label="Recentrer sur Gerzat Champfleuri"
                >
                    <Crosshair className="h-4 w-4 text-emerald-400" />
                    <span className="hidden sm:inline">Gerzat</span>
                    <span className="sm:hidden">Gerzat</span>
                </button>
                <button
                    onClick={handleCenterOverview}
                    className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-slate-950/85 px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-200 shadow-xl shadow-black/40 backdrop-blur-xl transition-all hover:scale-105 hover:bg-slate-900 active:scale-95 cursor-pointer"
                    aria-label="Vue globale de la ligne E1"
                    title="Vue globale de la ligne E1"
                >
                    <Maximize2 className="h-4 w-4 text-gray-300" />
                    <span className="hidden sm:inline">Ligne</span>
                </button>
                <button
                    onClick={handleLocateMe}
                    disabled={locating}
                    className="flex items-center justify-center rounded-2xl border border-white/10 bg-slate-950/85 p-2.5 text-sky-300 shadow-xl shadow-black/40 backdrop-blur-xl transition-all hover:scale-105 hover:bg-slate-900 active:scale-95 cursor-pointer disabled:opacity-50"
                    aria-label="Centrer sur ma position"
                    title="Ma position"
                >
                    <LocateFixed className={`h-4 w-4 ${locating ? 'animate-pulse' : ''}`} />
                </button>
            </div>

            {/* Legend - HUD Style - Responsive */}
            <MapLegend
                lineData={lineData}
                isDarkMode={isDarkMode}
                setIsDarkMode={setIsDarkMode}
                isLegendOpen={isLegendOpen}
                setIsLegendOpen={setIsLegendOpen}
                routeDirection={routeDirection}
                setRouteDirection={setRouteDirection}
            />

            {/* Empty state overlay */}
            <MapEmptyState
                isLoading={vehiclesLoading}
                vehicleCount={vehicleData?.count}
            />

            {/* Status indicator - HUD Style */}
            <MapStatus
                isLoading={vehiclesLoading}
                vehicleCount={vehicleMarkers.length}
                isFetching={isFetching}
                hasRealtime={vehicleData?.hasRealtime ?? false}
            />

        </div>
    );
}
