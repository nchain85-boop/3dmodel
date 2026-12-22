import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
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

export type ArmoirePart = 'oak' | 'carving' | 'brass' | 'lining' | 'shield';
type Part = ArmoirePart;
type Parts = Record<Part, BufferGeometry[]>;

/** How finely round shapes are cut: 1 for the page, more for the model that Blender works from. */
let fine = 1;

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new BoxGeometry(w, h, d).translate(x, y, z);

const tube = (points: [number, number][], z: number, radius: number, closed = false) =>
  new TubeGeometry(new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, z)), closed), (points.length > 8 ? points.length * 2 : points.length * 4) * fine, radius, 6 * fine, closed);

const ring = (radius: number, thickness: number, x: number, y: number, z: number) =>
  new TorusGeometry(radius, thickness, 6 * fine, (radius > 0.05 ? 20 : 12) * fine).translate(x, y, z);

const ball = (radius: number, x: number, y: number, z: number, stretch = 1) =>
  new SphereGeometry(radius, 8 * fine, 6 * fine).scale(1, stretch, 1).translate(x, y, z);

const slab = (shape: Shape, depth: number, x: number, y: number, z: number) =>
  new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 * fine }).translate(x, y, z);

/** Four lobes round a point. */
const quatrefoil = (radius: number, x: number, y: number, z: number) =>
  [0, 1, 2, 3].map((i) => {
    const angle = (i * Math.PI) / 2;
    return ring(radius * 0.48, radius * 0.13, x + radius * 0.5 * Math.cos(angle), y + radius * 0.5 * Math.sin(angle), z);
  });

/** Half of a pointed arch: straight up from the foot, then one arc from the springing to the point. */
function archSide(x: number, half: number, foot: number, spring: number, point: number, side: number): [number, number][] {
  const rise = point - spring;
  const radius = (half * half + rise * rise) / (2 * half);
  const sweep = Math.asin(Math.min(1, rise / radius));
  return [
    [x + side * half, foot],
    [x + side * half, (foot + spring) / 2],
    ...Array.from({ length: 8 }, (_, i): [number, number] => {
      const angle = (sweep * i) / 7;
      return [x + side * (half - radius + radius * Math.cos(angle)), spring + radius * Math.sin(angle)];
    }),
  ];
}

/** A carved leaf that grows up from the origin, faces +z and curls forward at its tip. */
function leaf(length: number, width: number, curl: number, lobes = 4) {
  const rows = lobes * 3 * fine;
  const columns = 4 * fine;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    // Narrow at the stalk, wide in the middle, with a scalloped edge.
    const reach = (width / 2) * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) * (0.78 + 0.32 * Math.abs(Math.sin(u * Math.PI * lobes)));
    for (let j = 0; j <= columns; j++) {
      const v = (j / columns) * 2 - 1;
      const cup = 0.24 * width * (1 - Math.abs(v)) ** 1.4 - 0.06 * width * Math.abs(v);
      // Close up, each lobe has its own hollow and vein.
      const vein = fine > 1 ? 0.075 * width * Math.abs(v) * Math.cos((u * lobes - Math.abs(v) * 0.7) * Math.PI * 2) : 0;
      at.push(v * reach, u * length - Math.max(0, u - 0.7) * length * 0.5, cup + vein + curl * u * u);
      if (i < rows && j < columns) {
        const k = i * (columns + 1) + j;
        index.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1);
      }
    }
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A leaf lying on the front, pointing `turn` radians anticlockwise from upright. */
const flatLeaf = (length: number, width: number, turn: number, x: number, y: number, z: number, lobes = 3) =>
  leaf(length, width, length * 0.12, lobes).rotateZ(turn).translate(x, y, z);

const flower = (radius: number, petals: number, x: number, y: number, z: number) => [
  ...Array.from({ length: petals }, (_, i) => flatLeaf(radius, radius * 0.72, (i / petals) * Math.PI * 2, x, y, z, 1)),
  ball(radius * 0.24, x, y, z + radius * 0.16),
];

