"""Gueyton's casket, in centimetres, after the photograph in the V&A record (155-1852).

    sh scripts/models/make.sh casket
"""
import sys
from pathlib import Path

import numpy as np

import carve
from clay import Clay, frame, unit
from ornament import Strip, sheet
from shapes import around, ball, box, course, curve, lathe, leaf, mirror, plate, slab, spiral, tube, union

W, D = 14.4, 7.1  # the body, without its mouldings
DENSITY = 130
PITCH = 2.2  # from one jewelled roundel to the next


def drawings():
    """All the engraved bands."""
    s = {}
    # The foot: circles and dots.
    a = s["rings"] = Strip(15.4, 0.75, DENSITY)
    for i in range(-14, 15):
        x = i * 0.62
        a.ring(x, 0.375, 0.2, 0.09)
        a.dot(x + 0.31, 0.375, 0.06)
    for y in (0.05, 0.7):
        a.line([(-7.7, y), (7.7, y)], 0.05)

    # The slope of the foot: two bands woven through each other, with leaves in the gaps.
    a = s["weave"] = Strip(15.0, 1.9, DENSITY)
    x = np.linspace(-7.5, 7.5, 901)
    for phase in range(-3, 4):
        c = phase * 2.5
        for m in (-1, 1):
            a.scroll(c + m * 0.62, 0.95 + 0.33, 0.34, -m * 1.4, 90 + m * 90, 0.09)
            a.scroll(c + m * 0.62, 0.95 - 0.33, 0.34, m * 1.4, 90 + m * 90, 0.09)
            a.leaf(c + m * 0.18, 1.0, 0.75, 90 - m * 28, 0.62)
            a.leaf(c + m * 0.18, 0.9, 0.75, -90 + m * 28, 0.62)
    bands = [np.stack([x, 0.95 + m * 0.72 * np.sin(2 * np.pi * x / 5)], 1) for m in (-1, 1)]
    a.weave(bands, 12, 0.24, 0.05)
    for y in (0.06, 1.84):
        a.line([(-7.5, y), (7.5, y)], 0.07)

    # Under the body: a row of small arches with a bead in each.
    a = s["arches"] = Strip(15.0, 0.62, DENSITY)
    t = np.linspace(0, np.pi, 24)
    for i in range(-20, 21):
        c = i * 0.37
        a.line(np.stack([c + 0.16 * np.cos(t), 0.12 + 0.36 * np.sin(t)], 1), 0.05)
        a.leaf(c, 0.08, 0.32, 90, 0.5, vein=False)
        a.dot(c + 0.185, 0.5, 0.035)

    # Above and below the jewels: a leaf, three dots, a leaf.
    a = s["sprigs"] = Strip(15.0, 0.55, DENSITY)
    for i in range(-10, 11):
        c = i * 0.74
        for m in (-1, 1):
            a.leaf(c + m * 0.03, 0.275, 0.26, 90 - m * 60, 0.7, vein=False)
            a.leaf(c + m * 0.03, 0.275, 0.26, -90 + m * 60, 0.7, vein=False)
        a.dot(c + 0.3, 0.275, 0.05)
        a.dot(c + 0.37, 0.275, 0.075)
        a.dot(c + 0.44, 0.275, 0.05)
    for y in (0.03, 0.52):
        a.line([(-7.5, y), (7.5, y)], 0.035)

    # The field behind the jewels: gilt circles and rosettes of eight trefoils.
    a = s["field"] = Strip(14.4, 2.2, DENSITY)
    for i in range(-7, 8):
        c = i * PITCH / 2
        if i % 2:
            a.ring(c, 1.1, 0.9, 0.07)
            a.ring(c, 1.1, 0.68, 0.04)
            a.ring(c, 1.1, 0.17, 0.05)
            for k in range(8):
                q = np.radians(k * 45 + 22.5)
                e = np.array([np.cos(q), np.sin(q)])
                a.line([(c + 0.2 * e[0], 1.1 + 0.2 * e[1]), (c + 0.4 * e[0], 1.1 + 0.4 * e[1])], 0.035)
                for turn in (-0.35, 0, 0.35):
                    r = 0.5 if turn == 0 else 0.41
                    a.dot(c + r * np.cos(q + turn * 0.7), 1.1 + r * np.sin(q + turn * 0.7), 0.075)
        else:
            for y in (0.34, 1.86):
                for q in (90, 210, 330):
                    a.dot(c + 0.09 * np.cos(np.radians(q)), y + 0.09 * np.sin(np.radians(q)), 0.075)
                a.line([(c, y), (c, y - 0.2)], 0.03)
    for y in (0.05, 2.15):
        a.line([(-7.2, y), (7.2, y)], 0.05)
    for i in range(-60, 61):
        for y in (0.13, 2.07):
            a.dot(i * 0.118, y, 0.035)

    # The lid: woven arches with a palm leaf in each.
    a = s["palms"] = Strip(14.4, 1.9, DENSITY)
    for i in range(-7, 8):
        c = i * 1.02
        for q in (-62, -32, 32, 62):
            a.leaf(c, 0.55, 0.62, 90 + q, 0.42)
        a.leaf(c, 0.55, 1.05, 90, 0.5)
        for m in (-1, 1):
            a.scroll(c + m * 0.24, 0.3, 0.2, m * 1.2, 90, 0.06)
    for m in (-1, 1):
        for i in range(-9, 10):
            c = i * 1.02
            a.line(curve([(c - m * 0.51, 0.1), (c - m * 0.44, 0.9), (c + m * 0.05, 1.62), (c + m * 0.51, 1.74)], 30), 0.12, gap=0.045)
    for y in (0.05, 1.84):
        a.line([(-7.2, y), (7.2, y)], 0.07)

    # The top: straps woven in long loops, over leafy stems.
    a = s["top"] = Strip(12.0, 5.0, DENSITY)
    for m in (-1, 1):
        for n in (-1, 1):
            for cx, r, turn in ((2.55, 0.62, 1), (4.0, 0.62, -1), (5.05, 0.42, 1)):
                x0, y0 = m * cx, 2.5 + n * 1.12
                a.scroll(x0, y0, r, turn * m * n * 1.5, 90 - 90 * m, 0.09)
                for q in (20, 110, 200, 290):
                    a.leaf(x0 + r * 0.8 * np.cos(np.radians(q)), y0 + r * 0.8 * np.sin(np.radians(q)), 0.5, q + 35 * m * n, 0.7)
            for cx in (2.9, 4.1):
                a.leaf(m * cx, 2.5 + n * 0.12, 0.72, 90 * n, 0.72)
        a.leaf(m * 4.7, 2.5, 0.8, 90 - 90 * m, 0.7)
        a.leaf(m * 3.4, 2.5, 0.6, 90 - 90 * m, 0.6)
    t = np.linspace(0, 2 * np.pi, 901)
    a.weave([np.stack([5.1 * np.sin(t), 2.5 + m * 1.7 * np.sin(3 * t + 0.4)], 1) for m in (1, -1)], 30, 0.26, 0.06)
    for x0, y0 in ((5.75, 2.25), (5.5, 2.05)):
        a.line([(-x0, 2.5 - y0), (x0, 2.5 - y0), (x0, 2.5 + y0), (-x0, 2.5 + y0)], 0.08, closed=True)

    # The lock.
    a = s["lock"] = Strip(2.2, 3.1, DENSITY)
    t = np.linspace(0, 2 * np.pi, 80)
    a.line(np.stack([1.0 * np.cos(t), 1.55 + 1.42 * np.sin(t)], 1), 0.09, closed=True)
    for m in (-1, 1):
        a.line(curve([(0, 2.75), (m * 0.3, 2.5), (-m * 0.12, 2.25), (m * 0.45, 1.95), (m * 0.55, 1.5), (m * 0.32, 1.1)], 40), 0.1, gap=0.03)
        a.scroll(m * 0.38, 0.72, 0.26, -m * 1.2, 90, 0.07)
        a.leaf(m * 0.3, 2.42, 0.35, 90 - m * 60, 0.6)
        a.line(curve([(m * 0.75, 1.9), (m * 0.8, 1.4), (m * 0.6, 0.9), (0, 0.5)], 24), 0.05)
    a.ring(0, 1.65, 0.3, 0.08)
    a.line([(-0.16, 1.42), (-0.24, 0.98), (0.24, 0.98), (0.16, 1.42)], 0.07)
    a.dot(0, 1.65, 0.2, 0)

    # The turret's jewelled panels and its dished rims.
    a = s["leaves"] = Strip(6.2, 0.45, DENSITY)
    for i in range(-14, 15):
        a.leaf(i * 0.22, 0.04, 0.36, 90, 0.5, vein=False)
        a.line([(i * 0.22 + 0.11, 0.05), (i * 0.22 + 0.11, 0.3)], 0.035)
    return s


