import { describe, expect, it } from 'vitest';
import { STOP_IDS } from '../content/schema.ts';
import { insideHall, obstacles, type Vec3 } from './layout.ts';
import { canGoRound, clearOf, ringAround, within } from './orbit.ts';
import { cameraAt, pathPoint, STOPS } from './stops.ts';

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
            expect(clearOf(p, other), `${where} near ${other}`).toBe(true);
        }
  });

  it.each(STOP_IDS.filter((other) => other !== id))('travels safely to %s', (other) => {
    const from = cameraAt(s);
    const to = cameraAt(STOPS[other]);
    for (let i = 0; i <= 60; i++) {
      const p = pathPoint(from, to, i / 60);
      const where = p.map((n) => n.toFixed(1)).join();
      expect(insideHall(p, 0.3), where).toBe(true);
      for (const e of solid) expect(clearOf(p, e), `${where} near ${e}`).toBe(true);
    }
  });
});

it('starts and ends each move exactly at the stops', () => {
  const a = cameraAt(STOPS['walmsley-tablecloth']);
  const b = cameraAt(STOPS['gueyton-casket']);
  pathPoint(a, b, 0).forEach((n, i) => expect(n).toBeCloseTo(a[i]!));
  pathPoint(a, b, 1).forEach((n, i) => expect(n).toBeCloseTo(b[i]!));
});

describe.each(STOP_IDS.filter(canGoRound))('going round %s', (id) => {
  const s = STOPS[id];
  const shifts = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Vec3 => [x, y, z])));

  it('is clear of the walls, the columns and every exhibit on all sides, wherever the view is shifted', () => {
    const trouble: string[] = [];
    for (const shift of shifts) {
      const target = s.target.map((n, i) => n + shift[i]! * s.pan[i]!) as [number, number, number];
      for (const polar of [s.polarMin, s.polar, s.polarMax]) {
        const ring = ringAround(id, target, polar);
        for (let degrees = 0; degrees < 360; degrees += 3) {
          const azimuth = (degrees * Math.PI) / 180;
          const range = ring(azimuth);
          for (const distance of [range.near, range.far]) {
            const p = cameraAt({ ...s, target }, { azimuth, polar, distance });
            const isClear =
              insideHall(p, 0.2) &&
              obstacles.every(({ x, z }) => Math.hypot(p[0] - x, p[2] - z) > 0.45) &&
              solid.every((other) => clearOf(p, other));
            if (!isClear) trouble.push(`shift ${shift}, ${degrees} degrees, polar ${polar.toFixed(2)}, distance ${distance.toFixed(2)}: ${p.map((n) => n.toFixed(1))}`);
          }
        }
      }
    }
    expect(trouble).toEqual([]);
  });

  it('leaves the starting view as it is', () => {
    expect(within(s.distance, ringAround(id, s.target, s.polar)(s.azimuth))).toBe(s.distance);
  });

  it('changes the distance smoothly from side to side', () => {
    const ring = ringAround(id, s.target, s.polar);
    for (let degrees = 0; degrees < 360; degrees++) {
      const [a, b] = [degrees, degrees + 1].map((d) => within(s.distance, ring((d * Math.PI) / 180)));
      expect(Math.abs(a! - b!), `${degrees} degrees`).toBeLessThan(0.75);
    }
  });
});
