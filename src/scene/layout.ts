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

/** Where the columns stand, by row. The transept is clear of them from wall to wall. */
export const COLUMN_ROWS = Array.from({ length: BAYS + 1 }, (_, i) => -i * BAY)
  .filter((z) => z >= TRANSEPT_FRONT - 0.1 || z <= TRANSEPT_BACK + 0.1)
  .map((z) => ({ z, isTranseptWall: Math.abs(z - TRANSEPT_FRONT) < 0.1 || Math.abs(z - TRANSEPT_BACK) < 0.1 }));

/** The transept was built around elms already growing in Hyde Park. */
export const ELMS = [
  { x: -15, z: TRANSEPT_Z - 7.6, height: 14, seed: 11 },
  { x: -17.5, z: TRANSEPT_Z + 7.4, height: 13, seed: 23 },
];

/** What the camera must go round when it circles an exhibit, seen from above. */
export const obstacles = [
  ...COLUMN_ROWS.flatMap(({ z }) => [-AISLE_OUTER, -NAVE_HALF, NAVE_HALF, AISLE_OUTER].map((x) => ({ x, z, radius: 0.6 }))),
  ...ELMS.map(({ x, z, height }) => ({ x, z, radius: height * 0.33 })),
];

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

/** Small exhibits stand on a plinth to be seen, and large ones on a low stand that shows which is selected. */
export const PLINTHS: Partial<Record<ExhibitId, { width: number; height: number; depth: number }>> = {
  'nasmyth-steam-hammer': { width: 4.7, height: 0.3, depth: 2.1 },
  'walmsley-tablecloth': { width: 3.5, height: 0.2, depth: 1.4 },
  'minton-centrepiece': { width: 1, height: 0.95, depth: 1 },
  'gueyton-casket': { width: 1.3, height: 1, depth: 0.9 },
  'pugin-armoire': { width: 3.4, height: 0.2, depth: 1 },
};

/** Aisle exhibits face the nave. The fountain looks the same from every side. */
export const facing = ([x]: Vec3) => (x === 0 ? 0 : x > 0 ? -Math.PI / 2 : Math.PI / 2);

/** Where a point on an exhibit is in the hall. */
export function onExhibit(id: ExhibitId, scale: number, [x, y, z]: Vec3): Vec3 {
  const [px, py, pz] = EXHIBIT_POSITIONS[id];
  const turn = facing(EXHIBIT_POSITIONS[id]);
  return [
    px + scale * (x * Math.cos(turn) + z * Math.sin(turn)),
    py + (PLINTHS[id]?.height ?? 0) + scale * y,
    pz + scale * (z * Math.cos(turn) - x * Math.sin(turn)),
  ];
}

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
