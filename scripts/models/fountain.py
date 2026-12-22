"""Osler's Crystal Fountain, in metres: 27 feet of cut glass standing in a round pool.

The order of the tiers follows the 1851 print of the transept (V&A O85637), the stereo daguerreotype (V&A O1049545)
and the Royal Collection record. The patterns of the cutting are our guess.

    sh scripts/models/make.sh fountain
"""
import sys
from pathlib import Path

import numpy as np

import carve
from shapes import around, ball, curve, grid, lathe, tube, union

FOOT = 0.42  # the top of the round step in the pool


def cut(profile, sides, depth, sharp=1.0):
    """Turned glass, cut into flutes that meet in edges."""
    return lathe(profile, sides * 4, lambda a, y: 1 - depth * np.abs(np.sin(a * sides / 2)) ** sharp)


def prism(r, h, sides=8):
    """A faceted drop or pillar with pointed ends, from y = 0."""
    return lathe([(0.001, 0), (r * 0.6, h * 0.06), (r, h * 0.16), (r * 0.82, h * 0.3), (r * 0.82, h * 0.72), (r, h * 0.86), (r * 0.6, h * 0.95), (0.001, h)], sides)


def pillar(r, y0, y1):
    """One slender column with a cut base, a knop and a capital."""
    h = y1 - y0
    return cut([(r * 1.7, 0), (r * 1.7, r * 0.7), (r * 1.2, r * 1.1), (r, r * 1.8), (r * 0.95, h * 0.46), (r * 1.35, h * 0.485), (r * 1.35, h * 0.515), (r * 0.95, h * 0.54), (r * 0.9, h - r * 2.2), (r * 1.3, h - r * 1.5), (r * 1.8, h - r * 0.5), (r * 1.8, h)], 8, 0.14).move(0, y0, 0)


def bowl(r, rim, low, neck, ribs, down=False):
    """A ribbed bowl with a scalloped rim. `down` turns it over, so that water runs off it like a skirt."""
    h = rim - low
    side = curve([(neck, 0), (neck + (r - neck) * 0.38, 0.1 * h), (neck + (r - neck) * 0.76, 0.42 * h), (r * 0.97, 0.82 * h), (r, h)], 16)
    thick = 0.035
    a = np.linspace(0, 2 * np.pi, ribs * 6, endpoint=False)
    rib = np.abs(np.cos(a * ribs / 2)) ** 0.8
    rows = []
    for k, (q, y) in enumerate(side):
        t = k / 15
        rows.append(np.stack([(q + 0.075 * r * rib * t) * np.sin(a), y + 0.05 * r * rib * t**5, (q + 0.075 * r * rib * t) * np.cos(a)], 1))
    outside = np.array(rows)
    inside = (outside * [1 - thick / r * 1.6, 1, 1 - thick / r * 1.6] + [0, thick * 0.4, 0])[::-1]
    b = grid(np.concatenate([outside, inside]), wrap_u=True)
    beads = union(ball(0.028 * r + 0.008, *outside[-1][i * 6], 5) for i in range(ribs))
    b = b + beads
    # Turned over, it hangs from `rim` down to `low`.
    return b.scale(1, -1, 1).move(0, rim, 0) if down else b.move(0, low, 0)


def heap(r, y, count, size, rng):
    """A pile of cut blocks, as in the print."""
    out = []
    for i in range(count):
        t = rng.random()
        q, s = rng.random() * 2 * np.pi, r * (1 - t * 0.75)
        k = size * rng.uniform(0.7, 1.25)
        out.append(prism(k * 0.42, k * 1.5, 6).turn(x=rng.uniform(-38, 38), z=rng.uniform(-38, 38)).move(s * np.sin(q), y + t * r * 0.55 - k * 0.3, s * np.cos(q)))
    return union(out)


