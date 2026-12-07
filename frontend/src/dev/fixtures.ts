/**
 * Dev-only datasets for stress-testing the UI (see DevDataToggle).
 *
 * `?data=worst|empty|one|huge` in the URL swaps the data at the same
 * boundaries the real data comes through: the route search hook, the saved
 * searches hook and the initial app state. Without the param, or in a
 * production build, nothing here runs.
 *
 * Every value is something real data can produce. The backend stores GTFS
 * `stop_name`, `route_short_name`, `route_long_name` and `route_desc` as
 * TEXT with no length limit, and any of them can be empty. Nominatim
 * display names are long. Saved names are capped at MAX_NAME_LENGTH (60).
 */
import type { FoundRoute, LatLng, RouteSuggestion, SavedSearch, WalkUnit } from '../types.ts';

export type DevDataset = 'worst' | 'empty' | 'one' | 'huge';
export const DEV_DATASETS: DevDataset[] = ['worst', 'empty', 'one', 'huge'];

export interface DevFixture {
  originName: string;
  destName: string;
  origin: LatLng;
  destination: LatLng;
  unit: WalkUnit;
  originBudget: number;
  destBudget: number;
  linkedWalk: boolean;
  routes: FoundRoute[];
  suggestion: RouteSuggestion | null;
  saved: SavedSearch[];
}

function readDataset(): DevDataset | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('data');
  return DEV_DATASETS.includes(value as DevDataset) ? (value as DevDataset) : null;
}

export const devDataset: DevDataset | null = readDataset();

const OBELISCO: LatLng = { lat: -34.6037, lng: -58.3816 };
const PALERMO: LatLng = { lat: -34.5889, lng: -58.4306 };

/** Full Nominatim display name: what a picked suggestion puts in the field. */
const LONG_ORIGIN =
  'Avenida Presidente Roque Sáenz Peña 1110, San Nicolás, Buenos Aires, Comuna 1, Ciudad Autónoma de Buenos Aires, C1035AAT, Argentina';
/** A map tap with no address: the field shows the coordinates. */
const COORD_DEST = '-34.58890, -58.43060';

function stop(
  id: string,
  name: string,
  near: LatLng,
  walkMeters: number,
  walkSeconds: number | null,
): FoundRoute['boardStop'] {
  return {
    id,
    name,
    lat: near.lat + 0.002,
    lng: near.lng - 0.001,
    walkMeters,
    walkSeconds,
    walkSource: walkSeconds == null ? 'straight' : 'network',
  };
}

function route(
  line: string,
  routeName: string,
  routeDesc: string,
  board: FoundRoute['boardStop'],
  alight: FoundRoute['alightStop'],
): FoundRoute {
  return {
    line,
    routeName,
    routeDesc,
    boardStop: board,
    alightStop: alight,
    shape: [
      [board.lat, board.lng],
      [(board.lat + alight.lat) / 2 + 0.004, (board.lng + alight.lng) / 2],
      [alight.lat, alight.lng],
    ],
  };
}

const WORST_ROUTES: FoundRoute[] = [
  // Long description, long stop names, 4-digit meters.
  route(
    '152',
    'Ramal Olivos - Estación Retiro por Avenida Santa Fe, Avenida Cabildo y Avenida Maipú',
    '',
    stop('s1', 'Avenida Presidente Figueroa Alcorta y Avenida Sarmiento (Planetario Galileo Galilei)', OBELISCO, 1284, 1180),
    stop('s2', 'Estación Retiro Mitre - Terminal de Ómnibus - Dársena D - Plataforma 34', PALERMO, 2487, 2105),
  ),
  // Shortest stop names, 40 s walk (must not read "0 min").
  route('5', '5', '', stop('s3', 'Lima', OBELISCO, 12, 40), stop('s4', 'Uriburu', PALERMO, 9, 31)),
  // Long line label.
  route(
    'Diferencial 60',
    'Constitución - Escobar / Tigre por Panamericana (servicio diferencial semirrápido)',
    'Constitución - Escobar / Tigre por Panamericana (servicio diferencial semirrápido)',
    stop('s5', 'Bernardo de Irigoyen 1010', OBELISCO, 430, 360),
    stop('s6', 'Avenida Santa Fe 4502', PALERMO, 610, 520),
  ),
  // GTFS long name only: route_short_name empty.
  route(
    '',
    'Metrobus Juan B. Justo',
    '',
    stop('s7', 'Juan B. Justo y Corrientes', OBELISCO, 800, 690),
    stop('s8', 'Juan B. Justo y Santa Fe', PALERMO, 520, 450),
  ),
  // No walk provider: straight meters only. Empty stop name.
  route('109', '109', '', stop('s9', '', OBELISCO, 2499, null), stop('s10', 'Plaza Italia', PALERMO, 150, null)),
  // Alphanumeric line, typical length.
  route(
    '39A',
    'Barracas - Chacarita',
    '',
    stop('s11', 'Avenida de Mayo 1370', OBELISCO, 300, 250),
    stop('s12', 'Jorge Newbery 1651', PALERMO, 700, 600),
  ),
];

