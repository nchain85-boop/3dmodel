"""Minton's centrepiece, in centimetres, after the photograph in the V&A record (454-1854).
The photograph shows the front only, so the back repeats it: a fourth child there is our guess.

    sh scripts/models/make.sh centrepiece
"""
import sys
from pathlib import Path

import numpy as np

import carve
from clay import Clay
from ornament import Painting, painted_sheet
from shapes import Shape, around, ball, curve, grid, lathe, leaf, mirror, spiral, tube, union

WHITE, BLUE, GOLD, CREAM = (250, 248, 242), (62, 146, 190), (176, 124, 38), (238, 230, 214)
DEEP = (38, 112, 156)


def acanthus_edge(p, r, count, size, rng):
    """A gilt border of leaves round a circle."""
    a = np.linspace(0, 2 * np.pi, 400)
    wave = r + size * 0.28 * np.sin(a * count / 2)
    p.stroke(np.stack([wave * np.cos(a), p.height / 2 + wave * np.sin(a)], 1), size * 0.22, GOLD, True)
    for i in range(count * 3):
        q = 2 * np.pi * i / (count * 3)
        here = r + size * 0.28 * np.sin(q * count / 2)
        x, y = here * np.cos(q), p.height / 2 + here * np.sin(q)
        for turn, length in ((60, 0.8), (-60, 0.6), (15, 0.9), (170, 0.7)):
            p.petal(x, y, size * length * (0.8 + 0.4 * rng.random()), np.degrees(q) + 90 + turn, size * 0.28, GOLD, True)


def dish(r):
    """A blue rim, a gilt edge and flowers on ribbons."""
    p = Painting(2 * r, 2 * r, 1100 / (2 * r), WHITE)
    rng = np.random.default_rng(1851)
    c = p.height / 2
    a = np.linspace(0, 2 * np.pi, 200)
    p.area(np.stack([r * np.cos(a), c + r * np.sin(a)], 1), BLUE)
    p.area(np.stack([r * 0.83 * np.cos(a), c + r * 0.83 * np.sin(a)], 1), WHITE)
    acanthus_edge(p, r * 0.83, 32, r * 0.07, rng)
    p.stroke(np.stack([r * 0.985 * np.cos(a), c + r * 0.985 * np.sin(a)], 1), r * 0.03, GOLD, True)
    pinks = [((150, 70, 110), (206, 128, 160), (240, 196, 212)), ((112, 74, 140), (166, 128, 190), (216, 196, 230)),
             ((178, 104, 40), (226, 164, 74), (248, 218, 150)), ((150, 60, 50), (210, 116, 100), (240, 186, 172)), ((190, 180, 150), (232, 226, 204), (252, 250, 240))]
    greens = [(92, 116, 62), (120, 140, 74), (70, 96, 60)]
    for i in range(8):  # garlands
        q0 = 2 * np.pi * i / 8
        q = q0 + np.linspace(-0.36, 0.36, 40)
        sag = r * (0.66 - 0.07 * np.cos((q - q0) / 0.36 * np.pi / 2))
        p.stroke(np.stack([sag * np.cos(q), c + sag * np.sin(q)], 1), r * 0.012, (198, 140, 178))
        for m in (-1, 1):
            e = q0 + m * 0.36
            for k in (-1, 1):
                b = np.linspace(0, 1, 14)
                s = r * (0.66 + k * 0.05 * np.sin(np.pi * b))
                p.stroke(np.stack([s * np.cos(e + 0.07 * b * k), c + s * np.sin(e + 0.07 * b * k)], 1), r * 0.014, (206, 150, 186))
        for j in range(16):
            u = rng.normal(0, 0.12)
            s = r * (0.6 + rng.normal(0, 0.028))
            x, y = s * np.cos(q0 + u), c + s * np.sin(q0 + u)
            p.petal(x, y, r * 0.075, rng.random() * 360, r * 0.032, greens[j % 3])
            p.petal(x, y, r * 0.05, rng.random() * 360, r * 0.02, greens[(j + 1) % 3])
        for j in range(9):
            u = (j - 4) * 0.055 + rng.normal(0, 0.012)
            s = r * (0.6 + rng.normal(0, 0.02))
            p.rose(s * np.cos(q0 + u), c + s * np.sin(q0 + u), r * (0.046 - 0.006 * abs(j - 4)), *pinks[(i + j * 2) % 5], rng)
    p.area(np.stack([r * 0.25 * np.cos(a), c + r * 0.25 * np.sin(a)], 1), BLUE)
    acanthus_edge(p, r * 0.25, 16, r * 0.045, rng)
    return p


def flutes(count, ground=WHITE):
    """Blue flutes with gilt lines between them. One turn of the stem is ten wide, and a little of the next is added."""
    p = Painting(12, 6, 64, ground)
    w = 10 / count
    for i in range(-count, count):
        x = (i + 0.5) * w - 1
        a = np.linspace(0, np.pi, 12)
        half = w * 0.27
        o = np.concatenate([np.stack([x + half * np.cos(a), 5.55 + 0.25 * np.sin(a)], 1), np.stack([x - half * np.cos(a), 0.45 - 0.25 * np.sin(a)], 1)])
        p.area((o - [x, 3]) * [1.32, 1.025] + [x, 3], GOLD, True)
        p.area(o, BLUE)
        p.stroke(np.array([[x - half * 0.45, 0.6], [x - half * 0.45, 3], [x - half * 0.45, 5.4]]), half * 0.4, DEEP)
    return p