def rim(profile, strip, sides=56):
    """A turned moulding with a band of ornament round it."""
    p = np.asarray(profile, float)
    a = np.linspace(0, 2 * np.pi, sides + 1)
    points = np.stack([p[:, :1] * np.sin(a), np.repeat(p[:, 1:], sides + 1, 1), p[:, :1] * np.cos(a)], 2)
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]) / 1
    u = np.repeat(strip.u((a / np.pi - 1) * strip.width / 2 * 0.98)[None], len(p), 0)
    from shapes import grid
    return grid(points, uv=np.stack([u, np.repeat(strip.v(run / run[-1])[:, None], sides + 1, 1)], 2))


def scroll_pair(r, thick, turns=1.3):
    """A C scroll that ends in two curls."""
    a = spiral(0, 0, r, -turns, 90, count=30)[::-1]
    b = spiral(r * 1.9, -r * 0.7, r * 0.8, turns, 180, count=30)
    path = np.concatenate([a, curve([a[-1], (r * 0.9, r * 0.75, 0), b[0]], 10)[1:-1], b])
    return tube(path, [thick * 0.6, thick, thick * 1.25, thick, thick * 0.6], 8)


def silver(s):
    """Plain, polished parts. Returns the plain shapes and the engraved ones."""
    plain, cut = [], []
    # The foot.
    cut.append(course([(0.25, 0.08), (0.25, 0.83)], W, D + 0.7, s["rings"]))
    plain.append(course([(0.2, 0), (0.32, 0), (0.32, 0.08), (0.25, 0.08)], W, D + 0.7))
    plain.append(course([(0.25, 0.83), (0.32, 0.87), (0.32, 0.95), (0.22, 1.0), (0.0, 1.12), (0.0, 1.2), (-0.12, 1.24)], W, D + 0.7))
    slope = curve([(-0.12, 1.24), (-0.55, 1.75), (-1.3, 2.3), (-2.05, 2.55)], 12)
    cut.append(course(slope, W, D + 0.7, s["weave"]))
    plain.append(course([(-2.05, 2.55), (-2.0, 2.62), (-2.0, 2.72), (-2.25, 2.8), (-2.3, 3.0), (-1.2, 3.12), (-0.5, 3.2)], W, D + 0.7))
    # The body.
    plain.append(course([(-0.9, 3.18), (-0.1, 3.2), (0.05, 3.24), (0.12, 3.34), (0.1, 3.42)], W, D))
    cut.append(course(curve([(0.1, 3.42), (0.3, 3.62), (0.34, 3.98)], 8), W, D, s["arches"]))
    plain.append(course([(0.34, 3.98), (0.3, 4.04), (0.18, 4.08), (0.16, 4.2), (0.14, 4.24), (0.03, 4.28)], W, D))
    cut.append(course([(0.03, 4.28), (0.03, 4.76)], W, D, s["sprigs"]))
    plain.append(course([(0.03, 4.76), (0.06, 4.78), (0.06, 4.86), (-0.12, 4.92)], W, D))
    cut.append(course([(-0.12, 4.92), (-0.12, 6.98)], W, D, s["field"]))
    plain.append(course([(-0.12, 6.98), (0.06, 7.04), (0.06, 7.12), (0.03, 7.14)], W, D))
    cut.append(course([(0.03, 7.14), (0.03, 7.6)], W, D, s["sprigs"]))
    plain.append(course([(0.03, 7.6), (0.12, 7.64), (0.24, 7.72), (0.26, 7.86), (0.2, 7.94), (0.05, 7.97), (0.05, 8.03), (0.2, 8.06),
                         *curve([(0.24, 8.12), (0.2, 8.3), (0.05, 8.42)], 6), (0.05, 8.5), (0.1, 8.54), (0.1, 8.68), (0.0, 8.74), (-0.1, 8.76)], W, D))
    # The lid.
    cove = curve([(-0.1, 8.76), (-0.18, 9.25), (-0.55, 9.85), (-1.05, 10.12)], 12)
    cut.append(course(cove, W, D, s["palms"]))
    plain.append(course([(-1.05, 10.12), (-0.98, 10.14), (-0.92, 10.2), (-0.92, 10.52), (-0.98, 10.58), (-1.12, 10.58)], W, D))
    cut.append(slab(W - 2.2, D - 2.2, 10.57, s["top"]))
    plain.append(course([(-1.12, 10.58), (-1.1, 10.55)], W, D))
    # The disc under the figures.
    plain.append(lathe([(2.1, 10.56), (2.14, 10.6), (2.14, 10.72), (2.02, 10.76), (2.02, 10.9), (1.94, 10.96), (0.001, 10.96)], 72))
    # Raised frames at the ends of each side, beside the turrets.
    for turn, half, depth in ((0, W / 2, D / 2), (90, D / 2, W / 2), (180, W / 2, D / 2), (270, D / 2, W / 2)):
        for m in (-1, 1):
            plain.append(box(0.16, 2.1, 0.2, m * (half - 0.62), 5.95, depth - 0.1).turn(y=turn))
            plain.append(union(ball(0.05, m * (half - 0.62), y, depth + 0.01, 6) for y in np.linspace(5.05, 6.85, 11)).turn(y=turn))
    return plain, cut


