import type { BuildingPart } from '../content/schema.ts';
import { AISLE_OUTER, BAY, HALL_LENGTH, NAVE_HALF, NAVE_HEIGHT, TRANSEPT_OUTER, TRANSEPT_Z, VAULT_RADIUS, VAULT_SPRING, type Vec3 } from './layout.ts';
import { lerp, type Stop } from './stops.ts';

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** How far each part rises when the hall is fully apart, in metres. The columns stay on the ground. */
const LIFT: Record<BuildingPart, number> = { columns: 0, girders: 22, ribs: 34, glass: 62 };
export const liftOf = (part: BuildingPart, apart: number) => LIFT[part] * apart;

const TARGET_WHOLE: Vec3 = [0, 12, -HALL_LENGTH / 2];
const TARGET_APART: Vec3 = [0, 44, -HALL_LENGTH / 2];

/** What the camera looks at, and from how far, as the hall comes apart. */
export const buildTarget = (apart: number) => lerp(TARGET_WHOLE, TARGET_APART, apart);
export const buildDistance = (apart: number) => 88 + 54 * apart;
/** Moves the picture right, clear of the labels, and up, clear of the toolbar. In metres at the target. */
export const buildOffset = (apart: number): Vec3 => [-0.17 * buildDistance(apart), 0.06 * buildDistance(apart), 0];

/** The hall from outside. It is not one of the teaching stops, and the camera cuts to it. */
export const BUILD_VIEW: Stop = {
  target: TARGET_WHOLE,
  exhibitRadius: 40,
  azimuth: rad(38),
  azimuthRange: Infinity,
  polar: rad(74),
  polarMin: rad(35),
  polarMax: rad(86),
  distance: buildDistance(0),
  distanceMin: 50,
  distanceMax: 180,
  pan: [0, 0, 0],
};

/** The point on each part that its label line leads to, before the part is lifted. */
export const PART_ANCHORS: Record<BuildingPart, Vec3> = {
  glass: [-BAY, VAULT_SPRING + VAULT_RADIUS, TRANSEPT_Z],
  ribs: [-TRANSEPT_OUTER, VAULT_SPRING + VAULT_RADIUS * 0.75, TRANSEPT_Z + VAULT_RADIUS * 0.66],
  girders: [-NAVE_HALF, NAVE_HEIGHT + 0.7, 0],
  columns: [-AISLE_OUTER, 4, 0],
};