def shell_paint():
    """Seen from the hinge at the foot to the rim at the top: gilt brushed in from each growth line."""
    p = Painting(12, 6, 100, CREAM)
    rng = np.random.default_rng(7)
    for level, reach in ((5.95, 1.7), (3.4, 0.9), (1.9, 0.7)):
        for i in range(700):
            x = rng.uniform(-6, 6)
            length = reach * rng.random() ** 1.6
            tone = tuple(int(v + (w - v) * rng.uniform(0.35, 0.9)) for v, w in zip(CREAM, (178, 132, 62)))
            p.stroke(np.array([[x, level], [x + 0.01, level - length * 0.5], [x, level - length]]), 0.05, tone, taper=True)
        p.stroke(np.stack([np.linspace(-6, 6, 60), np.full(60, level)], 1), 0.09, GOLD, True)
    return p


def turned(profile, picture, sides=72, twist=0.0, repeat=1, wave=None):
    """A turned shape with a painting wrapped round it."""
    q = np.asarray(profile, float)
    a = np.linspace(0, 2 * np.pi, sides + 1)
    r = np.repeat(q[:, :1], sides + 1, 1)
    if wave:
        r = r * wave(a[None], q[:, 1:])
    points = np.stack([r * np.sin(a), np.repeat(q[:, 1:], sides + 1, 1), r * np.cos(a)], 2)
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
    v = run / run[-1]
    turn = (a[None] / (2 * np.pi) + twist * v[:, None]) * repeat
    shape = grid(points)
    corner = lambda table: table.ravel()[shape.faces]
    t = corner(turn)
    t = t - np.floor(t.min(1, keepdims=True) + 1e-6)  # each face starts again from the left, so the stripes never break
    uv = np.stack([picture.u(t * 10 - 6), corner(np.repeat(picture.v(v)[:, None], sides + 1, 1))], 2)
    return Shape(shape.points, shape.faces, uv)


def dish_shape(profile, picture, r):
    s = lathe(profile, 96).flip()
    uv = np.stack([picture.u(s.points[:, 0]), picture.v(0.5 + s.points[:, 2] / picture.height)], 1)
    return Shape(s.points, s.faces, uv[s.faces])


def strap(path, width, thick):
    """A flat band that follows a path of (outward, up) pairs. Gives the band and its four edges."""
    p = np.asarray(path, float)
    along = np.gradient(p, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    side = np.stack([-along[:, 1], along[:, 0]], 1)
    t = np.broadcast_to(np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(np.atleast_1d(thick))), np.atleast_1d(thick)), len(p))[:, None]
    place = lambda x, m: np.stack([np.full(len(p), x * width / 2), *(p + side * t / 2 * m).T[::-1]], 1)
    corners = [place(x, m) for x, m in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    # Extra points just inside each edge keep the shade of the gilt edges off the faces.
    near = 0.72
    round_ = ((-1, -1), (-near, -1), (0, -1), (near, -1), (1, -1), (1, 0), (1, 1), (near, 1), (0, 1), (-near, 1), (-1, 1), (-1, 0))
    body = grid(np.stack([place(*at) for at in round_], 1), wrap_u=True)
    ends = Shape(np.concatenate([[c[0] for c in corners], [c[-1] for c in corners]]), [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6)])
    return body + ends, corners


def outline(a):
    """The foot is a wavy circle: broad under each shell, narrower under each child, with a notch between."""
    a = np.asarray(a)
    n = np.abs((a * 2 / np.pi + 0.5) % 1 - 0.5) * 90  # degrees from the nearest child
    return 19.0 - 0.9 * np.cos(4 * a) - 0.9 * np.exp(-(((n - 21) / 3.2) ** 2))


def foot():
    a = np.linspace(0, 2 * np.pi, 240, endpoint=False)
    level = lambda rows: grid(np.array([[(outline(t) * s + d) * np.array([np.sin(t), 0, np.cos(t)]) + [0, y, 0] for t in a] for s, d, y in rows]), wrap_u=True)
    white = level([(1, 0.5, 0.45), (1, 0.45, 0.6), (1, 0.45, 1.5), (1, 0.3, 1.75), (1, 0.1, 1.8), (1, -1.2, 3.05), (1, -1.5, 3.1)])
    gilt = level([(1, 0.45, 0), (1, 0.55, 0.02), (1, 0.55, 0.45), (1, 0.45, 0.48)])
    blue = level([(1, -1.5, 3.1), (1, -1.6, 3.3), (1, -2.4, 3.75), (1, -3.8, 4.1), (0.4, 0, 4.2)])
    ring = lambda d, y, r: tube([(outline(t) + d) * np.array([np.sin(t), 0, np.cos(t)]) + [0, y, 0] for t in a], r, 6, closed=True)
    gilt = union([gilt, ring(0.33, 1.72, 0.09), ring(-1.42, 3.12, 0.1)])
    eggs, rings = [], []
    count = 68
    for i in range(count):
        t = 2 * np.pi * i / count
        o = tube([(0.62 * np.cos(q), 0.72 * np.sin(q), 0) for q in np.linspace(0, 2 * np.pi, 18, endpoint=False)], 0.13, 5, closed=True)
        place = lambda s: s.turn(x=-46).move(0, 2.45, outline(t) - 0.5).turn(y=np.degrees(t))
        eggs.append(place(ball(0.42, detail=7).scale(1, 1.25, 0.8)))
        rings.append(place(o + ball(0.16, 0.86, 0.55, 0, 5) + ball(0.16, 0.86, -0.55, 0, 5)))
    return white, gilt, blue, union(eggs), union(rings)


