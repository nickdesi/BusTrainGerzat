import {
  buildT2CItineraryQuery,
  detectTerCorridor,
  enrichItinerariesWithRealtime,
  filterAndSortItineraries,
  getContrastTextColor,
  mapRawItinerary,
  normalizeSearchText,
  parseDurationToSeconds,
  rgbStringToHex,
  stripHtmlToText,
  type RawT2CItinerary,
} from './t2c-planner.service';
import type { RTTripUpdate } from '@/lib/gtfs-rt';
import { parseParisTime } from '@/utils/date';
import type { ItineraryAlert, ItineraryOption } from '@/types/itinerary';

const SAMPLE_ALERTS: ItineraryAlert[] = [
  {
    id: 'alert-a',
    type: 'Trafic',
    title: 'Tram A interrompu entre Champratel et Les Vergnes',
    summary: 'Terminus exceptionnel à Champratel.',
    affectedRoutes: ['A'],
    disruptionLevel: 'moderate',
  },
  {
    id: 'alert-b',
    type: 'Trafic',
    title: 'Travaux ligne B',
    summary: 'Arrêt déplacé.',
    affectedRoutes: ['B'],
    disruptionLevel: 'minor',
  },
];

const SAMPLE_RAW: RawT2CItinerary = {
  id: '1',
  duration: '00:46:07',
  walk_distance_m: 189,
  walk_time_s: 137,
  departure_place_name: 'Gerzat',
  arrival_place_name: 'Clermont-Ferrand',
  departure_time: '15:09',
  arrival_time: '15:55',
  departure_xy: { lat: 45.835318, lon: 3.147704 },
  arrival_xy: { lat: 45.776939, lon: 3.081608 },
  steps: [
    {
      type: 'walk',
      departure_stop_name: 'Voie sans nom',
      walk_distance_m: 16,
      walk_time_s: 12,
      coordinates: [
        { lat: 45.8353, lon: 3.1477 },
        { lat: 45.8352, lon: 3.1475 },
      ],
    },
    {
      type: 'walk',
      departure_stop_name: 'Rue de Vichy',
      walk_distance_m: 35,
      walk_time_s: 26,
      coordinates: [
        { lat: 45.8352, lon: 3.1475 },
        { lat: 45.8349, lon: 3.1476 },
      ],
    },
    {
      type: 'station_info',
      departure_stop_name: 'GERZAT Champfleuri',
      station_coordinates: { lat: 45.834907, lon: 3.147663 },
    },
    {
      type: 'transport',
      departure_time: '15:10',
      arrival_time: '15:40',
      line_name: 'E1',
      line_short_name: 'E1',
      line_direction: 'AUBIÈRE Pl. des Ramacles',
      line_color: '253,195,0',
      route_type: 3,
      coordinates: [
        { lat: 45.8349, lon: 3.1476 },
        { lat: 45.7847, lon: 3.1005 },
      ],
    },
    {
      type: 'station_info',
      arrival_stop_name: '1er Mai',
      station_coordinates: { lat: 45.784756, lon: 3.100587 },
    },
    {
      type: 'walk',
      departure_stop_name: 'Avenue de la République',
      walk_distance_m: 116,
      walk_time_s: 84,
      coordinates: [
        { lat: 45.7847, lon: 3.1005 },
        { lat: 45.7853, lon: 3.1016 },
      ],
    },
    {
      type: 'station_info',
      departure_stop_name: '1er Mai',
      station_coordinates: { lat: 45.785385, lon: 3.101621 },
    },
    {
      type: 'transport',
      departure_time: '15:47',
      arrival_time: '15:55',
      line_name: 'A',
      line_short_name: 'A',
      line_direction: 'La Pardieu Gare',
      line_color: '168,24,21',
      route_type: 0,
      coordinates: [
        { lat: 45.7853, lon: 3.1016 },
        { lat: 45.7767, lon: 3.0817 },
      ],
    },
    {
      type: 'station_info',
      arrival_stop_name: 'Jaude',
      station_coordinates: { lat: 45.776758, lon: 3.081772 },
    },
  ],
};