def falls(r0, y0, r1, y1, count, width, rng, start_up=0.0):
    """Threads of water that leave a rim and fall in curves."""
    out = []
    for i in range(count):
        a = 2 * np.pi * (i + rng.uniform(-0.2, 0.2)) / count
        u = np.linspace(0, 1, 12)
        k = rng.uniform(0.94, 1.06)
        r = r0 + (r1 * k - r0) * u ** (0.62 if start_up else 0.8)
        y = y0 + start_up * 4 * u * (1 - u) + (y1 - y0) * u**2
        w = width * rng.uniform(0.6, 1.3)
        out.append(tube(np.stack([r * np.sin(a), y, r * np.cos(a)], 1), [w, w * 0.8, w * 0.5], 5))
        for v in rng.uniform(0.5, 1, 2):  # drops that have broken away
            out.append(ball(width * 1.4, *(np.array([np.interp(v, u, r) * 1.02 * np.sin(a + 0.03), np.interp(v, u, y), np.interp(v, u, r) * 1.02 * np.cos(a + 0.03)])), 4))
    return union(out)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(1851)
    glass, core, stone, water, gilt = [], [], [], [], []

    # The pool, and the round step in it.
    stone.append(lathe([(4.32, 0), (4.34, 0.04), (4.34, 0.12), (4.27, 0.16), (4.24, 0.2), (4.24, 0.32), (4.3, 0.36), (4.34, 0.42), (4.3, 0.48), (4.2, 0.5), (4.02, 0.5), (3.95, 0.46), (3.94, 0.05), (0.001, 0.04)], 144))
    stone.append(lathe([(1.32, 0.05), (1.32, 0.26), (1.36, 0.3), (1.36, 0.36), (1.3, 0.41), (0.001, FOOT)], 96))
    r = np.concatenate([np.linspace(3.96, 1.3, 90)])
    ripple = 0.27 + 0.012 * np.sin(r * 26) * np.exp(-((r - 1.9) ** 2) / 0.9) + 0.004 * np.sin(r * 47)
    a = np.linspace(0, 2 * np.pi, 120, endpoint=False)
    surface = np.array([np.stack([q * np.sin(a), y + 0.006 * np.sin(5 * a + q * 9) + 0.004 * np.sin(11 * a - q * 15), q * np.cos(a)], 1) for q, y in zip(r, ripple)])
    pool = grid(surface, wrap_u=True)

    # The foot: a drum of tall cut panels, then a heap of cut blocks.
    glass.append(cut([(1.2, FOOT), (1.22, FOOT + 0.06), (1.16, FOOT + 0.1), (1.12, FOOT + 0.5), (1.18, FOOT + 0.55), (1.18, FOOT + 0.61), (0.9, FOOT + 0.64), (0.3, FOOT + 0.66)], 36, 0.045))
    glass.append(around(prism(0.075, 0.46, 6).move(0, FOOT + 0.09, 1.14), 28))
    glass.append(heap(0.85, FOOT + 0.62, 90, 0.26, rng))
    core.append(lathe([(0.42, FOOT), (0.4, 1.4), (0.17, 1.55), (0.15, 3.0), (0.2, 3.3), (0.2, 3.75)], 32))
    # First tier: ten columns, a bowl turned down, and a bowl on its back.
    glass.append(around(pillar(0.085, 1.42, 3.0).move(0, 0, 0.6), 10))
    glass.append(around(pillar(0.06, 1.42, 3.0).move(0, 0, 0.32), 6, 30))
    glass.append(cut([(0.78, 2.98), (0.82, 3.02), (0.82, 3.07), (0.74, 3.1)], 40, 0.02))
    glass.append(bowl(1.46, 3.62, 2.95, 0.5, 34, down=True))
    glass.append(cut([(0.5, 3.6), (0.56, 3.64), (0.56, 3.7), (0.42, 3.76), (0.4, 3.82)], 24, 0.04))
    glass.append(bowl(1.05, 4.32, 3.82, 0.4, 28))
    # Second tier, the same again but smaller.
    core.append(lathe([(0.12, 3.8), (0.1, 5.8), (0.07, 6.3)], 24))
    glass.append(cut([(0.44, 3.95), (0.46, 4.25), (0.5, 4.3), (0.46, 4.36), (0.2, 4.4)], 24, 0.05))
    glass.append(heap(0.42, 4.36, 40, 0.16, rng))
    glass.append(around(pillar(0.055, 4.42, 5.66).move(0, 0, 0.44), 10))
    glass.append(cut([(0.52, 5.63), (0.55, 5.67), (0.55, 5.7), (0.5, 5.73)], 30, 0.02))
    glass.append(bowl(0.72, 6.08, 5.62, 0.26, 24, down=True))
    glass.append(cut([(0.26, 6.06), (0.3, 6.1), (0.3, 6.15), (0.2, 6.2)], 16, 0.05))
    glass.append(bowl(0.5, 6.46, 6.18, 0.18, 20))
    # The spire: stacked cut pieces between four slender rods, up to the spout.
    core.append(lathe([(0.03, 6.2), (0.025, 8.1)], 12))
    for k, (y, r, h) in enumerate(((6.28, 0.15, 0.42), (6.68, 0.13, 0.4), (7.06, 0.115, 0.38), (7.42, 0.1, 0.34), (7.74, 0.085, 0.28))):
        glass.append(cut([(0.03, y), (r, y + h * 0.18), (r * 0.62, y + h * 0.5), (r * 0.85, y + h * 0.82), (0.03, y + h)], 10, 0.12))
        gilt.append(lathe([(0.035, y + h - 0.02), (0.05, y + h - 0.01), (0.05, y + h + 0.01), (0.035, y + h + 0.02)], 16))
    glass.append(around(tube([(0, 6.3, 0.2), (0, 7.2, 0.17), (0, 7.98, 0.1)], [0.022, 0.018, 0.014], 6), 6))
    glass.append(cut([(0.03, 7.98), (0.13, 8.05), (0.1, 8.1), (0.05, 8.12), (0.035, 8.23), (0.001, 8.23)], 10, 0.1))
    for y, r in ((3.04, 0.84), (3.7, 0.57), (5.685, 0.565), (6.13, 0.31)):
        gilt.append(tube([(r * np.sin(q), y, r * np.cos(q)) for q in np.linspace(0, 2 * np.pi, 72, endpoint=False)], 0.012, 6, closed=True))

    # Water: a dome from the spout, and curtains from the two rims.
    water.append(falls(0.03, 8.22, 2.1, 0.28, 46, 0.009, rng, 0.28))
    water.append(falls(0.75, 5.62, 0.9, 4.3, 34, 0.007, rng))
    water.append(falls(1.08, 4.32, 1.33, 3.2, 40, 0.007, rng))
    water.append(falls(1.5, 2.95, 1.75, 0.28, 64, 0.009, rng))

    carve.begin()
    m = carve.material
    parts = [
        carve.build("stone", union(stone), m("stone", (0.5, 0.38, 0.2), 0, 0.7), 30, 0.3),
        carve.build("silvered", union(core), m("silvered", (0.72, 0.76, 0.76), 1, 0.25), 40, 0.25),
        carve.build("gilt", union(gilt), m("gilt", (0.75, 0.52, 0.2), 1, 0.3), 50),
        carve.build("glass", union(glass), m("glass", (0.42, 0.52, 0.5), 0, 0.05, alpha=0.5), 14),
        carve.build("water", pool, m("water", (0.27, 0.45, 0.43), 0, 0.25), 60),
        carve.build("spray", union(water), m("spray", (0.72, 0.84, 0.88), 0, 0.3, alpha=0.5), 80),
    ]
    carve.bake(parts[:4], 0.16, 1.2, 0.35, samples=4 if carve.FAST else 12)
    if "--export" in sys.argv:
        carve.export(parts, out / "fountain.glb")
        carve.export_far(parts, out / "fountain-far.glb", 14000)
    else:
        for p in parts[4:]:
            p.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.ones(4 * len(p.data.vertices)))
        carve.preview(out / "a.png", (0, 6, 19), (0, 4.1, 0), (800, 1000), 72, 24)
        carve.preview(out / "b.png", (0, 4.4, 7.5), (0, 3.4, 0), (900, 900), 60, 24)


main()
