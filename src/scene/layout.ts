import type { ExhibitId } from '../content/schema.ts';

/** Metres. +x is the right-hand side, y is up, and the axis runs from the entrance at z = 0 towards -z. */
export type Vec3 = readonly [x: number, y: number, z: number];

/** The 24 ft grid unit of the 1851 building. */
export const BAY = 7.3;
export const BAYS = 9;
export const HALL_LENGTH = BAY * BAYS;

/** The nave is three units wide, with one-unit aisles. */
export const NAVE_HALF = 1.5 * BAY;
export const AISLE_OUTER = 2.5 * BAY;

/** The transept crosses bays three to five and projects one unit past each aisle. */
export const TRANSEPT_FRONT = -2 * BAY;
export const TRANSEPT_BACK = -5 * BAY;
export const TRANSEPT_Z = (TRANSEPT_FRONT + TRANSEPT_BACK) / 2;
export const TRANSEPT_OUTER = 3.5 * BAY;

/** 108 ft to the crown: a semicircle 72 ft wide standing on walls 22 m high. */
export const VAULT_SPRING = 22;
export const VAULT_RADIUS = NAVE_HALF;

export const AISLE_HEIGHT = 8;
export const NAVE_HEIGHT = 17;

const AISLE_X = 2 * BAY;

export const EXHIBIT_POSITIONS: Record<ExhibitId, Vec3> = {
  'nasmyth-steam-hammer': [AISLE_X, 0, -1.5 * BAY],
  'walmsley-tablecloth': [-AISLE_X, 0, -1.5 * BAY],
  'osler-crystal-fountain': [0, 0, TRANSEPT_Z],
  'minton-centrepiece': [-AISLE_X, 0, -5.5 * BAY],
  'gueyton-casket': [AISLE_X, 0, -5.5 * BAY],
  'pugin-armoire': [-AISLE_X, 0, -7.5 * BAY],
};
export const REACTIONS_POSITION: Vec3 = [AISLE_X, 0, -7.5 * BAY];

/** True when a point is inside the glass, above the floor and at least `margin` from both. */
export function insideHall([x, y, z]: Vec3, margin = 0): boolean {
  const ax = Math.abs(x);
  if (y < margin) return false;
  const alongNave = z <= -margin && z >= -HALL_LENGTH + margin;
  if (alongNave && ax <= NAVE_HALF - margin && y <= NAVE_HEIGHT - margin) return true;
  if (alongNave && ax <= AISLE_OUTER - margin && y <= AISLE_HEIGHT - margin) return true;
  const acrossTransept = Math.abs(z - TRANSEPT_Z) <= NAVE_HALF - margin && ax <= TRANSEPT_OUTER - margin;
  return acrossTransept && y <= VAULT_SPRING - margin;
}