def rocks():
    """Rough unglazed rock under the shells, with gilt weed and a starfish below each child."""
    wave = lambda a, y: 1 + 0.03 * np.sin(5 * a + y) + 0.025 * np.sin(13 * a + 2 * y) + 0.015 * np.sin(29 * a - 3 * y) + 0.025 * np.cos(4 * a + np.pi)
    rock = lathe(curve([(15.4, 4.0), (16.0, 4.7), (15.9, 5.7), (15.2, 6.6), (14.0, 7.2), (10, 7.8), (5, 8)], 26), 180, wave)
    a = np.linspace(0, 2 * np.pi, 220, endpoint=False)
    edge = [15.5 * wave(t, 4.1) * np.array([np.sin(t), 0, np.cos(t)]) + [0, 4.15 + 0.22 * np.sin(17 * t) + 0.12 * np.sin(41 * t), 0] for t in a]
    gilt = [tube(edge, [0.42, 0.55, 0.4, 0.6, 0.42, 0.55, 0.42], 8, closed=True)]
    star = union(tube(curve([(0, 0, 0.35), (0.12, 0.8, 0.3), (0.05, 1.6, 0.12), (0.25, 2.1, 0)], 10), [0.42, 0.36, 0.24, 0.06], 8, flat=0.6).turn(z=72 * i) for i in range(5))
    star = star + union(ball(0.09, 0.02, 0.35 + 0.32 * j, 0.62 - 0.1 * j, 5).turn(z=72 * i) for i in range(5) for j in range(5))
    gilt.append(around(star.turn(x=-22).move(0, 5.2, 15.75), 4))
    rng = np.random.default_rng(5)
    for i in range(16):
        t = np.radians(22 + i * 22.5 + rng.uniform(-3, 3))
        path = [15.95 * wave(t + u * 0.1, 5) * np.array([np.sin(t + u * 0.12), 0, np.cos(t + u * 0.12)]) + [0, 4.3 + 2.3 * u, 0] - np.array([np.sin(t), 0, np.cos(t)]) * 1.0 * u**2 for u in np.linspace(0, 1, 8)]
        gilt.append(tube(path, [0.35, 0.28, 0.32, 0.1], 7))
    return rock, union(gilt)


def shell(picture):
    """One scallop dish. The hinge is near the stem and the fan opens outward along +z."""
    f, t = np.radians(np.linspace(-84, 84, 113)), np.linspace(0.02, 1, 26)
    rib = np.cos(np.linspace(0, 2 * np.pi * 11, 113))
    reach = 14.2 - 5.6 * (np.abs(f) / f.max()) ** 1.7 + 0.13 * rib
    r = t[:, None] * reach
    y = 7.7 + 2.7 * t[:, None] ** 2.6 + 0.13 * rib * t[:, None] ** 1.2 - 0.35 * np.sin(np.pi * t[:, None]) + 0.5 * (np.abs(f) / f.max()) ** 3 * t[:, None]
    points = np.stack([r * np.sin(f), y, 5.2 + r * np.cos(f)], 2)
    uv = np.stack([np.repeat(picture.u(f / f.max() * 5.9)[None], 26, 0), np.repeat(picture.v(t)[:, None], 113, 1)], 2)
    top = grid(points, uv=uv)
    under = grid((points + [0, -0.45, 0])[::-1], uv=uv[::-1])
    rim = tube(points[-1] + [0, -0.2, 0], 0.33, 8)
    # The curl at the hinge.
    curl = tube(np.concatenate([curve([(4.0, 8.1, 8.6), (3.3, 8.6, 10.6), (1.8, 8.7, 11.4)], 12), [(1.0 + 1.0 * np.cos(q) * s, 8.9 + 0.5 * (1 - s), 10.6 + 0.9 * np.sin(q) * s) for q, s in zip(np.linspace(0.9, -5.4, 26), np.linspace(1, 0.15, 26))]]),
                [0.12, 0.3, 0.36, 0.3, 0.2], 8)
    tufts = union(leaf(1.5, 0.8, 0.2, 0.4).turn(x=60, y=40 + 25 * i).move(3.2 - i * 0.3, 8.6, 10.5) for i in range(3))
    return top.flip() + under.flip(), rim + curl + tufts


