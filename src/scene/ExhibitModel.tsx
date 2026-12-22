import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Suspense, useEffect } from 'react';
import { exhibits } from '../content/content.ts';
import type { Exhibit } from '../content/schema.ts';
import { EXHIBIT_POSITIONS, REACTIONS_POSITION, type Vec3 } from './layout.ts';
import { Placeholder } from './placeholders.tsx';

/** Aisle exhibits face the nave. The fountain looks the same from every side. */
const facing = ([x]: Vec3) => (x === 0 ? 0 : x > 0 ? -Math.PI / 2 : Math.PI / 2);

function GlbModel({ file, scale }: { file: string; scale: number }) {
  // Plain GLB only: the compressed kind would fetch its decoder from another website.
  const { scene } = useGLTF(`./models/${file}`, false);
  const { gl, invalidate } = useThree();
  useEffect(() => {
    scene.traverse((part) => {
      part.castShadow = part.receiveShadow = true;
    });
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [scene, gl, invalidate]);
  return <primitive object={scene} scale={scale} />;
}

function ExhibitModel({ exhibit, selected }: { exhibit: Exhibit; selected: boolean }) {
  const { model, displayScale } = exhibit;
  const position = EXHIBIT_POSITIONS[exhibit.id];
  return (
    <group position={[...position]} rotation-y={facing(position)}>
      {model.kind === 'glb' ? (
        <Suspense fallback={null}>
          <GlbModel file={model.file} scale={displayScale} />
        </Suspense>
      ) : (
        <Placeholder shape={model.shape} scale={displayScale} selected={selected} />
      )}
    </group>
  );
}

export function Exhibits({ selected }: { selected: string }) {
  return (
    <>
      {exhibits.map((e) => (
        <ExhibitModel key={e.id} exhibit={e} selected={selected === e.id} />
      ))}
      <group position={[...REACTIONS_POSITION]} rotation-y={facing(REACTIONS_POSITION)}>
        <Placeholder shape="reading-stand" selected={selected === 'reactions'} />
      </group>
    </>
  );
}
