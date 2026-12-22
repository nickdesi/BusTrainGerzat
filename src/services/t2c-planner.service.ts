import { fetchWithRetry } from '@/lib/api-client';
import { fetchAllTripUpdatesWithStatus, type RTTripUpdate } from '@/lib/gtfs-rt';
import { apiLogger } from '@/lib/logger';
import { getTrainData } from '@/services/train.service';
import { parseParisTime } from '@/utils/date';
import type {
  ItineraryAlert,
  ItineraryLineSummary,
  ItineraryOption,
  ItineraryRealtimeStatus,
  ItineraryResponse,
  ItinerarySearchParams,
  ItineraryStep,
  ItineraryTransportStep,
  ItineraryWalkStep,
  LatLonTuple,
  PlaceSuggestion,
  TerSuggestion,
  TerSuggestionDeparture,
} from '@/types/itinerary';

const T2C_SIV_BASE = 'https://api.t2c.fr/siv';
const BAN_API_BASE = 'https://api-adresse.data.gouv.fr';

// Geographic focus: Clermont Auvergne Métropole / Puy-de-Dôme
const CLERMONT_CENTER_LAT = 45.7772;
const CLERMONT_CENTER_LON = 3.087;
const SERVICE_BOUNDS = {
  minLat: 45.55,
  maxLat: 46.05,
  minLon: 2.75,
  maxLon: 3.45,
};

const GERZAT_STATION_COORDS: LatLonTuple = [45.833705, 3.143445];
const CLERMONT_STATION_COORDS: LatLonTuple = [45.7789, 3.1008];

const STOPS_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6h
const ALERTS_CACHE_TTL_MS = 5 * 60 * 1000; // 5m

const T2C_FETCH_CONFIG = {
  baseRetries: 1,
  baseDelay: 300,
  maxDelay: 1_000,
  timeout: 6_000,
};

const BAN_FETCH_CONFIG = {
  baseRetries: 0,
  baseDelay: 200,
  maxDelay: 500,
  timeout: 3_500,
};

const REQUEST_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'GerzatLive/4.2',
};

const MAX_T2C_MATCHES = '10';

const PMR_TRANSPARENCY_NOTE =
  'Accessibilité PMR vérifiée sur les arrêts T2C et trajets triés par moindre marche et moins de correspondances (l’API T2C ne fournit pas encore de filtre PMR côté serveur).';

const PARIS_TIME_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  hour: '2-digit',
  minute: '2-digit',
});

const PARIS_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Known parent_station -> GTFS child stop_id prefix mismatches verified against gtfs_data/stops.txt
const STOP_ID_PREFIX_ALIASES = new Map<string, readonly string[]>([
  ['PMAI', ['PMAI', 'PRMA']],
  ['PONN', ['PONN', 'PONA']],
  ['EUVG', ['EUVG', 'TECH']],
]);

const RT_MATCH_TOLERANCE_SECONDS = 180;
const RT_MIN_SHIFT_SECONDS = 60;
const RT_MIN_CLAMP_SECONDS = -1800;
const RT_MAX_CLAMP_SECONDS = 7200;

// --- Raw API types ---

interface RawT2CStop {
  stop_id?: string;
  stop_name?: string;
  stop_lat?: string | number;
  stop_lon?: string | number;
  stop_wheelchair_boarding?: number;
}

interface RawT2CAlert {
  id?: string | number;
  type?: string;
  title?: string;
  text?: string;
  affected_routes?: unknown[];
  disruption_level?: string;
  start_datetime?: string;
  end_datetime?: string;
}

interface RawT2CCoord {
  lat?: number | null;
  lon?: number | null;
}

interface RawT2CStep {
  type?: string;
  departure_stop_name?: string;
  arrival_stop_name?: string;
  departure_time?: string;
  arrival_time?: string;
  line_name?: string;
  line_short_name?: string;
  line_direction?: string;
  line_color?: string;
  route_type?: number;
  walk_distance_m?: number;
  walk_time_s?: number;
  coordinates?: RawT2CCoord[];
  station_coordinates?: RawT2CCoord;
}

export interface RawT2CItinerary {
  id?: string | number;
  duration?: string;
  walk_distance_m?: number;
  walk_time_s?: number;
  departure_place_name?: string;
  arrival_place_name?: string;
  departure_time?: string;
  arrival_time?: string;
  departure_xy?: RawT2CCoord;
  arrival_xy?: RawT2CCoord;
  steps?: RawT2CStep[];
}

interface RawBanFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    id?: string;
    label?: string;
    name?: string;
    city?: string;
    postcode?: string;
    context?: string;
    type?: string;
  };
}

interface RawBanResponse {
  features?: RawBanFeature[];
}

// --- In-memory caches ---

interface CachedStop {
  stopId: string;
  name: string;
  normalizedName: string;
  lat: number;
  lon: number;
  wheelchairBoarding: number;
}

interface RawT2CRoute {
  route_id?: string;
  route_short_name?: string;
}

let stopsCache: { data: CachedStop[]; expiresAt: number } | null = null;
let alertsCache: { data: ItineraryAlert[]; expiresAt: number } | null = null;
let routesCache: { data: Map<string, string[]>; expiresAt: number } | null = null;