function saved(partial: Partial<SavedSearch> & Pick<SavedSearch, 'id' | 'name'>): SavedSearch {
  return {
    origin: OBELISCO,
    originName: 'Avenida Corrientes 1234, San Nicolás',
    destination: PALERMO,
    destName: 'Avenida Santa Fe 3253, Palermo',
    unit: 'minutes',
    originBudget: 8,
    destBudget: 8,
    linkedWalk: true,
    createdAt: 1_765_000_000_000,
    ...partial,
  };
}

const WORST_SAVED: SavedSearch[] = [
  // 59 characters, near MAX_NAME_LENGTH (60).
  saved({
    id: 'w1',
    name: 'Casa de la abuela Ñata (Villa Pueyrredón) → Hospital Durand',
    originName: LONG_ORIGIN,
    destName: 'Hospital General de Agudos Dr. Carlos G. Durand, Avenida Díaz Vélez 5044, Caballito',
    unit: 'meters',
    originBudget: 2500,
    destBudget: 150,
    linkedWalk: false,
  }),
  saved({ id: 'w2', name: 'Jo' }),
  // One unbreakable token, from a pasted URL-like name.
  saved({
    id: 'w3',
    name: 'Corrientes1234→SantaFe3253(laburo-turno-noche)',
    originName: '-34.60370, -58.38160',
    destName: '-34.58890, -58.43060',
  }),
  // Same point twice: no direction to draw.
  saved({
    id: 'w4',
    name: '🏠 Casa',
    origin: PALERMO,
    originName: 'Avenida Santa Fe 3253, Palermo',
    destination: PALERMO,
    destName: 'Avenida Santa Fe 3253, Palermo',
  }),
  saved({
    id: 'w5',
    name: 'Facultad',
    destination: { lat: OBELISCO.lat + 0.03, lng: OBELISCO.lng },
    destName: 'Ciudad Universitaria, Pabellón 2',
    unit: 'minutes',
    originBudget: 30,
    destBudget: 30,
    linkedWalk: false,
  }),
];

const NAMES = ['Casa → Trabajo', 'Gimnasio', 'Mamá', 'Club', 'Facultad', 'Médico', 'Centro', 'Cine'];

function hugeRoutes(): FoundRoute[] {
  return Array.from({ length: 120 }, (_, i) =>
    route(
      String(i + 1) + (i % 7 === 0 ? 'A' : ''),
      `Ramal ${i + 1}`,
      '',
      stop(`hb${i}`, `Avenida Rivadavia ${1000 + i * 37}`, OBELISCO, 100 + i * 15, 80 + i * 12),
      stop(`ha${i}`, `Avenida Córdoba ${3000 + i * 41}`, PALERMO, 120 + i * 13, 95 + i * 11),
    ),
  );
}

function hugeSaved(): SavedSearch[] {
  // MAX_SAVED_SEARCHES is 50.
  return Array.from({ length: 50 }, (_, i) =>
    saved({
      id: `h${i}`,
      name: `${NAMES[i % NAMES.length]} ${i + 1}`,
      destination: { lat: PALERMO.lat + Math.sin(i) * 0.02, lng: PALERMO.lng + Math.cos(i) * 0.02 },
    }),
  );
}

function base(): Omit<DevFixture, 'routes' | 'suggestion' | 'saved'> {
  return {
    originName: 'Avenida Corrientes 1234, San Nicolás',
    destName: 'Avenida Santa Fe 3253, Palermo',
    origin: OBELISCO,
    destination: PALERMO,
    unit: 'minutes',
    originBudget: 8,
    destBudget: 8,
    linkedWalk: true,
  };
}

export function devFixture(): DevFixture | null {
  switch (devDataset) {
    case 'worst':
      return {
        ...base(),
        originName: LONG_ORIGIN,
        destName: COORD_DEST,
        unit: 'meters',
        originBudget: 2500,
        destBudget: 150,
        linkedWalk: false,
        routes: WORST_ROUTES,
        suggestion: null,
        saved: WORST_SAVED,
      };
    case 'empty':
      return {
        ...base(),
        routes: [],
        // One line only: checks the singular form.
        suggestion: { count: 1, unit: 'meters', originBudget: 2500, destBudget: 1350 },
        saved: [],
      };
    case 'one':
      return { ...base(), routes: WORST_ROUTES.slice(5, 6), suggestion: null, saved: WORST_SAVED.slice(1, 2) };
    case 'huge':
      return { ...base(), routes: hugeRoutes(), suggestion: null, saved: hugeSaved() };
    default:
      return null;
  }
}
