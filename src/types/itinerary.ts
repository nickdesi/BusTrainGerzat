export type ItinerarySearchMode = 'departure' | 'arrival';

export type PlaceSuggestionType = 'stop' | 'address' | 'position';

export interface PlaceSuggestion {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lon: number;
  type: PlaceSuggestionType;
  stopId?: string;
  wheelchairBoarding?: number;
}

export interface ItineraryAlert {
  id: string;
  type: string;
  title: string;
  summary: string;
  affectedRoutes: string[];
  disruptionLevel: string;
  startDatetime?: string;
  endDatetime?: string;
}

export type LatLonTuple = [number, number];

export interface ItineraryWalkStep {
  type: 'walk';
  label: string;
  distanceM: number;
  durationS: number;
  coordinates: LatLonTuple[];
}

export type ItineraryRealtimeStatus = 'scheduled' | 'on_time' | 'delayed' | 'early' | 'cancelled';

export interface ItineraryTransportStep {
  type: 'transport';
  lineName: string;
  lineShortName: string;
  lineDirection: string;
  lineColorHex: string;
  lineTextColorHex: string;
  routeType: number; // 0 = tram, 3 = bus
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  departureStopName: string;
  arrivalStopName: string;
  departureStopCoords: LatLonTuple | null;
  arrivalStopCoords: LatLonTuple | null;
  coordinates: LatLonTuple[];
  isWheelchairAccessible: boolean;
  isRealtime?: boolean;
  delaySeconds?: number;
  isCancelled?: boolean;
  realtimeDepartureTime?: string;
  realtimeArrivalTime?: string;
}

export type ItineraryStep = ItineraryWalkStep | ItineraryTransportStep;

export interface ItineraryLineSummary {
  shortName: string;
  colorHex: string;
  textColorHex: string;
  routeType: number;
}

export interface ItineraryOption {
  id: string;
  duration: string;
  durationSeconds: number;
  walkDistanceM: number;
  walkTimeS: number;
  departurePlaceName: string;
  arrivalPlaceName: string;
  departureTime: string;
  arrivalTime: string;
  departureCoords: LatLonTuple | null;
  arrivalCoords: LatLonTuple | null;
  transferCount: number;
  lines: ItineraryLineSummary[];
  steps: ItineraryStep[];
  alerts: ItineraryAlert[];
  isWheelchairAccessible: boolean;
  hasRealtimeData?: boolean;
  realtimeStatus?: ItineraryRealtimeStatus;
  primaryDelayMinutes?: number;
  realtimeDepartureTime?: string;
  realtimeArrivalTime?: string;
}

export interface TerSuggestionDeparture {
  tripId: string;
  time: string;
  headsign: string;
  delayMinutes: number;
  isRealtime: boolean;
}

export interface TerSuggestion {
  direction: 'gerzat-to-clermont' | 'clermont-to-gerzat';
  estimatedMinutes: number;
  title: string;
  description: string;
  departures: TerSuggestionDeparture[];
  href: string;
}

export interface ItinerarySearchParams {
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  mode: ItinerarySearchMode;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  pmrOnly: boolean;
  directOnly: boolean;
}

export interface ItineraryResponse {
  itineraries: ItineraryOption[];
  totalBeforeFilter: number;
  appliedFilters: {
    mode: ItinerarySearchMode;
    date: string;
    time: string;
    pmrOnly: boolean;
    directOnly: boolean;
  };
  generatedAt: number;
  source: 't2c-siv';
  hasRealtimeData: boolean;
  pmrNote: string | null;
  terSuggestion: TerSuggestion | null;
}

export interface PlacesResponse {
  places: PlaceSuggestion[];
  query: string;
}

export interface ReversePlaceResponse {
  place: PlaceSuggestion;
}