// --- Pure helpers (exported for unit tests) ---

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function rgbStringToHex(rgb: string | undefined): string {
  if (!rgb) return '#94a3b8';
  const trimmed = rgb.trim();
  if (trimmed.startsWith('#')) {
    return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : '#94a3b8';
  }
  const parts = trimmed.split(',').map((part) => Number.parseInt(part.trim(), 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
    return '#94a3b8';
  }
  const toHex = (value: number) => value.toString(16).padStart(2, '0');
  return `#${toHex(parts[0])}${toHex(parts[1])}${toHex(parts[2])}`;
}

export function getContrastTextColor(hexColor: string): string {
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return '#ffffff';
  // Relative luminance heuristic (WCAG-aligned)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#111827' : '#ffffff';
}

const HTML_ENTITY_MAP = new Map<string, string>([
  ['nbsp', ' '],
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['rsquo', "'"],
  ['lsquo', "'"],
  ['laquo', '«'],
  ['raquo', '»'],
  ['eacute', 'é'],
  ['egrave', 'è'],
  ['ecirc', 'ê'],
  ['agrave', 'à'],
  ['acirc', 'â'],
  ['ccedil', 'ç'],
  ['ocirc', 'ô'],
  ['ugrave', 'ù'],
  ['ucirc', 'û'],
  ['icirc', 'î'],
  ['iuml', 'ï'],
  ['ndash', '–'],
  ['mdash', '—'],
  ['hellip', '…'],
]);

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    }
    return HTML_ENTITY_MAP.get(entity.toLowerCase()) ?? match;
  });
}

/**
 * Linear-time HTML-to-text sanitizer (avoids regex backtracking and XSS).
 */
const BLOCK_HTML_TAGS = new Set([
  'p', '/p', 'div', '/div', 'li', '/li', 'ul', '/ul', 'ol', '/ol',
  'br', 'br/', 'h1', '/h1', 'h2', '/h2', 'h3', '/h3', 'h4', '/h4',
  'h5', '/h5', 'h6', '/h6', 'tr', '/tr', 'td', '/td', 'th', '/th',
]);

export function stripHtmlToText(html: string | undefined, maxLength = 320): string {
  if (!html) return '';
  let out = '';
  let inTag = false;
  let tagBuffer = '';
  let skipDepth = 0;
  let lastWasSpace = true;

  for (let i = 0; i < html.length; i++) {
    const ch = html.charAt(i);
    if (ch === '<') {
      inTag = true;
      tagBuffer = '';
      continue;
    }
    if (ch === '>' && inTag) {
      inTag = false;
      const normalizedTag = tagBuffer.trim().toLowerCase();
      const tagName = normalizedTag.split(/\s+/)[0] ?? '';
      if (tagName === 'script' || tagName === 'style') {
        skipDepth++;
      } else if (tagName === '/script' || tagName === '/style') {
        skipDepth = Math.max(0, skipDepth - 1);
      } else if (skipDepth === 0 && BLOCK_HTML_TAGS.has(tagName) && !lastWasSpace) {
        out += ' ';
        lastWasSpace = true;
      }
      continue;
    }
    if (inTag) {
      tagBuffer += ch;
      continue;
    }
    if (skipDepth > 0) continue;

    if (ch === '\r' || ch === '\n' || ch === '\t' || ch === ' ') {
      if (!lastWasSpace) {
        out += ' ';
        lastWasSpace = true;
      }
    } else {
      out += ch;
      lastWasSpace = false;
    }
  }

  const decoded = decodeHtmlEntities(out).replace(/\s+/g, ' ').trim();
  if (decoded.length <= maxLength) return decoded;
  return `${decoded.slice(0, maxLength - 1).trimEnd()}…`;
}

