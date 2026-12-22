import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { type Camera, Vector3 } from 'three';
import { useApp } from '../app/store.ts';
import { exhibits } from '../content/content.ts';
import type { BuildingPart, StopId } from '../content/schema.ts';
import { liftOf, PART_ANCHORS } from './buildView.ts';
import { onExhibit, type Vec3 } from './layout.ts';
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
/** From the sides of the stage to the labels, in pixels. */
const MARGIN = 32;

/** The point in the hall that a line leads to: part of the building, or a detail of the current exhibit. */
function anchorOf(id: string): Vec3 {
  const { stop, apart } = useApp.getState();
  const exhibit = exhibits.find((e) => e.id === stop);
  if (exhibit) return onExhibit(exhibit.id, exhibit.displayScale, exhibit.details.find((d) => d.id === id)!.at);
  const [x, y, z] = PART_ANCHORS[id as BuildingPart];
  return [x, y + liftOf(id as BuildingPart, apart), z];
}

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

    const parts = [...document.querySelectorAll<HTMLElement>('.part-labels p')].map((label) => {
      const id = label.dataset.part!;
      point.set(...anchorOf(id));
      const end = onStage(camera, size);
      // The building's labels make one column. Those of an exhibit stand on the side nearer to their point.
      return { label, id, end, onRight: stop !== 'overview' && end.left > size.width / 2 };
    });
    for (const onRight of [false, true]) {
      // Work up from the lowest label, and move each one clear of the label below it.
      const column = parts.filter((p) => p.onRight === onRight).sort((a, b) => b.end.top - a.end.top);
      let floor = Math.min(size.height - CLEAR_BOTTOM, onRight ? Infinity : (caption?.top ?? Infinity) - 8);
      const heights = column.map((p) => p.label.offsetHeight + 8);
      let above = heights.reduce((a, b) => a + b, 0);
      column.forEach(({ label, id, end }, i) => {
        const height = heights[i]!;
        above -= height;
        const top = Math.max(CLEAR_TOP + above, Math.min(end.top - height / 2, floor - height));
        floor = top;
        const width = label.offsetWidth;
        const left = onRight ? size.width - width - MARGIN : MARGIN;
        label.style.transform = `translate(${left}px, ${top}px)`;
        taken.push({ left, right: left + width, top, bottom: top + height });
        const line = document.querySelector(`.part-labels line[data-part="${id}"]`);
        line?.setAttribute('x1', String(onRight ? left : left + width));
        line?.setAttribute('y1', String(top + (height - 8) / 2));
        line?.setAttribute('x2', String(end.left));
        line?.setAttribute('y2', String(end.top));
      });
    }

    const hotspots = [...document.querySelectorAll<HTMLElement>('.hotspot')].map((label) => {
      const id = label.dataset.stop as StopId;
      const { target, exhibitRadius } = STOPS[id];
      point.set(target[0], target[1] + exhibitRadius, target[2]);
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
  });
  return null;
}