def pedestal():
    """The stepped block that each child sits on."""
    white, gilt = [], []
    for w, d0, d1, y0, y1 in ((8.4, 3.0, 11.2, 7.6, 9.4), (7.2, 3.0, 10.4, 9.4, 11.2), (7.8, 3.0, 10.8, 11.2, 11.9)):
        a = np.linspace(-np.pi / 2, np.pi / 2, 20)
        o = np.concatenate([[(-w / 2, d0)], np.stack([w / 2 * np.sin(a), d1 - w / 4 + w / 4 * np.cos(a)], 1), [(w / 2, d0)]])
        rows = np.array([[(x, y, z) for x, z in o] for y in (y0, y1)])
        white.append(grid(np.array([rows[0] + [0, h, 0] for h in (0, 0.25, (y1 - y0) / 2, y1 - y0 - 0.25, y1 - y0)])))
        white.append(grid(np.array([(rows[1] - [0, 0, 6]) * [q, 1, q] + [0, 0, 6] for q in (1, 0.9, 0.5, 0.02)])))
        gilt.append(tube(rows[1], 0.13, 6))
        gilt.append(tube(rows[0] + [0, 0.12, 0], 0.09, 6))
        if y1 - y0 > 1:  # a band of slanting leaves
            path = curve(rows[0][1:-1], 26)
            for p, q in zip(path, path[1:]):
                gilt.append(tube([p + [0, 0.5, 0], (p + q) / 2 + [0, (y1 - y0) / 2, 0], q + [0, y1 - y0 - 0.45, 0]], [0.05, 0.12, 0.05], 5))
    return union(white), union(gilt)


def big_scroll():
    """The bracket behind each child."""
    s = spiral(5.0, 14.3, 2.1, -1.35, -60, inner=0.2, count=36)[:, :2]
    path = np.concatenate([curve([(3.0, 24.9), (4.7, 24.0), (5.4, 21.5), (6.2, 18.2), (7.0, 15.4), (6.75, 13.2)], 26), s[2:]])
    body, corners = strap(path, 2.7, [1.6, 1.5, 1.9, 1.7, 0.7, 0.5])
    gilt = union(tube(c, 0.14, 6) for c in corners)
    leaves = union(leaf(2.4, 1.5, 0.25, 0.3).turn(x=-20).move(0, y, z) for y, z in ((21.5, 6.1), (18.6, 6.9)))
    leaves = leaves + mirror(union(leaf(1.6, 0.8, 0.2, 0.3).turn(z=30, x=15).move(1.35, y, z) for y, z in ((16.6, 4.6), (20, 4.4), (22.5, 3.9))))
    return body, gilt + leaves


def apron(r, y, drop, wide):
    """Pierced leaf-work that hangs from the rim of a dish."""
    bars = []
    for m in (-1, 1):
        for x, dy, s, turns, start in ((0.32, 0.45, 0.36, 1.2, 180), (0.62, 0.32, 0.24, -1.1, 0), (0.86, 0.2, 0.16, 1.0, 180)):
            bars.append(spiral(m * x * wide, -dy * drop, s * drop, turns * m, start if m > 0 else 180 - start, 0.2, 26))
        bars.append(np.column_stack([curve([(m * wide, 0), (m * 0.7 * wide, -0.5 * drop), (m * 0.3 * wide, -0.75 * drop), (0, -drop)], 18), np.zeros(18)]))
        bars.append(np.column_stack([curve([(m * 0.05 * wide, 0), (m * 0.3 * wide, -0.35 * drop), (m * 0.05 * wide, -0.8 * drop)], 14), np.zeros(14)]))
    shape = union(tube(b, 0.17, 6) for b in bars) + leaf(drop * 0.55, drop * 0.5, 0.25, 0.2).turn(z=180).move(0, -0.45 * drop, 0.1) + leaf(drop * 0.4, drop * 0.45, 0.25, 0.2).move(0, -0.5 * drop, 0.12)

    def wrap(p):
        a = p[:, 0] / r
        s = r + p[:, 2] + 0.25 * p[:, 1]
        return np.stack([s * np.sin(a), y + p[:, 1], s * np.cos(a)], 1)

    return shape.bend(wrap)


def horns():
    """The leafy scrolls under the upper dish."""
    path = [(0, y, r) for r, y in curve([(1.5, 32.9), (2.0, 34.4), (3.4, 35.6), (5.0, 36.0), (6.0, 37.3), (5.9, 38.9), (4.7, 39.9), (3.0, 39.4)], 34)]
    white = tube(path, [0.45, 0.7, 0.95, 0.85, 0.85, 0.75, 0.6, 0.45], 10) + mirror(tube([(0.55 + 0.25 * np.cos(q), 39.4 + s * np.sin(q), 6.3 + s * np.cos(q)) for q, s in zip(np.linspace(0, 9, 24), np.linspace(0.9, 0.15, 24))], 0.2, 6))
    gilt = [leaf(2.0, 1.3, 0.25, 0.5).turn(x=t).move(0, y, z) for y, z, t in ((33.4, 2.4, 35), (35.0, 3.6, 60), (35.9, 5.0, 45))]
    gilt += [ball(0.3, x, y, z, 7) for x, y, z in ((0, 37.6, 6.9), (0.35, 37.9, 6.85), (-0.35, 37.9, 6.85), (0.2, 37.2, 6.75), (-0.2, 37.2, 6.75), (0, 36.8, 6.5))]
    gilt.append(tube([(0, y + 0.02, r + 0.0) for _, y, r in path], [0.3, 0.72, 0.5, 0.3], 6, flat=0.5).scale(1.0, 1, 1).move(0, 0.45, -0.1))
    return white, union(gilt)


