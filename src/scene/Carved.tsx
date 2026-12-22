import { useLoader, useThree } from '@react-three/fiber';
import { Component, type ReactNode, Suspense, useEffect, useState } from 'react';
import { Mesh, MeshStandardMaterial, PMREMGenerator, type Texture, type WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { THEME } from './theme.ts';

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

/** One GLB file with its own colours and its shading baked in. Water has no stand, so it turns blue itself. */
function Finished({ file, selected }: { file: string; selected: boolean }) {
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
      // The nearest cut face hides the ones behind it, or the glass turns to fog. Spray never hides anything.
      material.depthWrite = !/^spray/.test(material.name);
      material.forceSinglePass = true;
      if (material.transparent) part.renderOrder = material.depthWrite ? 1 : 2;
      material.needsUpdate = true;
      part.castShadow = !material.transparent;
      part.receiveShadow = true;
    });
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [scene, reflections, gl, invalidate]);
  useEffect(() => {
    scene.traverse((part) => {
      if (part instanceof Mesh && /^water/.test(part.material.name)) part.material.color.set(selected ? THEME.selected : THEME.water);
    });
    invalidate();
  }, [scene, selected, invalidate]);
  return <primitive object={scene} />;
}

/**
 * True while an exhibit is being looked at. A viewer who only passes by does not fetch its carved model,
 * and one who leaves is out of sight before the light model comes back, which keeps the hall quick to draw.
 */
export function useNear(selected: boolean) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setNear(selected), selected ? 350 : 2500);
    return () => clearTimeout(timer);
  }, [selected]);
  return near;
}

/**
 * An exhibit in three steps: drawn from code at once, then a light model for the view across the hall,
 * and the finely carved model while it is being looked at. It keeps its own colours, so its stand shows that it is selected.
 */
export function Carved({ name, selected, drawn }: { name: string; selected: boolean; drawn: ReactNode }) {
  const near = useNear(selected);
  const far = (
    <KeepDrawn drawn={drawn}>
      <Suspense fallback={drawn}>
        <Finished file={`${name}/${name}-far.glb`} selected={selected} />
      </Suspense>
    </KeepDrawn>
  );
  if (!near) return far;
  return (
    <KeepDrawn drawn={far}>
      <Suspense fallback={far}>
        <Finished file={`${name}/${name}.glb`} selected={selected} />
      </Suspense>
    </KeepDrawn>
  );
}
