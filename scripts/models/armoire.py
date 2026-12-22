"""Pugin's armoire, in metres, after the photographs in the V&A record (O8162).

    sh scripts/models/make.sh armoire
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

import carve
from ornament import Painting, painted_sheet
from shapes import Shape, around, ball, box, curve, grid, lathe, leaf, mirror, plate, spiral, tube, union

FRONT = 0.2  # the carcass; the doors stand on it
FRAME = 0.035  # how far a door frame stands out from its panel
SHAFTS = (1.43, 0.8)
OUTER, INNER = 1.09, 0.365  # the middle of each door
FACE = FRONT + 0.006  # the panels


def ground(shape, across=False, scale=1.6):
    """Lays the wood grain on a shape, straight on to whichever side each face looks at. It runs up, or across."""
    p = shape.points[shape.faces]
    n = np.abs(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]))
    side = n.argmax(1)
    axes = np.array([(2, 1), (0, 2), (0, 1)])[side]
    uv = np.stack([np.take_along_axis(p, np.repeat(axes[:, None, k : k + 1], 3, 1), 2)[..., 0] for k in (0, 1)], 2)
    if across:
        uv = np.where((side == 1)[:, None, None], uv[..., ::-1], uv)
        uv = uv[..., ::-1]
    return Shape(shape.points, shape.faces, uv * scale + 0.013)


def oak(size=1024, seed=1850):
    """Dark, polished oak: long grain, short pores and a few silvery flecks. It repeats without a seam."""
    rng = np.random.default_rng(seed)
    blur = lambda a, s: ndimage.gaussian_filter(a, s, mode="wrap")
    noise = lambda up, over: (lambda a: a / a.std())(blur(rng.standard_normal((size, size)), (up, over)))
    tone = 0.5 + 0.13 * noise(90, 2.5) + 0.1 * noise(60, 9) + 0.07 * noise(160, 30)
    pores = noise(9, 0.7) > 1.9
    fleck = np.clip(noise(5, 3) * noise(40, 25) - 1.8, 0, 1)
    tone = np.clip(tone - 0.22 * blur(pores.astype(float), 0.5) + 0.12 * fleck, 0, 1)[..., None]
    dark, light = np.array([56, 26, 17]), np.array([128, 68, 43])
    return Image.fromarray(np.uint8(dark + (light - dark) * tone))


def ring(x, y, r, thick, z=FACE, sides=6, count=40):
    a = np.linspace(0, 2 * np.pi, count, endpoint=False)
    return tube(np.stack([x + r * np.cos(a), y + r * np.sin(a), np.full(count, z)], 1), thick, sides, closed=True)


def rib(points, thick, z=FACE, count=30, smooth=True, sides=6):
    """A moulded bar that lies on the panel."""
    p = np.asarray(points, float)
    p = curve(p, count) if smooth else p
    return tube(np.column_stack([p[:, :2], np.full(len(p), z) if p.shape[1] < 3 else p[:, 2] + z]), thick, sides)


def flat_leaf(x, y, length, angle, width=0.7, z=FACE, thick=0.1, lobes=2, curl=0.1):
    """The angle is in degrees from upright, anticlockwise."""
    return leaf(length, length * width, length * thick, length * curl, lobes).turn(z=angle).move(x, y, z)


def quatrefoil(x, y, r, z=FACE, thick=0.006, turn=0):
    """Four lobes, with a flower in the middle of them."""
    out = []
    for i in range(4):
        q = np.radians(90 * i + turn)
        cx, cy = x + 0.5 * r * np.cos(q), y + 0.5 * r * np.sin(q)
        a = np.linspace(q - 2.15, q + 2.15, 20)
        out.append(tube(np.stack([cx + 0.45 * r * np.cos(a), cy + 0.45 * r * np.sin(a), np.full(20, z)], 1), thick, 6))
    return union(out)


def rosette(x, y, r, z=FACE, petals=5):
    return union(flat_leaf(x, y, r, 360 * i / petals, 0.75, z, 0.16, 1, 0.12) for i in range(petals)) + ball(r * 0.27, x, y, z + r * 0.12, 7)


def lancet(x, y0, y1, half, z=FACE, thick=0.006):
    """A pointed light with a cusp on each side."""
    top = y1 - half * 1.7
    out = []
    for m in (-1, 1):
        out.append(rib([(x + m * half, y0), (x + m * half, top), (x + m * half * 0.72, top + half * 0.95), (x, y1)], thick, z))
        out.append(rib([(x + m * half * 0.9, top - half * 0.3), (x + m * half * 0.72, top + half * 0.25), (x + m * half * 0.3, top + half * 0.32), (x + m * half * 0.35, top + half * 0.75), (x, top + half * 1.25)], thick * 0.6, z - 0.002, 16))
    return union(out)


def ogee(x, y, r, foot, z=FACE + 0.004, thick=0.009):
    """An onion-shaped frame round a flower, on two stems that run down between the lights."""
    m1 = rib([(x + 0.98 * r, foot), (x + 0.96 * r, y - 1.75 * r), (x + 0.42 * r, y - 1.28 * r), (x + 0.96 * r, y - 0.2 * r), (x + 0.75 * r, y + 0.62 * r), (x + 0.2 * r, y + 1.12 * r), (x, y + 1.6 * r)], thick, z, 44)
    return m1 + m1.move(-x).scale(-1, 1, 1).move(x)


def outer_door(x=0.0):
    """The tall panel of tracery and the square one below. Drawn round x = 0."""
    out = []
    # The rose: a circle of four quatrefoils.
    y = 1.765
    out += [ring(0, y, 0.126, 0.0085, FACE + 0.006, 8, 64), ring(0, y, 0.108, 0.004, FACE + 0.002, 6, 56)]
    for mx in (-1, 1):
        for my in (-1, 1):
            cx, cy = mx * 0.052, y + my * 0.052
            out += [quatrefoil(cx, cy, 0.05, FACE + 0.003, 0.005, 45), rosette(cx, cy, 0.017), ring(cx, cy, 0.05, 0.004, FACE, 6, 28)]
            out += [ring(mx * 0.118, y + my * 0.118, 0.016, 0.004), ball(0.006, mx * 0.118, y + my * 0.118, FACE + 0.004, 6)]
        for a in range(4):
            q = np.radians(90 * a)
            out.append(flat_leaf(0.09 * np.cos(q), y + 0.09 * np.sin(q), 0.028, 90 * a + 90, 0.8))
    out.append(rosette(0, y, 0.018, FACE + 0.004))
    # Two rows of onion-shaped lights, each over four pointed ones.
    for middle, r, foot, low, high in ((1.555, 0.064, 1.33, 1.335, 1.5), (1.25, 0.064, 1.02, 1.025, 1.195)):
        for m in (-1, 1):
            cx = m * 0.066
            out += [ogee(cx, middle, r, foot), quatrefoil(cx, middle, 0.05, FACE + 0.002, 0.0048, 45), rosette(cx, middle, 0.024, FACE + 0.002)]
            for n in (-1, 1):
                out.append(lancet(cx + n * 0.0325, low, high - 0.045, 0.0285, FACE, 0.0048))
                out.append(flat_leaf(cx + n * 0.0325, low + 0.004, 0.03, 0, 0.6))
                out.append(flat_leaf(cx + n * 0.052, middle + 0.075, 0.035, -n * 35, 0.7))
    out.append(rib([(-0.134, 1.022), (0.134, 1.022)], 0.006, smooth=False))
    out.append(rib([(-0.134, 1.33), (0.134, 1.33)], 0.0045, smooth=False))
    for m in (-1, 1):
        out.append(rib([(m * 0.134, 1.022), (m * 0.134, 1.9)], 0.005, smooth=False))
    out.append(rib([(-0.134, 1.9), (0.134, 1.9)], 0.005, smooth=False))

    # Below: two bowls, one hanging and one standing, and between them two straps that cross to make an almond.
    mid, half = 0.664, 0.255
    a = np.linspace(0, np.pi, 40)
    for m in (-1, 1):
        edge = mid + m * half
        for r, thick, z in ((0.142, 0.007, 0.007), (0.124, 0.0045, 0.004), (0.11, 0.006, 0.006)):
            out.append(tube(np.stack([r * np.cos(a), edge - m * r * 0.86 * np.sin(a), np.full(40, FACE + z)], 1), thick, 6))
        for q in (-62, -22, 22, 62):
            out.append(flat_leaf(0, edge - m * 0.012, 0.085 if abs(q) > 40 else 0.075, (180 if m > 0 else 0) + q, 0.6, FACE, 0.12, 3))
        out += [rosette(0, edge - m * 0.03, 0.02, FACE + 0.004), mirror(tube(spiral(0.05, edge - m * 0.03, 0.022, m * 1.2, 90, count=20, z=FACE + 0.002), 0.0045, 6))]
        for shift, thick, z in ((0, 0.007, 0.012), (0.016, 0.0035, 0.008), (0.03, 0.006, 0.01)):
            y = np.linspace(-half + 0.05, half - 0.05, 40)
            out.append(tube(np.stack([m * (0.052 + shift - 0.02 - 2.6 * y**2), mid + y, FACE + z + m * 0.003 * np.sign(y)], 1), thick, 6))
        # Leafy stems in the four corners.
        for n in (-1, 1):
            stem = curve([(m * 0.135, mid - n * 0.005), (m * 0.09, mid + n * 0.04), (m * 0.12, mid + n * 0.09), (m * 0.14, mid + n * 0.135)], 20)
            out.append(rib(stem, 0.0045, smooth=False))
            for (px, py, q, size) in ((0.1, 0.03, 60, 0.045), (0.085, 0.05, 10, 0.05), (0.12, 0.08, -50, 0.04), (0.105, 0.09, 50, 0.045), (0.135, 0.12, 20, 0.04), (0.125, 0.045, -70, 0.035)):
                turn = m * q if n > 0 else 180 - m * q
                out.append(flat_leaf(m * px, mid + n * py, size * 1.4, turn, 0.8, FACE, 0.14, 3))
    out += [flat_leaf(0, mid, 0.07, q, 0.42, FACE, 0.13, 2) for q in (0, 180)] + [rosette(0, mid, 0.016, FACE + 0.006)]
    return union(out)


def framed(x, w, y0, y1, openings):
    """A door frame with a stepped moulding round each opening. Gives the upright and the cross pieces."""
    up, across = [], []
    half = openings[0][0]
    side = (w - 2 * half) / 2
    z = FRONT + FRAME / 2
    for m in (-1, 1):
        up.append(box(side, y1 - y0, FRAME, x + m * (w - side) / 2, (y0 + y1) / 2, z))
    marks = [y0] + [v for _, a, b in sorted(openings, key=lambda o: o[1]) for v in (a, b)] + [y1]
    for a, b in zip(marks[::2], marks[1::2]):
        across.append(box(2 * half, b - a, FRAME, x, (a + b) / 2, z))
    for _, a, b in openings:
        for inset, height, thick in ((0.004, FRAME, 0.006), (0.013, FRAME - 0.011, 0.0055), (0.023, 0.012, 0.005)):
            h = half - inset
            corners = [(x - h, a + inset), (x + h, a + inset), (x + h, b - inset), (x - h, b - inset)]
            for i in range(4):
                p, q = np.array(corners[i]), np.array(corners[(i + 1) % 4])
                bar = tube([(*p, FRONT + height), (*q, FRONT + height)], thick, 8)
                size = np.abs(q - p) + 0.01
                bed = box(size[0], size[1], height, *((p + q) / 2), FRONT + height / 2)
                (across if i % 2 == 0 else up).extend([bar, bed])
    return union(up), union(across)


def shaft(foot=0.0, corner=False):
    """A slim round shaft carved with scales, between moulded collars, on a tall square foot. It stands at x = z = 0."""
    square = lambda w, h, y: box(w, h, w, 0, y, 0)
    stem = [square(0.1, 0.3, 0.15), square(0.112, 0.02, 0.012), square(0.108, 0.014, 0.3), square(0.092, 0.17, 0.39), square(0.102, 0.014, 0.478)]
    for y in (0.5, 1.015):
        stem.append(lathe([(0.05, y - 0.02), (0.056, y - 0.012), (0.056, y), (0.044, y + 0.01), (0.046, y + 0.028), (0.054, y + 0.034), (0.054, y + 0.044), (0.04, y + 0.056), (0.034, y + 0.07)], 8).turn(y=22.5))
    stem.append(lathe([(0.0305, 0.5), (0.0305, 1.88)], 20))
    stem.append(lathe([(0.034, 1.862), (0.04, 1.87), (0.034, 1.88), (0.032, 1.9), (0.036, 1.95), (0.052, 1.985)], 24))
    stem += [square(0.108, 0.016, 1.992), square(0.092, 0.1, 2.05)]
    scale = []
    for a, b in ((0.565, 0.99), (1.08, 1.855)):
        for row, y in enumerate(np.arange(b, a, -0.026)):
            for k in range(6):
                q = -90 + 36 * (k + (row % 2) / 2)
                scale.append(SCALE.move(0, y, 0.0305).turn(y=q))
    crown = []
    for y, size, count, r, start in ((1.885, 0.055, 5, 0.032, 0), (1.92, 0.06, 5, 0.034, 36)):
        for k in range(count):
            crown.append(leaf(size, 0.036, 0.006, 0.026, 2).move(0, y, r).turn(y=-72 + 36 * k + start / 2))
    return union(stem), union(scale + crown)


def scale_shape():
    a = np.linspace(-1, 1, 7)
    front = np.array([[(0.0105 * u * np.cos(v * 1.2), -0.03 * v ** 1.3 * (1 - 0.35 * u * u), 0.0055 * np.sin(np.pi * min(1, v * 0.7 + 0.1)) * (1 - 0.6 * u * u)) for u in a] for v in np.linspace(0, 1, 5)])
    return grid(front).flip()


SCALE = scale_shape()


def frieze(x0, x1):
    """A twisted ribbon with a leaf in each turn."""
    n = max(3, round((x1 - x0) / 0.075))
    step = (x1 - x0) / n
    out, y, z = [], 2.046, FRONT + 0.012
    for i in range(n):
        x = x0 + (i + 0.5) * step
        out.append(rib([(x - 0.6 * step, y - 0.024, 0.0), (x - 0.1 * step, y - 0.006, 0.006), (x + 0.2 * step, y + 0.012, 0.006), (x + 0.62 * step, y + 0.025, 0)], 0.0062, z, 14))
        out.append(rib([(x - 0.45 * step, y - 0.03, 0.0), (x + 0.05 * step, y - 0.012, 0.004), (x + 0.35 * step, y + 0.004, 0.004), (x + 0.75 * step, y + 0.018, 0)], 0.0035, z, 12))
        out.append(flat_leaf(x - 0.35 * step, y - 0.004, 0.046, 20, 0.75, z, 0.15))
        out.append(flat_leaf(x + 0.42 * step, y + 0.004, 0.046, 200, 0.75, z, 0.15))
    return union(out)


def gallery_piece(w):
    """One light of the pierced gallery: a round arch over a lily, with scrolls at its foot. 0.165 high."""
    r = w * 0.47
    z = 0.0
    a = np.radians(np.linspace(-42, 222, 36))
    out = [tube(np.stack([r * np.cos(a), 0.088 + 1.05 * r * np.sin(a), np.full(36, z)], 1), 0.0078, 8)]
    lily = rib([(0, 0.02), (0, 0.105)], 0.0045, z, smooth=False)
    lily += flat_leaf(0, 0.09, 0.05, 0, 0.6, z, 0.16) + mirror(rib(curve([(0.004, 0.07), (0.012, 0.1), (0.032, 0.108), (0.036, 0.088)], 16), 0.0055, z, smooth=False))
    lily += mirror(tube(spiral(0.026, 0.044, 0.021, -1.2, 180, count=22, z=z), [0.0065, 0.0055, 0.004], 6)) + mirror(flat_leaf(0.026, 0.05, 0.034, -60, 0.75, z, 0.16)) + rib([(-0.014, 0.072), (0.014, 0.072)], 0.0055, z, smooth=False)
    out.append(lily)
    out.append(mirror(flat_leaf(r * 0.84, 0.02, 0.034, 12, 0.7, z, 0.16) + flat_leaf(w / 2, 0.122, 0.034, -28 + 60, 0.7, z, 0.16)))
    return union(out)


def gallery():
    """The pierced cresting along the front, and plain rails at the sides."""
    y, z = 2.212, 0.235
    out = []
    shields = [-1.42, -0.81, 0, 0.81, 1.42]
    for a, b in zip(shields, shields[1:]):
        x0, x1 = a + 0.07, b - 0.07
        n = round((x1 - x0) / 0.116)
        w = (x1 - x0) / n
        piece = gallery_piece(w).move(0, y, z)
        for i in range(n):
            x = x0 + (i + 0.5) * w
            out += [piece.move(x), rosette(x, y + 0.158, 0.016, z + 0.004)]
            if i:
                out.append(rosette(x - w / 2, y + 0.09, 0.011, z + 0.003, 4))
    # The sides have the same cresting.
    w = 0.118
    for m in (-1, 1):
        for i in range(4):
            out.append(gallery_piece(w).move(0, y, 0).turn(y=m * 90).move(m * 1.475, 0, 0.13 - i * w))
    return union(out)


SHIELD = np.concatenate([[(-0.069, 0.166), (0.069, 0.166)], curve([(0.069, 0.166), (0.069, 0.085), (0.05, 0.035), (0, -0.002)], 14)[1:], curve([(0, -0.002), (-0.05, 0.035), (-0.069, 0.085), (-0.069, 0.166)], 14)[1:-1]])


def shields():
    """Red with the monogram IC, blue with compasses and their motto, and blue with a T upside down."""
    red, blue, gold, dark = (176, 34, 24), (38, 56, 92), (214, 160, 62), (52, 20, 14)
    out = []
    for kind in ("IC", "compasses", "IC", "T", "IC"):
        s = Painting(0.14, 0.168, 1500, red if kind == "IC" else blue)
        edge = SHIELD * [0.93, 0.95] + [0, 0.005]
        s.stroke(np.concatenate([edge, edge[:2]]), 0.0022, gold, gilt=True)
        sprig = lambda x, y, q, k=1.0: [s.stroke(curve([(x, y), (x + 0.012 * k * np.cos(np.radians(q + 25)), y + 0.012 * k * np.sin(np.radians(q + 25))), (x + 0.026 * k * np.cos(np.radians(q)), y + 0.026 * k * np.sin(np.radians(q)))], 12), 0.0018, gold, True)] + [
            s.petal(x + 0.024 * k * np.cos(np.radians(q)), y + 0.024 * k * np.sin(np.radians(q)), 0.011 * k, q + t, 0.007 * k, gold, True) for t in (-70, -35, 0, 35, 70)]
        if kind == "IC":
            a = np.radians(np.linspace(48, 312, 50))
            for grow, tone in ((0.004, dark), (0, gold)):
                s.stroke(np.stack([0.004 + 0.04 * np.cos(a), 0.09 + 0.045 * np.sin(a)], 1), 0.0125 + grow, tone, tone == gold)
                s.stroke([(0.006, 0.04), (0.006, 0.09), (0.006, 0.142)], 0.0105 + grow, tone, tone == gold)
                for y in (0.041, 0.141):
                    s.stroke([(-0.007, y), (0.006, y), (0.019, y)], 0.006 + grow, tone, tone == gold)
            for y in (0.12, 0.062):
                s.spot(0.034, y, 0.0075, gold, True)
            for x, y, q in ((-0.03, 0.145, 200), (0.03, 0.142, -10), (0.034, 0.088, 0), (-0.018, 0.036, 200), (0.014, 0.028, -60)):
                sprig(x, y, q, 0.7)
        elif kind == "compasses":
            for m in (-1, 1):
                s.stroke(np.linspace((0, 0.14), (m * 0.04, 0.052), 8), 0.006, gold, True)
                sprig(m * 0.034, 0.118, 90 - m * 40, 0.8)
                sprig(m * 0.03, 0.125, 90 - m * 95, 0.6)
            s.spot(0, 0.143, 0.0075, gold, True)
            sprig(0, 0.078, 90, 1.1)
            for m in (-1, 1):
                sprig(0, 0.078, 90 + m * 45, 0.75)
            for y in (0.0745, 0.0525):
                s.stroke([(-0.036, y), (0, y), (0.036, y)], 0.0016, gold, True)
            font = ImageFont.load_default(size=30)
            for words, y in (("I KEEP WITHIN", 0.0635),):
                at = s.at([(0, y)])[0]
                for pen, tone in zip(s.pens, (gold, 255)):
                    pen.text(at, words, fill=tone, font=font, anchor="mm")
            sprig(0, 0.046, -90, 0.7)
        else:
            for grow, tone in ((0.0035, dark), (0, gold)):
                s.stroke([(0, 0.05), (0, 0.09), (0, 0.14)], 0.0105 + grow, tone, tone == gold)
                s.stroke([(-0.036, 0.052), (0, 0.052), (0.036, 0.052)], 0.0105 + grow, tone, tone == gold)
            for m in (-1, 1):
                s.petal(m * 0.036, 0.052, 0.022, 90, 0.012, gold, True)
                for y, q, k in ((0.06, 55, 1.2), (0.09, 40, 1.1), (0.115, 30, 0.9), (0.045, -40, 0.8)):
                    sprig(m * 0.004, y, q if m > 0 else 180 - q, k)
        out.append(s)
    return out


def panel(x, w, y0, y1):
    """A flat board with many small faces, so that the carving on it can cast a fine shade."""
    u, v = np.meshgrid(np.linspace(-w / 2, w / 2, 45), np.linspace(y1, y0, 190))
    return grid(np.stack([u + x, v, np.full_like(u, FRONT + 0.005)], 2)).flip()


def carcass():
    """The plain woodwork: grain up, and grain across."""
    up, across = [], []
    top = box(3.0, 0.03, 0.56, 0, 2.115, -0.03)
    across += [top, box(2.94, 0.13, 0.5, 0, 2.045, -0.05), box(2.94, 0.06, 0.5, 0, 0.27, -0.05)]
    up += [mirror(box(0.03, 1.9, 0.48, 1.44, 1.05, -0.05)), box(2.9, 1.74, 0.02, 0, 1.14, -0.29)]
    for x in (-1.09, -0.545, 0, 0.545, 1.09):  # the boards at the back
        up.append(box(0.012, 1.74, 0.012, x, 1.14, -0.303))
    # The uprights between the doors, and the panels behind the outer ones.
    up += [mirror(box(w, 1.72, 0.03, x, 1.15, FRONT + 0.005)) for x, w in ((1.39, 0.14), (0.8, 0.2))]
    up += [box(0.06, 1.72, 0.03, 0, 1.15, FRONT + 0.0), mirror(panel(OUTER, 0.35, 0.37, 1.93))]
    # The cornice: a hollow with square blocks standing in it, under the gallery's rail.
    def run(profile, length=2.94, depth=0.5, z=-0.05):
        from shapes import course
        return course(profile, length, depth).move(0, 0, z)
    across.append(run([(0, 2.1), (0.012, 2.105), (0.014, 2.118), (0.006, 2.126), (0.012, 2.134), *curve([(0.02, 2.138), (0.028, 2.155), (0.062, 2.172)], 8), (0.068, 2.176), (0.068, 2.188), (0.056, 2.194), (0.03, 2.2), (0.03, 2.214), (-0.02, 2.214), (-0.25, 2.2141)]))
    for n, half, turn, d in ((38, 1.47, 0, 0.2), (7, 0.25, 90, 1.47), (7, 0.25, -90, 1.47)):
        for i in range(n):
            x = (i + 0.5) / n * 2 * half - half
            block = box(half * 2 / n * 0.52, 0.026, 0.045, x, 2.153, d + 0.028)
            across.append(block if turn == 0 else block.move(0.05 * np.sign(turn)).turn(y=turn))
    # The base: a hollow moulding, then the plinth with a shallow pointed arch between the feet.
    across.append(run([(0, 0.3), (0.012, 0.3), (0.016, 0.292), (0.01, 0.284), *curve([(0.012, 0.28), (0.03, 0.262), (0.034, 0.24)], 6), (0.042, 0.236), (0.042, 0.226), (0.02, 0.222)][::-1]))
    for a, b in ((-1.43, -0.8), (-0.8, 0.8), (0.8, 1.43)):
        mid, half = (a + b) / 2, (b - a) / 2
        x = np.linspace(-half, half, 61)
        flat = 0.13 if half < 0.5 else 0.125
        rise = 0.035 * np.exp(-((x / 0.05) ** 2)) if half < 0.5 else 0
        low = flat + rise - np.clip((np.abs(x) - half + 0.1) / 0.1, 0, 1) * 0.12
        rows = np.array([[(mid + u, 0.23, z) for u in x] for z in (FRONT - 0.03, FRONT + 0.012)] + [[(mid + u, v, z) for u, v in zip(x, low)] for z in (FRONT + 0.012, FRONT - 0.03)])
        across.append(grid(rows, wrap_v=True).flip())
    across.append(mirror(box(0.03, 0.2, 0.42, 1.45, 0.14, -0.06)))
    # The sides: two sunk panels.
    for y0, y1 in ((0.36, 0.96), (1.04, 1.95)):
        for w, h, x, y, z in ((0.05, y1 - y0, 0, (y0 + y1) / 2, 0.13), (0.05, y1 - y0, 0, (y0 + y1) / 2, -0.25)):
            up.append(mirror(box(0.02, h, w, 1.462, y, z)))
        across.append(mirror(box(0.02, 0.06, 0.43, 1.462, y0 - 0.02, -0.06) + box(0.02, 0.06, 0.43, 1.462, y1 + 0.02, -0.06)))
        for z in np.linspace(-0.2, 0.08, 7):
            up.append(mirror(tube([(1.455, y0 + 0.02, z), (1.455, y1 - 0.02, z)], 0.012, 8)))
    # The gallery's top and end pieces.
    across.append(mirror(box(0.03, 0.166, 0.03, 1.475, 2.295, 0.225)))
    return union(up), union(across)


def brackets():
    """Pierced leaves in the corners under the plinth."""
    one = []
    one.append(rib([(0.005, 0.125), (0.07, 0.115), (0.12, 0.13)], 0.006, 0, 14))
    one.append(tube(spiral(0.04, 0.085, 0.03, 1.3, 60, count=26), [0.008, 0.007, 0.004], 6))
    one.append(tube(spiral(0.098, 0.106, 0.02, -1.2, 200, count=22), [0.007, 0.006, 0.004], 6))
    for x, y, q, size in ((0.01, 0.06, -170, 0.05), (0.03, 0.055, -140, 0.05), (0.06, 0.075, -120, 0.05), (0.085, 0.09, -110, 0.05), (0.03, 0.09, -60, 0.045), (0.07, 0.1, -80, 0.045)):
        one.append(flat_leaf(x, y, size, q, 0.7, 0.004, 0.15))
    one = union(one)
    out = []
    for x, side in ((-1.38, 1), (-0.85, -1), (-0.75, 1), (0.75, -1), (0.85, 1), (1.38, -1)):
        out.append(one.scale(side * 1.15, 1, 1).move(x, 0.0, FRONT - 0.008))
    return union(out)


def middle_post():
    """The slim shaft where the two glazed doors meet, with a small niche head at each end."""
    z = FRONT + FRAME
    stem = [box(0.03, 1.68, 0.012, 0, 1.15, z + 0.004), lathe([(0.0155, 0.45), (0.0155, 1.72)], 14).move(0, 0, z + 0.012)]
    for y in (0.53, 0.93, 1.02, 1.7):
        stem.append(lathe([(0.016, y - 0.02), (0.026, y - 0.012), (0.026, y), (0.018, y + 0.008), (0.024, y + 0.016), (0.016, y + 0.026)], 8).turn(y=22.5).move(0, 0, z + 0.01))
    carved = []
    for row, y in enumerate(np.arange(1.665, 1.05, -0.024)):
        for k in range(4):
            carved.append(SCALE.scale(0.85).move(0, y, 0.0155).turn(y=-67.5 + 36 * (k + (row % 2) / 2)).move(0, 0, z + 0.012))
    for y, m in ((1.735, 1), (0.9, -1), (0.42, -1)):
        length = 0.22 if y > 1.5 else 0.11
        carved.append(plate(curve([(-0.026, 0), (-0.026, length * 0.6), (0, length), (0.026, length * 0.6), (0.026, 0)], 20), 0.012).scale(1, m, 1).move(0, y, z + 0.006))
        for q in (-40, 0, 40):
            carved.append(flat_leaf(0, y + m * 0.01, 0.055, q if m > 0 else 180 + q, 0.6, z + 0.018, 0.14))
        carved.append(rosette(0, y + m * length * 0.55, 0.017, z + 0.018, 4))
    return union(stem), union(carved)


def lily(size, z):
    """A forged fleur-de-lis, `size` high, with its band at y = 0."""
    s = size
    middle = plate(np.concatenate([curve([(0, -0.02 * s), (-0.035 * s, 0.15 * s), (-0.085 * s, 0.33 * s), (0, 0.58 * s)], 14), curve([(0, 0.58 * s), (0.085 * s, 0.33 * s), (0.035 * s, 0.15 * s), (0, -0.02 * s)], 14)[1:-1]]), 0.006, 0.006)
    arm = curve([(0.03, 0), (0.07, 0.17), (0.18, 0.27), (0.27, 0.2), (0.25, 0.09), (0.19, 0.1)], 22) * s
    side = tube(np.column_stack([arm, np.full(22, 0.004)]), np.array([0.018, 0.034, 0.045, 0.04, 0.026, 0.012]) * s, 8, flat=0.45)
    foot = plate(curve([(0, 0), (-0.06 * s, -0.17 * s), (0, -0.33 * s), (0.06 * s, -0.17 * s)], 20, closed=True), 0.005, 0.004)
    tail = tube(np.column_stack([curve([(0.02, 0), (0.06, -0.12), (0.13, -0.15), (0.15, -0.08)], 14) * s, np.full(14, 0.004)]), np.array([0.018, 0.026, 0.012]) * s, 6, flat=0.5)
    return (middle + mirror(side + tail) + foot + box(0.15 * s, 0.045 * s, 0.014, 0, 0, 0.005)).move(0, 0, z)


def trefoil(x, y, r, angle, z):
    return union(leaf(r, r * 0.85, r * 0.12, r * 0.12, 1).turn(z=angle + q).move(x, y, z) for q in (-75, 0, 75))


def ironwork():
    """One door's screen, round x = 0: iron vines between slim columns. The twisted columns and upper lilies are gilt."""
    iron, gilt = [], []
    z = FRONT + 0.01
    half = 0.131  # half the width of a light
    y0, y1, bar, low = 0.4, 1.905, 1.54, 0.605
    for x in (-2 * half, 0, 2 * half):
        r = 0.0105 if x == 0 else 0.0085
        a = np.linspace(0, 2 * np.pi, 16, endpoint=False)
        rows = np.linspace(1.09, 1.53, 110)
        twist = np.array([[((r + 0.003 * np.cos(4 * (q - v * 26))) * np.sin(q), v, (r + 0.003 * np.cos(4 * (q - v * 26))) * np.cos(q)) for q in a] for v in rows])
        gilt.append(grid(twist, wrap_u=True).move(x, 0, z))
        iron.append(tube([(x, y0, z), (x, 1.08, z)], r * 0.95, 8))
        for y in (0.47, 0.61, 1.075, 1.545, 1.6):
            iron.append(lathe([(r, y - 0.014), (r * 1.7, y - 0.008), (r * 1.7, y), (r * 1.2, y + 0.004), (r * 1.6, y + 0.01), (r, y + 0.016)], 12).move(x, 0, z))
        # From the head of each column two branches rise and cross those of the next one.
        for m in (-1, 1):
            if abs(x + m * half) > 2 * half:
                continue
            branch = curve([(x, 1.6), (x + m * 0.012, 1.66), (x + m * 0.07, 1.74), (x + m * 0.15, 1.81), (x + m * 0.2, 1.88), (x + m * 0.17, 1.9)], 30)
            inside = np.abs(branch[:, 0]) <= 2 * half
            iron.append(rib(branch[inside], 0.0062, z + m * 0.003, smooth=False))
            curl = spiral(x + m * 0.085, 1.845, 0.045, -m * 1.15, 90 + m * 90, count=26, z=z)
            iron.append(tube(curl[np.abs(curl[:, 0]) <= 2 * half], [0.006, 0.005, 0.0035], 6))
            for px, py, q, size in ((0.02, 1.76, 25, 0.055), (0.13, 1.8, 60, 0.05), (0.14, 1.86, -40, 0.045), (0.02, 1.8, -30, 0.05), (0.04, 1.705, 40, 0.05), (0.075, 1.745, -150, 0.05), (0.1, 1.77, 30, 0.05), (0.045, 1.83, 10, 0.048), (0.11, 1.85, -120, 0.045), (0.06, 1.78, 100, 0.042), (0.085, 1.88, 60, 0.04), (0.03, 1.86, 60, 0.04)):
                if abs(x + m * px) < 2 * half - 0.02:
                    iron.append(flat_leaf(x + m * px, py, size, m * q, 0.9, z + 0.004, 0.14, 2, 0.35))
    for y in (bar, low):
        iron.append(tube([(-2 * half, y, z), (2 * half, y, z)], 0.004, 6))
    for cx in (-half, half):
        gilt.append(lily(0.21, z + 0.004).move(cx, bar + 0.012, 0))
        iron.append(lily(0.16, z + 0.004).move(cx, low + 0.035, 0))
        # Two vines wind up each light and are tied where they meet.
        v = np.linspace(low, bar, 90)
        t = (v - low) / (bar - low)
        sway = (half - 0.012) * np.abs(np.cos(np.pi * 2 * t + 0.0)) ** 0.8 * np.sign(np.cos(np.pi * 2 * t))
        for m in (-1, 1):
            path = np.stack([cx + m * np.abs(sway), v, np.full(90, z + 0.002)], 1)
            iron.append(tube(path, 0.0036, 6))
            for k, way in ((0.09, 1), (0.17, -1), (0.33, -1), (0.42, 1), (0.58, 1), (0.67, -1), (0.83, -1), (0.92, 1)):
                i = int(k * 89)
                px, py = path[i, 0], v[i]
                inward = -m
                end = np.array([cx + m * (0.045 if way > 0 else 0.075), py + 0.05 * (1 if k * 2 % 1 < 0.5 else -1) * 0.8])
                iron.append(rib(curve([(px, py), ((px + end[0]) / 2, (py + end[1]) / 2 + 0.012), end], 8), 0.0019, z + 0.003, smooth=False, sides=5))
                iron.append(trefoil(*end, 0.019, 60 * inward * (1 if way > 0 else -0.6), z + 0.004))
        for k in (0.25, 0.75):
            y = low + k * (bar - low)
            iron += [lathe([(0.005, -0.014), (0.0085, -0.012), (0.0085, -0.004), (0.006, 0), (0.0085, 0.004), (0.0085, 0.012), (0.005, 0.014)], 10).move(cx, y, z + 0.002)]
        # Broad leaves on S scrolls fill the foot.
        for m in (-1, 1):
            s = curve([(0.0, 0.585), (0.02, 0.5), (0.055, 0.44), (0.1, 0.43), (0.112, 0.47), (0.085, 0.485)], 26)
            iron.append(tube(np.column_stack([cx + m * s[:, 0], s[:, 1], np.full(26, z + 0.002)]), [0.004, 0.006, 0.007, 0.006, 0.004], 6))
            for px, py, q, size in ((0.05, 0.445, -25, 0.075), (0.03, 0.475, -50, 0.06), (0.085, 0.43, -80, 0.04), (0.075, 0.5, 25, 0.07), (0.06, 0.44, 150, 0.035), (0.03, 0.5, 60, 0.04)):
                iron.append(flat_leaf(cx + m * px, py, size, m * q, 0.62, z + 0.005, 0.14, 2, 0.3))
    iron.append(tube([(-2 * half, y0 + 0.004, z), (2 * half, y0 + 0.004, z)], 0.005, 6))
    return union(iron), union(gilt)


