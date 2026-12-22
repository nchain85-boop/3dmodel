import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Suspense, useEffect } from 'react';
import { exhibits } from '../content/content.ts';
import type { Exhibit } from '../content/schema.ts';
import { Carved } from './Carved.tsx';
import { EXHIBIT_POSITIONS, facing, PLINTHS, REACTIONS_POSITION } from './layout.ts';
import { Placeholder, Plinth } from './placeholders.tsx';

function GlbModel({ file }: { file: string }) {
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
  return <primitive object={scene} />;
}

function ExhibitModel({ exhibit, selected }: { exhibit: Exhibit; selected: boolean }) {
  const { model, displayScale } = exhibit;
  const position = EXHIBIT_POSITIONS[exhibit.id];
  const plinth = PLINTHS[exhibit.id];
  const detailed = model.kind === 'glb' || model.shape === 'armoire' || Boolean(model.carved);
  return (
    <group position={[...position]} rotation-y={facing(position)}>
      {plinth && <Plinth {...plinth} selected={selected && detailed} />}
      <group position-y={plinth?.height ?? 0} scale={displayScale}>
        {model.kind === 'glb' ? (
          <Suspense fallback={null}>
            <GlbModel file={model.file} />
          </Suspense>
        ) : model.carved ? (
          <Carved name={model.carved} selected={selected} drawn={<Placeholder shape={model.shape} selected={false} />} />
        ) : (
          <Placeholder shape={model.shape} selected={selected} />
        )}
      </group>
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
