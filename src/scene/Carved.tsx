import { useLoader, useThree } from '@react-three/fiber';
import { Component, type ReactNode, Suspense, useEffect, useState } from 'react';
import { Mesh, MeshStandardMaterial, PMREMGenerator, type Texture, type WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const rooms = new WeakMap<WebGLRenderer, Texture>();

/** A soft room for metal and glass to reflect. Without one they look flat. All the exhibits share it. */
export function useReflections() {
  const { gl, invalidate } = useThree();
  const [reflections, setReflections] = useState<Texture | null>(() => rooms.get(gl) ?? null);
  useEffect(() => {
    let texture = rooms.get(gl);
    if (!texture) {
      const generator = new PMREMGenerator(gl);
      const room = new RoomEnvironment();
      texture = generator.fromScene(room, 0.04).texture;
      room.dispose();
      generator.dispose();
      rooms.set(gl, texture);
    }
    setReflections(texture);
    invalidate();
  }, [gl, invalidate]);
  return reflections;
}

/** If a carved model cannot be fetched, what was there before it stays. */
export class KeepDrawn extends Component<{ drawn: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.drawn : this.props.children;
  }
}

/** One GLB file with its own colours and its shading baked in. */
function Finished({ file }: { file: string }) {
  const { scene } = useLoader(GLTFLoader, `./models/${file}`, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const { gl, invalidate } = useThree();
  const reflections = useReflections();
  useEffect(() => {
    scene.traverse((part) => {
      if (!(part instanceof Mesh) || !(part.material instanceof MeshStandardMaterial)) return;
      const { material } = part;
      material.envMap = reflections;
      // China and wood need only a gleam. Metal is nothing but its reflections.
      material.envMapIntensity = material.metalness > 0.5 && !material.metalnessMap ? 1 : 0.45;
      for (const picture of [material.map, material.normalMap]) if (picture) picture.anisotropy = 8;
      material.needsUpdate = true;
      part.castShadow = !material.transparent;
      part.receiveShadow = true;
    });
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [scene, reflections, gl, invalidate]);
  return <primitive object={scene} />;
}

/**
 * An exhibit in three steps: drawn from code at once, then a light model for the view across the hall,
 * and the finely carved model from the first visit on. It keeps its own colours, so its stand shows that it is selected.
 */
export function Carved({ name, selected, drawn }: { name: string; selected: boolean; drawn: ReactNode }) {
  const [visited, setVisited] = useState(selected);
  if (selected && !visited) setVisited(true);
  const far = (
    <KeepDrawn drawn={drawn}>
      <Suspense fallback={drawn}>
        <Finished file={`${name}/${name}-far.glb`} />
      </Suspense>
    </KeepDrawn>
  );
  if (!visited) return far;
  return (
    <KeepDrawn drawn={far}>
      <Suspense fallback={far}>
        <Finished file={`${name}/${name}.glb`} />
      </Suspense>
    </KeepDrawn>
  );
}