def turret(s):
    plain = [
        lathe([(0.001, 2.35), (0.05, 2.45), (0.16, 2.82), (0.08, 2.88), (0.09, 2.95), (0.24, 3.04), (0.26, 3.12), (0.15, 3.2), (0.16, 3.3), (0.35, 3.38), (0.55, 3.42)], 32),
        lathe([(0.93, 3.86), (0.95, 3.95), (0.9, 4.02), (0.62, 4.1), (0.56, 4.18), (0.56, 4.32), (0.52, 4.42), (0.52, 4.62), (0.6, 4.68), (0.62, 4.78), (0.5, 4.84)], 40),
        lathe([(0.46, 4.8), (0.46, 7.1)], 6),
        lathe([(0.5, 7.02), (0.64, 7.08), (0.66, 7.18), (0.56, 7.26), (0.5, 7.36), (0.5, 7.5), (0.68, 7.6), (0.72, 7.7), (0.66, 7.8), (0.5, 7.86), (0.48, 7.98),
               (0.6, 8.06), (0.8, 8.16), (0.94, 8.28), (0.97, 8.38), (0.93, 8.44)], 40),
        lathe([(0.62, 8.62), (0.52, 8.66), (0.42, 8.76), (0.36, 8.92), (0.36, 9.05), (0.44, 9.12), (0.44, 9.2), (0.26, 9.28), (0.2, 9.42), (0.22, 9.52), (0.36, 9.6), (0.4, 9.68), (0.36, 9.74), (0.2, 9.8), (0.16, 9.88)], 40),
        lathe([(0.16, 9.86), (0.3, 10.1), (0.31, 10.25), (0.24, 10.7), (0.12, 11.15), (0.1, 11.25), (0.13, 11.29), (0.08, 11.33)], 32),
        ball(0.19, 0, 11.48, 0, 14),
        around(leaf(1.15, 0.36, 0.05, 0.05).turn(x=-3).move(0, 9.95, 0.24), 6),
    ]
    # Six pilasters with small scrolls, and a frame round each jewelled panel.
    pilaster = tube([(0, 4.85, 0.6), (0, 7.05, 0.6)], 0.07, 8)
    for y, m in ((4.98, 1), (6.92, -1)):
        roll = tube(spiral(0, 0, 0.16, m * 1.2, 90 * m, count=24), 0.045, 6).turn(y=90)
        pilaster = pilaster + roll.move(0, y, 0.68)
    plain.append(around(pilaster, 6, 30))
    o = np.array([(0, -0.88), (0.17, -0.62), (0.17, 0.62), (0, 0.88), (-0.17, 0.62), (-0.17, -0.62)])
    frames = tube(np.column_stack([o, np.zeros(6)]), 0.035, 6, closed=True).move(0, 5.95, 0.44)
    plain.append(around(frames, 6))
    cut = [rim(curve([(0.55, 3.42), (0.8, 3.56), (0.93, 3.86)], 8), s["leaves"]), rim(curve([(0.93, 8.44), (0.8, 8.52), (0.62, 8.62)], 6)[::1], s["leaves"])]
    jewels = [(union(gem(0.095).move(0, y, 0.43) for y in (-0.38, 0.38)).move(0, 5.95, 0), "ruby"), (ball(0.095, 0, 5.95, 0.45, 8), "pearl")]
    return union(plain), union(cut), [(around(j, 6), kind) for j, kind in jewels]


