import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { Vector3 } from 'three';
import { useApp } from '../app/store.ts';
import type { ExhibitId } from '../content/schema.ts';
import { EXHIBIT_POSITIONS } from './layout.ts';
import { STOPS } from './stops.ts';

const point = new Vector3();

/** Keeps each label above its exhibit on the screen, and hides labels that are out of view. */
export function HotspotPlacer() {
  const invalidate = useThree((s) => s.invalidate);
  const panel = useApp((s) => s.panel);
  // Closing the panel brings a label back, so it needs placing even if the camera is still.
  useEffect(() => {
    invalidate();
  }, [panel, invalidate]);

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    for (const label of document.querySelectorAll<HTMLElement>('.hotspot')) {
      const id = label.dataset.exhibit as ExhibitId;
      const [x, , z] = EXHIBIT_POSITIONS[id];
      point.set(x, STOPS[id].target[1] + STOPS[id].exhibitRadius, z).project(camera);
      const inView = Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1;
      label.style.visibility = inView ? 'visible' : 'hidden';
      const left = ((point.x + 1) / 2) * size.width;
      const top = ((1 - point.y) / 2) * size.height;
      label.style.transform = `translate(-50%, -100%) translate(${left}px, ${top}px)`;
    }
  });
  return null;
}