def stem(f):
    """Everything on the middle axis above the lower dish."""
    painted, white, gilt, blue = [], [], [], []
    painted.append(turned([(2.0, 8), (2.0, 25.5)], f["flutes"], 72, 0.5, 1))
    painted.append(turned(curve([(2.9, 26.4), (2.2, 27.2), (1.75, 29), (1.8, 30.6), (2.3, 31.2)], 14), f["flutes"], 72))
    gilt += [lathe([(2.2, 26.1), (3.2, 26.1), (3.25, 26.35), (3.0, 26.6), (2.7, 26.6)], 48), lathe([(2.2, 31.1), (2.5, 31.2), (2.4, 31.45)], 48)]
    blue.append(lathe([(2.3, 31.4), *[(2.62, y) for y in np.linspace(31.6, 33, 9)], (2.2, 33.2)], 72))
    # The collar: linked oval frames.
    for i in range(4):
        o = [(1.55 * np.cos(q), 32.3 + 0.95 * np.sin(q), 2.75 + 0.35 * np.cos(q) ** 2 * -1) for q in np.linspace(0, 2 * np.pi, 30, endpoint=False)]
        white.append(tube(o, 0.32, 8, closed=True).turn(y=90 * i))
        gilt.append(tube([(x * 0.86, 32.3 + (y - 32.3) * 0.76, z + 0.2) for x, y, z in o], 0.08, 5, closed=True).turn(y=90 * i))
        gilt.append(union(ball(0.18, 0.28 * np.cos(q), 32.3 + 0.28 * np.sin(q), 2.65, 6) for q in np.radians((0, 90, 180, 270))).turn(y=90 * i))
        white.append(mirror(tube(spiral(0.45, 33.35, 0.42, 1.2, 180, count=20, z=2.5), 0.14, 6)).turn(y=90 * i + 45))
    painted.append(turned([(1.35, 33.1), (1.3, 40.4)], f["flutes"], 60))
    # Above the upper dish.
    painted.append(turned(curve([(2.1, 41.9), (1.6, 43), (1.35, 45), (1.45, 46.9)], 12), f["flutes"], 60, 0.35))
    gilt += [lathe([(1.3, 41.7), (2.3, 41.7), (2.35, 41.95), (2.0, 42.1)], 40), lathe([(1.4, 46.8), (1.75, 47.0), (1.8, 47.6), (1.4, 47.8)], 40)]
    painted.append(turned(curve([(1.55, 47.7), (1.05, 48.5), (1.15, 49.7), (1.75, 50.5)], 10), f["flutes"], 60))
    white.append(tube([((1.75 + 0.1 * np.sin(14 * q)) * np.sin(q), 50.9 + 0.1 * np.cos(14 * q), (1.75 + 0.1 * np.sin(14 * q)) * np.cos(q)) for q in np.linspace(0, 2 * np.pi, 120, endpoint=False)], 0.3, 7, closed=True))
    gilt.append(union(ball(0.24, 1.78 * np.sin(q), 47.3, 1.78 * np.cos(q), 6).scale(1, 1, 1) for q in np.linspace(0, 2 * np.pi, 8, endpoint=False)))
    # The pierced bowl.
    side = curve([(2.0, 51.1), (3.0, 51.7), (4.3, 52.7), (5.3, 54.0), (6.2, 55.2), (7.4, 56.0)], 24)
    white.append(lathe(np.concatenate([side[:11], side[:11][::-1] - [0.02, -0.25]]), 72))
    n = 30
    for i in range(n):
        path = [(0, y, r) for r, y in side]
        white.append(tube(path, [0.2, 0.3, 0.4, 0.42, 0.42, 0.5], 6, flat=0.45).turn(y=360 * i / n))
        blue.append(tube([(0, y - 0.1, r + 0.1) for _, y, r in path[2:]], [0.06, 0.1, 0.13, 0.13], 5).turn(y=360 * i / n))
    for m in (-1, 1):
        gilt.append(tube([((4.75 + 0.18 * m * np.cos(15 * q)) * np.sin(q), 53.1 + 0.12 * m * np.sin(15 * q), (4.75 + 0.18 * m * np.cos(15 * q)) * np.cos(q)) for q in np.linspace(0, 2 * np.pi, 180, endpoint=False)], 0.13, 5, closed=True))
    white.append(lathe([(6.9, 55.75), (7.45, 55.9), (7.45, 56.2), (6.9, 56.1)], 80))
    gilt += [tube([(7.5 * np.sin(q), 56.05, 7.5 * np.cos(q)) for q in np.linspace(0, 2 * np.pi, 80, endpoint=False)], 0.2, 7, closed=True)]
    gilt.append(around(leaf(1.6, 1.0, 0.25, 0.5).turn(x=70).move(0, 51.5, 2.4) + leaf(1.4, 0.8, 0.2, 0.3).turn(x=40).move(0, 53, 4.7), 6))
    # The neck above it and the leafy stand for the boy.
    painted.append(turned([(1.15, 51.5), (1.1, 57)], f["flutes"], 48))
    gilt.append(lathe([(1.1, 56.9), (1.55, 57.0), (1.6, 57.6), (1.2, 57.8)], 40))
    blue.append(around(ball(0.33, detail=8).scale(1.3, 1, 0.6).move(0, 57.3, 1.55), 6))
    painted.append(turned(curve([(1.25, 57.7), (1.15, 58.8), (1.4, 60), (2.1, 60.9)], 12), f["flutes"], 60))
    gilt.append(lathe([(1.9, 60.8), (2.6, 60.9), (2.7, 61.3), (2.4, 61.5), (0.001, 61.5)], 48))
    gilt.append(around(leaf(1.0, 0.75, 0.2, -0.25).turn(x=125).move(0, 61.5, 2.35), 20))
    return painted, white, gilt, blue


