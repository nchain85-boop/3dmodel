import { describe, expect, it } from 'vitest';
import { STOP_IDS } from '../content/schema.ts';
import { insideHall, type Vec3 } from './layout.ts';
import { cameraAt, pathPoint, STOPS } from './stops.ts';

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The overview looks at the hall itself, so only the other stops have something to bump into. */
const solid = STOP_IDS.filter((id) => id !== 'overview');

it('has the eight stops in teaching order', () => {
  expect(Object.keys(STOPS)).toEqual([...STOP_IDS]);
  expect(STOP_IDS).toHaveLength(8);
});

describe.each(STOP_IDS)('%s', (id) => {
  const s = STOPS[id];

  it('keeps the camera inside the hall and outside every exhibit at all limits', () => {
    for (let a = -1; a <= 1; a += 0.25)
      for (const polar of [s.polarMin, s.polar, s.polarMax])
        for (const d of [s.distanceMin, s.distance, s.distanceMax]) {
          const p = cameraAt(s, { azimuth: s.azimuth + a * s.azimuthRange, polar, distance: d });
          const where = `azimuth ${a}, polar ${polar.toFixed(2)}, distance ${d}: ${p.map((n) => n.toFixed(1))}`;
          expect(insideHall(p, 0.3), where).toBe(true);
          for (const other of solid)
            expect(distance(p, STOPS[other].target), `${where} near ${other}`).toBeGreaterThan(STOPS[other].exhibitRadius);
        }
  });

  it.each(STOP_IDS.filter((other) => other !== id))('travels safely to %s', (other) => {
    const from = cameraAt(s);
    const to = cameraAt(STOPS[other]);
    for (let i = 0; i <= 60; i++) {
      const p = pathPoint(from, to, i / 60);
      const where = p.map((n) => n.toFixed(1)).join();
      expect(insideHall(p, 0.3), where).toBe(true);
      for (const e of solid) expect(distance(p, STOPS[e].target), `${where} near ${e}`).toBeGreaterThan(STOPS[e].exhibitRadius);
    }
  });
});

it('starts and ends each move exactly at the stops', () => {
  const a = cameraAt(STOPS['walmsley-tablecloth']);
  const b = cameraAt(STOPS['gueyton-casket']);
  pathPoint(a, b, 0).forEach((n, i) => expect(n).toBeCloseTo(a[i]!));
  pathPoint(a, b, 1).forEach((n, i) => expect(n).toBeCloseTo(b[i]!));
});
