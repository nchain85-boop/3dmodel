import type { ThreeElements } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { type BufferGeometry, EdgesGeometry } from 'three';
import { THEME } from './theme.ts';

type InkProps = Omit<ThreeElements['mesh'], 'geometry'> & {
  geometry: BufferGeometry;
  color: string;
  ink?: string;
  inkOpacity?: number;
  opacity?: number;
  /** Edges are drawn where faces meet at more than this angle, in degrees. */
  angle?: number;
  /** Anything else about the surface, such as a texture. */
  finish?: ThreeElements['meshStandardMaterial'];
};

/** A solid with its edges drawn in ink, like a coloured engraving. */
export function Ink({ geometry, color, ink = THEME.ink, inkOpacity = 0.6, opacity = 1, angle = 30, finish, ...mesh }: InkProps) {
  const edges = useMemo(() => new EdgesGeometry(geometry, angle), [geometry, angle]);
  useEffect(() => () => edges.dispose(), [edges]);
  const seeThrough = opacity < 1;
  return (
    <mesh geometry={geometry} castShadow={!seeThrough} receiveShadow {...mesh}>
      <meshStandardMaterial
        color={color}
        roughness={0.8}
        transparent={seeThrough}
        opacity={opacity}
        depthWrite={!seeThrough}
        {...finish}
      />
      {edges.attributes.position!.count > 0 && (
        <lineSegments geometry={edges}>
          <lineBasicMaterial color={ink} transparent opacity={inkOpacity} />
        </lineSegments>
      )}
    </mesh>
  );
}