def hinge():
    """A tall pierced hinge plate, 0.28 high, with its edge at x = 0. It reaches towards +x."""
    z = 0.0
    out = [box(0.006, 0.075, 0.01, 0.034, 0, z + 0.006), box(0.05, 0.1, 0.003, 0.034, 0, z + 0.001)]
    for x, sway in ((0.018, 1), (0.05, -1)):
        v = np.linspace(-0.14, 0.14, 60)
        for m in (-1, 1):
            out.append(tube(np.stack([x + m * 0.0095 * np.sin(v / 0.28 * 2 * np.pi * 4), v, np.full(60, z + 0.003 + 0.0015 * m)], 1), 0.0036, 5, flat=0.5))
        for y in np.arange(-0.1225, 0.13, 0.035):
            out.append(ball(0.0042, x, y, z + 0.004, 5))
        for m in (-1, 1):
            out.append(flat_leaf(x, m * 0.135, 0.03, 0 if m > 0 else 180, 0.7, z + 0.001, 0.12))
    return union(out)


def fittings():
    """Hinges, lock plates and drop handles, in brass that has gone brown."""
    out = []
    one = hinge()
    z = FRONT + FRAME + 0.001
    arm = tube(np.column_stack([curve([(0.05, 0.125), (0.075, 0.145), (0.11, 0.14), (0.125, 0.122)], 16), np.full(16, 0.003)]), [0.005, 0.0045, 0.003], 6, flat=0.6)
    arm += union(flat_leaf(x, y, 0.028, q, 0.75, 0.002, 0.12) for x, y, q in ((0.08, 0.142, 0), (0.1, 0.142, -160), (0.115, 0.135, -60), (0.122, 0.122, -170)))
    for side in (-1, 1):
        for edge, towards in ((side * 1.355, -side), (side * 0.735, -side)):
            for y, up in ((1.84, 1), (1.15, 0), (0.465, -1)):
                piece = one + (arm.scale(1, up, 1) if up else one.scale(0.0001))
                out.append(piece.scale(towards, 1, 1).move(edge, y, z))
    handle = plate(curve([(0, -0.02), (0.016, 0), (0, 0.02), (-0.016, 0)], 24, closed=True), 0.004, 0.002).move(0, 0.045)
    handle += ring(0, 0.045, 0.0165, 0.0028, 0.004) + flat_leaf(0, 0.062, 0.045, 0, 0.6, 0.002, 0.12) + mirror(flat_leaf(0.008, 0.068, 0.025, -50, 0.7, 0.002, 0.12))
    handle += plate([(-0.012, 0), (0.012, 0), (0.012, 0.022), (-0.012, 0.022)], 0.006)
    drop = curve([(0.007, 0.012), (0.009, -0.02), (0.021, -0.05), (0.015, -0.06), (0, -0.054)], 18)
    handle += mirror(tube(np.column_stack([drop, np.full(18, 0.01)]), 0.0032, 6))
    for x in (-0.893, 0.893, 0.045):
        out.append(handle.scale(1.15).move(x, 1.13, z))
    return union(out)