def child(kind, cell):
    """A seated child facing +z, with the seat at y = 0."""
    c = Clay((-5.2, -4.6, -3.2), (5.2, 12.2, 7.4), cell)
    k = 0.5
    c.blob((0, 1.0, 0), (2.0, 1.4, 1.6), k=k)
    c.limb((0, 1.2, 0), (0, 4.8, -0.1), 1.65, 1.6, 0.9)
    c.blob((0, 5.3, 0.1), (1.9, 1.7, 1.4), k=0.8)
    c.limb((0, 6.6, 0), (0, 7.9, 0.35), 0.75, 0.65, 0.4)
    wide = {"lamb": 0, "hood": 1, "fruit": -1, "corn": 0}[kind]
    for s in (-1, 1):
        knee = np.array([s * (1.5 + 0.25 * abs(wide)), 1.0 + 0.5 * (s == wide), 4.6])
        ankle = np.array([s * 1.35, -3.2 + 1.2 * (s == -wide) * abs(wide), 4.2 + 0.7 * (s == wide)])
        c.limb((s * 0.95, 0.9, 0.4), knee, 1.25, 1.0, 0.5)
        c.limb(knee, knee * 0.35 + ankle * 0.65, 0.95, 0.8, 0.25)
        c.limb(knee * 0.35 + ankle * 0.65, ankle, 0.8, 0.5, 0.2)
        c.limb(ankle, ankle + [s * 0.15, -0.55, 0.5], 0.45, 0.42, 0.2)
        c.limb(ankle + [s * 0.1, -0.6, 0.3], ankle + [s * 0.35, -0.75, 1.7], 0.42, 0.3, 0.2)
        for i in range(5):
            c.blob(ankle + [s * 0.35 + (i - 2) * 0.17 * -s, -0.8, 1.95 - 0.09 * i], 0.14, k=0.05)
    # Cloth over the thighs, with a hem below the knees.
    c.limb((0, 1.0, 1.2), (0, 0.7, 4.4), 1.55, 1.2, 0.7)
    c.cloth((0, 1.9, 2.6), (2.2, 2.6, 2.7, 2.75), -1.5 if kind != "corn" else -0.9, (8, 0.4, 1.4, 0.7 + wide), 0.5)
    for x, low, lean in ((-1.7, -0.6, 0.5), (-0.5, -1.3, -0.4), (0.35, 0.2, 0.5), (1.5, -1.1, -0.3)):
        c.cord([(x * 0.6, 3.0, 1.3), (x * 0.9 + lean * 0.3, 2.35, 2.9), (x * 1.05, 1.9, 4.9), (x + lean, 0.5, 5.5), (x + lean * 1.4, low, 5.35)], [0.1, 0.2, 0.26, 0.24, 0.12], 0.4, 20)
    for y, dip in ((1.5, 0.9), (0.9, 1.3), (0.2, 1.5)):  # folds slung from knee to knee
        c.cord([(-1.6, y, 5.35), (-0.7, y - dip * 0.8, 5.6), (0.5, y - dip, 5.6), (1.6, y - 0.1, 5.35)], [0.1, 0.22, 0.24, 0.1], 0.35, 18)
    # The robe across the chest, and round the back.
    for i in range(6):
        c.cord([(2.0, 6.4 - i * 0.55, 0.3), (1.0, 5.6 - i * 0.6, 1.65), (-0.6, 4.7 - i * 0.55, 1.75), (-1.9, 3.9 - i * 0.5, 0.9), (-2.1, 3.6 - i * 0.5, -0.4)], [0.14, 0.24, 0.26, 0.24, 0.14], 0.28, 18)
    # The arms.
    hands = {
        "lamb": [((2.9, 3.5, 0.9), (0.95, 3.0, 3.3), (-0.6, 3.1, 4.0)), ((-2.9, 3.5, 0.9), (-0.85, 3.3, 3.4), (0.6, 2.8, 4.1))],
        "hood": [((2.7, 3.9, 1.3), (1.1, 5.0, 4.0), (0.75, 6.4, 4.6)), ((-2.7, 3.9, 1.3), (-0.9, 5.0, 4.0), (-0.5, 6.4, 4.6))],
        "fruit": [((2.9, 3.6, 1.1), (0.6, 4.1, 2.9), (-0.9, 4.6, 2.9)), ((-2.9, 3.6, 1.1), (-0.7, 3.5, 3.1), (0.9, 3.9, 3.3))],
        "corn": [((3.0, 3.6, 0.6), (2.2, 2.2, 3.0), (1.9, 1.9, 4.4)), ((-2.8, 3.8, 1.2), (-0.7, 4.6, 2.9), (0.5, 5.2, 3.0))],
    }[kind]
    for s, (elbow, wrist, tip) in zip((1, -1), hands):
        c.blob((s * 1.75, 6.2, 0), 0.8, k=0.8)
        c.limb((s * 1.85, 6.1, 0), elbow, 0.78, 0.68, 0.4, folds=(4, 0.16, 2, s))
        c.limb(elbow, wrist, 0.7, 0.42, 0.25)
        c.hand(wrist, tip, (0, -0.4, -1) if kind != "hood" else (0, 0, 1), 0.46)
    look = {"lamb": (0.12, -0.42, 0.9), "hood": (0.1, -0.3, 1), "fruit": (-0.55, -0.1, 0.85), "corn": (0.35, -0.2, 0.9)}[kind]
    hair = {"lamb": "up", "hood": "up", "fruit": "curls", "corn": "curls"}[kind]
    at = c.head((0, 9.35, 0.65), 1.8, look, hair=hair, child=True)
    if kind == "hood":  # a cloak drawn over the head
        for s in np.linspace(-1, 1, 13):
            c.cord([at(s * 0.78, 0.72 - 0.35 * abs(s) ** 2, 0.5 - 0.25 * abs(s)), at(s * 0.85, 1.12 - 0.75 * s * s, -0.25), at(s * 0.7, 0.2, -1.05), (s * 1.7, 6.4, -1.4), (s * 2.0, 3.4, -1.6), (s * 2.1, 0.4, -1.6)], [0.2, 0.32, 0.4, 0.5, 0.5, 0.4], 0.16, 22)
        for s in (-1, 1):
            c.cord([at(s * 0.85, 0.5, 0.3), at(s * 0.95, -0.4, 0.1), (s * 1.9, 6.6, 0.8), (s * 2.5, 4.4, 0.8), (s * 2.5, 2.2, 0.3)], [0.2, 0.3, 0.42, 0.45, 0.3], 0.25, 20)
    if kind == "lamb":
        c.blob((0, 3.1, 3.9), (1.3, 0.75, 0.75), k=0.3)
        c.blob((1.15, 3.95, 4.1), (0.5, 0.45, 0.6), k=0.25)
        c.limb((1.2, 3.85, 4.5), (1.25, 3.55, 5.0), 0.3, 0.2, 0.15)
        rng = np.random.default_rng(2)
        for _ in range(60):
            v = rng.standard_normal(3)
            v /= np.linalg.norm(v)
            c.blob(np.array([0, 3.1, 3.9]) + v * [1.25, 0.72, 0.72], 0.2, k=0.06)
    if kind == "fruit":
        rng = np.random.default_rng(4)
        for _ in range(26):
            c.blob((rng.uniform(-1.3, 1.3), rng.uniform(4.3, 5.4), rng.uniform(2.2, 3.1)), rng.uniform(0.25, 0.42), k=0.06)
    if kind == "corn":
        for i in range(9):
            x = 0.4 + (i - 4) * 0.3
            c.cord([(0.2 + i * 0.03, 3.6, 2.6), (0.4 + (i - 4) * 0.06, 5.2, 3.0), (x, 7.4, 2.9 + 0.1 * (i % 3))], [0.09, 0.1, 0.12], 0.05, 8)
            for j in range(6):
                c.blob((x + 0.1 * (-1) ** j, 7.2 + j * 0.2, 2.9 + 0.1 * (i % 3)), 0.15, k=0.04)
    return c.skin()