describe('t2c-planner.service helpers', () => {
  it('normalizes search text without accents or case', () => {
    expect(normalizeSearchText('  Aubière Pl. des Râmacles  ')).toBe('aubiere pl. des ramacles');
  });

  it('converts T2C RGB strings to hex and picks readable contrast text', () => {
    expect(rgbStringToHex('253,195,0')).toBe('#fdc300');
    expect(rgbStringToHex('168,24,21')).toBe('#a81815');
    expect(rgbStringToHex('#00ff00')).toBe('#00ff00');
    expect(rgbStringToHex('invalid')).toBe('#94a3b8');

    expect(getContrastTextColor('#fdc300')).toBe('#111827');
    expect(getContrastTextColor('#a81815')).toBe('#ffffff');
  });

  it('sanitizes HTML alerts safely to plain text', () => {
    const raw = '<p><span>L</span>es rames ligne <strong>A</strong>&nbsp;: terminus &laquo;Champratel&raquo; &amp; bus relais.</p><script>alert(1)</script>';
    expect(stripHtmlToText(raw)).toBe('Les rames ligne A : terminus «Champratel» & bus relais.');
    expect(stripHtmlToText('<p>' + 'a'.repeat(50) + '</p>', 20).endsWith('…')).toBe(true);
  });

  it('parses HH:mm:ss durations to seconds', () => {
    expect(parseDurationToSeconds('00:46:07')).toBe(2767);
    expect(parseDurationToSeconds('01:10:00')).toBe(4200);
    expect(parseDurationToSeconds('invalid')).toBe(0);
  });

  it('builds departure_time or arrival_time T2C query params accurately', () => {
    const dep = buildT2CItineraryQuery({
      fromLat: 45.835,
      fromLon: 3.147,
      toLat: 45.776,
      toLon: 3.081,
      mode: 'departure',
      date: '2026-12-22',
      time: '15:00',
      pmrOnly: false,
      directOnly: false,
    });
    expect(dep.get('departure_xy')).toBe('3.147,45.835');
    expect(dep.get('arrival_xy')).toBe('3.081,45.776');
    expect(dep.get('departure_time')).toBe('2026-12-22 15:00');
    expect(dep.get('arrival_time')).toBeNull();
    expect(dep.get('max_matches')).toBe('10');

    const arr = buildT2CItineraryQuery({
      fromLat: 45.835,
      fromLon: 3.147,
      toLat: 45.776,
      toLon: 3.081,
      mode: 'arrival',
      date: '2026-12-22',
      time: '16:30',
      pmrOnly: true,
      directOnly: true,
    });
    expect(arr.get('arrival_time')).toBe('2026-12-22 16:30');
    expect(arr.get('departure_time')).toBeNull();
  });

  it('maps raw itinerary merging consecutive walk steps, pairing station names, and matching alerts', () => {
    const mapped = mapRawItinerary(SAMPLE_RAW, 0, SAMPLE_ALERTS, []);
    expect(mapped.id).toBe('1');
    expect(mapped.durationSeconds).toBe(2767);
    expect(mapped.transferCount).toBe(1);
    expect(mapped.lines.map((l) => l.shortName)).toEqual(['E1', 'A']);
    expect(mapped.alerts.map((a) => a.id)).toEqual(['alert-a']);

    // Walk + Walk merged, Transport E1, Walk, Transport A
    expect(mapped.steps).toHaveLength(4);
    expect(mapped.steps[0]).toMatchObject({
      type: 'walk',
      distanceM: 51,
      durationS: 38,
      label: 'Marche via Rue de Vichy',
    });
    expect(mapped.steps[1]).toMatchObject({
      type: 'transport',
      lineShortName: 'E1',
      lineColorHex: '#fdc300',
      departureStopName: 'GERZAT Champfleuri',
      arrivalStopName: '1er Mai',
      durationMinutes: 30,
    });
    expect(mapped.steps[3]).toMatchObject({
      type: 'transport',
      lineShortName: 'A',
      lineColorHex: '#a81815',
      routeType: 0,
      departureStopName: '1er Mai',
      arrivalStopName: 'Jaude',
      durationMinutes: 8,
    });
  });

  it('filters direct itineraries and sorts PMR itineraries by fewest transfers and walk distance', () => {
    const makeOption = (overrides: Partial<ItineraryOption>): ItineraryOption => ({
      id: 'x',
      duration: '00:30:00',
      durationSeconds: 1800,
      walkDistanceM: 200,
      walkTimeS: 150,
      departurePlaceName: 'A',
      arrivalPlaceName: 'B',
      departureTime: '15:00',
      arrivalTime: '15:30',
      departureCoords: null,
      arrivalCoords: null,
      transferCount: 0,
      lines: [],
      steps: [],
      alerts: [],
      isWheelchairAccessible: true,
      ...overrides,
    });

    const options = [
      makeOption({ id: '1', transferCount: 1, walkDistanceM: 120, isWheelchairAccessible: true }),
      makeOption({ id: '2', transferCount: 0, walkDistanceM: 450, isWheelchairAccessible: true }),
      makeOption({ id: '3', transferCount: 0, walkDistanceM: 100, isWheelchairAccessible: false }),
      makeOption({ id: '4', transferCount: 0, walkDistanceM: 180, isWheelchairAccessible: true }),
    ];

    expect(filterAndSortItineraries(options, { directOnly: true, pmrOnly: false }).map((o) => o.id)).toEqual([
      '2',
      '3',
      '4',
    ]);

    expect(filterAndSortItineraries(options, { directOnly: false, pmrOnly: true }).map((o) => o.id)).toEqual([
      '4',
      '2',
      '1',
    ]);
  });

  it('detects the Gerzat <-> Clermont-Ferrand TER express corridor', () => {
    expect(detectTerCorridor(45.8337, 3.1434, 45.7789, 3.1008)).toBe('gerzat-to-clermont');
    expect(detectTerCorridor(45.7769, 3.0816, 45.8353, 3.1476)).toBe('clermont-to-gerzat');
    expect(detectTerCorridor(45.7769, 3.0816, 45.7535, 3.1169)).toBeNull();
  });

  it('enriches multi-line itineraries with GTFS-RT delays using stop aliases and direction order', () => {
    const cachedStops = [
      { stopId: 'GECH', normalizedName: 'gerzat champfleuri', lat: 45.835345, lon: 3.147658 },
      { stopId: 'PMAI', normalizedName: '1er mai', lat: 45.785239, lon: 3.101422 },
      { stopId: 'JAUD', normalizedName: 'jaude', lat: 45.776939, lon: 3.081274 },
    ];
    const routesMap = new Map<string, string[]>([
      ['E1', ['3']],
      ['A', ['A']],
    ]);

    const mapped = [mapRawItinerary(SAMPLE_RAW, 0, SAMPLE_ALERTS, [])];

    const e1DepSched = parseParisTime('20261222T151000');
    const e1ArrSched = parseParisTime('20261222T154000');
    const aDepSched = parseParisTime('20261222T154700');
    const aArrSched = parseParisTime('20261222T155500');

    const e1Trip: RTTripUpdate = {
      tripId: 'e1-1',
      routeId: '3',
      directionId: 0,
      isCancelled: false,
      isAdded: false,
      tripDelay: 180,
      stopUpdates: new Map([
        ['GECHR', { stopId: 'GECHR', predictedDeparture: e1DepSched + 180, delay: 180, isSkipped: false }],
        ['PRMAB', { stopId: 'PRMAB', predictedArrival: e1ArrSched + 180, delay: 180, isSkipped: false }],
      ]),
    };

    const aWrongDirTrip: RTTripUpdate = {
      tripId: 'a-wrong',
      routeId: 'A',
      directionId: 1,
      isCancelled: false,
      isAdded: false,
      tripDelay: 600,
      stopUpdates: new Map([
        ['JAUDA', { stopId: 'JAUDA', predictedDeparture: aDepSched + 500, delay: 500, isSkipped: false }],
        ['MID1', { stopId: 'MID1', predictedDeparture: aDepSched + 550, delay: 550, isSkipped: false }],
        ['PRMAA', { stopId: 'PRMAA', predictedDeparture: aDepSched + 600, delay: 600, isSkipped: false }],
        ['END1', { stopId: 'END1', predictedDeparture: aDepSched + 700, delay: 700, isSkipped: false }],
        ['END2', { stopId: 'END2', predictedDeparture: aDepSched + 800, delay: 800, isSkipped: false }],
      ]),
    };

    const aRightTrip: RTTripUpdate = {
      tripId: 'a-right',
      routeId: 'A',
      directionId: 0,
      isCancelled: false,
      isAdded: false,
      tripDelay: -120,
      stopUpdates: new Map([
        ['PRMAA', { stopId: 'PRMAA', predictedDeparture: aDepSched - 120, delay: -120, isSkipped: false }],
        ['JAUDA', { stopId: 'JAUDA', predictedArrival: aArrSched - 120, delay: -120, isSkipped: false }],
      ]),
    };

    const tripUpdates = new Map<string, RTTripUpdate>([
      [e1Trip.tripId, e1Trip],
      [aWrongDirTrip.tripId, aWrongDirTrip],
      [aRightTrip.tripId, aRightTrip],
    ]);

    const result = enrichItinerariesWithRealtime(mapped, '2026-12-22', tripUpdates, routesMap, cachedStops);
    expect(result.hasRealtimeData).toBe(true);
    const it = result.itineraries[0];
    expect(it.hasRealtimeData).toBe(true);
    expect(it.realtimeStatus).toBe('delayed');
    expect(it.primaryDelayMinutes).toBe(3);
    expect(it.realtimeDepartureTime).toBe('15:12');
    expect(it.realtimeArrivalTime).toBe('15:53');

    const e1Step = it.steps[1];
    expect(e1Step.type === 'transport' && e1Step.delaySeconds).toBe(180);
    expect(e1Step.type === 'transport' && e1Step.realtimeDepartureTime).toBe('15:13');
    expect(e1Step.type === 'transport' && e1Step.realtimeArrivalTime).toBe('15:43');

    // Tram A must match a-right (-120s via PMAI->PRMAA alias), NOT a-wrong (600s)
    const aStep = it.steps[3];
    expect(aStep.type === 'transport' && aStep.delaySeconds).toBe(-120);
    expect(aStep.type === 'transport' && aStep.realtimeDepartureTime).toBe('15:45');
    expect(aStep.type === 'transport' && aStep.realtimeArrivalTime).toBe('15:53');
  });
});
