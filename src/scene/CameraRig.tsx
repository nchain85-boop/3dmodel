import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import { isBuildView, useApp } from '../app/store.ts';
import { BUILD_VIEW, buildDistance, buildOffset, buildTarget } from './buildView.ts';
import type { Vec3 } from './layout.ts';
import { cameraAt, lerp, pathPoint, STOPS, type Stop } from './stops.ts';

const MOVE_SECONDS = 1.5;
const NO_OFFSET: Vec3 = [0, 0, 0];
const { ACTION } = CameraControlsImpl;

interface Move {
  stop: Stop;
  from: Vec3;
  fromTarget: Vec3;
  to: Vec3;
  progress: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const wantsLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setLimits(controls: CameraControls, stop: Stop | null) {
  controls.minAzimuthAngle = stop ? stop.azimuth - stop.azimuthRange : -Infinity;
  controls.maxAzimuthAngle = stop ? stop.azimuth + stop.azimuthRange : Infinity;
  controls.minPolarAngle = stop?.polarMin ?? 0;
  controls.maxPolarAngle = stop?.polarMax ?? Math.PI;
  controls.minDistance = stop?.distanceMin ?? 0.01;
  controls.maxDistance = stop?.distanceMax ?? Infinity;
}

/** Moves the camera to the chosen stop, then lets the user orbit and zoom within that stop's limits. */
export function CameraRig() {
  const controls = useRef<CameraControls>(null);
  const move = useRef<Move | null>(null);
  const cutNext = useRef(true);
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.gl.domElement);
  const stopId = useApp((s) => s.stop);
  const resetCount = useApp((s) => s.resetCount);
  const fromOutside = useApp(isBuildView);
  const apart = useApp((s) => s.apart);

  // A move between inside and outside would pass through the glass, so the camera cuts instead.
  useEffect(() => {
    cutNext.current = true;
    return () => {
      cutNext.current = true;
    };
  }, [fromOutside]);

  useEffect(() => {
    const c = controls.current!;
    // Orbit and zoom only. Panning would let the user leave the stop.
    Object.assign(c.mouseButtons, { left: ACTION.ROTATE, right: ACTION.NONE, middle: ACTION.NONE, wheel: ACTION.DOLLY });
    Object.assign(c.touches, { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE });
  }, []);

  useEffect(() => {
    const c = controls.current!;
    const stop = fromOutside ? BUILD_VIEW : STOPS[stopId];
    // A new choice replaces any move still under way, starting from wherever the camera is now.
    move.current = {
      stop,
      from: c.getPosition(new Vector3(), false).toArray(),
      fromTarget: c.getTarget(new Vector3(), false).toArray(),
      to: cameraAt(stop),
      progress: cutNext.current || wantsLessMotion() ? 1 : 0,
    };
    c.enabled = false;
    void c.setFocalOffset(...(fromOutside ? buildOffset(0) : NO_OFFSET), false);
    setLimits(c, null);
    canvas.dataset.moving = 'true';
    invalidate();
  }, [stopId, resetCount, fromOutside, invalidate, canvas]);

  // Step back as the hall comes apart, and keep the angle the user has chosen.
  useEffect(() => {
    if (!fromOutside || move.current) return;
    const c = controls.current!;
    void c.moveTo(...buildTarget(apart), false);
    void c.dollyTo(buildDistance(apart), false);
    void c.setFocalOffset(...buildOffset(apart), false);
    invalidate();
  }, [apart, fromOutside, invalidate]);

  useFrame((_, delta) => {
    const c = controls.current;
    const m = move.current;
    if (c && m) {
      // The first frame after a rest reports the whole rest as one step, so cap it.
      m.progress = Math.min(1, m.progress + Math.min(delta, 0.05) / MOVE_SECONDS);
      const t = ease(m.progress);
      void c.setLookAt(...pathPoint(m.from, m.to, t), ...lerp(m.fromTarget, m.stop.target, t), false);
      if (m.progress === 1) {
        setLimits(c, m.stop);
        c.enabled = true;
        move.current = null;
        cutNext.current = false;
        canvas.dataset.moving = 'false';
      }
      invalidate();
    }
    if (c) canvas.dataset.camera = c.camera.position.toArray().map((n) => n.toFixed(2)).join();
  }, -2);

  return <CameraControls ref={controls} makeDefault smoothTime={0.2} draggingSmoothTime={0.08} dollySpeed={0.6} />;
}