/** A cone of overlapping scales on a short stalk. */
function pineCone(height: number, x: number, y: number, z: number) {
  const scales: BufferGeometry[] = [ball(height * 0.3, x, y, z, 1.6)];
  for (let row = 0; row < 6; row++) {
    const v = row / 5;
    const radius = height * 0.33 * Math.sin(Math.PI * (0.2 + v * 0.68));
    for (let i = 0; i < 7; i++) {
      const angle = ((i + (row % 2) / 2) / 7) * Math.PI * 2;
      scales.push(
        new ConeGeometry(height * 0.1, height * 0.2, 4).rotateX(0.5).translate(0, 0, radius).rotateY(angle).translate(x, y + height * (0.42 - v * 0.8) * -1, z),
      );
    }
  }
  return scales;
}

/** An eight-sided turned shape with flat faces, one of them to the front. */
function octagon(profile: [radius: number, height: number][], x: number, z: number) {
  const round = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 8, Math.PI / 8);
  const flat = round.toNonIndexed();
  round.dispose();
  flat.computeVertexNormals();
  return flat.translate(x, 0, z);
}

/** A moulding along the front. The profile is a list of depth, height pairs. */
function moulding(profile: [number, number][], length: number, x: number, y: number, z: number) {
  const shape = new Shape(profile.map(([out, up]) => new Vector2(out, up)));
  return new ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + length / 2, y, z);
}

/** Overlapping rounded scales down the three front faces of a shaft. */
function scales(parts: Parts, x: number, z: number, from: number, to: number) {
  const size = 0.021;
  for (const face of [-1, 0, 1])
    for (let row = 0, y = to; y > from; row++, y -= size * 0.95)
      for (const dx of row % 2 ? [-size, size] : [0])
        parts.carving.push(
          new CircleGeometry(size * 1.15, 6 * fine, Math.PI, Math.PI)
            .rotateX(-0.35)
            .translate(dx, y, 0.064)
            .rotateY((face * Math.PI) / 4)
            .translate(x, 0, z),
        );
}

/** A square base, a shaft carved with scales, a collar and a leafy capital. */
function pilaster(parts: Parts, x: number) {
  const z = FACE + 0.02;
  parts.oak.push(box(0.17, 0.27, 0.17, x, 0.135, z), box(0.2, 0.03, 0.2, x, 0.035, z), box(0.2, 0.035, 0.2, x, 0.285, z));
  parts.oak.push(
    octagon([[0.1, 0.3], [0.1, 0.33], [0.078, 0.345], [0.088, 0.365], [0.07, 0.385], [0.06, 0.41], [0.06, 1.0],
      [0.074, 1.01], [0.086, 1.03], [0.074, 1.045], [0.09, 1.07], [0.074, 1.095], [0.06, 1.11], [0.06, 1.76],
      [0.078, 1.775], [0.07, 1.79], [0.062, 1.8], [0.066, 1.88], [0.1, 1.96]], x, z + 0.02),
  );
  scales(parts, x, z + 0.02, 0.43, 0.985);
  scales(parts, x, z + 0.02, 1.13, 1.745);
  for (const [tier, foot, length, count] of [[0, 1.8, 0.12, 5], [1, 1.86, 0.13, 4]] as const)
    for (let i = 0; i < count; i++) {
      const angle = ((i - (count - 1) / 2) / 5) * Math.PI * 1.05;
      parts.carving.push(leaf(length, 0.075, 0.055, 4).translate(0, foot, 0.064 + tier * 0.012).rotateY(angle).translate(x, 0, z + 0.02));
    }
  parts.oak.push(box(0.23, 0.025, 0.22, x, 1.975, z), box(0.25, 0.025, 0.24, x, 2.0, z));
}

/** A framed door. The frame stands proud of its field and steps down to it. */
function frame(parts: Parts, x: number, width: number, rails: number[]) {
  const stile = 0.07;
  const middle = (DOOR_FOOT + DOOR_TOP) / 2;
  for (const side of [-1, 1])
    parts.oak.push(box(stile, DOOR_TOP - DOOR_FOOT, 0.05, x + side * (width / 2 - stile / 2), middle, FACE + 0.025));
  for (const y of rails) parts.oak.push(box(width - stile * 2, stile, 0.05, x, y, FACE + 0.025));
  const heights = [...rails].sort((a, b) => a - b);
  for (let i = 1; i < heights.length; i++) {
    const from = heights[i - 1]! + stile / 2;
    const to = heights[i]! - stile / 2;
    for (const [inset, depth] of [[0, 0.034], [0.009, 0.02]] as const) {
      const half = (width - stile * 2) / 2 - inset;
      for (const side of [-1, 1]) {
        parts.oak.push(box(0.01, to - from - inset * 2, depth, x + side * (half - 0.005), (from + to) / 2, FACE + depth / 2));
        parts.oak.push(box(half * 2, 0.01, depth, x, side > 0 ? to - inset - 0.005 : from + inset + 0.005, FACE + depth / 2));
      }
    }
  }
}