def boy(cell):
    """The kneeling boy in a wide hat who pours from a flask into a jar."""
    c = Clay((-3.4, -0.2, -3.2), (3.6, 10, 3.4), cell)
    c.blob((0, 2.9, -0.7), (1.25, 1.15, 1.2), k=0.4)
    c.limb((0, 3.0, -0.6), (0.05, 5.6, 0.1), 1.1, 1.05, 0.6, folds=(5, 0.1, 1, 0))
    c.blob((0.05, 5.9, 0.15), (1.4, 1.0, 1.0), k=0.5)
    c.limb((-0.7, 2.6, -0.4), (-1.1, 0.6, 0.9), 0.85, 0.65, 0.3)  # he kneels on this leg
    c.limb((-1.1, 0.55, 0.9), (-1.1, 0.45, -1.8), 0.55, 0.35, 0.2)
    c.limb((-1.1, 0.45, -1.8), (-1.1, 0.25, -2.5), 0.32, 0.22, 0.1)
    c.limb((0.7, 2.7, -0.2), (1.6, 3.3, 1.7), 0.85, 0.65, 0.3)
    c.limb((1.6, 3.3, 1.7), (1.4, 0.8, 1.5), 0.58, 0.36, 0.2)
    c.limb((1.4, 0.4, 1.3), (1.6, 0.25, 2.5), 0.38, 0.24, 0.2)
    for s, elbow, wrist, tip in ((1, (1.9, 4.6, 0.9), (0.75, 4.0, 1.9), (0.1, 3.9, 2.1)), (-1, (-1.9, 4.6, 0.6), (-0.75, 4.1, 1.8), (0.0, 4.5, 2.0))):
        c.limb((s * 1.3, 6.2, 0.1), elbow, 0.68, 0.55, 0.3, folds=(3, 0.1, 2, s))
        c.blob(np.array(elbow) * 0.45 + np.array((s * 1.3, 6.2, 0.1)) * 0.55, 0.72, k=0.2)
        c.limb(elbow, wrist, 0.45, 0.3, 0.15)
        c.hand(wrist, tip, (0, 0, -1), 0.3)
    c.blob((0.05, 4.7, 1.95), (0.55, 0.7, 0.5), k=0.1)
    c.limb((0.05, 4.2, 2.0), (0.05, 3.3, 2.05), 0.24, 0.2, 0.1)
    c.blob((0.05, 1.5, 2.0), (0.85, 1.25, 0.85), k=0.15)  # the jar
    c.limb((0.05, 2.6, 2.0), (0.05, 3.05, 2.0), 0.42, 0.55, 0.12)
    c.limb((0.05, 6.6, 0.3), (0.2, 7.2, 0.6), 0.45, 0.42, 0.2)
    look = (0.3, -0.62, 0.75)
    at = c.head((0.25, 7.9, 0.95), 1.05, look, hair="curls", child=True)
    from clay import frame

    f = frame(look)
    c.blob(at(0, 0.62, -0.12), 1.05 * np.array([1.55, 0.13, 1.6]), f, 0.08)  # the brim
    c.blob(at(0, 0.85, -0.15), 1.05 * np.array([0.84, 0.62, 0.9]), f, 0.12)
    for q in np.linspace(0, 2 * np.pi, 22, endpoint=False):
        c.blob(at(0.88 * np.cos(q), 0.76, -0.15 + 0.93 * np.sin(q)), 0.13 + 0.03 * np.sin(5 * q), k=0.05)
    return c.skin()


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    f = {"dish": dish(14.3), "flutes": flutes(12), "shell": shell_paint()}
    colour, surface = painted_sheet(f.values(), 2048)
    carve.say("painted")
    white, gilt, blue, eggs, rings = foot()
    rock, weed = rocks()
    shells, rims = shell(f["shell"])
    block, block_gilt = pedestal()
    scroll, scroll_gilt = big_scroll()
    horn, horn_gilt = horns()
    painted, plain, gold, turquoise = stem(f)
    low = [(0.001, 25.6), (3, 25.7), (7.5, 26.2), (11.5, 27.2), (14.0, 28.1), (14.4, 28.2)]
    high = [(0.001, 41.2), (2.2, 41.25), (5.4, 41.6), (8.6, 42.4), (10.4, 43.0), (10.7, 43.05)]
    painted.append(dish_shape(curve(low, 30), f["dish"], 14.4))
    small = dish_shape(curve([(r / 10.7 * 14.3, y) for r, y in high], 30), f["dish"], 14.3)
    painted.append(small.scale(10.7 / 14.3, 1, 10.7 / 14.3))
    for profile, r, y in ((low, 14.4, 28.05), (high, 10.7, 42.92)):
        under = np.array(profile) - [0, 0.45]
        plain.append(lathe(curve(under, 24), 96))
        gold.append(tube([(r * np.sin(q), y, r * np.cos(q)) for q in np.linspace(0, 2 * np.pi, 120, endpoint=False)], 0.27, 8, closed=True))
    plain += [white, eggs, around(scroll, 4), around(horn, 4), around(block, 4), around(apron(13.7, 27.7, 3.1, 4.6), 4), around(apron(6.6, 40.9, 1.5, 3.2), 4, 45)]
    gold += [gilt, rings, weed, around(rims, 4, 45), around(block_gilt, 4), around(scroll_gilt, 4), around(horn_gilt, 4)]
    painted.append(around(shells, 4, 45))
    turquoise.append(blue)
    cell = 0.13 if carve.FAST else 0.075
    children = [child(kind, cell).move(0, 12.1, 6.9).turn(y=turn) for kind, turn in (("lamb", 0), ("hood", -90), ("fruit", 90), ("corn", 180))]
    children.append(boy(cell * 0.7).move(-0.1, 61.4, -0.3))
    carve.say("figures", sum(len(c.faces) for c in children))

    carve.begin()
    m = carve.material
    parts = [
        carve.build("glaze", union(plain), m("glaze", (0.7, 0.675, 0.62), 0, 0.14), 40, 2.2),
        carve.build("painted", union(painted), m("painted", (0.78, 0.78, 0.78), 0, 0.14, colour, folder=out, surface=surface), 40, 2.2),
        carve.build("gilding", union(gold), m("gilding", (0.78, 0.5, 0.16), 1, 0.27), 45, 2.5, limit=150_000),
        carve.build("turquoise", union(turquoise), m("turquoise", (0.045, 0.27, 0.49), 0, 0.12), 40, 2.2),
        carve.build("parian", union(children), m("parian", (0.62, 0.585, 0.52), 0, 0.5), 180, limit=170_000),
        carve.build("rock", rock, m("rock", (0.62, 0.58, 0.51), 0, 0.65), 60),
    ]
    carve.bake(parts, 3.2, 1.0, 0.1, samples=4 if carve.FAST else 12)
    if "--export" in sys.argv:
        carve.export(parts, out / "centrepiece.glb", 0.01)
        carve.export_far(parts, out / "centrepiece-far.glb", 9000)
    else:
        carve.preview(out / "a.png", (0, 70, 165), (0, 34, 0), (800, 1000), 72, 16)
        carve.preview(out / "b.png", (18, 32, 62), (0, 14, 3), (1100, 850), 60, 16)
        carve.preview(out / "c.png", (8, 76, 40), (0, 54, 0), (800, 850), 60, 16)


main()
