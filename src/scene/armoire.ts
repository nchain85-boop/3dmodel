import {
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Pugin's armoire, from the description in the V&A record O8162. In metres, standing on y = 0 and facing +z.
 * The record does not say in which order the shields stand, or their colours.
 */
const WIDTH = 3.085;
const DEPTH = 0.61;
/** The front of the doors. */
const FACE = 0.2;
/** Four pilasters divide the front into two narrow bays and a wide one. */
const PILASTERS = [-1.45, -0.6, 0.6, 1.45];
const DOOR_FOOT = 0.32;
const DOOR_TOP = 1.86;
const CORNICE = 2.06;
const GALLERY = 2.17;

type Part = 'oak' | 'carving' | 'brass' | 'lining' | 'shield';
type Parts = Record<Part, BufferGeometry[]>;

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new BoxGeometry(w, h, d).translate(x, y, z);

const tube = (points: [number, number][], z: number, radius: number, closed = false) =>
  new TubeGeometry(new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, z)), closed), points.length > 8 ? points.length * 2 : points.length * 4, radius, 6, closed);

const ring = (radius: number, thickness: number, x: number, y: number, z: number) =>
  new TorusGeometry(radius, thickness, 6, radius > 0.05 ? 20 : 12).translate(x, y, z);

const ball = (radius: number, x: number, y: number, z: number, stretch = 1) =>
  new SphereGeometry(radius, 8, 6).scale(1, stretch, 1).translate(x, y, z);

const slab = (shape: Shape, depth: number, x: number, y: number, z: number) =>
  new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }).translate(x, y, z);

/** Four lobes round a point. */
const quatrefoil = (radius: number, x: number, y: number, z: number) =>
  [0, 1, 2, 3].map((i) => {
    const angle = (i * Math.PI) / 2;
    return ring(radius * 0.48, radius * 0.13, x + radius * 0.5 * Math.cos(angle), y + radius * 0.5 * Math.sin(angle), z);
  });

/** Half of a pointed arch, from the springing to the point. */
const archSide = (x: number, half: number, foot: number, spring: number, point: number, side: number): [number, number][] => [
  [x + side * half, foot],
  [x + side * half, spring],
  [x + side * half * 0.82, spring + (point - spring) * 0.45],
  [x + side * half * 0.3, spring + (point - spring) * 0.8],
  [x, point],
];

/** A square base, a shaft carved with scales, a collar and a leafy capital. */
function pilaster(parts: Parts, x: number) {
  const z = FACE + 0.02;
  parts.oak.push(box(0.17, 0.3, 0.17, x, 0.15, z), box(0.2, 0.05, 0.2, x, 0.32, z));
  parts.oak.push(new CylinderGeometry(0.062, 0.062, DOOR_TOP - DOOR_FOOT, 8).translate(x, (DOOR_TOP + DOOR_FOOT) / 2, z + 0.02));
  for (const y of [0.4, 1.02, 1.08, 1.8]) parts.oak.push(box(0.15, 0.03, 0.15, x, y, z + 0.02));
  for (let y = 0.47; y < 1.76; y += 0.06) {
    if (y > 0.97 && y < 1.13) continue;
    const row = Math.round((y - 0.47) / 0.06) % 2;
    for (const dx of row ? [-0.018, 0.018] : [-0.036, 0, 0.036])
      parts.carving.push(new ConeGeometry(0.019, 0.055, 4).rotateX(Math.PI).translate(x + dx, y, z + 0.08));
  }
  parts.carving.push(new CylinderGeometry(0.115, 0.062, 0.13, 8).translate(x, 1.9, z + 0.02));
  for (const dx of [-0.075, -0.025, 0.025, 0.075]) parts.carving.push(ball(0.028, x + dx, 1.94, z + 0.11, 1.3));
  parts.oak.push(box(0.24, 0.05, 0.22, x, 1.985, z));
}

/** A framed door: the frame stands proud of its field. */
function frame(parts: Parts, x: number, width: number, rails: number[]) {
  const stile = 0.07;
  const middle = (DOOR_FOOT + DOOR_TOP) / 2;
  for (const side of [-1, 1])
    parts.oak.push(box(stile, DOOR_TOP - DOOR_FOOT, 0.05, x + side * (width / 2 - stile / 2), middle, FACE + 0.025));
  for (const y of rails) parts.oak.push(box(width - stile * 2, stile, 0.05, x, y, FACE + 0.025));
}