/** A six-sided bar twisted along its length, standing on `y`. */
function twisted(radius: number, length: number, turns: number, x: number, y: number, z: number) {
  const bar = new CylinderGeometry(radius, radius, length, 6, Math.max(8, Math.round(turns * 24)));
  const at = bar.attributes.position!;
  for (let k = 0; k < at.count; k++) {
    const turn = (at.getY(k) / length) * turns * Math.PI * 2;
    const [px, pz] = [at.getX(k), at.getZ(k)];
    at.setXYZ(k, px * Math.cos(turn) - pz * Math.sin(turn), at.getY(k), px * Math.sin(turn) + pz * Math.cos(turn));
  }
  const flat = bar.toNonIndexed();
  bar.dispose();
  flat.computeVertexNormals();
  return flat.translate(x, y + length / 2, z);
}

/** Leafy brass strap from the edge of a door towards its middle, held by screws. */
function hinge(parts: Parts, x: number, y: number, towards: number, length: number) {
  const z = FACE + 0.056;
  const along = (-towards * Math.PI) / 2;
  const screw = (sx: number, sy: number) =>
    parts.brass.push(new CylinderGeometry(0.007, 0.008, 0.008, 8).rotateX(Math.PI / 2).translate(sx, sy, z + 0.01));
  parts.brass.push(box(length, 0.018, 0.01, x + (towards * length) / 2, y, z));
  parts.brass.push(new CylinderGeometry(0.011, 0.011, 0.11, 8).translate(x, y, z + 0.004));
  for (const at of length > 0.15 ? [0.24, 0.52, 0.78] : [0.45])
    for (const up of [-1, 1]) {
      const cx = x + towards * length * at;
      parts.brass.push(flatLeaf(0.062, 0.036, along + up * towards * 0.85, cx, y, z));
      parts.brass.push(ring(0.014, 0.0045, cx - towards * 0.012, y + up * 0.026, z));
    }
  parts.brass.push(flatLeaf(0.075, 0.055, along, x + towards * length, y, z));
  for (const at of [0.12, 0.4, 0.66, 0.95]) screw(x + towards * length * at, y);
}

function lock(parts: Parts, x: number, y: number) {
  const z = FACE + 0.055;
  parts.brass.push(box(0.042, 0.15, 0.01, x, y, z), flatLeaf(0.05, 0.05, 0, x, y + 0.07, z), flatLeaf(0.05, 0.05, Math.PI, x, y - 0.07, z));
  parts.brass.push(ring(0.012, 0.004, x, y + 0.03, z + 0.012), twisted(0.008, 0.085, 1.6, x, y - 0.065, z + 0.022), ball(0.012, x, y - 0.07, z + 0.022));
  parts.lining.push(box(0.006, 0.02, 0.002, x, y + 0.052, z + 0.006));
}

/** A pointed light with a cusp on each side, like a church window. */
function light(parts: Parts, x: number, half: number, foot: number, spring: number, point: number, z: number, radius: number) {
  for (const s of [-1, 1]) {
    parts.carving.push(tube(archSide(x, half, foot, spring, point, s), z, radius));
    // Two hollows meet at the cusp, which ends in a small bud.
    const rise = point - spring;
    const cusp: [number, number] = [x + s * half * 0.4, spring + rise * 0.42];
    parts.carving.push(
      tube([[x + s * half * 0.97, spring - half * 0.25], [x + s * half * 0.86, spring + rise * 0.2], [x + s * half * 0.66, spring + rise * 0.4], cusp], z - 0.003, radius * 0.6),
      tube([cusp, [x + s * half * 0.42, spring + rise * 0.6], [x + s * half * 0.24, spring + rise * 0.78], [x, spring + rise * 0.88]], z - 0.003, radius * 0.6),
      ball(radius * 0.95, cusp[0] - s * radius * 0.4, cusp[1], z - 0.002),
    );
  }
}

