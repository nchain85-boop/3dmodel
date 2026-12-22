import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { type Camera, Vector3 } from 'three';
import { useApp } from '../app/store.ts';
import type { BuildingPart, ExhibitId } from '../content/schema.ts';
import { liftOf, PART_ANCHORS } from './buildView.ts';
import { EXHIBIT_POSITIONS } from './layout.ts';
import { STOPS } from './stops.ts';

const point = new Vector3();

/** Where a point in the hall appears on the stage, in pixels from the top left. */
function onStage(camera: Camera, size: { width: number; height: number }) {
  point.project(camera);
  return {
    left: ((point.x + 1) / 2) * size.width,
    top: ((1 - point.y) / 2) * size.height,
    inView: Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1,
  };
}

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Room for the header above the part labels and the toolbar below them, in pixels. */
const CLEAR_TOP = 110;
const CLEAR_BOTTOM = 110;

/** Moves the HTML labels with the camera. They are drawn over the canvas, so their text stays sharp. */
export function LabelPlacer() {
  const invalidate = useThree((s) => s.invalidate);
  const { panel, labels, stop, apart, hiddenParts } = useApp();
  // Labels can appear or change while the camera is still.
  useEffect(() => {
    invalidate();
  }, [panel, labels, stop, apart, hiddenParts, invalidate]);

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();

    const caption = document.querySelector<HTMLElement>('.caption')?.getBoundingClientRect();
    const taken: Box[] = caption ? [caption] : [];
    const hotspots = [...document.querySelectorAll<HTMLElement>('.hotspot')].map((label) => {
      const id = label.dataset.exhibit as ExhibitId;
      const [x, , z] = EXHIBIT_POSITIONS[id];
      point.set(x, STOPS[id].target[1] + STOPS[id].exhibitRadius, z);
      return { label, distance: camera.position.distanceTo(point), ...onStage(camera, size) };
    });
    // The nearest exhibit keeps its place. A label that would overlap another moves up.
    hotspots.sort((a, b) => a.distance - b.distance);
    for (const { label, left, top, inView } of hotspots) {
      label.style.visibility = inView ? 'visible' : 'hidden';
      if (!inView) continue;
      const { offsetWidth: width, offsetHeight: height } = label;
      const box = { left: left - width / 2, right: left + width / 2, top: top - height, bottom: top };
      for (let hit = taken.find((t) => overlaps(box, t)); hit; hit = taken.find((t) => overlaps(box, t))) {
        box.bottom = hit.top - 5;
        box.top = box.bottom - height;
      }
      taken.push(box);
      label.style.transform = `translate(${box.left}px, ${box.top}px)`;
    }

    const parts = [...document.querySelectorAll<HTMLElement>('.part-labels p')].map((label) => {
      const part = label.dataset.part as BuildingPart;
      const [x, y, z] = PART_ANCHORS[part];
      point.set(x, y + liftOf(part, useApp.getState().apart), z);
      return { label, part, end: onStage(camera, size) };
    });
    // Work up from the lowest label, and move each one clear of the label below it.
    parts.reverse();
    let floor = size.height - CLEAR_BOTTOM;
    const heights = parts.map((p) => p.label.offsetHeight + 8);
    let above = heights.reduce((a, b) => a + b, 0);
    parts.forEach(({ label, part, end }, i) => {
      const height = heights[i]!;
      above -= height;
      const top = Math.max(CLEAR_TOP + above, Math.min(end.top - height / 2, floor - height));
      floor = top;
      label.style.transform = `translateY(${top}px)`;
      const line = document.querySelector(`.part-labels line[data-part="${part}"]`);
      line?.setAttribute('x1', String(label.offsetLeft + label.offsetWidth));
      line?.setAttribute('y1', String(top + (height - 8) / 2));
      line?.setAttribute('x2', String(end.left));
      line?.setAttribute('y2', String(end.top));
    });
  });
  return null;
}
