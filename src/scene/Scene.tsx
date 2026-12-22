import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { isBuildView, useApp } from '../app/store.ts';
import { ui } from '../content/content.ts';
import { CameraRig } from './CameraRig.tsx';
import { Exhibits } from './ExhibitModel.tsx';
import { Hall } from './Hall.tsx';
import { LabelPlacer } from './LabelPlacer.tsx';
import { TRANSEPT_Z } from './layout.ts';
import { Signs } from './Signs.tsx';
import { cameraAt, FIELD_OF_VIEW, STOPS } from './stops.ts';
import { THEME } from './theme.ts';

/** Add ?fps to the address to measure speed on a classroom computer. */
const MEASURE = new URLSearchParams(location.search).has('fps');

function FrameCounter() {
  const count = useRef({ frames: 0, since: 0 });
  useFrame(({ clock }) => {
    const c = count.current;
    c.frames++;
    const elapsed = clock.elapsedTime - c.since;
    if (elapsed < 1) return;
    const box = document.getElementById('fps');
    if (box) box.textContent = `${Math.round(c.frames / elapsed)} ${ui.framesPerSecond}`;
    count.current = { frames: 0, since: clock.elapsedTime };
  });
  return null;
}

function Sun() {
  const gl = useThree((s) => s.gl);
  const { apart, hiddenParts } = useApp();
  useEffect(() => {
    // Shadows are drawn again only when the building itself changes.
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl, apart, hiddenParts]);
  return (
    <directionalLight
      color="#fff4de"
      intensity={1.5}
      position={[30, 70, TRANSEPT_Z + 38]}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0006}
      ref={(light) => {
        light?.target.position.set(0, 0, TRANSEPT_Z);
        light?.target.updateMatrixWorld();
      }}
    >
      <orthographicCamera attach="shadow-camera" args={[-50, 50, 55, -55, 1, 200]} />
    </directionalLight>
  );
}

export function Scene() {
  const stop = useApp((s) => s.stop);
  const fromOutside = useApp(isBuildView);
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      frameloop={MEASURE ? 'always' : 'demand'}
      camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: 500, position: [...cameraAt(STOPS.overview)] }}
      aria-label={ui.sceneLabel}
      role="img"
    >
      <color attach="background" args={[THEME.paper]} />
      <fog attach="fog" args={fromOutside ? [THEME.paper, 160, 420] : [THEME.paper, 45, 120]} />
      <hemisphereLight args={['#fdf8ee', '#d8ccb0', 2.9]} />
      <Sun />
      <Hall />
      <Exhibits selected={stop} />
      <Signs />
      <CameraRig />
      <LabelPlacer />
      {MEASURE && <FrameCounter />}
    </Canvas>
  );
}