def lining():
    """Red cloth, gathered a little."""
    out = []
    for m in (-1, 1):
        u, v = np.meshgrid(np.linspace(-0.29, 0.29, 90), np.linspace(1.93, 0.38, 6))
        z = FRONT - 0.03 + 0.006 * np.sin(u * 60) + 0.003 * np.sin(u * 137 + 1)
        out.append(grid(np.stack([u + m * INNER, v, z], 2)).flip())
    return union(out)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    up, across = carcass()
    door_up, door_across = [], []
    for m in (-1, 1):
        for x, w, openings in ((OUTER, 0.5, [(0.17, 0.375, 0.95), (0.17, 1.0, 1.925)]), (INNER, 0.7, [(0.286, 0.385, 1.92)])):
            a, b = framed(m * x, w, 0.3, 1.995, openings)
            door_up.append(a)
            door_across.append(b)
    stem, scales = shaft()
    post, post_carving = middle_post()
    standing = union([mirror(stem.move(x, 0, FRONT + 0.045)) for x in SHAFTS] + [post, mirror(stem.move(1.468, 0, FRONT - 0.035))])
    carving = union([mirror(scales.move(x, 0, FRONT + 0.045)) for x in SHAFTS] + [post_carving, mirror(scales.turn(y=90).move(1.468, 0, FRONT - 0.035))]
                    + [mirror(outer_door().move(OUTER)), gallery(), brackets(), frieze(-0.745, 0.745), frieze(0.855, 1.375), frieze(-1.375, -0.855)])
    iron, gilt = ironwork()
    paint = shields()
    colour, surface = painted_sheet(paint, 768, 0.45, 0.3)
    front = union(plate(SHIELD, 0.014, strip=s).move(x, 2.211, 0.243) for x, s in zip((-1.42, -0.81, 0, 0.81, 1.42), paint))
    carve.say("shapes ready")

    carve.begin()
    m = carve.material
    wood = ground(union([up, standing] + door_up)) + ground(union([across] + door_across), across=True)
    grain = oak()
    parts = [
        carve.build("oak", wood, m("oak", (1, 1, 1), 0, 0.42, grain, folder=out), 40, 0.12, weld=1e-6, limit=85000),
        carve.build("carving", carving, m("carving", (0.115, 0.043, 0.024), 0, 0.36), 50, weld=1e-6, limit=190000),
        carve.build("iron", mirror(iron.move(INNER)), m("iron", (0.055, 0.043, 0.036), 0.65, 0.4), 50, weld=1e-6, limit=60000),
        carve.build("gilt", mirror(gilt.move(INNER)), m("gilt", (0.55, 0.33, 0.1), 1, 0.34), 50, weld=1e-6),
        carve.build("brass", fittings(), m("brass", (0.27, 0.155, 0.055), 1, 0.42), 50, weld=1e-6, limit=30000),
        carve.build("lining", lining(), m("lining", (0.2, 0.007, 0.012), 0, 0.85), 60, weld=1e-6),
        carve.build("shields", front, m("shields", (1, 1, 1), 1, 1, colour, folder=out, surface=surface), 40, weld=1e-6),
    ]
    carve.bake(parts, 0.05, 1.3, 0.1, samples=4 if carve.FAST else 12)
    if "--export" in sys.argv:
        carve.export(parts, out / "armoire.glb")
        carve.export_far(parts, out / "armoire-far.glb", 9000, keep={"shields": 256})
    else:
        carve.preview(out / "a.png", (0.0, 1.35, 6.2), (0, 1.2, 0), (1300, 1050), 62, 16)
        carve.preview(out / "b.png", (-1.3, 1.6, 1.7), (-0.85, 1.6, 0.2), (1000, 1000), 45, 16)
        carve.preview(out / "c.png", (0.9, 0.9, 1.9), (0.5, 0.9, 0.2), (1000, 1000), 42, 16)


main()
