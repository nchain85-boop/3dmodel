import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  AISLE_HEIGHT,
  AISLE_OUTER,
  BAY,
  BAYS,
  HALL_LENGTH,
  NAVE_HALF,
  NAVE_HEIGHT,
  TRANSEPT_BACK,
  TRANSEPT_FRONT,
  TRANSEPT_OUTER,
  TRANSEPT_Z,
  VAULT_RADIUS,
  VAULT_SPRING,
} from './layout.ts';

/** Each part of the building is separate, so that a later view can move them apart. */
export interface HallParts {
  columns: BufferGeometry;
  capitals: BufferGeometry;
  girders: BufferGeometry;
  ribs: BufferGeometry;
  glass: BufferGeometry;
  /** Glazing bars, as pairs of points for line segments. */
  sash: BufferGeometry;
}

const SIDES = [-1, 1] as const;
const UP = new Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

function bar(a: Vector3, b: Vector3, width: number): BufferGeometry {
  const along = b.clone().sub(a);
  const middle = a.clone().add(b).multiplyScalar(0.5);
  const box = new BoxGeometry(width, along.length(), width).toNonIndexed();
  box.applyQuaternion(new Quaternion().setFromUnitVectors(UP, along.normalize()));
  return box.translate(middle.x, middle.y, middle.z);
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  for (const part of parts) part.deleteAttribute('uv');
  return mergeGeometries(parts);
}

/** A lattice girder: two chords joined by crossed braces. */
function girder(out: BufferGeometry[], a: Vector3, b: Vector3, depth = 0.95) {
  const panels = Math.max(4, Math.round(a.distanceTo(b) / (BAY / 4)));
  const lift = v(0, depth, 0);
  const upper = (p: Vector3) => p.clone().add(lift);
  out.push(bar(a, b, 0.16), bar(upper(a), upper(b), 0.16));
  for (let i = 0; i < panels; i++) {
    const p = a.clone().lerp(b, i / panels);
    const q = a.clone().lerp(b, (i + 1) / panels);
    out.push(bar(p, upper(q), 0.075), bar(upper(p), q, 0.075), bar(p, upper(p), 0.09));
  }
}

const isInsideTransept = (z: number) => z < TRANSEPT_FRONT - 0.1 && z > TRANSEPT_BACK + 0.1;
const isTranseptWall = (z: number) => Math.abs(z - TRANSEPT_FRONT) < 0.1 || Math.abs(z - TRANSEPT_BACK) < 0.1;