function crown(parts: Parts, x: number, y: number, z: number) {
  parts.carving.push(box(0.07, 0.014, 0.016, x, y, z));
  for (const i of [-1, 0, 1]) {
    parts.carving.push(new ConeGeometry(0.011, 0.034, 4).translate(x + i * 0.025, y + 0.022, z));
    parts.carving.push(ball(0.0065, x + i * 0.025, y + 0.042, z));
  }
}

function outerDoor(parts: Parts, side: number) {
  const width = 0.68;
  const x = side * 1.025;
  const left = x - width / 2 + 0.07;
  const inner = width - 0.14;
  frame(parts, x, width, [DOOR_FOOT + 0.035, 0.82, DOOR_TOP - 0.035]);
  const z = FACE + 0.015;

  // Below: curved strapwork with leaves growing from it.
  const low = 0.587;
  for (const flip of [-1, 1])
    for (const dy of [-0.008, 0.008])
      parts.carving.push(
        tube(
          Array.from({ length: 25 }, (_, i): [number, number] => [
            left + 0.025 + ((inner - 0.05) * i) / 24,
            low + dy + flip * 0.125 * Math.sin((i / 24) * Math.PI * 3),
          ]),
          z + (flip > 0 ? 0.004 : 0),
          0.007,
        ),
      );
  for (const i of [1, 3, 5]) {
    const cx = left + 0.025 + ((inner - 0.05) * i) / 6;
    parts.carving.push(...flower(0.06, 6, cx, low, z));
    for (const up of [-1, 1])
      for (const turn of [-0.95, 0, 0.95])
        parts.carving.push(flatLeaf(turn ? 0.062 : 0.05, 0.042, (up > 0 ? 0 : Math.PI) + turn, cx, low + up * 0.085, z));
  }
  for (const i of [2, 4])
    for (const up of [-1, 1])
      for (const turn of [-0.6, 0.6])
        parts.carving.push(flatLeaf(0.1, 0.05, (up > 0 ? 0 : Math.PI) + turn, left + 0.025 + ((inner - 0.05) * i) / 6, low + up * 0.035, z));

  // Above: upright tracery under a rose of four quatrefoils.
  const rose = 1.53;
  const half = inner / 8;
  for (let i = 0; i < 4; i++) {
    const cx = left + half * (2 * i + 1);
    light(parts, cx, half * 0.92, 0.87, 1.1, 1.25, z, 0.008);
    parts.carving.push(flatLeaf(0.06, 0.04, 0, cx, 0.89, z));
  }
  for (const i of [-1, 1]) {
    const cx = x + (i * inner) / 4;
    light(parts, cx, inner / 4 - 0.01, 1.1, 1.24, 1.42, z + 0.007, 0.011);
    parts.carving.push(...quatrefoil(0.034, cx, 1.285, z));
    crown(parts, x + i * 0.205, 1.735, z);
    for (const turn of [-0.8, 0.8]) parts.carving.push(flatLeaf(0.07, 0.042, turn + i * 0.3, x + i * 0.185, 1.655, z));
  }
  for (const s of [-1, 1]) {
    parts.carving.push(tube(archSide(x, inner / 2 - 0.022, 1.15, 1.42, 1.79, s), z + 0.012, 0.013));
    parts.carving.push(tube(archSide(x, inner / 2 - 0.046, 1.15, 1.41, 1.75, s), z + 0.002, 0.006));
  }
  parts.carving.push(ring(0.138, 0.012, x, rose, z + 0.01), ring(0.118, 0.005, x, rose, z + 0.004));
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
    const [cx, cy] = [x + dx * 0.066, rose + dy * 0.066];
    parts.carving.push(...quatrefoil(0.045, cx, cy, z + 0.008), ...flower(0.018, 4, cx, cy, z));
    parts.carving.push(flatLeaf(0.045, 0.03, Math.atan2(-dx, dy) + Math.PI / 4, x + (dx - dy) * 0.052, rose + (dy + dx) * 0.052, z));
  }
  parts.carving.push(ball(0.014, x, rose, z + 0.006));

  const outside = x + side * (width / 2 - 0.01);
  for (const y of [0.5, 1.64]) hinge(parts, outside, y, -side, 0.21);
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
    const cx = x + (i * inner) / 3.1;
    parts.brass.push(twisted(0.013, 1.08, 6, cx, foot, z + 0.012));
    for (const y of [foot + 0.01, foot + 0.54, foot + 1.07])
      parts.brass.push(octagon([[0.012, y - 0.02], [0.021, y - 0.012], [0.024, y], [0.021, y + 0.012], [0.012, y + 0.02]], cx, z + 0.012));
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
    parts.brass.push(flatLeaf(0.13, 0.05, 0, cx, y - 0.03, z, 1), box(0.075, 0.014, 0.018, cx, y - 0.03, z + 0.004));
    for (const t of [-1, 1]) {
      parts.brass.push(tube([[cx, y - 0.07], [cx + t * 0.022, y - 0.005], [cx + t * 0.052, y + 0.035], [cx + t * 0.062, y + 0.005]], z, 0.008));
      parts.brass.push(ball(0.011, cx + t * 0.062, y + 0.002, z), flatLeaf(0.045, 0.026, Math.PI + t * 0.5, cx, y - 0.035, z, 1));
    }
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