/** Leafy brass strap from the edge of a door towards its middle. */
function hinge(parts: Parts, x: number, y: number, towards: number, length: number) {
  const z = FACE + 0.06;
  parts.brass.push(box(length, 0.022, 0.012, x + (towards * length) / 2, y, z));
  for (const at of [0.35, 0.7])
    for (const up of [-1, 1])
      parts.brass.push(ring(0.026, 0.007, x + towards * length * at, y + up * 0.032, z));
  parts.brass.push(ball(0.028, x + towards * length, y, z), ball(0.018, x, y, z + 0.005));
}

function lock(parts: Parts, x: number, y: number) {
  const z = FACE + 0.055;
  parts.brass.push(box(0.045, 0.16, 0.012, x, y, z), ring(0.024, 0.007, x, y - 0.045, z + 0.018));
}

function outerDoor(parts: Parts, side: number) {
  const width = 0.68;
  const x = side * 1.025;
  const left = x - width / 2 + 0.07;
  const inner = width - 0.14;
  frame(parts, x, width, [DOOR_FOOT + 0.035, 0.82, DOOR_TOP - 0.035]);
  const z = FACE + 0.015;

  // Below: curved strapwork with leaves.
  const low = { y: 0.587, h: 0.36 };
  for (const flip of [-1, 1]) {
    const wave = Array.from({ length: 13 }, (_, i): [number, number] => [
      left + 0.02 + ((inner - 0.04) * i) / 12,
      low.y + flip * 0.125 * Math.sin((i / 12) * Math.PI * 3),
    ]);
    parts.carving.push(tube(wave, z, 0.013));
  }
  for (const i of [1, 3, 5]) {
    const cx = left + 0.02 + ((inner - 0.04) * i) / 6;
    parts.carving.push(...quatrefoil(0.055, cx, low.y, z), ball(0.016, cx, low.y, z));
    for (const up of [-1, 1]) parts.carving.push(ball(0.022, cx, low.y + up * 0.15, z, 1.2));
  }

  // Above: upright tracery under a rose of four quatrefoils.
  const rose = 1.53;
  const lights = 4;
  const half = inner / lights / 2;
  for (let i = 0; i < lights; i++) {
    const cx = left + half * (2 * i + 1);
    for (const s of [-1, 1]) parts.carving.push(tube(archSide(cx, half * 0.92, 0.87, 1.12, 1.26, s), z, 0.01));
    parts.carving.push(...quatrefoil(0.03, cx, 1.12, z));
  }
  for (const i of [-1, 1])
    for (const s of [-1, 1]) parts.carving.push(tube(archSide(x + (i * inner) / 4, inner / 4 - 0.01, 1.1, 1.22, 1.4, s), z + 0.006, 0.013));
  for (const s of [-1, 1]) parts.carving.push(tube(archSide(x, inner / 2 - 0.012, 1.2, 1.42, 1.79, s), z + 0.01, 0.015));
  parts.carving.push(ring(0.135, 0.014, x, rose, z + 0.01));
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const)
    parts.carving.push(...quatrefoil(0.048, x + dx * 0.068, rose + dy * 0.068, z + 0.01));
  for (const s of [-1, 1]) parts.carving.push(...quatrefoil(0.04, x + s * 0.2, 1.72, z));

  const outside = x + side * (width / 2 - 0.01);
  for (const y of [0.5, 1.64]) hinge(parts, outside, y, -side, 0.24);
  lock(parts, x - side * (width / 2 - 0.035), 1.05);
}