function buildIron() {
  const columns: BufferGeometry[] = [];
  const capitals: BufferGeometry[] = [];
  const girders: BufferGeometry[] = [];

  const column = (x: number, z: number, height: number) => {
    columns.push(new CylinderGeometry(0.17, 0.17, height, 8).toNonIndexed().translate(x, height / 2, z));
    capitals.push(new CylinderGeometry(0.34, 0.26, 0.5, 8).toNonIndexed().translate(x, 0.25, z));
    for (const y of [AISLE_HEIGHT, NAVE_HEIGHT, VAULT_SPRING])
      if (y <= height) capitals.push(new CylinderGeometry(0.34, 0.26, 0.5, 8).toNonIndexed().translate(x, y - 0.25, z));
  };

  for (let i = 0; i <= BAYS; i++) {
    const z = -i * BAY;
    // The transept is clear of columns from wall to wall.
    if (isInsideTransept(z)) continue;
    const wall = isTranseptWall(z);
    for (const side of SIDES) {
      column(side * NAVE_HALF, z, wall ? VAULT_SPRING : NAVE_HEIGHT);
      column(side * AISLE_OUTER, z, wall ? VAULT_SPRING : AISLE_HEIGHT);
      girder(girders, v(side * NAVE_HALF, AISLE_HEIGHT, z), v(side * AISLE_OUTER, AISLE_HEIGHT, z));
      if (!wall) continue;
      column(side * TRANSEPT_OUTER, z, VAULT_SPRING);
      girder(girders, v(side * AISLE_OUTER, AISLE_HEIGHT, z), v(side * TRANSEPT_OUTER, AISLE_HEIGHT, z));
      for (const y of [15, VAULT_SPRING - 0.6]) {
        girder(girders, v(side * NAVE_HALF, y, z), v(side * AISLE_OUTER, y, z));
        girder(girders, v(side * AISLE_OUTER, y, z), v(side * TRANSEPT_OUTER, y, z));
      }
    }
    girder(girders, v(-NAVE_HALF, NAVE_HEIGHT, z), v(NAVE_HALF, NAVE_HEIGHT, z), 1.4);
    if (wall) girder(girders, v(-NAVE_HALF, VAULT_SPRING - 0.6, z), v(NAVE_HALF, VAULT_SPRING - 0.6, z), 1.2);
  }

  for (let i = 0; i < BAYS; i++) {
    const front = -i * BAY;
    if (isInsideTransept(front - BAY / 2)) continue;
    for (const side of SIDES)
      for (const [x, y] of [[NAVE_HALF, AISLE_HEIGHT], [NAVE_HALF, NAVE_HEIGHT], [AISLE_OUTER, AISLE_HEIGHT]] as const)
        girder(girders, v(side * x, y, front), v(side * x, y, front - BAY));
  }
  for (const side of SIDES)
    for (const y of [AISLE_HEIGHT, 15, VAULT_SPRING - 0.6])
      girder(girders, v(side * TRANSEPT_OUTER, y, TRANSEPT_FRONT), v(side * TRANSEPT_OUTER, y, TRANSEPT_BACK));

  return { columns: merge(columns), capitals: merge(capitals), girders: merge(girders) };
}

/** A point on the barrel vault. Angle 0 is the front springing and PI the back. */
const onVault = (x: number, angle: number, radius: number) =>
  v(x, VAULT_SPRING + 0.3 + radius * Math.sin(angle), TRANSEPT_Z + radius * Math.cos(angle));

function buildRibs() {
  const ribs: BufferGeometry[] = [];
  const segments = 36;
  for (let i = 0; i <= 7; i++) {
    const x = -TRANSEPT_OUTER + i * BAY;
    for (let s = 0; s < segments; s++)
      ribs.push(
        bar(
          onVault(x, (Math.PI * s) / segments, VAULT_RADIUS - 0.25),
          onVault(x, (Math.PI * (s + 1)) / segments + 0.01, VAULT_RADIUS - 0.25),
          0.46,
        ),
      );
  }
  for (let j = 1; j < 9; j++) {
    const angle = (Math.PI * j) / 9;
    ribs.push(bar(onVault(-TRANSEPT_OUTER, angle, VAULT_RADIUS - 0.3), onVault(TRANSEPT_OUTER, angle, VAULT_RADIUS - 0.3), 0.2));
  }
  return merge(ribs);
}

