'use client';

import { useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { latLngBounds, type LatLngExpression } from 'leaflet';
import type { ItineraryOption, LatLonTuple } from '@/types/itinerary';

const DEFAULT_CENTER: LatLonTuple = [45.805, 3.11];
const DARK_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

function FitBoundsController({ points }: { points: LatLonTuple[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      if (points.length === 1) {
        map.setView(points[0], 14, { animate: false });
      } else {
        const bounds = latLngBounds(points.map(([lat, lon]) => [lat, lon] as LatLngExpression));
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15, animate: false });
        }
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [map, points]);

  return null;
}

interface ItineraryMapProps {
  itinerary: ItineraryOption;
}

export default function ItineraryMap({ itinerary }: ItineraryMapProps) {
  const allPoints = useMemo(() => {
    const pts: LatLonTuple[] = [];
    if (itinerary.departureCoords) pts.push(itinerary.departureCoords);
    for (const step of itinerary.steps) {
      for (const coord of step.coordinates) {
        pts.push(coord);
      }
      if (step.type === 'transport') {
        if (step.departureStopCoords) pts.push(step.departureStopCoords);
        if (step.arrivalStopCoords) pts.push(step.arrivalStopCoords);
      }
    }
    if (itinerary.arrivalCoords) pts.push(itinerary.arrivalCoords);
    return pts;
  }, [itinerary]);

  if (allPoints.length === 0) {
    return null;
  }

  return (
    <div className="relative h-60 w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 sm:h-72">
      <MapContainer
        center={allPoints[0] ?? DEFAULT_CENTER}
        zoom={13}
        className="transit-map map-dark h-full w-full"
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
        preferCanvas
      >
        <FitBoundsController points={allPoints} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
          url={DARK_TILE_URL}
          className="map-tiles-dark"
          maxZoom={19}
        />

        {itinerary.steps.map((step, idx) => {
          if (step.coordinates.length < 2) return null;
          if (step.type === 'walk') {
            return (
              <Polyline
                key={`walk-${idx}`}
                positions={step.coordinates as LatLngExpression[]}
                pathOptions={{
                  color: '#94a3b8',
                  weight: 4,
                  opacity: 0.85,
                  dashArray: '6, 8',
                }}
              />
            );
          }

          return (
            <Polyline
              key={`transport-${idx}-${step.lineShortName}`}
              positions={step.coordinates as LatLngExpression[]}
              pathOptions={{
                color: step.lineColorHex,
                weight: 5,
                opacity: 0.95,
              }}
            />
          );
        })}

        {itinerary.steps.map((step, idx) => {
          if (step.type !== 'transport') return null;
          return (
            <span key={`stops-${idx}`}>
              {step.departureStopCoords && (
                <CircleMarker
                  center={step.departureStopCoords}
                  radius={5}
                  pathOptions={{
                    color: '#09090b',
                    weight: 2,
                    fillColor: step.lineColorHex,
                    fillOpacity: 1,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]}>
                    {step.departureStopName} ({step.departureTime})
                  </Tooltip>
                </CircleMarker>
              )}
              {step.arrivalStopCoords && (
                <CircleMarker
                  center={step.arrivalStopCoords}
                  radius={5}
                  pathOptions={{
                    color: '#09090b',
                    weight: 2,
                    fillColor: step.lineColorHex,
                    fillOpacity: 1,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]}>
                    {step.arrivalStopName} ({step.arrivalTime})
                  </Tooltip>
                </CircleMarker>
              )}
            </span>
          );
        })}

        {itinerary.departureCoords && (
          <CircleMarker
            center={itinerary.departureCoords}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              weight: 2.5,
              fillColor: '#38bdf8',
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]}>
              Départ : {itinerary.departurePlaceName}
            </Tooltip>
          </CircleMarker>
        )}

        {itinerary.arrivalCoords && (
          <CircleMarker
            center={itinerary.arrivalCoords}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              weight: 2.5,
              fillColor: '#10b981',
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]}>
              Arrivée : {itinerary.arrivalPlaceName}
            </Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
