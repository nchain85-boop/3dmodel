import type { ExhibitId, StopId } from '../content/schema.ts';
import { EXHIBIT_POSITIONS, REACTIONS_POSITION, TRANSEPT_Z, type Vec3 } from './layout.ts';

/** One fixed camera stop. Angles are in radians; azimuth 0 looks from +z and polar 0 looks straight down. */
export interface Stop {
  target: Vec3;
  /** The camera never comes closer than this to the target. */
  exhibitRadius: number;
  azimuth: number;
  /** How far round to each side counts as the front, from where the camera can leave in a straight line.
   * In the overview it is also as far as the user can turn. */
  azimuthRange: number;
  polar: number;
  polarMin: number;
  polarMax: number;
  distance: number;
  distanceMin: number;
  distanceMax: number;
  /** How far the user can shift the view from the middle of the exhibit, along x, y and z. */
  pan: Vec3;
}

export const FIELD_OF_VIEW = 58;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Exhibits in the aisles are seen from the nave. */
function aisleStop([x, , z]: Vec3, lookAtHeight: number, exhibitRadius: number, distance: number, pan: Vec3): Stop {
  return {
    target: [x, lookAtHeight, z],
    exhibitRadius,
    azimuth: rad(x > 0 ? -90 : 90),
    azimuthRange: rad(38),
    polar: rad(82),
    polarMin: rad(62),
    polarMax: rad(92),
    distance,
    distanceMin: exhibitRadius + 1,
    distanceMax: 10.5,
    pan,
  };
}

const at = (id: ExhibitId) => EXHIBIT_POSITIONS[id];

export const STOPS: Record<StopId, Stop> = {
  overview: {
    target: [0, 8.6, TRANSEPT_Z],
    exhibitRadius: 9,
    azimuth: 0,
    azimuthRange: rad(24),
    polar: rad(98),
    polarMin: rad(72),
    polarMax: rad(104),
    distance: 23.5,
    distanceMin: 14,
    distanceMax: 24,
    pan: [0, 0, 0],
  },
  'nasmyth-steam-hammer': { ...aisleStop(at('nasmyth-steam-hammer'), 2.55, 2.9, 7, [0.4, 1.3, 1.4]), distanceMin: 2.2 },
  'walmsley-tablecloth': { ...aisleStop(at('walmsley-tablecloth'), 1.75, 1.6, 5.4, [0.3, 0.9, 1.1]), distanceMin: 1.5 },
  'osler-crystal-fountain': {
    target: [0, 4.4, TRANSEPT_Z],
    exhibitRadius: 5,
    azimuth: rad(84),
    azimuthRange: rad(18),
    polar: rad(92),
    polarMin: rad(60),
    polarMax: rad(98),
    distance: 13.5,
    distanceMin: 6.5,
    distanceMax: 23,
    pan: [1.2, 2.2, 1.2],
  },
  'minton-centrepiece': { ...aisleStop(at('minton-centrepiece'), 1.62, 0.85, 2.3, [0.2, 0.35, 0.3]), polar: rad(76), distanceMin: 1.15 },
  'gueyton-casket': { ...aisleStop(at('gueyton-casket'), 1.45, 0.8, 2.4, [0.2, 0.3, 0.4]), polar: rad(74), distanceMin: 1.15 },
  // Close enough to read the carving.
  'pugin-armoire': { ...aisleStop(at('pugin-armoire'), 1.6, 2.2, 6.1, [0.3, 1, 1.2]), distanceMin: 1.7 },
  reactions: aisleStop(REACTIONS_POSITION, 1.6, 2, 6.5, [0.3, 0.6, 0.6]),
};

export interface View {
  azimuth: number;
  polar: number;
  distance: number;
}

/** Camera position for a stop, at its starting view unless told otherwise. */
export function cameraAt(stop: Stop, view: Partial<View> = {}): Vec3 {
  const { azimuth = stop.azimuth, polar = stop.polar, distance = stop.distance } = view;
  const [x, y, z] = stop.target;
  const flat = distance * Math.sin(polar);
  return [x + flat * Math.sin(azimuth), y + distance * Math.cos(polar), z + flat * Math.cos(azimuth)];
}

export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Room the camera leaves around the fountain, which stands in the middle of the hall. */
const DETOUR = 9;

/** Camera position part of the way between two stops, 0 to 1. The path bends around the fountain. */
export function pathPoint(from: Vec3, to: Vec3, t: number): Vec3 {
  const p = lerp(from, to, t);
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dz);
  if (length === 0) return p;
  const [cx, , cz] = EXHIBIT_POSITIONS['osler-crystal-fountain'];
  // Signed distance from the fountain to the straight line, measured across the direction of travel.
  const side = [-dz / length, dx / length] as const;
  const offset = (from[0] - cx) * side[0] + (from[2] - cz) * side[1];
  const nearest = ((cx - from[0]) * dx + (cz - from[2]) * dz) / length ** 2;
  if (nearest <= 0 || nearest >= 1 || Math.abs(offset) >= DETOUR) return p;
  const push = (offset < 0 ? -DETOUR : DETOUR) - offset;
  const bend = push * Math.sin(Math.PI * t);
  return [p[0] + side[0] * bend, p[1], p[2] + side[1] * bend];
}
