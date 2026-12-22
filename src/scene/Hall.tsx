import { type ReactNode, useEffect, useMemo } from 'react';
import { CanvasTexture, CylinderGeometry, DoubleSide, IcosahedronGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { useApp } from '../app/store.ts';
import type { BuildingPart } from '../content/schema.ts';
import { liftOf } from './buildView.ts';
import { buildHall } from './hallGeometry.ts';
import { Ink } from './Ink.tsx';
import { AISLE_OUTER, BAY, HALL_LENGTH, TRANSEPT_OUTER, TRANSEPT_Z } from './layout.ts';
import { THEME } from './theme.ts';

/** Repeatable numbers, so the boards and trees look the same on every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function floorTexture() {
  const size = 1024;
  const boards = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const random = seeded(7);
  c.fillStyle = THEME.floor;
  c.fillRect(0, 0, size, size);
  c.fillStyle = THEME.floorLine;
  for (let i = 0; i < boards; i++) {
    const x = (i * size) / boards;
    c.globalAlpha = random() * 0.22;
    c.fillRect(x, 0, size / boards, size);
    c.globalAlpha = 0.6;
    c.fillRect(x, 0, 1.6, size);
    c.fillRect(x, random() * size, size / boards, 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(8, 10);
  texture.anisotropy = 8;
  return texture;
}

function Floor() {
  const boards = useMemo(floorTexture, []);
  useEffect(() => () => boards.dispose(), [boards]);
  return (
    <>
      <mesh position={[0, -0.2, -HALL_LENGTH / 2]} receiveShadow>
        <boxGeometry args={[2 * AISLE_OUTER + 2, 0.4, HALL_LENGTH + 2]} />
        <meshStandardMaterial map={boards} roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.21, TRANSEPT_Z]} receiveShadow>
        <boxGeometry args={[2 * TRANSEPT_OUTER + 2, 0.4, 3 * BAY + 1]} />
        <meshStandardMaterial map={boards} roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.45} receiveShadow>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial color={THEME.ground} roughness={1} />
      </mesh>
    </>
  );
}

function Elm({ x, z, height, seed }: { x: number; z: number; height: number; seed: number }) {
  const { trunk, leaves } = useMemo(() => {
    const random = seeded(seed);
    return {
      trunk: new CylinderGeometry(0.22, 0.4, height * 0.6, 7),
      leaves: Array.from({ length: 9 }, () => ({
        geometry: new IcosahedronGeometry(height * (0.13 + random() * 0.07), 1),
        position: [(random() - 0.5) * height * 0.42, height * (0.55 + random() * 0.38), (random() - 0.5) * height * 0.42] as const,
      })),
    };
  }, [height, seed]);
  return (
    <group position={[x, 0, z]}>
      <Ink geometry={trunk} color={THEME.trunk} position-y={height * 0.3} />
      {leaves.map(({ geometry, position }, i) => (
        <Ink key={i} geometry={geometry} color={THEME.leaves[i % 2]!} position={[...position]} inkOpacity={0.25} angle={1} />
      ))}
    </group>
  );
}

/** One of the four building parts, which can be lifted out or hidden. */
function Part({ part, children }: { part: BuildingPart; children: ReactNode }) {
  const lift = useApp((s) => liftOf(part, s.apart));
  const hidden = useApp((s) => s.hiddenParts.includes(part));
  return (
    <group position-y={lift} visible={!hidden}>
      {children}
    </group>
  );
}

export function Hall() {
  const parts = useMemo(buildHall, []);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  return (
    <>
      <Part part="columns">
        <Ink geometry={parts.columns} color={THEME.column} angle={35} />
        <Ink geometry={parts.capitals} color={THEME.capital} angle={35} />
      </Part>
      <Part part="girders">
        <Ink geometry={parts.girders} color={THEME.iron} angle={35} />
      </Part>
      <Part part="ribs">
        <Ink geometry={parts.ribs} color={THEME.timber} angle={35} />
      </Part>
      <Part part="glass">
        <mesh geometry={parts.glass}>
          <meshBasicMaterial color={THEME.glass} transparent opacity={0.13} side={DoubleSide} depthWrite={false} />
        </mesh>
        <lineSegments geometry={parts.sash}>
          <lineBasicMaterial color={THEME.sash} transparent opacity={0.38} />
        </lineSegments>
      </Part>
      <Floor />
      {/* The transept was built around elms already growing in Hyde Park. */}
      <Elm x={-15} z={TRANSEPT_Z - 7.6} height={14} seed={11} />
      <Elm x={-17.5} z={TRANSEPT_Z + 7.4} height={13} seed={23} />
    </>
  );
}
