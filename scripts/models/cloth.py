"""Walmsley's tablecloth, in metres, hung from a rail as the museum shows it.

The picture is drawn in cloth_design.py. The stand is ours: the cloth was made for a table.

    sh scripts/models/make.sh cloth
"""
import sys
from pathlib import Path

import numpy as np

import carve
from cloth_design import coloured
from shapes import Shape, ball, box, curve, grid, lathe, mirror, tube, union

WIDE, HIGH, RAIL = 2.42, 2.01, 2.6


def drape():
    """Soft folds that start at the rings and die away towards the foot."""
    u, v = np.meshgrid(np.linspace(0, 1, 181), np.linspace(0, 1, 121))
    fold = 0.016 * np.sin(u * 2 * np.pi * 6 + 0.6) + 0.007 * np.sin(u * 2 * np.pi * 13 + 2 * v) + 0.012 * np.sin(u * 5 + v * 3.2)
    z = fold * (0.5 + 0.5 * (1 - v) ** 0.7) + 0.014 * np.sin(v * 7 + u * 3) * v
    sag = 0.012 * np.abs(np.sin(u * np.pi * 12)) ** 2 * (1 - v) ** 6
    x = (u - 0.5) * WIDE * (1 - 0.006 * np.sin(v * np.pi)) + 0.004 * np.sin(v * 9)
    y = RAIL - 0.075 - sag - v * HIGH
    points = np.stack([x, y, z], 2)
    uv = np.stack([u, 1 - v], 2)
    front = grid(points[::-1], uv=uv[::-1])
    back = grid((points - [0, 0, 0.004]), uv=uv)
    return front + back, points


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    cloth, points = drape()
    # The hem: a turned edge all round.
    edge = np.concatenate([points[0], points[1:, -1], points[-1, -2::-1], points[-2:0:-1, 0]]) - [0, 0, 0.002]
    hem = tube(edge, 0.0045, 6, closed=True)

    post = lathe([(0.075, 0.1), (0.085, 0.14), (0.085, 0.2), (0.05, 0.24), (0.042, 0.3), (0.06, 0.36), (0.045, 0.42), (0.038, 0.6), (0.046, 1.4), (0.058, 1.46), (0.066, 1.5), (0.058, 1.54), (0.046, 1.6),
                  (0.036, 2.2), (0.045, 2.32), (0.06, 2.38), (0.045, 2.44), (0.05, 2.5), (0.05, 2.66), (0.001, 2.67)], 32)
    foot = [(z, y) for z, y in curve([(-0.5, 0.03), (-0.44, 0.07), (-0.3, 0.075), (-0.16, 0.15), (0, 0.19), (0.16, 0.15), (0.3, 0.075), (0.44, 0.07), (0.5, 0.03)], 40)]
    arch = grid(np.array([[(x, y if top else max(0.0, y - 0.07), z) for z, y in foot] for x, top in ((0.045, False), (0.045, True), (-0.045, True), (-0.045, False))]), wrap_v=True)
    arch = arch.flip() + ball(0.045, 0, 0.045, 0.47, 10) + ball(0.045, 0, 0.045, -0.47, 10)
    wood = mirror((post + arch).move(1.42)) + tube([(-1.62, RAIL, 0), (1.62, RAIL, 0)], 0.032, 20) + tube([(-1.42, 0.36, 0), (1.42, 0.36, 0)], 0.022, 14)
    knob = lathe([(0.034, 0), (0.05, 0.01), (0.05, 0.03), (0.03, 0.045), (0.028, 0.06), (0.05, 0.08), (0.062, 0.11), (0.055, 0.145), (0.03, 0.17), (0.014, 0.185), (0.012, 0.2), (0.001, 0.205)], 28)
    brass = [mirror(knob.turn(z=-90).move(1.62, RAIL, 0)), mirror(knob.move(1.42, 2.66, 0))]
    for i in range(13):
        x = (i / 12 - 0.5) * (WIDE - 0.04)
        ring = [(0, 0.046 * np.cos(a), 0.046 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 28, endpoint=False)]
        brass.append(tube(ring, 0.005, 8, closed=True).move(x, RAIL - 0.012, 0))
        brass.append(tube([(x, RAIL - 0.058, 0), (x, RAIL - 0.09, 0.004)], 0.004, 6) + ball(0.008, x, RAIL - 0.09, 0.012, 6))

    carve.begin()
    m = carve.material
    parts = [
        carve.build("weave", cloth, m("weave", (0.92, 0.92, 0.92), 0, 0.62, coloured(), folder=out), 180, weld=1e-6),
        carve.build("hem", hem, m("hem", (0.006, 0.009, 0.05), 0, 0.8), 60, weld=1e-6),
        carve.build("stand", wood, m("stand", (0.17, 0.062, 0.024), 0, 0.35), 40, 0.12, weld=1e-6),
        carve.build("rings", union(brass), m("rings", (0.76, 0.5, 0.17), 1, 0.28), 45, weld=1e-6),
    ]
    carve.bake(parts, 0.12, 0.8, 0.0, samples=4 if carve.FAST else 12)
    if "--export" in sys.argv:
        carve.export(parts, out / "cloth.glb")
        # From across the hall the pattern still matters, so the light model keeps a small copy of it.
        carve.export_far(parts, out / "cloth-far.glb", 5000, keep={"weave": 640})
    else:
        carve.preview(out / "a.png", (0.8, 2.0, 5.4), (0, 1.7, 0), (1000, 1000), 50, 16)


main()