def gem(r):
    """A cut stone that faces +z."""
    from shapes import Shape
    a = np.linspace(0, 2 * np.pi, 9)[:-1]
    rows = np.array([[(q * r * np.cos(t), q * r * np.sin(t), h * r) for t in a] for q, h in ((1, 0), (1, 0.25), (0.6, 0.62), (0.001, 0.62))])
    from shapes import grid
    g = grid(rows, wrap_u=True)
    return Shape(g.points, g.faces)


def jewels():
    """Eight rubies on each circle with a pearl in the middle, and five pearls between the circles."""
    ruby, pearl, setting = [], [], []
    for turn, count, depth in ((0, 7, D / 2), (180, 7, D / 2), (90, 3, W / 2), (270, 3, W / 2)):
        z = depth - 0.12
        for i in range(-count, count + 1):
            x = i * PITCH / 2
            if abs(x) > (W if turn % 180 == 0 else D) / 2 - 0.65:
                continue
            circle = i % 2 if turn % 180 == 0 else not i % 2
            if turn == 0 and abs(x) < 1:
                continue
            if circle:
                for k in range(8):
                    q = np.radians(k * 45)
                    at = x + 0.79 * np.cos(q), 5.95 + 0.79 * np.sin(q)
                    if turn == 0 and abs(at[0]) < 1.15:
                        continue
                    ruby.append(gem(0.095).move(*at, z + 0.03).turn(y=turn))
                    setting.append(tube([(*at, z), (*at, z + 0.045)], 0.115, 10).turn(y=turn))
                pearl.append(ball(0.1, x, 5.95, z + 0.07, 9).turn(y=turn))
                setting.append(around(ball(0.022, 0, 0, 0.13, 4), 14).turn(x=90).move(x, 5.95, z + 0.03).turn(y=turn))
            else:
                a = np.linspace(0, 2 * np.pi, 32, endpoint=False)
                loop = np.stack([x + 0.21 * np.cos(a) * (1 - 0.1 * np.cos(2 * a)), 5.95 + 0.34 * np.sin(a), np.full(32, z + 0.04)], 1)
                setting.append(tube(loop, 0.03, 6, closed=True).turn(y=turn))
                for px, py in ((0, 0.2), (0, -0.2), (0.1, 0), (-0.1, 0), (0, 0)):
                    r = 0.082 if (px, py) != (0, 0) else 0.05
                    pearl.append(ball(r, x + px, 5.95 + py, z + 0.05, 8).turn(y=turn))
    return ruby, pearl, setting


