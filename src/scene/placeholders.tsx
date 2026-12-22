import { type ReactNode, useMemo } from 'react';
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Vector2,
} from 'three';
import type { Exhibit } from '../content/schema.ts';
import { Ink } from './Ink.tsx';
import { THEME } from './theme.ts';

/** Simple shapes that stand in for detailed models. All stand on y = 0, face +z and are in metres. */
type Shape = Extract<Exhibit['model'], { kind: 'placeholder' }>['shape'];
export type PlaceholderShape = Shape | 'reading-stand';

interface Tones {
  main: string;
  ink: string;
}

type Point = [number, number, number];
interface PartProps extends Tones {
  at?: Point;
  turn?: Point;
  color?: string;
}

function Block({ size, at = [0, 0, 0], turn, main, ink, color }: PartProps & { size: Point }) {
  const [w, h, d] = size;
  const geometry = useMemo(() => new BoxGeometry(w, h, d), [w, h, d]);
  return <Ink geometry={geometry} color={color ?? main} ink={ink} position={at} rotation={turn} />;
}

function Drum({ top, bottom, height, sides = 24, at = [0, 0, 0], turn, main, ink, color, opacity }:
  PartProps & { top: number; bottom: number; height: number; sides?: number; opacity?: number }) {
  const geometry = useMemo(() => new CylinderGeometry(top, bottom, height, sides), [top, bottom, height, sides]);
  return <Ink geometry={geometry} color={color ?? main} ink={ink} position={at} rotation={turn} opacity={opacity} />;
}

/** A turned shape. The profile is a list of radius, height pairs. */
function Turned({ profile, y = 0, sides = 24, main, ink, opacity }: Tones & { profile: string; y?: number; sides?: number; opacity?: number }) {
  const geometry = useMemo(() => {
    const points = profile.split(' ').map((pair) => new Vector2(...(pair.split(',').map(Number) as [number, number])));
    return new LatheGeometry(points, sides);
  }, [profile, sides]);
  return <Ink geometry={geometry} color={main} ink={ink} position-y={y} opacity={opacity} angle={12} />;
}

function Plinth({ width, height, depth = width }: { width: number; height: number; depth?: number }) {
  const tones = { main: THEME.stand, ink: THEME.ink };
  return (
    <>
      <Block {...tones} size={[width, height, depth]} at={[0, height / 2, 0]} />
      <Block {...tones} size={[width + 0.16, 0.1, depth + 0.16]} at={[0, height - 0.05, 0]} />
      <Block {...tones} size={[width + 0.2, 0.16, depth + 0.2]} at={[0, 0.08, 0]} />
    </>
  );
}

/** A ring of slender upright stems. */
function Stems({ count, radius, y, height, width, ...tones }: Tones & { count: number; radius: number; y: number; height: number; width: number }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return (
      <Drum key={i} {...tones} top={width * 0.75} bottom={width} height={height} sides={6} opacity={0.62}
        at={[radius * Math.cos(angle), y + height / 2, radius * Math.sin(angle)]} />
    );
  });
}

/** Falling water, as curved lines from the rim of each bowl. */
function Water({ ink }: { ink: string }) {
  const geometry = useMemo(() => {
    const points: number[] = [];
    for (const [r0, y0, r1, y1, count] of [[2.42, 4.66, 3, 0.6, 44], [1.47, 6.68, 1.9, 4.6, 30], [0.67, 7.5, 0.95, 6.6, 18]] as const)
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const at = (u: number) => {
          const r = r0 + (r1 - r0) * u;
          return [r * Math.cos(angle), y0 + (y1 - y0) * u * u, r * Math.sin(angle)];
        };
        for (let step = 0; step < 8; step++) points.push(...at(step / 8), ...at((step + 1) / 8));
      }
    return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
  }, []);
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={ink} transparent opacity={0.55} />
    </lineSegments>
  );
}

function CrystalFountain(t: Tones) {
  const glass = { ...t, opacity: 0.62 };
  return (
    <>
      <Drum {...t} color={THEME.floor} ink={THEME.ink} top={4.1} bottom={4.3} height={0.55} sides={32} at={[0, 0.27, 0]} />
      <Drum {...t} color={THEME.water} top={3.8} bottom={3.8} height={0.06} sides={32} at={[0, 0.56, 0]} />
      <Turned {...glass} profile="1.5,0 1.35,0.5 1.05,0.7 0.95,1.1" y={0.58} sides={16} />
      <Stems {...t} count={10} radius={0.7} y={1.68} height={2.1} width={0.13} />
      <Drum {...glass} top={0.24} bottom={0.3} height={2.2} sides={10} at={[0, 2.7, 0]} />
      <Turned {...glass} profile="0.5,0 1.2,0.18 2,0.55 2.35,0.95 2.45,0.9" y={3.75} />
      <Stems {...t} count={8} radius={0.42} y={4.5} height={1.5} width={0.1} />
      <Turned {...glass} profile="0.3,0 0.8,0.15 1.25,0.45 1.42,0.75 1.5,0.7" y={5.95} sides={20} />
      <Stems {...t} count={6} radius={0.2} y={6.4} height={0.8} width={0.07} />
      <Turned {...glass} profile="0.15,0 0.4,0.12 0.62,0.4 0.68,0.38" y={7.1} sides={16} />
      <Turned {...glass} profile="0.13,0 0.22,0.25 0.1,0.55 0,0.85" y={7.35} sides={8} />
      <Water ink={t.ink} />
    </>
  );
}