/** Which painted device each shield shows. They share one picture, side by side. */
const DEVICES = ['monogram', 'compasses', 'inverted-t'] as const;
export type Device = (typeof DEVICES)[number];
export const DEVICE_COUNT = DEVICES.length;

function shield(parts: Parts, x: number, device: Device) {
  const outline = (grow: number) => {
    const w = 0.092 + grow;
    const shape = new Shape();
    shape.moveTo(-w, 0.115 + grow);
    shape.quadraticCurveTo(-w / 2, 0.1 + grow, 0, 0.122 + grow);
    shape.quadraticCurveTo(w / 2, 0.1 + grow, w, 0.115 + grow);
    shape.lineTo(w, -0.01);
    shape.quadraticCurveTo(w * 0.9, -0.09, 0, -0.135 - grow * 1.3);
    shape.quadraticCurveTo(-w * 0.9, -0.09, -w, -0.01);
    shape.closePath();
    return shape;
  };
  const y = GALLERY + 0.14;
  const z = FACE + 0.1;
  parts.oak.push(slab(outline(0.012), 0.025, x, y, z));
  const face = new ShapeGeometry(outline(0), 10);
  const at = face.attributes.position!;
  const uv = face.attributes.uv!;
  const slot = DEVICES.indexOf(device);
  for (let i = 0; i < at.count; i++) uv.setXY(i, (slot + (at.getX(i) + 0.1) / 0.2) / DEVICES.length, (at.getY(i) + 0.14) / 0.28);
  parts.shield.push(face.translate(x, y, z + 0.0265));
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
    parts.carving.push(ring(0.076, 0.009, x, y, z), ring(0.061, 0.005, x, y, z + 0.003));
    if (i % 2) {
      parts.carving.push(...pineCone(0.085, x, y + 0.008, z));
      for (const turn of [-0.9, 0.9]) parts.carving.push(flatLeaf(0.05, 0.03, turn, x, y - 0.055, z));
    } else {
      parts.carving.push(...flower(0.056, 8, x, y, z));
    }
    // Small leaves fill the gaps between the rounds, and one stands above each.
    for (const s of [-1, 1])
      for (const up of [-1, 1])
        parts.carving.push(flatLeaf(0.04, 0.03, (up > 0 ? 0 : Math.PI) - s * up * 0.2, x + s * 0.074, y + up * 0.05, z, 2));
    parts.carving.push(leaf(0.06, 0.045, 0.012, 3).translate(x, top, z), ball(0.008, x, top + 0.055, z + 0.012));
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

/** Runs the wood grain along the longest side of a piece, and starts each piece at a different place in the wood. */
function grain(g: BufferGeometry, seed: number) {
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new Vector3()).toArray();
  const along = size.indexOf(Math.max(...size));
  const at = g.attributes.position!;
  const normal = g.attributes.normal!;
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 3) {
    const facing = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    const through = facing.indexOf(Math.max(...facing));
    const length = through === along ? (along + 1) % 3 : along;
    const across = 3 - through - length;
    for (let k = i; k < i + 3; k++) {
      uv[k * 2] = at.getComponent(k, across) * 1.6 + ((seed * 0.37) % 1);
      uv[k * 2 + 1] = at.getComponent(k, length) * 0.5 + ((seed * 0.61) % 1);
    }
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
}