def lock(s):
    z = D / 2
    box_front = plate([(-1.08, 0), (1.08, 0), (1.08, 3.1), (-1.08, 3.1)], 0.42, strip=s["lock"]).move(0, 4.42, z)
    plain = [mirror(tube([(1.06, 4.45, z + 0.4), (1.06, 7.5, z + 0.4)], 0.07, 8)), tube([(-1.06, 4.45, z + 0.4), (1.06, 4.45, z + 0.4)], 0.07, 8),
             tube([(-1.06, 7.5, z + 0.4), (1.06, 7.5, z + 0.4)], 0.07, 8), box(3.3, 0.14, 0.3, 0, 7.66, z + 0.22)]
    dark = [plate([(0.17 * np.cos(a), 6.07 + 0.17 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)], 0.01).move(0, 0, z + 0.43),
            plate([(-0.1, 6.0), (-0.19, 5.45), (0.19, 5.45), (0.1, 6.0)], 0.01).move(0, 0, z + 0.43)]
    pin = tube([(0, 6.07, z + 0.42), (0, 6.07, z + 0.56)], 0.05, 10)
    # The hasp above it: scrolls that rise to a point.
    hasp = mirror(scroll_pair(0.42, 0.11).move(0.42, 8.42, 0)) + mirror(tube(curve([(1.55, 8.3, 0), (1.35, 8.95, 0.05), (0.7, 9.1, 0.1), (0.3, 9.55, 0.02), (0.1, 10.1, -0.2)], 26), [0.05, 0.12, 0.14, 0.1, 0.05], 8))
    hasp = hasp + mirror(leaf(0.8, 0.55, 0.09, 0.12).turn(z=-65).move(0.12, 8.5, 0.05)) + leaf(0.85, 0.6, 0.1, 0.1).move(0, 8.35, 0.08) + mirror(tube(spiral(0.2, 9.95, 0.17, 1.2, 180, count=24), 0.05, 6))
    hasp = hasp + leaf(0.6, 0.4, 0.07, 0.05).move(0, 9.75, -0.15) + ball(0.17, 0, 7.95, 0.1, 10) + mirror(leaf(0.6, 0.45, 0.08, 0.1).turn(z=-120).move(0.9, 8.75, 0.08))
    plain.append(hasp.move(0, 0, z + 0.22))
    # Two hinged straps below, and the drop.
    strap = box(0.42, 0.5, 0.14, 0, 4.35, z + 0.4) + tube([(-0.3, 4.2, z + 0.44), (0.3, 4.2, z + 0.44)], 0.09, 10) + tube([(-0.24, 4.55, z + 0.44), (0.24, 4.55, z + 0.44)], 0.08, 10)
    foot = plate(curve([(-0.24, 0.6), (-0.3, 0.3), (-0.5, 0.08), (-0.3, 0), (0.3, 0), (0.5, 0.08), (0.3, 0.3), (0.24, 0.6)], 30), 0.16, 0.08) + leaf(0.5, 0.5, 0.06, 0.03).move(0, 0.06, 0.18)
    plain.append(mirror((strap + foot.move(0, 3.5, z + 0.36)).move(1.42)))
    drop = plate(curve([(-1.25, 0.1), (-1.35, 0.3), (-1.2, 0.5), (1.2, 0.5), (1.35, 0.3), (1.25, 0.1)], 30), 0.25, 0.12).move(0, 2.75, z - 0.05)
    drop = drop + mirror(tube(np.concatenate([curve([(0.05, 2.7, 0), (0.5, 2.35, 0.1), (1.0, 2.75, 0.05)], 12), spiral(1.0, 2.5, 0.25, -1.1, 90, count=20)[1:]]), [0.09, 0.12, 0.1, 0.04], 8)).move(0, 0, z + 0.15)
    drop = drop + leaf(0.95, 0.62, 0.1, -0.08).turn(z=180).move(0, 2.55, z + 0.18) + ball(0.15, 0, 2.62, z + 0.25, 10)
    plain.append(drop)
    return union(plain) + pin, box_front, union(dark)