/** The middle doors are filled with brass: three twisted columns, a net of ogees, and two fleurs-de-lis. */
function middleDoor(parts: Parts, side: number) {
  const width = 0.51;
  const x = side * 0.262;
  const inner = width - 0.14;
  const foot = DOOR_FOOT + 0.07;
  const top = DOOR_TOP - 0.07;
  frame(parts, x, width, [DOOR_FOOT + 0.035, DOOR_TOP - 0.035]);
  parts.lining.push(box(inner, top - foot, 0.01, x, (foot + top) / 2, FACE - 0.03));
  const z = FACE + 0.015;

  for (const i of [-1, 0, 1]) {
    const column = new CylinderGeometry(0.013, 0.013, 1.08, 6, 24);
    const at = column.attributes.position!;
    for (let k = 0; k < at.count; k++) {
      const turn = at.getY(k) * 9;
      const [px, pz] = [at.getX(k), at.getZ(k)];
      at.setXYZ(k, px * Math.cos(turn) - pz * Math.sin(turn), at.getY(k), px * Math.sin(turn) + pz * Math.cos(turn));
    }
    column.computeVertexNormals();
    const cx = x + (i * inner) / 3.1;
    parts.brass.push(column.translate(cx, foot + 0.54, z + 0.012));
    for (const y of [foot + 0.02, foot + 0.54, foot + 1.08]) parts.brass.push(ball(0.022, cx, y, z + 0.012, 0.7));
  }
  const cells = 7;
  for (let c = 0; c < 4; c++)
    for (const s of [-1, 1]) {
      const cx = x - inner / 2 + (inner * (c + 0.5)) / 4;
      const line = Array.from({ length: cells * 4 + 1 }, (_, i): [number, number] => [
        cx + (s * inner * (1 - Math.cos((i / 4) * Math.PI))) / 16,
        foot + ((top - foot - 0.22) * i) / (cells * 4),
      ]);
      parts.brass.push(tube(line, z - 0.004, 0.0055));
    }
  for (const s of [-1, 1]) {
    const cx = x + s * inner * 0.25;
    const y = top - 0.13;
    parts.brass.push(ball(0.022, cx, y + 0.02, z, 2.6), box(0.075, 0.012, 0.014, cx, y - 0.03, z));
    for (const t of [-1, 1]) parts.brass.push(tube([[cx, y - 0.07], [cx + t * 0.02, y], [cx + t * 0.05, y + 0.035], [cx + t * 0.055, y]], z, 0.008));
  }
  parts.brass.push(box(inner, 0.014, 0.014, x, top - 0.215, z));

  const outside = x + side * (width / 2 - 0.01);
  for (const y of [0.42, 1.09, 1.76]) hinge(parts, outside, y, -side, 0.075);
  if (side > 0) lock(parts, x - width / 2 + 0.05, 1.05);
}

/** The aprons between the feet. The outer ones have a double-curved edge. */
function aprons(parts: Parts) {
  const [a, b, c, d] = PILASTERS as [number, number, number, number];
  for (const [from, to] of [[a, b], [c, d]] as const) {
    const w = to - from;
    const shape = new Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.08, 0);
    shape.bezierCurveTo(0.1, 0.13, w * 0.42, 0.06, w / 2, 0.2);
    shape.bezierCurveTo(w * 0.58, 0.06, w - 0.1, 0.13, w - 0.08, 0);
    shape.lineTo(w, 0);
    shape.lineTo(w, 0.3);
    shape.lineTo(0, 0.3);
    parts.oak.push(slab(shape, 0.05, from, 0, FACE - 0.04));
  }
  parts.oak.push(box(c - b, 0.16, 0.05, 0, 0.22, FACE - 0.015));
  for (const s of [-1, 1]) parts.oak.push(box(0.16, 0.08, 0.05, s * 0.5, 0.1, FACE - 0.015));
}

function shield(parts: Parts, x: number, device: 'monogram' | 'compasses' | 'inverted-t') {
  const outline = new Shape();
  outline.moveTo(-0.095, 0.115);
  outline.lineTo(0.095, 0.115);
  outline.lineTo(0.095, -0.01);
  outline.quadraticCurveTo(0.085, -0.09, 0, -0.135);
  outline.quadraticCurveTo(-0.085, -0.09, -0.095, -0.01);
  const y = GALLERY + 0.132;
  const z = FACE + 0.1;
  parts.shield.push(slab(outline, 0.025, x, y, z));
  const front = z + 0.03;
  if (device === 'monogram') {
    parts.oak.push(box(0.016, 0.12, 0.01, x - 0.04, y + 0.01, front));
    parts.oak.push(new TorusGeometry(0.042, 0.008, 8, 16, Math.PI * 1.4).rotateZ(Math.PI * 0.3).translate(x + 0.035, y + 0.01, front));
  } else if (device === 'compasses') {
    for (const s of [-1, 1]) parts.oak.push(box(0.012, 0.15, 0.01, 0, 0, 0).rotateZ(s * 0.35).translate(x + s * 0.026, y + 0.005, front));
    parts.oak.push(ball(0.014, x, y + 0.08, front));
  } else {
    parts.oak.push(box(0.016, 0.12, 0.01, x, y + 0.015, front), box(0.09, 0.016, 0.01, x, y - 0.045, front));
  }
}