/** Darkens the hollows, as old polish and dust do, and lightens what stands out or faces up. Carving also darkens where it turns away. */
function hollows(g: BufferGeometry, part: Part) {
  const at = g.attributes.position!;
  const normal = g.attributes.normal!;
  const colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i);
    // The gallery stands free, so its depth is measured from its own middle.
    const depth = y > GALLERY ? (at.getZ(i) - (FACE + 0.065)) / 0.035 : (at.getZ(i) - (FACE - 0.005)) / 0.05;
    const out = Math.min(1, Math.max(0, depth));
    const low = part === 'brass' || part === 'shield' ? 0.8 : part === 'lining' ? 0.75 : 0.56;
    const shade = low + (1.08 - low) * out + 0.14 * normal.getY(i) + 0.08 * normal.getX(i) - (part === 'carving' ? 0.45 * (1 - Math.abs(normal.getZ(i))) : 0);
    colors.fill(part === 'shield' ? 1 : Math.max(0.3, shade), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
}

function pieces(): Parts {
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
      parts.carving.push(new ConeGeometry(0.03, 0.15, 4).translate(0, 1.87, FACE + 0.065), flatLeaf(0.05, 0.035, 0, 0, 1.93, FACE + 0.065));
      for (const s of [-1, 1])
        for (const y of [1.81, 1.85, 1.89]) parts.carving.push(flatLeaf(0.034, 0.024, -s * 1.1, s * 0.012, y, FACE + 0.07, 2));
    }
  }
  // Rails between the capitals, a ribbon twined round a rod, and the cornice.
  parts.oak.push(box(WIDTH - 0.12, 0.05, 0.5, 0, 2.035, -0.02), box(WIDTH, 0.09, DEPTH - 0.08, 0, CORNICE + 0.065, -0.04));
  const front = DEPTH / 2 - 0.08;
  parts.oak.push(
    moulding([[0, 0], [0.012, 0], [0.012, 0.012], [0.03, 0.03], [0.05, 0.038], [0.05, 0.05], [0.066, 0.056], [0.078, 0.07], [0.08, 0.086],
      [0.07, 0.1], [0.05, 0.11], [0, 0.11]], WIDTH, 0, CORNICE, front),
    moulding([[0, 0], [0.02, 0], [0.028, 0.012], [0.02, 0.024], [0, 0.03]], WIDTH - 0.1, 0, 2.03, 0.22),
  );
  for (let i = 0; i < 38; i++) {
    const x = -1.48 + i * 0.08;
    parts.carving.push(box(0.045, 0.04, 0.03, x, CORNICE - 0.005, 0.25), box(0.03, 0.016, 0.03, x, CORNICE - 0.03, 0.25));
  }
  // Leaves along the ribbon that twines round its rod, between the capitals.
  parts.oak.push(new CylinderGeometry(0.007, 0.007, 2.84, 8).rotateZ(Math.PI / 2).translate(0, 1.925, FACE + 0.03));
  for (const flip of [-1, 1])
    parts.carving.push(
      tube(Array.from({ length: 121 }, (_, k): [number, number] => [-1.42 + (2.84 * k) / 120, 1.925 + flip * 0.022 * Math.sin(k / 2)]), FACE + 0.035, 0.006),
    );
  for (let k = 0; k < 38; k++) {
    const x = -1.42 + (2.84 * (k + 0.5) * Math.PI * 2) / 240;
    if (x > 1.4 || PILASTERS.some((p) => Math.abs(p - x) < 0.13)) continue;
    parts.carving.push(flatLeaf(0.04, 0.026, k % 2 ? 0.5 : Math.PI + 0.5, x, 1.925, FACE + 0.03, 2));
  }
  gallery(parts);
  ends(parts);
  return parts;
}

/** Every piece on its own, finely cut. scripts/armoire uses these. */
export function finePieces(): Parts {
  fine = 3;
  try {
    return pieces();
  } finally {
    fine = 1;
  }
}

function build(): Record<Part, BufferGeometry> {
  const parts = pieces();

  // Merged by colour, so all this carving costs only a few draw calls.
  const merged = {} as Record<Part, BufferGeometry>;
  for (const [part, list] of Object.entries(parts) as [Part, BufferGeometry[]][]) {
    merged[part] = mergeGeometries(
      list.map((source, i) => {
        const g = source.index ? source.toNonIndexed() : source;
        if (part === 'oak') grain(g, i);
        hollows(g, part);
        return g;
      }),
    );
    for (const g of list) g.dispose();
  }
  return merged;
}

let built: ReturnType<typeof build> | undefined;
/** Built once, the first time it is drawn. */
export const armoireParts = () => (built ??= build());