export function parseDurationToSeconds(duration: string | undefined): number {
  if (!duration) return 0;
  const parts = duration.split(':').map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function parseClockToMinutes(clock: string | undefined): number | null {
  if (!clock) return null;
  const idx = clock.indexOf(':');
  if (idx === -1) return null;
  const h = Number.parseInt(clock.slice(0, idx), 10);
  const m = Number.parseInt(clock.slice(idx + 1), 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function diffClockMinutes(start: string | undefined, end: string | undefined): number {
  const s = parseClockToMinutes(start);
  const e = parseClockToMinutes(end);
  if (s === null || e === null) return 0;
  let delta = e - s;
  if (delta < 0) delta += 24 * 60;
  return delta;
}

function toLatLonTuple(coord: RawT2CCoord | undefined): LatLonTuple | null {
  if (!coord) return null;
  const lat = Number(coord.lat);
  const lon = Number(coord.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return [lat, lon];
}

function toLatLonList(coords: RawT2CCoord[] | undefined): LatLonTuple[] {
  if (!Array.isArray(coords)) return [];
  const result: LatLonTuple[] = [];
  for (const c of coords) {
    const tuple = toLatLonTuple(c);
    if (tuple) result.push(tuple);
  }
  return result;
}

export function haversineDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const earthRadiusM = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusM * c;
}

function isInServiceBounds(lat: number, lon: number): boolean {
  return (
    lat >= SERVICE_BOUNDS.minLat &&
    lat <= SERVICE_BOUNDS.maxLat &&
    lon >= SERVICE_BOUNDS.minLon &&
    lon <= SERVICE_BOUNDS.maxLon
  );
}

function isStopAccessible(
  stopCoords: LatLonTuple | null,
  stopName: string,
  cachedStops: CachedStop[]
): boolean {
  if (cachedStops.length === 0) return true;
  if (stopCoords) {
    let bestStop: CachedStop | null = null;
    let bestDist = Infinity;
    for (const s of cachedStops) {
      const dist = haversineDistanceMeters(stopCoords[0], stopCoords[1], s.lat, s.lon);
      if (dist < bestDist) {
        bestDist = dist;
        bestStop = s;
      }
    }
    if (bestStop && bestDist <= 250) {
      return bestStop.wheelchairBoarding === 1;
    }
  }
  const norm = normalizeSearchText(stopName);
  if (norm) {
    const byName = cachedStops.find((s) => s.normalizedName === norm);
    if (byName) return byName.wheelchairBoarding === 1;
  }
  return true;
}

export function buildT2CItineraryQuery(params: ItinerarySearchParams): URLSearchParams {
  const timeValue = `${params.date} ${params.time}`;
  const query = new URLSearchParams({
    departure_xy: `${params.fromLon},${params.fromLat}`,
    arrival_xy: `${params.toLon},${params.toLat}`,
    max_matches: MAX_T2C_MATCHES,
  });

  if (params.mode === 'arrival') {
    query.set('arrival_time', timeValue);
  } else {
    query.set('departure_time', timeValue);
  }

  return query;
}

function formatWalkLabel(names: string[]): string {
  const meaningful = names.filter((n) => n && normalizeSearchText(n) !== 'voie sans nom');
  const unique: string[] = [];
  for (const name of meaningful) {
    if (!unique.includes(name)) unique.push(name);
    if (unique.length >= 2) break;
  }
  if (unique.length === 0) return 'Marche à pied';
  return `Marche via ${unique.join(', ')}`;
}

export function mapRawItinerary(
  raw: RawT2CItinerary,
  index: number,
  alerts: ItineraryAlert[],
  cachedStops: CachedStop[]
): ItineraryOption {
  const rawSteps = Array.isArray(raw.steps) ? raw.steps : [];
  const steps: ItineraryStep[] = [];
  const lines: ItineraryLineSummary[] = [];
  const lineKeySet = new Set<string>();

  let pendingWalkDistance = 0;
  let pendingWalkDuration = 0;
  let pendingWalkCoords: LatLonTuple[] = [];
  let pendingWalkNames: string[] = [];

  const flushWalk = () => {
    if (pendingWalkDistance > 0 || pendingWalkDuration > 0 || pendingWalkCoords.length > 0) {
      const walkStep: ItineraryWalkStep = {
        type: 'walk',
        label: formatWalkLabel(pendingWalkNames),
        distanceM: Math.round(pendingWalkDistance),
        durationS: Math.round(pendingWalkDuration),
        coordinates: pendingWalkCoords,
      };
      steps.push(walkStep);
    }
    pendingWalkDistance = 0;
    pendingWalkDuration = 0;
    pendingWalkCoords = [];
    pendingWalkNames = [];
  };

  let lastStationInfo: RawT2CStep | null = null;
  let allStopsAccessible = true;

  for (let i = 0; i < rawSteps.length; i++) {
    const step = rawSteps.at(i);
    if (!step) continue;

    if (step.type === 'walk') {
      pendingWalkDistance += Number(step.walk_distance_m ?? 0);
      pendingWalkDuration += Number(step.walk_time_s ?? 0);
      if (step.departure_stop_name) pendingWalkNames.push(step.departure_stop_name);
      const coords = toLatLonList(step.coordinates);
      for (const c of coords) pendingWalkCoords.push(c);
      continue;
    }

    if (step.type === 'station_info') {
      lastStationInfo = step;
      continue;
    }

    if (step.type === 'transport') {
      flushWalk();

      const nextStep = rawSteps.at(i + 1);
      const arrivalStationInfo = nextStep?.type === 'station_info' ? nextStep : null;

      const depStopName =
        lastStationInfo?.departure_stop_name ||
        step.departure_stop_name ||
        raw.departure_place_name ||
        'Arrêt de départ';
      const arrStopName =
        arrivalStationInfo?.arrival_stop_name ||
        step.arrival_stop_name ||
        raw.arrival_place_name ||
        'Arrêt d’arrivée';
      const depStopCoords = toLatLonTuple(lastStationInfo?.station_coordinates);
      const arrStopCoords = toLatLonTuple(arrivalStationInfo?.station_coordinates);

      const lineShortName = (step.line_short_name || step.line_name || '?').trim();
      const lineColorHex = rgbStringToHex(step.line_color);
      const lineTextColorHex = getContrastTextColor(lineColorHex);
      const routeType = typeof step.route_type === 'number' ? step.route_type : 3;

      const depTime = step.departure_time || raw.departure_time || '';
      const arrTime = step.arrival_time || raw.arrival_time || '';

      const depAccessible = isStopAccessible(depStopCoords, depStopName, cachedStops);
      const arrAccessible = isStopAccessible(arrStopCoords, arrStopName, cachedStops);
      const stepAccessible = depAccessible && arrAccessible;
      if (!stepAccessible) allStopsAccessible = false;

      const transportStep: ItineraryTransportStep = {
        type: 'transport',
        lineName: step.line_name || lineShortName,
        lineShortName,
        lineDirection: step.line_direction || '',
        lineColorHex,
        lineTextColorHex,
        routeType,
        departureTime: depTime,
        arrivalTime: arrTime,
        durationMinutes: diffClockMinutes(depTime, arrTime),
        departureStopName: depStopName,
        arrivalStopName: arrStopName,
        departureStopCoords: depStopCoords,
        arrivalStopCoords: arrStopCoords,
        coordinates: toLatLonList(step.coordinates),
        isWheelchairAccessible: stepAccessible,
      };
      steps.push(transportStep);

      const lineKey = lineShortName.toUpperCase();
      lineKeySet.add(lineKey);
      lines.push({
        shortName: lineShortName,
        colorHex: lineColorHex,
        textColorHex: lineTextColorHex,
        routeType,
      });

      lastStationInfo = null;
    }
  }

  flushWalk();

  const matchingAlerts = alerts.filter((alert) =>
    alert.affectedRoutes.some((route) => lineKeySet.has(route.trim().toUpperCase()))
  );

  const totalDurationSeconds = parseDurationToSeconds(raw.duration);
  const transferCount = Math.max(0, lines.length - 1);

  return {
    id: String(raw.id ?? index + 1),
    duration: raw.duration || '00:00:00',
    durationSeconds: totalDurationSeconds,
    walkDistanceM: Math.round(Number(raw.walk_distance_m ?? 0)),
    walkTimeS: Math.round(Number(raw.walk_time_s ?? 0)),
    departurePlaceName: raw.departure_place_name || 'Départ',
    arrivalPlaceName: raw.arrival_place_name || 'Arrivée',
    departureTime: raw.departure_time || '',
    arrivalTime: raw.arrival_time || '',
    departureCoords: toLatLonTuple(raw.departure_xy),
    arrivalCoords: toLatLonTuple(raw.arrival_xy),
    transferCount,
    lines,
    steps,
    alerts: matchingAlerts,
    isWheelchairAccessible: allStopsAccessible,
  };
}

export function filterAndSortItineraries(
  itineraries: ItineraryOption[],
  options: { pmrOnly: boolean; directOnly: boolean }
): ItineraryOption[] {
  let result = itineraries;

  if (options.directOnly) {
    result = result.filter((item) => item.transferCount === 0);
  }

  if (options.pmrOnly) {
    result = result
      .filter((item) => item.isWheelchairAccessible)
      .slice()
      .sort((a, b) => {
        if (a.transferCount !== b.transferCount) return a.transferCount - b.transferCount;
        if (a.walkDistanceM !== b.walkDistanceM) return a.walkDistanceM - b.walkDistanceM;
        return a.durationSeconds - b.durationSeconds;
      });
  }

  return result;
}

export function detectTerCorridor(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number
): 'gerzat-to-clermont' | 'clermont-to-gerzat' | null {
  const fromGerzat =
    haversineDistanceMeters(fromLat, fromLon, GERZAT_STATION_COORDS[0], GERZAT_STATION_COORDS[1]) <= 2_800;
  const toGerzat =
    haversineDistanceMeters(toLat, toLon, GERZAT_STATION_COORDS[0], GERZAT_STATION_COORDS[1]) <= 2_800;
  const fromClermont =
    haversineDistanceMeters(fromLat, fromLon, CLERMONT_STATION_COORDS[0], CLERMONT_STATION_COORDS[1]) <= 3_500;
  const toClermont =
    haversineDistanceMeters(toLat, toLon, CLERMONT_STATION_COORDS[0], CLERMONT_STATION_COORDS[1]) <= 3_500;

  if (fromGerzat && toClermont && !toGerzat) return 'gerzat-to-clermont';
  if (fromClermont && toGerzat && !fromGerzat) return 'clermont-to-gerzat';
  return null;
}

// --- Network loaders with in-memory caching ---

async function getCachedT2CStops(): Promise<CachedStop[]> {
  const now = Date.now();
  if (stopsCache && stopsCache.expiresAt > now) {
    return stopsCache.data;
  }

  try {
    const payload = await fetchWithRetry<unknown>(
      `${T2C_SIV_BASE}/stops`,
      { cache: 'no-store', headers: REQUEST_HEADERS },
      T2C_FETCH_CONFIG
    );

    if (!Array.isArray(payload)) {
      return stopsCache?.data ?? [];
    }

    const parsed: CachedStop[] = [];
    for (const item of payload as RawT2CStop[]) {
      const stopId = (item.stop_id || '').trim();
      const name = (item.stop_name || '').trim();
      const lat = Number(item.stop_lat);
      const lon = Number(item.stop_lon);
      if (!stopId || !name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      parsed.push({
        stopId,
        name,
        normalizedName: normalizeSearchText(name),
        lat,
        lon,
        wheelchairBoarding: typeof item.stop_wheelchair_boarding === 'number' ? item.stop_wheelchair_boarding : 0,
      });
    }

    stopsCache = { data: parsed, expiresAt: now + STOPS_CACHE_TTL_MS };
    return parsed;
  } catch (error) {
    apiLogger.warn('Failed to fetch T2C stops catalog', {
      error: error instanceof Error ? error.message : String(error),
    });
    return stopsCache?.data ?? [];
  }
}

export async function getT2CAlerts(): Promise<ItineraryAlert[]> {
  const now = Date.now();
  if (alertsCache && alertsCache.expiresAt > now) {
    return alertsCache.data;
  }

  try {
    const payload = await fetchWithRetry<unknown>(
      `${T2C_SIV_BASE}/alerts`,
      { cache: 'no-store', headers: REQUEST_HEADERS },
      T2C_FETCH_CONFIG
    );

    if (!Array.isArray(payload)) {
      return alertsCache?.data ?? [];
    }

    const parsed: ItineraryAlert[] = [];
    for (const item of payload as RawT2CAlert[]) {
      const title = (item.title || '').trim();
      if (!title) continue;
      const affectedRoutes = Array.isArray(item.affected_routes)
        ? item.affected_routes.filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
        : [];
      if (affectedRoutes.length === 0) continue;

      parsed.push({
        id: String(item.id ?? title),
        type: (item.type || 'Trafic').trim(),
        title,
        summary: stripHtmlToText(item.text, 280),
        affectedRoutes,
        disruptionLevel: (item.disruption_level || 'moderate').trim(),
        startDatetime: item.start_datetime,
        endDatetime: item.end_datetime,
      });
    }

    alertsCache = { data: parsed, expiresAt: now + ALERTS_CACHE_TTL_MS };
    return parsed;
  } catch (error) {
    apiLogger.warn('Failed to fetch T2C alerts', {
      error: error instanceof Error ? error.message : String(error),
    });
    return alertsCache?.data ?? [];
  }
}

function rankStopMatch(stop: CachedStop, queryNorm: string): number {
  let score = 0;
  if (stop.normalizedName === queryNorm) score += 100;
  else if (stop.normalizedName.startsWith(queryNorm)) score += 60;
  else if (stop.normalizedName.includes(queryNorm)) score += 30;
  else return -1;

  // Boost Gerzat stops for local relevance
  if (stop.normalizedName.includes('gerzat')) score += 15;
  return score;
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const norm = normalizeSearchText(trimmed);

  const [stopsResult, banResult] = await Promise.allSettled([
    getCachedT2CStops(),
    fetchWithRetry<RawBanResponse>(
      `${BAN_API_BASE}/search/?${new URLSearchParams({
        q: trimmed,
        lat: String(CLERMONT_CENTER_LAT),
        lon: String(CLERMONT_CENTER_LON),
        limit: '6',
      }).toString()}`,
      { cache: 'no-store', headers: REQUEST_HEADERS },
      BAN_FETCH_CONFIG
    ),
  ]);

  const suggestions: PlaceSuggestion[] = [];
  const seenKeys = new Set<string>();

  if (stopsResult.status === 'fulfilled') {
    const matchedStops = stopsResult.value
      .map((stop) => ({ stop, score: rankStopMatch(stop, norm) }))
      .filter((entry) => entry.score >= 0)
      .sort((a, b) => b.score - a.score || a.stop.name.localeCompare(b.stop.name, 'fr'))
      .slice(0, 6);

    for (const { stop } of matchedStops) {
      const key = `stop:${stop.normalizedName}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      suggestions.push({
        id: `t2c-${stop.stopId}`,
        label: stop.name,
        subtitle: stop.wheelchairBoarding === 1 ? 'Arrêt T2C · Accessible PMR' : 'Arrêt T2C',
        lat: stop.lat,
        lon: stop.lon,
        type: 'stop',
        stopId: stop.stopId,
        wheelchairBoarding: stop.wheelchairBoarding,
      });
    }
  }

  if (banResult.status === 'fulfilled' && Array.isArray(banResult.value?.features)) {
    for (const feature of banResult.value.features) {
      const coords = feature.geometry?.coordinates;
      const props = feature.properties;
      if (!coords || coords.length !== 2 || !props?.label) continue;
      const [lon, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !isInServiceBounds(lat, lon)) continue;

      const labelNorm = normalizeSearchText(props.label);
      if (seenKeys.has(`addr:${labelNorm}`)) continue;
      seenKeys.add(`addr:${labelNorm}`);

      suggestions.push({
        id: `ban-${props.id || labelNorm}`,
        label: props.name || props.label,
        subtitle: [props.postcode, props.city].filter(Boolean).join(' ') || 'Adresse',
        lat,
        lon,
        type: 'address',
      });
    }
  }

  return suggestions.slice(0, 10);
}

export async function reverseGeocode(lat: number, lon: number): Promise<PlaceSuggestion> {
  const fallback: PlaceSuggestion = {
    id: `pos-${lat.toFixed(5)}-${lon.toFixed(5)}`,
    label: 'Ma position',
    subtitle: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    lat,
    lon,
    type: 'position',
  };

  try {
    const payload = await fetchWithRetry<RawBanResponse>(
      `${BAN_API_BASE}/reverse/?${new URLSearchParams({
        lat: String(lat),
        lon: String(lon),
      }).toString()}`,
      { cache: 'no-store', headers: REQUEST_HEADERS },
      BAN_FETCH_CONFIG
    );

    const first = payload?.features?.[0];
    const label = first?.properties?.name || first?.properties?.label;
    const city = [first?.properties?.postcode, first?.properties?.city].filter(Boolean).join(' ');
    if (label) {
      return {
        id: `pos-${lat.toFixed(5)}-${lon.toFixed(5)}`,
        label,
        subtitle: city ? `Ma position · ${city}` : 'Ma position',
        lat,
        lon,
        type: 'position',
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

async function buildTerSuggestion(
  direction: 'gerzat-to-clermont' | 'clermont-to-gerzat'
): Promise<TerSuggestion> {
  const isFromGerzat = direction === 'gerzat-to-clermont';
  const base: TerSuggestion = {
    direction,
    estimatedMinutes: 7,
    title: isFromGerzat
      ? 'Alternative express TER : Gerzat → Clermont-Ferrand (~7 min)'
      : 'Alternative express TER : Clermont-Ferrand → Gerzat (~7 min)',
    description: isFromGerzat
      ? 'La liaison SNCF depuis la Gare de Gerzat rejoint la Gare de Clermont-Ferrand beaucoup plus vite que le réseau T2C.'
      : 'Le TER SNCF relie la Gare de Clermont-Ferrand à la Gare de Gerzat en environ 7 minutes.',
    departures: [],
    href: isFromGerzat ? '/app' : '/app/arrivees',
  };

  if (!isFromGerzat) return base;

  try {
    const trainData = await Promise.race([
      getTrainData(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2_000)),
    ]);

    if (!trainData || !Array.isArray(trainData.updates)) return base;

    const nowUnix = Math.floor(Date.now() / 1000);
    const departures: TerSuggestionDeparture[] = trainData.updates
      .map((train) => ({
        train,
        departureUnix: Number.parseInt(train.departure.time, 10),
      }))
      .filter(
        ({ train, departureUnix }) =>
          !train.isCancelled &&
          Number.isFinite(departureUnix) &&
          departureUnix >= nowUnix - 60 &&
          normalizeSearchText(train.direction).includes('clermont')
      )
      .sort((a, b) => a.departureUnix - b.departureUnix)
      .slice(0, 3)
      .map(({ train, departureUnix }) => ({
        tripId: train.tripId,
        time: PARIS_TIME_FORMATTER.format(new Date(departureUnix * 1000)),
        headsign: train.direction,
        delayMinutes: Math.round((train.delay || 0) / 60),
        isRealtime: train.isRealtime,
      }));

    return { ...base, departures };
  } catch {
    return base;
  }
}

function getTodayParisDate(now = new Date()): string {
  const parts = PARIS_DATE_FORMATTER.formatToParts(now);
  let y = '1970';
  let m = '01';
  let d = '01';
  for (const part of parts) {
    if (part.type === 'year') y = part.value;
    else if (part.type === 'month') m = part.value;
    else if (part.type === 'day') d = part.value;
  }
  return `${y}-${m}-${d}`;
}

function getStopIdPrefixes(parentStopId: string): readonly string[] {
  return STOP_ID_PREFIX_ALIASES.get(parentStopId) ?? [parentStopId];
}

function stopIdMatchesParent(childStopId: string, parentStopId: string): boolean {
  const upperChild = childStopId.toUpperCase();
  const prefixes = getStopIdPrefixes(parentStopId.toUpperCase());
  return prefixes.some((prefix) => upperChild.startsWith(prefix));
}

function resolveParentStopId(
  stopCoords: LatLonTuple | null,
  stopName: string,
  cachedStops: ReadonlyArray<{ stopId: string; normalizedName: string; lat: number; lon: number }>
): string | null {
  if (cachedStops.length === 0) return null;
  if (stopCoords) {
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const s of cachedStops) {
      const dist = haversineDistanceMeters(stopCoords[0], stopCoords[1], s.lat, s.lon);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = s.stopId;
      }
    }
    if (bestId && bestDist <= 250) return bestId;
  }
  const norm = normalizeSearchText(stopName);
  if (norm) {
    const byName = cachedStops.find((s) => s.normalizedName === norm);
    if (byName) return byName.stopId;
  }
  return null;
}

function parseClockOnDateToUnix(date: string, clock: string): number {
  const colonIdx = clock.indexOf(':');
  if (colonIdx === -1) return 0;
  const h = clock.slice(0, colonIdx).padStart(2, '0');
  const m = clock.slice(colonIdx + 1, colonIdx + 3).padStart(2, '0');
  const token = date.replaceAll('-', '');
  return parseParisTime(`${token}T${h}${m}00`);
}

function clampDelaySeconds(delay: number): number {
  if (!Number.isFinite(delay)) return 0;
  return Math.max(RT_MIN_CLAMP_SECONDS, Math.min(RT_MAX_CLAMP_SECONDS, Math.round(delay)));
}

function formatParisClock(unixSeconds: number): string {
  return PARIS_TIME_FORMATTER.format(new Date(unixSeconds * 1000));
}

function shiftClockMinutes(clock: string, deltaMinutes: number): string {
  const base = parseClockToMinutes(clock);
  if (base === null) return clock;
  const wrapped = ((base + deltaMinutes) % 1440 + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const m = String(wrapped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function enrichItinerariesWithRealtime(
  itineraries: ItineraryOption[],
  date: string,
  tripUpdates: Map<string, RTTripUpdate>,
  routesMap: Map<string, string[]>,
  cachedStops: ReadonlyArray<{ stopId: string; normalizedName: string; lat: number; lon: number }>
): { itineraries: ItineraryOption[]; hasRealtimeData: boolean } {
  if (tripUpdates.size === 0 || routesMap.size === 0 || cachedStops.length === 0) {
    return { itineraries, hasRealtimeData: false };
  }

  // Group trip updates once by routeId for O(1) lookup per itinerary step
  const byRoute = new Map<string, RTTripUpdate[]>();
  for (const trip of tripUpdates.values()) {
    const list = byRoute.get(trip.routeId);
    if (list) list.push(trip);
    else byRoute.set(trip.routeId, [trip]);
  }

  let anyRealtime = false;

  const enriched = itineraries.map((itinerary) => {
    let itinHasRt = false;
    let itinCancelled = false;
    let primaryDelaySeconds = 0;
    let hasPrimaryDelay = false;
    let firstTransportIndex = -1;
    let lastTransportIndex = -1;

    const newSteps = itinerary.steps.map((step, stepIdx) => {
      if (step.type !== 'transport') return step;
      if (firstTransportIndex === -1) firstTransportIndex = stepIdx;
      lastTransportIndex = stepIdx;

      const routeIds = routesMap.get(step.lineShortName.toUpperCase());
      if (!routeIds || routeIds.length === 0) return step;

      const depParentId = resolveParentStopId(step.departureStopCoords, step.departureStopName, cachedStops);
      if (!depParentId) return step;

      const arrParentId = resolveParentStopId(step.arrivalStopCoords, step.arrivalStopName, cachedStops);
      const stepDepUnix = parseClockOnDateToUnix(date, step.departureTime);
      if (stepDepUnix <= 0) return step;

      let bestMatch: {
        trip: RTTripUpdate;
        depDelay: number;
        depPredictedUnix: number;
        arrPredictedUnix: number | null;
        score: number;
      } | null = null;

      for (const routeId of routeIds) {
        const candidates = byRoute.get(routeId);
        if (!candidates) continue;

        for (const trip of candidates) {
          const orderedStops = Array.from(trip.stopUpdates.values());
          let depIndex = -1;
          for (let i = 0; i < orderedStops.length; i++) {
            const stu = orderedStops.at(i);
            if (stu && stopIdMatchesParent(stu.stopId, depParentId)) {
              depIndex = i;
              break;
            }
          }
          if (depIndex === -1) continue;

          const depStu = orderedStops.at(depIndex);
          if (!depStu) continue;
          const depPred = depStu.predictedDeparture ?? depStu.predictedArrival;
          if (!depPred || !Number.isFinite(depPred)) continue;

          const depDelay = clampDelaySeconds(depStu.delay);
          const scheduledDepUnix = depPred - depDelay;
          const diffSeconds = Math.abs(scheduledDepUnix - stepDepUnix);
          if (diffSeconds > RT_MATCH_TOLERANCE_SECONDS) continue;

          // Verify direction via arrival stop appearing AFTER departure stop
          let hasOrderedArr = false;
          let arrPred: number | null = null;
          if (arrParentId) {
            for (let j = depIndex + 1; j < orderedStops.length; j++) {
              const arrStu = orderedStops.at(j);
              if (arrStu && stopIdMatchesParent(arrStu.stopId, arrParentId)) {
                hasOrderedArr = true;
                const pred = arrStu.predictedArrival ?? arrStu.predictedDeparture;
                arrPred = pred && Number.isFinite(pred) ? pred : null;
                break;
              }
            }
            // If trip spans beyond departure stop and we know arrParentId, reject wrong direction
            if (!hasOrderedArr && orderedStops.length > depIndex + 2) {
              continue;
            }
          }

          // Strongly prefer matches that also confirmed arrival stop order
          const score = hasOrderedArr ? diffSeconds : diffSeconds + 120;
          if (!bestMatch || score < bestMatch.score) {
            bestMatch = {
              trip,
              depDelay,
              depPredictedUnix: depPred,
              arrPredictedUnix: arrPred,
              score,
            };
          }
        }
      }

      if (!bestMatch) return step;

      itinHasRt = true;
      anyRealtime = true;
      const isCancelled = bestMatch.trip.isCancelled;
      if (isCancelled) itinCancelled = true;

      if (!hasPrimaryDelay || Math.abs(bestMatch.depDelay) > Math.abs(primaryDelaySeconds)) {
        primaryDelaySeconds = bestMatch.depDelay;
        hasPrimaryDelay = true;
      }

      const rtDepTime =
        Math.abs(bestMatch.depDelay) >= RT_MIN_SHIFT_SECONDS
          ? formatParisClock(bestMatch.depPredictedUnix)
          : undefined;
      const rtArrTime =
        bestMatch.arrPredictedUnix && Math.abs(bestMatch.depDelay) >= RT_MIN_SHIFT_SECONDS
          ? formatParisClock(bestMatch.arrPredictedUnix)
          : undefined;

      return {
        ...step,
        isRealtime: true,
        delaySeconds: bestMatch.depDelay,
        isCancelled,
        realtimeDepartureTime: rtDepTime,
        realtimeArrivalTime: rtArrTime,
      };
    });

    if (!itinHasRt) return itinerary;

    const primaryDelayMinutes = Math.round(primaryDelaySeconds / 60);
    let realtimeStatus: ItineraryRealtimeStatus = 'on_time';
    if (itinCancelled) realtimeStatus = 'cancelled';
    else if (primaryDelaySeconds >= RT_MIN_SHIFT_SECONDS) realtimeStatus = 'delayed';
    else if (primaryDelaySeconds <= -RT_MIN_SHIFT_SECONDS) realtimeStatus = 'early';

    const firstStep = firstTransportIndex >= 0 ? newSteps.at(firstTransportIndex) : undefined;
    const lastStep = lastTransportIndex >= 0 ? newSteps.at(lastTransportIndex) : undefined;

    let rtItinDep: string | undefined;
    if (firstStep?.type === 'transport' && firstStep.isRealtime && firstStep.delaySeconds !== undefined) {
      const shiftMin = Math.round(firstStep.delaySeconds / 60);
      if (Math.abs(shiftMin) >= 1) {
        rtItinDep = shiftClockMinutes(itinerary.departureTime, shiftMin);
      }
    }

    let rtItinArr: string | undefined;
    if (lastStep?.type === 'transport' && lastStep.isRealtime && lastStep.delaySeconds !== undefined) {
      const shiftMin = Math.round(lastStep.delaySeconds / 60);
      if (Math.abs(shiftMin) >= 1) {
        rtItinArr = shiftClockMinutes(itinerary.arrivalTime, shiftMin);
      }
    }

    return {
      ...itinerary,
      steps: newSteps,
      hasRealtimeData: true,
      realtimeStatus,
      primaryDelayMinutes,
      realtimeDepartureTime: rtItinDep,
      realtimeArrivalTime: rtItinArr,
    };
  });

  return { itineraries: enriched, hasRealtimeData: anyRealtime };
}

async function getCachedT2CRoutesMap(): Promise<Map<string, string[]>> {
  const now = Date.now();
  if (routesCache && routesCache.expiresAt > now) {
    return routesCache.data;
  }

  try {
    const payload = await fetchWithRetry<unknown>(
      `${T2C_SIV_BASE}/routes`,
      { cache: 'no-store', headers: REQUEST_HEADERS },
      T2C_FETCH_CONFIG
    );

    if (!Array.isArray(payload)) {
      return routesCache?.data ?? new Map();
    }

    const map = new Map<string, string[]>();
    for (const item of payload as RawT2CRoute[]) {
      const routeId = (item.route_id || '').trim();
      const shortName = (item.route_short_name || '').trim().toUpperCase();
      if (!routeId || !shortName) continue;
      const existing = map.get(shortName);
      if (existing) {
        if (!existing.includes(routeId)) existing.push(routeId);
      } else {
        map.set(shortName, [routeId]);
      }
    }

    routesCache = { data: map, expiresAt: now + STOPS_CACHE_TTL_MS };
    return map;
  } catch (error) {
    apiLogger.warn('Failed to fetch T2C routes catalog', {
      error: error instanceof Error ? error.message : String(error),
    });
    return routesCache?.data ?? new Map();
  }
}

export async function calculateItineraries(
  params: ItinerarySearchParams
): Promise<ItineraryResponse> {
  const query = buildT2CItineraryQuery(params);
  const isToday = params.date === getTodayParisDate();

  const [itinerariesPayload, alerts, stops, routesMap, rtResult] = await Promise.all([
    fetchWithRetry<unknown>(
      `${T2C_SIV_BASE}/itineraries?${query.toString()}`,
      { cache: 'no-store', headers: REQUEST_HEADERS },
      T2C_FETCH_CONFIG
    ),
    getT2CAlerts(),
    getCachedT2CStops(),
    isToday ? getCachedT2CRoutesMap() : Promise.resolve(new Map<string, string[]>()),
    isToday
      ? fetchAllTripUpdatesWithStatus().catch(() => ({ updates: new Map<string, RTTripUpdate>(), rtAvailable: false }))
      : Promise.resolve({ updates: new Map<string, RTTripUpdate>(), rtAvailable: false }),
  ]);

  if (!Array.isArray(itinerariesPayload)) {
    throw new Error('Réponse invalide de l’API T2C');
  }

  const mapped = (itinerariesPayload as RawT2CItinerary[]).map((raw, idx) =>
    mapRawItinerary(raw, idx, alerts, stops)
  );

  const enrichedResult = isToday
    ? enrichItinerariesWithRealtime(mapped, params.date, rtResult.updates, routesMap, stops)
    : { itineraries: mapped, hasRealtimeData: false };

  const filtered = filterAndSortItineraries(enrichedResult.itineraries, {
    pmrOnly: params.pmrOnly,
    directOnly: params.directOnly,
  });

  const terCorridor = detectTerCorridor(
    params.fromLat,
    params.fromLon,
    params.toLat,
    params.toLon
  );
  const terSuggestion = terCorridor ? await buildTerSuggestion(terCorridor) : null;

  return {
    itineraries: filtered,
    totalBeforeFilter: mapped.length,
    appliedFilters: {
      mode: params.mode,
      date: params.date,
      time: params.time,
      pmrOnly: params.pmrOnly,
      directOnly: params.directOnly,
    },
    generatedAt: Math.floor(Date.now() / 1000),
    source: 't2c-siv',
    hasRealtimeData: enrichedResult.hasRealtimeData,
    pmrNote: params.pmrOnly ? PMR_TRANSPARENCY_NOTE : null,
    terSuggestion,
  };
}
