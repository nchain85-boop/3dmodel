import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Box3, Spherical, Vector3 } from 'three';
import { isBuildView, useApp } from '../app/store.ts';
import { BUILD_VIEW, buildDistance, buildOffset, buildTarget } from './buildView.ts';
import type { StopId } from '../content/schema.ts';
import type { Vec3 } from './layout.ts';
import { canGoRound, isRoundTheBack, type Range, ringAround, turnTo, within } from './orbit.ts';
import { cameraAt, lerp, pathPoint, STOPS, type Stop } from './stops.ts';

const MOVE_SECONDS = 1.5;
const NO_OFFSET: Vec3 = [0, 0, 0];
const { ACTION } = CameraControlsImpl;

/** The way back round to the front of an exhibit, before the camera leaves it. */
interface Return {
  id: StopId;
  azimuth: number;
  turn: number;
  polar: number;
  distance: number;
  target: Vec3;
  progress: number;
}

interface Move {
  stop: Stop;
  /** The stop that the user will be able to go round, if this move leads to one. */
  arrivesAt: StopId | null;
  back: Return | null;
  from: Vec3;
  fromTarget: Vec3;
  to: Vec3;
  progress: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const wantsLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const boxAround = (stop: Stop) => {
  const middle = new Vector3(...stop.target);
  const reach = new Vector3(...stop.pan);
  return new Box3(middle.clone().sub(reach), middle.clone().add(reach));
};

function setLimits(controls: CameraControls, stop: Stop | null, allRound = false) {
  controls.minAzimuthAngle = stop && !allRound ? stop.azimuth - stop.azimuthRange : -Infinity;
  controls.maxAzimuthAngle = stop && !allRound ? stop.azimuth + stop.azimuthRange : Infinity;
  controls.minPolarAngle = stop?.polarMin ?? 0;
  controls.maxPolarAngle = stop?.polarMax ?? Math.PI;
  controls.minDistance = stop?.distanceMin ?? 0.01;
  controls.maxDistance = stop?.distanceMax ?? Infinity;
  controls.setBoundary(stop ? boxAround(stop) : undefined);
}

/** Moves the camera to the chosen stop, then lets the user go round it, zoom, and shift the view a little. */
export function CameraRig() {
  const controls = useRef<CameraControls>(null);
  const move = useRef<Move | null>(null);
  /** The stop that the camera is going round now. */
  const around = useRef<StopId | null>(null);
  /** The distance the user chose. The camera comes nearer where a wall is in the way, and then goes back to it. */
  const chosen = useRef({ wanted: 0, applied: 0 });
  const ring = useRef<{ key: string; range: (azimuth: number) => Range }>(null);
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
    Object.assign(c.mouseButtons, { left: ACTION.ROTATE, right: ACTION.TRUCK, middle: ACTION.TRUCK, wheel: ACTION.DOLLY });
    Object.assign(c.touches, { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY_TRUCK, three: ACTION.NONE });
    // Shift and drag does the same as the right button, for trackpads and interactive boards.
    const onPress = (e: PointerEvent) => {
      c.mouseButtons.left = e.shiftKey ? ACTION.TRUCK : ACTION.ROTATE;
    };
    canvas.addEventListener('pointerdown', onPress, { capture: true });
    return () => canvas.removeEventListener('pointerdown', onPress, { capture: true });
  }, [canvas]);

  useEffect(() => {
    const c = controls.current!;
    const stop = fromOutside ? BUILD_VIEW : STOPS[stopId];
    // A new choice replaces any move still under way, starting from wherever the camera is now.
    const id = around.current;
    const { theta, phi, radius } = c.getSpherical(new Spherical(), false);
    const fromTarget = c.getTarget(new Vector3(), false).toArray();
    move.current = {
      stop,
      arrivesAt: !fromOutside && canGoRound(stopId) ? stopId : null,
      back:
        id && isRoundTheBack(id, theta)
          ? { id, azimuth: theta, turn: turnTo(theta, STOPS[id].azimuth), polar: phi, distance: radius, target: fromTarget, progress: 0 }
          : null,
      from: c.getPosition(new Vector3(), false).toArray(),
      fromTarget,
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

  /** Keeps the camera off the exhibit, the walls and the columns on every side. */
  function stayClear(c: CameraControls, id: StopId) {
    const target = c.getTarget(new Vector3(), false).toArray();
    const { theta, phi, radius } = c.getSpherical(new Spherical(), false);
    const end = c.getSpherical(new Spherical(), true).radius;
    const key = [id, ...target, phi].map((n) => (typeof n === 'number' ? n.toFixed(2) : n)).join();
    if (ring.current?.key !== key) ring.current = { key, range: ringAround(id, target, phi) };
    const range = ring.current.range(theta);
    if (Math.abs(end - chosen.current.applied) > 1e-3) chosen.current.wanted = end;
    c.minDistance = range.near;
    c.maxDistance = range.far;
    const distance = within(chosen.current.wanted, range);
    chosen.current.applied = distance;
    const isTooFar = radius > range.far + 0.01 || radius < range.near - 0.01;
    if (isTooFar) void c.dollyTo(within(radius, range), false);
    if (isTooFar || Math.abs(end - distance) > 1e-3) void c.dollyTo(distance, true);
  }

  useFrame((_, delta) => {
    const c = controls.current;
    const m = move.current;
    if (c && m?.back && m.progress < 1) {
      const { back } = m;
      const front = STOPS[back.id];
      back.progress = Math.min(1, back.progress + Math.min(delta, 0.05) / MOVE_SECONDS);
      const t = ease(back.progress);
      const azimuth = back.azimuth + back.turn * t;
      const polar = back.polar + (front.polar - back.polar) * t;
      const target = lerp(back.target, front.target, t);
      const distance = within(back.distance + (front.distance - back.distance) * t, ringAround(back.id, target, polar)(azimuth));
      const at = cameraAt({ ...front, target }, { azimuth, polar, distance });
      void c.setLookAt(...at, ...target, false);
      if (back.progress === 1) Object.assign(m, { back: null, from: at, fromTarget: target });
      invalidate();
    } else if (c && m) {
      around.current = null;
      // The first frame after a rest reports the whole rest as one step, so cap it.
      m.progress = Math.min(1, m.progress + Math.min(delta, 0.05) / MOVE_SECONDS);
      const t = ease(m.progress);
      void c.setLookAt(...pathPoint(m.from, m.to, t), ...lerp(m.fromTarget, m.stop.target, t), false);
      if (m.progress === 1) {
        setLimits(c, m.stop, m.arrivesAt !== null);
        c.enabled = true;
        around.current = m.arrivesAt;
        chosen.current = { wanted: m.stop.distance, applied: m.stop.distance };
        move.current = null;
        cutNext.current = false;
        canvas.dataset.moving = 'false';
      }
      invalidate();
    } else if (c && around.current) {
      stayClear(c, around.current);
    }
    if (c) canvas.dataset.camera = c.camera.position.toArray().map((n) => n.toFixed(2)).join();
  }, -2);

  return <CameraControls ref={controls} makeDefault smoothTime={0.2} draggingSmoothTime={0.08} dollySpeed={0.6} />;
}