function buildGlass() {
  const triangles: number[] = [];
  const sash: number[] = [];
  const push = (out: number[], ...points: Vector3[]) => {
    for (const p of points) out.push(p.x, p.y, p.z);
  };
  /** A four-cornered sheet divided by bars into `across` by `down` panes. */
  const sheet = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, across: number, down: number) => {
    push(triangles, a, b, c, a, c, d);
    for (let i = 0; i <= across; i++) push(sash, a.clone().lerp(b, i / across), d.clone().lerp(c, i / across));
    for (let j = 0; j <= down; j++) push(sash, a.clone().lerp(d, j / down), b.clone().lerp(c, j / down));
  };
  const wall = (x0: number, z0: number, x1: number, z1: number, bottom: number, top: number, across: number, down: number) =>
    sheet(v(x0, bottom, z0), v(x1, bottom, z1), v(x1, top, z1), v(x0, top, z0), across, down);

  const aisleRoof = AISLE_HEIGHT + 1;
  const naveRoof = NAVE_HEIGHT + 1.5;
  const vaultFoot = VAULT_SPRING + 0.3;
  const ridge = 0.75;

  for (let i = 0; i < BAYS; i++) {
    const front = -i * BAY;
    const back = front - BAY;
    if (isInsideTransept(front - BAY / 2)) continue;
    // Paxton's ridge-and-furrow roof: three ridges to a bay.
    for (let q = 0; q < 3; q++) {
      const z0 = front - (q * BAY) / 3;
      const z1 = z0 - BAY / 6;
      const z2 = z0 - BAY / 3;
      for (const [x0, x1, y] of [
        [-NAVE_HALF, NAVE_HALF, naveRoof],
        [-AISLE_OUTER, -NAVE_HALF, aisleRoof],
        [NAVE_HALF, AISLE_OUTER, aisleRoof],
      ] as const) {
        const across = Math.round((x1 - x0) / 0.9);
        sheet(v(x0, y, z0), v(x1, y, z0), v(x1, y + ridge, z1), v(x0, y + ridge, z1), across, 1);
        sheet(v(x0, y + ridge, z1), v(x1, y + ridge, z1), v(x1, y, z2), v(x0, y, z2), across, 1);
      }
    }
    for (const side of SIDES) {
      wall(side * AISLE_OUTER, front, side * AISLE_OUTER, back, 0, aisleRoof, 8, 3);
      wall(side * NAVE_HALF, front, side * NAVE_HALF, back, aisleRoof, naveRoof, 8, 3);
    }
  }
  for (const z of [0, -HALL_LENGTH]) {
    wall(-NAVE_HALF, z, NAVE_HALF, z, 0, naveRoof, 24, 6);
    for (const side of SIDES) wall(side * NAVE_HALF, z, side * AISLE_OUTER, z, 0, aisleRoof, 8, 3);
  }
  for (const z of [TRANSEPT_FRONT, TRANSEPT_BACK])
    for (const side of SIDES) {
      wall(side * AISLE_OUTER, z, side * TRANSEPT_OUTER, z, 0, vaultFoot, 8, 6);
      wall(side * NAVE_HALF, z, side * AISLE_OUTER, z, aisleRoof, vaultFoot, 8, 4);
    }

  const strips = 28;
  for (let i = 0; i < strips; i++) {
    const a = (Math.PI * i) / strips;
    const b = (Math.PI * (i + 1)) / strips;
    sheet(
      onVault(-TRANSEPT_OUTER, a, VAULT_RADIUS),
      onVault(TRANSEPT_OUTER, a, VAULT_RADIUS),
      onVault(TRANSEPT_OUTER, b, VAULT_RADIUS),
      onVault(-TRANSEPT_OUTER, b, VAULT_RADIUS),
      28,
      1,
    );
  }
  // The fan-shaped windows that close each end of the vault.
  const rings = [0.18, 0.45, 0.72, 1];
  for (const side of SIDES) {
    const x = side * TRANSEPT_OUTER;
    wall(x, TRANSEPT_FRONT, x, TRANSEPT_BACK, 0, vaultFoot, 24, 6);
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * i) / 24;
      const b = (Math.PI * (i + 1)) / 24;
      push(triangles, onVault(x, 0, 0), onVault(x, a, VAULT_RADIUS), onVault(x, b, VAULT_RADIUS));
      push(sash, onVault(x, a, VAULT_RADIUS * rings[0]!), onVault(x, a, VAULT_RADIUS));
      for (const r of rings) push(sash, onVault(x, a, VAULT_RADIUS * r), onVault(x, b, VAULT_RADIUS * r));
    }
  }

  const positions = (points: number[]) =>
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
  const glass = positions(triangles);
  glass.computeVertexNormals();
  return { glass, sash: positions(sash) };
}

export function buildHall(): HallParts {
  return { ...buildIron(), ribs: buildRibs(), ...buildGlass() };
}