def figures(cell):
    """A veiled woman looks into a mirror that a kneeling child holds up."""
    c = Clay((-2.4, -0.1, -1.45), (1.75, 5.75, 1.45), cell)
    # The chair.
    for x, z in ((-1.95, 0.55), (-1.95, -0.55), (-1.0, 0.5), (-1.0, -0.5)):
        c.limb((x, 0, z), (x, 1.5, z), 0.1, 0.12)
    c.limb((-1.95, 1.5, -0.5), (-1.95, 1.5, 0.5), 0.14)
    # Her body.
    hip, waist, chest = np.array([-1.6, 1.95, 0]), np.array([-1.62, 2.7, 0]), np.array([-1.5, 3.45, 0])
    c.blob(hip, (0.62, 0.5, 0.72), k=0.2)
    c.limb(hip, waist, 0.5, 0.4, 0.2)
    c.blob(chest, (0.42, 0.62, 0.58), k=0.25)
    for s in (-1, 1):
        c.blob((-1.18, 3.42, s * 0.24), 0.24, k=0.12)
        c.blob((-1.55, 3.92, s * 0.55), 0.25, k=0.2)
    c.limb((-1.5, 3.9, 0), (-1.34, 4.6, 0.02), 0.24, 0.2, 0.15)
    # The skirt: over the thighs, then down to the ground.
    for s in (-1, 1):
        knee = np.array([-0.15 + 0.08 * s, 2.2, s * 0.4])
        c.limb((-1.5, 2.0, s * 0.35), knee, 0.5, 0.4, 0.22, folds=(4, 0.07, 1.5, s))
        c.limb(knee, (-0.35 + 0.15 * s, 0.35, s * 0.5), 0.4, 0.5, 0.22, folds=(5, 0.13, 1.2, 0.6 * s))
        c.blob((0.08 + 0.12 * s, 0.1, s * 0.45), (0.33, 0.13, 0.16), k=0.05)
    c.cloth((-0.75, 1.9, 0), (0.75, 0.7, 0.78, 0.85), 0.05, (17, 0.16, 1.3, 0.4), 0.15)
    c.limb((-1.35, 1.7, -0.25), (-1.0, 0.5, -0.2), 0.62, 0.72, 0.2)
    c.limb((-1.35, 1.7, 0.25), (-1.0, 0.5, 0.2), 0.62, 0.72, 0.2, folds=(6, 0.1, 1.0, 0.5))
    for z0, sag in ((0.8, 0.5), (0.8, 0.85), (0.8, 1.2), (-0.8, 0.6), (-0.8, 1.05)):  # folds that hang from hip to knee
        c.cord([(-1.9, 1.95, z0 * 0.8), (-1.35, 2.1 - sag, z0 * 1.04), (-0.65, 2.15 - sag * 0.9, z0 * 1.08), (0.1, 2.3, z0 * 0.7)], [0.05, 0.09, 0.1, 0.05], 0.16, 20)
    for z in (-0.3, 0.05, 0.4):
        c.cord([(-1.15, 2.45, z * 0.8), (-0.6, 2.58, z), (0.1, 2.55, z * 1.1), (0.28, 1.9, z * 1.3), (0.2, 0.8, z * 1.5)], [0.04, 0.07, 0.09, 0.09, 0.05], 0.12, 20)
    c.limb((-1.62, 2.72, -0.32), (-1.62, 2.72, 0.32), 0.33, 0.33, 0.06, folds=(3, 0.04, 0, 0))  # her sash
    # The far arm: elbow on her knee, hand at her cheek.
    c.limb((-1.5, 3.92, -0.6), (-0.82, 3.0, -0.55), 0.22, 0.18, 0.1)
    c.limb((-0.82, 3.0, -0.55), (-0.76, 4.05, -0.3), 0.18, 0.11, 0.06)
    c.limb((-0.79, 3.86, -0.36), (-0.78, 3.93, -0.35), 0.17, k=0.02)
    c.hand((-0.76, 4.05, -0.3), (-0.86, 4.74, -0.2), (-1, 0.1, 0.4), 0.19)
    # The near arm rests in her lap under a sleeve with hanging points.
    c.limb((-1.52, 3.92, 0.62), (-1.6, 2.95, 0.85), 0.24, 0.2, 0.1, folds=(3, 0.05, 2, 0))
    c.limb((-1.6, 2.95, 0.85), (-0.85, 2.72, 0.6), 0.18, 0.11, 0.08)
    c.hand((-0.85, 2.72, 0.6), (-0.22, 2.68, 0.42), (0, -1, 0), 0.17)
    for i, (x, foot) in enumerate(((-1.86, 2.0), (-1.62, 1.72), (-1.4, 1.85), (-1.2, 2.2))):  # the open sleeve
        c.cord([(-1.55 + i * 0.05, 3.75, 0.74), (x + 0.03, 3.0, 0.98), (x, foot, 0.96 - i * 0.03)], [0.08, 0.13, 0.1], 0.07, 16)
    for i in range(5):
        a = i * 2 * np.pi / 5
        c.blob((-1.5 + 0.09 * np.cos(a), 3.92 + 0.09 * np.sin(a), 0.88), 0.055, k=0.02)
    # Her head, bent to the glass, with a band round it and the veil behind.
    look = (0.86, -0.38, 0.33)
    at = c.head((-1.24, 4.98, 0.05), 0.5, look, hair="up")
    for a in np.linspace(-70, 70, 9):  # the band
        q = np.radians(a)
        c.blob(at(0.76 * np.sin(q), 0.62, -0.08 + 0.86 * np.cos(q)), 0.055, k=0.02)
    crown = [at(0, 1.05, -0.15), at(0, 0.75, -0.95), at(0, -0.5, -1.35)]
    for s in np.linspace(-1, 1, 9):
        c.cord([at(s * 0.45, 1.02 - abs(s) * 0.12, -0.05), at(s * 0.72, 0.5, -0.85), (-1.98 + abs(s) * 0.12, 4.1, s * 0.62), (-2.08, 3.0, s * 0.8), (-2.05, 1.75 + 0.15 * np.sin(5 * s), s * 0.85)],
               [0.08, 0.13, 0.15, 0.15, 0.09], 0.05, 18)
    c.cord([at(0.6, 0.7, 0.2), at(0.95, -0.4, -0.35), (-1.55, 4.05, 0.72), (-1.75, 3.2, 0.95)], [0.05, 0.08, 0.1, 0.06], 0.06)
    for i in range(11):  # necklace
        a = np.radians(-80 + 16 * i)
        c.blob((-1.36 + 0.27 * np.cos(a), 4.13 - 0.08 * np.cos(a), 0.29 * np.sin(a)), 0.045, k=0.015)

    # The child, kneeling, with both arms raised.
    c.limb((0.75, 0.85, 0), (0.72, 1.75, 0), 0.34, 0.33, 0.15)
    c.blob((0.86, 1.05, 0), (0.33, 0.38, 0.36), k=0.15)
    c.blob((0.62, 0.72, 0), (0.36, 0.36, 0.4), k=0.12)
    for s in (-1, 1):
        c.limb((0.7, 0.68, s * 0.22), (1.12, 0.2, s * 0.3), 0.26, 0.19, 0.08)
        c.limb((1.12, 0.17, s * 0.3), (0.35, 0.13, s * 0.3), 0.17, 0.11, 0.05)
        c.limb((0.38, 0.12, s * 0.3), (0.12, 0.08, s * 0.32), 0.1, 0.08, 0.05)
        shoulder = np.array([0.72, 1.85, s * 0.34])
        elbow, wrist = np.array([0.55, 2.45, s * 0.62]), np.array([0.45 + 0.45 * (s < 0), 2.95 + 0.28 * (s < 0), s * 0.55])
        c.limb(shoulder, elbow, 0.15, 0.13, 0.12)
        c.limb(elbow, wrist, 0.13, 0.09, 0.06)
        c.blob(wrist + [0, 0.09, 0], 0.12, k=0.05)
    c.limb((0.75, 1.9, 0), (0.82, 2.15, 0), 0.16, 0.15, 0.1)
    c.head((0.9, 2.5, 0.02), 0.42, (0.9, -0.12, 0.42), hair="curls", child=True)
    for z in (0.32, 0.12, -0.2):  # a cloth across the thighs
        c.cord([(0.45, 1.0, z * 1.35), (0.95, 0.85, z * 1.45), (1.32, 0.62, z * 1.2), (1.42, 0.2, z)], [0.08, 0.1, 0.1, 0.07], 0.08)
    # The mirror: an oval glass in a scrolled frame, tilted to her.
    tilt = frame((-0.55, 0.83, 0.0))
    mid = np.array([0.72, 3.28, 0])
    c.blob(mid, (0.62, 0.92, 0.07), np.array([[0, 0, 1], [0.83, 0.55, 0], tilt[2]]), 0.02)
    a = np.linspace(0, 2 * np.pi, 25)
    ring = [mid + 0.6 * np.sin(t) * np.array([0, 0, 1]) + 0.9 * np.cos(t) * np.array([0.83, 0.55, 0]) + tilt[2] * 0.05 for t in a]
    for p, q in zip(ring, ring[1:]):
        c.limb(p, q, 0.075, k=0.02)
    for t in np.linspace(0, 2 * np.pi, 14, endpoint=False):
        c.blob(mid + 0.68 * np.sin(t) * np.array([0, 0, 1]) + 0.98 * np.cos(t) * np.array([0.83, 0.55, 0]) + tilt[2] * 0.07, 0.085, k=0.03)
    return c.skin().move(0, 10.93, 0)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    s = drawings()
    colour, relief = sheet(s.values(), 2048, 0.035, 5.5, (0.36, 0.33, 0.27), (0.88, 0.85, 0.77))
    colour.save(out / "casket-sheet.png")
    carve.say("ornament")
    plain, cut = silver(s)
    tower, tower_cut, tower_jewels = turret(s)
    corners = [(x * 7.75, 0, z * 4.12) for x in (-1, 1) for z in (-1, 1)]
    plain += [tower.move(*c) for c in corners]
    cut += [tower_cut.move(*c) for c in corners]
    ruby, pearl, setting = jewels()
    for shape, kind in tower_jewels:
        (ruby if kind == "ruby" else pearl).extend(shape.move(*c) for c in corners)
    lock_plain, lock_cut, hole = lock(s)
    group = figures(0.035 if carve.FAST else 0.018)
    carve.say("figures", len(group.faces))

    carve.begin()
    m = carve.material
    silver_ = m("silver", (0.66, 0.6, 0.5), 1, 0.3)
    parts = [
        carve.build("mouldings", union(plain) + lock_plain, silver_, 38, 0.5),
        carve.build("figures", group.move(0.1), m("cast", (0.64, 0.58, 0.48), 1, 0.36), 180, limit=110_000),
        carve.build("engraving", union(cut) + lock_cut, m("engraving", (1, 1, 1), 1, 0.36, colour, relief, folder=out), 40, 0.35),
        carve.build("settings", union(setting), m("gilt", (0.75, 0.52, 0.22), 1, 0.3), 40),
        carve.build("rubies", union(ruby), m("ruby", (0.42, 0.006, 0.03), 0.1, 0.08), 10),
        carve.build("pearls", union(pearl), m("pearl", (0.8, 0.76, 0.68), 0, 0.22), 60),
        carve.build("keyhole", hole, m("dark", (0.004, 0.004, 0.004), 0, 1), 10),
    ]
    carve.bake(parts, 0.7, 1.5, 0.12, samples=4 if carve.FAST else 12)
    if "--export" in sys.argv:
        carve.export(parts, out / "casket.glb", 0.01)
        carve.export_far(parts, out / "casket-far.glb")
    else:
        carve.preview(out / "a.png", (0, 22, 44), (0, 8, 0), (1000, 800), 72)
        carve.preview(out / "b.png", (3, 17, 17), (-0.3, 13, 0), (900, 900), 72)
        carve.preview(out / "c.png", (-11, 9, 18), (-3.6, 6, 3.5), (1000, 800), 70)


main()