/** Openwork of round leaves, pine cones and flowers in turn, broken by the shields. */
function gallery(parts: Parts) {
  const z = FACE + 0.08;
  const top = GALLERY + 0.2;
  parts.oak.push(box(WIDTH - 0.1, 0.02, 0.05, 0, GALLERY + 0.01, z));
  const twist = Array.from({ length: 121 }, (_, i) => new Vector3(
    -WIDTH / 2 + 0.06 + ((WIDTH - 0.12) * i) / 120,
    top + 0.009 * Math.cos(i * 0.9),
    z + 0.009 * Math.sin(i * 0.9),
  ));
  for (const turn of [1, -1])
    parts.carving.push(new TubeGeometry(new CatmullRomCurve3(twist.map((p) => new Vector3(p.x, top + turn * (p.y - top), z + turn * (p.z - z)))), 240, 0.009, 6));
  const count = 18;
  for (let i = 0; i < count; i++) {
    const x = -WIDTH / 2 + 0.05 + ((WIDTH - 0.1) * (i + 0.5)) / count;
    if (PILASTERS.some((p) => Math.abs(p - x) < 0.13)) continue;
    const y = GALLERY + 0.105;
    parts.carving.push(ring(0.072, 0.011, x, y, z));
    if (i % 2) parts.carving.push(ball(0.032, x, y, z, 1.5));
    else parts.carving.push(...quatrefoil(0.05, x, y, z), ball(0.014, x, y, z + 0.01));
    parts.carving.push(ball(0.018, x, top + 0.03, z, 1.5));
  }
  shield(parts, PILASTERS[0]!, 'monogram');
  shield(parts, PILASTERS[1]!, 'compasses');
  shield(parts, PILASTERS[2]!, 'inverted-t');
  shield(parts, PILASTERS[3]!, 'monogram');
}

/** Linenfold on the ends: upright folds between a top and a bottom rail. */
function ends(parts: Parts) {
  for (const side of [-1, 1]) {
    const x = side * 1.475;
    for (const y of [0.36, 1.05, 1.82]) parts.oak.push(box(0.05, 0.07, 0.4, x, y, -0.06));
    for (const middle of [0.705, 1.435])
      for (let i = 0; i < 6; i++)
        parts.carving.push(new CylinderGeometry(0.022, 0.022, 0.56, 6).translate(x, middle, -0.215 + i * 0.062));
  }
}

function build(): Record<Part, BufferGeometry> {
  const parts: Parts = { oak: [], carving: [], brass: [], lining: [], shield: [] };
  // The case is hollow behind the brass, so the red lining can be seen.
  parts.oak.push(box(0.88, 1.76, 0.46, -1.03, 1.17, -0.04), box(0.88, 1.76, 0.46, 1.03, 1.17, -0.04));
  parts.oak.push(box(1.2, 1.76, 0.36, 0, 1.17, -0.09), box(1.2, 0.2, 0.1, 0, 1.95, 0.14));
  for (const x of PILASTERS) pilaster(parts, x);
  aprons(parts);
  for (const side of [-1, 1]) {
    outerDoor(parts, side);
    middleDoor(parts, side);
    // The right-hand middle door carries a slender pilaster with a spear-shaped head.
    if (side > 0) {
      parts.oak.push(new CylinderGeometry(0.02, 0.02, DOOR_TOP - DOOR_FOOT - 0.12, 8).translate(0, 1.03, FACE + 0.065));
      parts.carving.push(new ConeGeometry(0.035, 0.12, 4).translate(0, 1.86, FACE + 0.065));
    }
  }
  // Rails between the capitals, a ribbon twined round a rod, and the cornice.
  parts.oak.push(box(WIDTH - 0.12, 0.05, 0.5, 0, 2.03, -0.02), box(WIDTH, 0.05, DEPTH, 0, CORNICE + 0.05, 0));
  parts.oak.push(box(WIDTH - 0.04, 0.05, DEPTH - 0.04, 0, CORNICE + 0.095, 0));
  for (let i = 0; i < 38; i++) parts.carving.push(box(0.045, 0.045, 0.03, -1.48 + i * 0.08, CORNICE + 0.005, 0.27));
  for (let i = 1; i < 3; i++)
    parts.carving.push(
      tube(Array.from({ length: 61 }, (_, k): [number, number] => [-1.42 + (2.84 * k) / 60, 1.925 + (i === 1 ? 1 : -1) * 0.022 * Math.sin(k)]), FACE + 0.035, 0.008),
    );
  gallery(parts);
  ends(parts);

  // Merged by colour, so all this carving costs only a few draw calls.
  const merged = {} as Record<Part, BufferGeometry>;
  for (const [part, list] of Object.entries(parts) as [Part, BufferGeometry[]][]) {
    merged[part] = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
    for (const g of list) g.dispose();
  }
  return merged;
}

let built: ReturnType<typeof build> | undefined;
/** Built once, the first time it is drawn. */
export const armoireParts = () => (built ??= build());
