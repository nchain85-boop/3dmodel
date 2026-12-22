import type { ExhibitId, StopId } from '../content/schema.ts';
import { EXHIBIT_POSITIONS, insideHall, obstacles, PLINTHS, type Vec3 } from './layout.ts';
import { cameraAt, STOPS, type Stop } from './stops.ts';

/** Room the camera keeps from the glass, the floor and the exhibit, in metres. */
export const ROOM = 0.3;

/** Wide, flat exhibits, with their height above the plinth. A box fits them better than a ball. */
const FLAT: Partial<Record<StopId, number>> = {
  'pugin-armoire': 2.45,
  'walmsley-tablecloth': 2.87,
  'nasmyth-steam-hammer': 4.6,
};

/** True when a point is clear of an exhibit. */
export function clearOf([x, y, z]: Vec3, id: StopId, room = ROOM): boolean {
  const { target, exhibitRadius } = STOPS[id];
  const tall = FLAT[id];
  if (tall === undefined) return Math.hypot(x - target[0], y - target[1], z - target[2]) > exhibitRadius + room - ROOM;
  const [ex, , ez] = EXHIBIT_POSITIONS[id as ExhibitId];
  const { width, height, depth } = PLINTHS[id as ExhibitId]!;
  return Math.abs(x - ex) > depth / 2 + room || Math.abs(z - ez) > width / 2 + room || y > height + tall + room;
}

/** About how much room an exhibit takes up: half its size along x and z, and its height from the floor. */
export function sizeOf(id: StopId): { half: [x: number, z: number]; bottom: number; top: number } {
  const { target, exhibitRadius } = STOPS[id];
  const tall = FLAT[id];
  // The balls that keep the camera away are about twice as wide as what stands in them.
  const r = exhibitRadius / 2;
  if (tall === undefined) return { half: [r, r], bottom: target[1] - r, top: target[1] + r };
  const { width, height, depth } = PLINTHS[id as ExhibitId]!;
  return { half: [depth / 2, width / 2], bottom: height, top: height + tall };
}

export interface Range {
  near: number;
  far: number;
}

const STEPS = 180;
const TURN = (2 * Math.PI) / STEPS;
const STRIDE = 0.1;
/** The most that the limits may change along the way round, in metres per radian, so that the camera glides past a column. */
const SLOPE = 8;

/** Keeps a ring of numbers from changing faster than SLOPE. `pick` is min to stay below them and max to stay above. */
function eased(ring: number[], pick: typeof Math.min, sign: 1 | -1) {
  const out = [...ring];
  for (const by of [1, -1])
    for (let n = 0; n < 2 * STEPS; n++) {
      const i = (((by * n) % STEPS) + STEPS) % STEPS;
      const before = (i - by + STEPS) % STEPS;
      out[i] = pick(out[i]!, out[before]! + sign * SLOPE * TURN);
    }
  return out;
}

/** How near and how far the camera may stand on every side of a stop, for one target and one height of view. */
export function ringAround(id: StopId, target: Vec3, polar: number): (azimuth: number) => Range {
  const stop: Stop = { ...STOPS[id], target };
  const around = obstacles.filter(({ x, z, radius }) => Math.hypot(x - target[0], z - target[2]) < stop.distanceMax + radius);
  const isFree = (p: Vec3) => insideHall(p, ROOM) && around.every(({ x, z, radius }) => Math.hypot(p[0] - x, p[2] - z) > radius);
  const near: number[] = [];
  const far: number[] = [];
  for (let i = 0; i < STEPS; i++) {
    const at = (distance: number) => cameraAt(stop, { azimuth: i * TURN, polar, distance });
    let d = stop.distanceMin;
    while (d < stop.distanceMax && !clearOf(at(d), id, ROOM + 0.1)) d += STRIDE;
    near.push(d);
    while (d + STRIDE <= stop.distanceMax && isFree(at(d + STRIDE))) d += STRIDE;
    far.push(d);
  }
  const nearest = eased(near, Math.max, -1);
  const farthest = eased(far, Math.min, 1);
  return (azimuth) => {
    const turns = (((azimuth / TURN) % STEPS) + STEPS) % STEPS;
    const i = Math.floor(turns) % STEPS;
    const j = (i + 1) % STEPS;
    const t = turns - Math.floor(turns);
    // Between two directions, the stricter of both holds.
    const range = { near: Math.max(nearest[i]!, nearest[j]!), far: farthest[i]! + (farthest[j]! - farthest[i]!) * t };
    return { near: Math.min(range.near, range.far), far: range.far };
  };
}

export const within = (distance: number, { near, far }: Range) => Math.min(far, Math.max(near, distance));

/** The shortest turn from one angle to another, between -PI and PI. */
export const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** True when a straight move from here could pass through the exhibit, so the camera must first come back round to the front. */
export const isRoundTheBack = (id: StopId, azimuth: number) =>
  Math.abs(turnTo(STOPS[id].azimuth, azimuth)) > STOPS[id].azimuthRange + 0.01;

/** Visitors go all the way round everything except the hall itself. */
export const canGoRound = (id: StopId) => id !== 'overview';