/** Two leaning legs carry a steam cylinder. The hammer head drops between them onto the anvil. */
function SteamHammer(t: Tones) {
  return (
    <>
      <Block {...t} color={THEME.stand} size={[4.2, 0.3, 2.6]} at={[0, 0.15, 0]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block {...t} size={[0.5, 3.4, 0.9]} at={[side * 1.15, 1.95, 0]} turn={[0, 0, side * 0.24]} />
          <Block {...t} size={[0.9, 0.25, 1.3]} at={[side * 1.55, 0.42, 0]} />
        </group>
      ))}
      <Block {...t} size={[1.9, 0.35, 1.1]} at={[0, 3.6, 0]} />
      <Drum {...t} top={0.45} bottom={0.45} height={1.3} at={[0, 4.4, 0]} />
      <Drum {...t} top={0.55} bottom={0.55} height={0.14} at={[0, 5.1, 0]} />
      <Drum {...t} top={0.09} bottom={0.09} height={1.2} sides={10} at={[0, 2.9, 0]} />
      <Block {...t} size={[0.75, 0.8, 0.7]} at={[0, 2.05, 0]} />
      <Block {...t} size={[0.8, 0.7, 0.8]} at={[0, 0.65, 0]} />
    </>
  );
}

/** The cloth hangs from a rail. Its centre shows the Exhibition building inside a deep border. */
function HangingCloth(t: Tones) {
  const wood = { main: THEME.timber, ink: THEME.ink };
  const raised = (z: number) => z * 0.012 + 0.03;
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Drum {...wood} top={0.05} bottom={0.06} height={3.3} sides={10} at={[side * 1.45, 1.65, 0]} />
          <Block {...wood} size={[0.12, 0.12, 0.9]} at={[side * 1.45, 0.06, 0]} />
        </group>
      ))}
      <Drum {...wood} top={0.05} bottom={0.05} height={3.1} sides={10} at={[0, 3.2, 0]} turn={[0, 0, Math.PI / 2]} />
      <group position={[0, 2.12, 0]}>
        <Block {...t} size={[2.42, 2.01, 0.04]} />
        <Block {...t} color={THEME.paper} size={[1.75, 1.34, 0.01]} at={[0, 0, raised(0)]} />
        <Block {...t} size={[1.62, 1.21, 0.01]} at={[0, 0, raised(1)]} />
        <Block {...t} color={THEME.paper} size={[1.3, 0.2, 0.01]} at={[0, -0.2, raised(2)]} />
        <Block {...t} color={THEME.paper} size={[0.9, 0.18, 0.01]} at={[0, -0.02, raised(2)]} />
        <Block {...t} color={THEME.paper} size={[0.32, 0.4, 0.01]} at={[0, -0.05, raised(3)]} />
        <Drum {...t} color={THEME.paper} top={0.16} bottom={0.16} height={0.012} at={[0, 0.15, raised(3)]} turn={[Math.PI / 2, 0, 0]} />
        {[-1, 1].flatMap((x) => [-1, 1].map((y) => (
          <Drum key={`${x}${y}`} {...t} color={THEME.paper} top={0.12} bottom={0.12} height={0.02} at={[x * 1.04, y * 0.84, raised(0)]} turn={[Math.PI / 2, 0, 0]} />
        )))}
      </group>
    </>
  );
}

/** A figure group under a pierced bowl, 71 cm high in life. */
function Centrepiece(t: Tones) {
  return (
    <>
      <Turned {...t} profile="0,0 0.17,0 0.18,0.04 0.13,0.08 0.09,0.12" />
      <Stems {...t} count={3} radius={0.07} y={0.11} height={0.3} width={0.04} />
      <Drum {...t} top={0.03} bottom={0.04} height={0.34} sides={12} at={[0, 0.27, 0]} />
      <Turned {...t} profile="0.03,0.42 0.1,0.45 0.17,0.53 0.205,0.63 0.2,0.71 0.19,0.71 0.16,0.56 0,0.48" />
      <Stems {...t} count={16} radius={0.185} y={0.6} height={0.1} width={0.008} />
    </>
  );
}

function Casket(t: Tones) {
  return (
    <>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
        <Drum key={`${x}${z}`} {...t} top={0.012} bottom={0.008} height={0.02} sides={8} at={[x * 0.07, 0.01, z * 0.036]} />
      )))}
      <Block {...t} size={[0.165, 0.075, 0.092]} at={[0, 0.058, 0]} />
      <Block {...t} size={[0.175, 0.01, 0.102]} at={[0, 0.1, 0]} />
      <Block {...t} size={[0.15, 0.022, 0.08]} at={[0, 0.116, 0]} />
      <Block {...t} size={[0.11, 0.016, 0.055]} at={[0, 0.135, 0]} />
      <Drum {...t} top={0.004} bottom={0.01} height={0.02} sides={8} at={[0, 0.152, 0]} />
      {[-1, 0, 1].map((x) => (
        <Drum key={x} {...t} color={THEME.capital} top={0.009} bottom={0.009} height={0.006} sides={10} at={[x * 0.05, 0.06, 0.048]} turn={[Math.PI / 2, 0, 0]} />
      ))}
    </>
  );
}

function Armoire(t: Tones) {
  return (
    <>
      <Block {...t} size={[3.08, 0.18, 0.61]} at={[0, 0.09, 0]} />
      <Block {...t} size={[2.96, 1.95, 0.55]} at={[0, 1.15, 0]} />
      <Block {...t} size={[3.08, 0.1, 0.61]} at={[0, 2.15, 0]} />
      {[-1, 0, 1].map((x) => (
        <group key={x} position={[x * 0.97, 0, 0.29]}>
          <Block {...t} color={THEME.timber} size={[0.8, 0.72, 0.03]} at={[0, 0.62, 0]} />
          <Block {...t} color={THEME.timber} size={[0.8, 0.98, 0.03]} at={[0, 1.55, 0]} />
          <Block {...t} color={THEME.capital} size={[0.7, 0.03, 0.03]} at={[0, 1.85, 0.02]} />
          <Block {...t} color={THEME.capital} size={[0.7, 0.03, 0.03]} at={[0, 1.25, 0.02]} />
        </group>
      ))}
      {Array.from({ length: 13 }, (_, i) => (
        <Drum key={i} {...t} top={0} bottom={0.09} height={0.23} sides={4} at={[-1.44 + i * 0.24, 2.315, 0.2]} />
      ))}
    </>
  );
}

function ReadingStand(t: Tones) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.98, 0, -0.35]} rotation-y={side * -0.3}>
          <Block {...t} color={THEME.timber} size={[1.7, 2.5, 0.1]} at={[0, 1.45, 0]} />
          <Block {...t} color={THEME.paper} size={[1.5, 2.2, 0.03]} at={[0, 1.5, 0.06]} />
          {[2.3, 2.05, 1.8, 1.4, 1.15, 0.9].map((y) => (
            <Block key={y} {...t} size={[1.1, 0.05, 0.01]} at={[0, y, 0.08]} />
          ))}
        </group>
      ))}
      <Block {...t} color={THEME.timber} size={[0.5, 1, 0.4]} at={[0, 0.5, 0.75]} />
      <Block {...t} color={THEME.timber} size={[0.95, 0.06, 0.65]} at={[0, 1.08, 0.75]} turn={[0.4, 0, 0]} />
      {[-1, 1].map((side) => (
        <Block key={side} {...t} color={THEME.paper} size={[0.4, 0.05, 0.5]} at={[side * 0.205, 1.14, 0.76]} turn={[0.4, 0, side * 0.08]} />
      ))}
    </>
  );
}

const SHAPES: Record<PlaceholderShape, { draw: (tones: Tones) => ReactNode; plinth?: { width: number; height: number; depth?: number } }> = {
  'steam-hammer': { draw: SteamHammer },
  'hanging-cloth': { draw: HangingCloth },
  'crystal-fountain': { draw: CrystalFountain },
  centrepiece: { draw: Centrepiece, plinth: { width: 1, height: 0.95 } },
  casket: { draw: Casket, plinth: { width: 1.3, height: 1, depth: 0.9 } },
  armoire: { draw: Armoire, plinth: { width: 3.4, height: 0.2, depth: 1 } },
  'reading-stand': { draw: ReadingStand },
};

export function Placeholder({ shape, scale = 1, selected }: { shape: PlaceholderShape; scale?: number; selected: boolean }) {
  const { draw: Draw, plinth } = SHAPES[shape];
  const tones = selected ? { main: THEME.selected, ink: THEME.selectedInk } : { main: THEME.object, ink: THEME.ink };
  return (
    <>
      {plinth && <Plinth {...plinth} />}
      <group position-y={plinth?.height ?? 0} scale={scale}>
        <Draw {...tones} />
      </group>
    </>
  );
}
