"""The woven picture of Walmsley's tablecloth, drawn from scratch over the layout of the V&A photograph (T.73-1972).

Every number is a place in that photograph, 1400 dots wide, or in an enlarged part of it. The figures are our own
drawings, much simpler than the weaving.
"""
import numpy as np
from PIL import Image, ImageDraw

from shapes import curve, spiral

LEFT, TOP, RIGHT, FOOT = 76, 62, 1318, 1112


class Loom:
    """Holds how much red silk shows at each point, from 0 to 1."""

    def __init__(self, width=4096):
        self.k = width / (RIGHT - LEFT)
        self.red = np.zeros((round((FOOT - TOP) * self.k), width), np.float32)
        self.view(0, 0, 1)

    def view(self, x, y, size, flip=False):
        """From now on, points are in an enlarged part of the photograph that starts at x, y."""
        self.at = x, y, size, flip

    def place(self, points):
        x, y, size, flip = self.at
        p = np.asarray(points, float)[:, :2] / size + [x, y]
        if flip:  # the far border is the near one upside down
            p[:, 1] = TOP + 48 + (1070 - p[:, 1])
        return (p - [LEFT, TOP]) * self.k

    def unit(self):
        return self.k / self.at[2]

    def lay(self, polygons, tone, dark=(), rim=1.6, cut=False):
        """Fills shapes. `dark` is a list of (x, y, across, up, how much) for soft shadows inside them."""
        parts = [self.place(p) for p in polygons]
        every = np.concatenate(parts)
        pad = rim * 2 + 3
        low = np.maximum(np.floor(every.min(0) - pad), 0).astype(int)
        high = np.minimum(np.ceil(every.max(0) + pad), self.red.shape[::-1]).astype(int)
        w, h = high - low
        if w <= 0 or h <= 0:
            return
        image = Image.new("L", (2 * w, 2 * h), 0)
        pen = ImageDraw.Draw(image)
        halo = Image.new("L", (2 * w, 2 * h), 0) if rim and not cut else None
        for p in parts:
            q = [tuple(v) for v in (p - low) * 2]
            pen.polygon(q, fill=255)
            if halo:
                b = ImageDraw.Draw(halo)
                b.polygon(q, fill=255)
                b.line(q + q[:2], fill=255, width=max(1, round(rim * 4)), joint="curve")
        window = self.red[low[1] : high[1], low[0] : high[0]]
        shape = np.asarray(image.resize((w, h), Image.BOX), np.float32) / 255
        if halo:
            window *= 1 - np.asarray(halo.resize((w, h), Image.BOX), np.float32) / 255 * 0.9
        shade = np.full((h, w), tone, np.float32)
        yy, xx = np.mgrid[low[1] : high[1], low[0] : high[0]]
        for x, y, rx, ry, much in dark:
            (cx, cy), u = self.place([(x, y)])[0], self.unit()
            shade -= much * np.exp(-(((xx - cx) / (rx * u)) ** 2) - ((yy - cy) / (ry * u)) ** 2)
        window[:] = window * (1 - shape) + np.clip(shade, 0.05, 1) * shape

    def body(self, points, tone=0.92, dark=(), count=90, rim=1.6):
        self.lay([curve(points, count, closed=True)], tone, dark, rim)

    def bar(self, points, widths, tone=0.9, count=24, rim=1.6, smooth=True):
        """A limb, stem or ribbon of changing width."""
        p = (curve(points, count) if smooth else np.asarray(points, float))[:, :2]
        w = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(np.atleast_1d(widths))), np.atleast_1d(widths)) / 2
        d = np.gradient(p, axis=0)
        n = np.stack([-d[:, 1], d[:, 0]], 1) / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9) * w[:, None]
        for i in range(0, len(p) - 1, 8):
            j = min(i + 9, len(p))
            self.lay([np.concatenate([(p + n)[i:j], (p - n)[i:j][::-1]])], tone, rim=rim if i == 0 and len(p) <= 9 else 0)
        for q, r in ((p[0], w[0]), (p[-1], w[-1])):
            self.disc(*q, r, tone=tone, rim=0)

    def limb(self, points, widths, tone=0.9):
        """A bar with a dark edge."""
        self.bar(points, np.atleast_1d(widths) + 5, 0.08, rim=0)
        self.bar(points, widths, tone, rim=0)

    def line(self, points, width=2.5, tone=0.08, smooth=True):
        self.bar(points, width, tone, rim=0, smooth=smooth, count=max(8, 5 * len(points)))

    def disc(self, x, y, r, ry=None, tone=0.92, rim=1.6, dark=()):
        a = np.linspace(0, 2 * np.pi, 30)
        self.lay([np.stack([x + r * np.cos(a), y + (ry or r) * np.sin(a)], 1)], tone, dark, rim)

    def leaf(self, x, y, length, angle, width=0.5, tone=0.9, lobes=4, bend=0.0):
        """An acanthus leaf with veins. Angles run clockwise from the right, as pictures do."""
        t = np.linspace(0, 1, 40)
        half = np.sin(np.pi * t**0.75) ** 0.8 * (0.68 + 0.32 * np.abs(np.sin(np.pi * lobes * t))) * width / 2
        a = np.radians(angle)
        put = lambda u, v: np.stack([x + length * (u * np.cos(a) - (v + bend * u * u) * np.sin(a)), y + length * (u * np.sin(a) + (v + bend * u * u) * np.cos(a))], 1)
        self.lay([np.concatenate([put(t, half), put(t, -half)[::-1]])], tone)
        self.line(put(t[2:36:6], t[2:36:6] * 0), length * 0.035, 0.2)
        for k in np.arange(0.18, 0.72, 0.17):
            for s in (-1, 1):
                self.line(put(np.array([k, k + 0.09, k + 0.17]), s * width * np.array([0.02, 0.16, 0.3])), length * 0.022, 0.25)

    def scroll(self, x, y, r, turns, start, width, tone=0.92):
        p = spiral(x, y, r, turns, start, inner=0.16, count=36)
        self.bar(p, [width, width * 1.1, width * 0.7, width * 0.5], tone, rim=0, smooth=False)
        self.disc(*p[-1][:2], width * 0.75, tone=tone, rim=0)

    def woven(self):
        """Turns the shades into threads: a satin of fine diagonal floats, as the loom made them."""
        h, w = self.red.shape
        y, x = np.mgrid[0:h, 0:w]
        screen = (((x + 3 * y) % 8) / 8 + ((y * 5) % 8) / 64).astype(np.float32)
        threads = (np.clip(self.red, 0, 1) > screen * 0.92 + 0.04).astype(np.float32)
        return self.red * 0.45 + threads * 0.55


def rinceau(a, x, y, step, count, down=False):
    """The running border of leafy scrolls, one unit each `step`."""
    put = (lambda u, v: (x + v, y + u)) if down else (lambda u, v: (x + u, y + v))
    turn = 90 if down else 0
    flip = -1 if down else 1
    for i in range(count):
        o = i * step
        s = step / 112
        path = [put(o + u * s, v * s) for u, v in ((-8, 26), (18, 24), (40, 4), (62, -10), (92, -12), (112, 2), (106, 14))]
        a.bar(path, np.array([8, 15, 18, 16, 14, 11, 8]) * s, 0.92, rim=0, count=36)
        cx, cy = put(o + 66 * s, 12 * s)
        a.scroll(cx, cy, 16 * s, 1.3 * flip, -120 + turn * 3, 9 * s)
        for u, v, length, angle in ((30, 12, 30, 20), (46, 2, 26, 70), (80, -8, 28, 60), (96, 4, 24, 110), (16, 22, 24, -50), (58, -8, 20, -60), (2, 24, 22, 215)):
            a.leaf(*put(o + u * s, v * s), length * 1.35 * s, (90 - angle) if down else angle, 0.5, lobes=3)


def person(a, x, y, h, tone=0.88, hat=None, arm=None, skirt=True, seated=False):
    """A small standing or seated figure, `h` high from the crown to y at the feet."""
    s = h / 100
    if not seated:
        for m in (-1, 1):
            a.limb([(x + m * 5 * s, y - 42 * s), (x + m * 6 * s, y - 20 * s), (x + m * 8 * s, y - 2 * s), (x + m * 12 * s, y)], [10 * s, 8 * s, 6 * s, 5 * s], tone)
    a.body([(x - 12 * s, y - 78 * s), (x, y - 83 * s), (x + 12 * s, y - 78 * s), (x + 10 * s, y - 58 * s), (x + (15 if skirt else 9) * s, y - 32 * s), (x, y - 29 * s), (x - (15 if skirt else 9) * s, y - 32 * s), (x - 10 * s, y - 58 * s)], tone, [(x - 6 * s, y - 55 * s, 8 * s, 20 * s, 0.35)])
    a.line([(x - 11 * s, y - 56 * s), (x, y - 54 * s), (x + 11 * s, y - 56 * s)], 2.5 * s, 0.1)
    for u in (-6, 0, 6):
        a.line([(x + u * s * 0.7, y - 50 * s), (x + u * s * 1.3, y - 34 * s)], 1.3 * s, 0.2)
    hand = arm or (18, 48)
    a.limb([(x + 11 * s, y - 76 * s), (x + 17 * s, y - 62 * s), (x + hand[0] * s, y - hand[1] * s)], [8 * s, 7 * s, 5 * s], tone)
    a.limb([(x - 11 * s, y - 76 * s), (x - 17 * s, y - 62 * s), (x - 12 * s, y - 48 * s)], [8 * s, 7 * s, 5 * s], tone)
    a.disc(x + s, y - 91 * s, 7 * s, 8.5 * s, tone + 0.05)
    a.line([(x + 3 * s, y - 92 * s), (x + 5 * s, y - 92 * s)], 1.8 * s, 0.1)
    if hat == "top":
        a.lay([[(x - 8 * s, y - 97 * s), (x - 6 * s, y - 110 * s), (x + 8 * s, y - 110 * s), (x + 9 * s, y - 97 * s)]], tone)
        a.line([(x - 13 * s, y - 96 * s), (x + 14 * s, y - 96 * s)], 3 * s, tone)
    elif hat == "round":
        a.disc(x + s, y - 97 * s, 11 * s, 4 * s, tone)
        a.disc(x + s, y - 100 * s, 6 * s, 5 * s, tone)
    elif hat:
        for u in (-6, -2, 2, 6):
            a.limb([(x + u * s * 0.7, y - 98 * s), (x + u * s * 1.5, y - 109 * s)], 3 * s, tone)


def trapping(a, points, motif):
    """A decorated cloth over an animal's back, with a bordered edge and tassels."""
    p = np.asarray(points, float)
    a.lay([p], 0.93, rim=3)
    c = p.mean(0)
    a.line(np.concatenate([(p - c) * 0.88 + c, ((p - c) * 0.88 + c)[:1]]), 3, 0.1, smooth=False)
    x, y = motif
    for m in (-1, 1):
        a.bar(spiral(x + m * 18, y, 14, -m * 1.2, 90 + 90 * m, count=22), [6, 5, 3], 0.12, rim=0, smooth=False)
        a.bar(spiral(x + m * 14, y + 22, 10, m * 1.1, 90 + 90 * m, count=20), [5, 4, 3], 0.12, rim=0, smooth=False)
    a.disc(x, y - 6, 7, 11, 0.12, 0)
    a.disc(x, y + 24, 5, 9, 0.12, 0)
    low = p[p[:, 1] > np.percentile(p[:, 1], 55)]
    for q in np.linspace(low[:, 0].min() + 8, low[:, 0].max() - 8, 4):
        base = np.interp(q, *low[np.argsort(low[:, 0])].T)
        a.line([(q, base), (q, base + 14)], 2.5, 0.85)
        a.body([(q - 4, base + 14), (q, base + 10), (q + 4, base + 14), (q + 6, base + 28), (q - 6, base + 28)], 0.9, count=20, rim=1)


def hair(a, points, spread, count, length, tone=0.12, rng=None):
    """Short strokes across a mane or a tail."""
    p = curve(points, count)
    for i, (x, y) in enumerate(p):
        a.line([(x, y), (x + spread[0] * length, y + spread[1] * length)], 2, tone)


def plume(a, base, tip, bend, width):
    b, t = np.array(base, float), np.array(tip, float)
    m = (b + t) / 2 + np.array(bend)
    a.bar([b, m, t], [width * 0.25, width, width * 0.95, width * 0.3], 0.88, 26, 0)
    path = curve([b, m, t], 14)
    a.line(path, 2.5, 0.15)
    d = np.gradient(path, axis=0)
    for q, v in list(zip(path, d))[2:]:
        n = np.array([-v[1], v[0]]) / np.linalg.norm(v)
        for s in (-1, 1):
            a.line([q, q + n * s * width * 0.45 + v * 0.6], 1.6, 0.25)


def procession(a, flip):
    """Asia, Africa, Europe and America, with their animals, round the ship."""
    first = lambda: a.view(130, 850, 1900 / 620, flip)
    second = lambda: a.view(720, 850, 1900 / 560, flip)
    rng = np.random.default_rng(4)
    first()
    for i in range(1100):  # the grass
        x, y = rng.uniform(40, 3480), 518 + rng.normal(0, 13)
        a.lay([[(x, y), (x + 12, y - 6), (x + 21, y - 2), (x + 12, y + 3)]], rng.uniform(0.35, 0.75), rim=0.4)

    # The camel with its load.
    for p, w in (([(150, 360), (135, 420), (165, 470), (178, 512), (192, 518)], [44, 26, 15, 12, 14]), ([(300, 350), (268, 430), (262, 500), (275, 510)], [40, 24, 13, 14])):
        a.limb(p, w, 0.62)
    for p, w in (([(125, 340), (118, 395), (92, 440), (80, 492), (92, 502)], [48, 30, 16, 12, 14]), ([(330, 340), (340, 420), (348, 490), (375, 517)], [46, 28, 15, 15])):
        a.limb(p, w)
    a.body([(98, 305), (118, 258), (165, 234), (285, 236), (318, 262), (352, 238), (372, 200), (372, 168), (386, 146), (420, 142), (452, 160), (466, 180), (452, 198), (424, 200), (410, 232), (392, 285), (366, 338), (335, 378), (240, 388), (160, 384), (112, 362)],
           dark=[(230, 345, 90, 30, 0.7), (345, 300, 20, 40, 0.4), (130, 330, 20, 30, 0.3)])
    a.line([(168, 238), (184, 300), (172, 382)], 5, 0.12)
    a.line([(282, 240), (296, 310), (288, 382)], 5, 0.12)
    a.disc(424, 158, 3.5, tone=0.05, rim=0)
    a.leaf(388, 148, 20, 200, 0.5, lobes=2)
    a.line([(440, 196), (430, 250), (428, 300)], 2.5, 0.8)
    for x0, y0, x1, y1 in ((160, 152, 288, 234), (172, 98, 270, 150)):
        a.lay([[(x0, y0), (x1, y0), (x1 + 3, y1), (x0 - 3, y1)]], 0.9, rim=2)
        for x in np.linspace(x0 + 14, x1 - 14, 5):
            for y in np.arange(y0 + 12, y1 - 4, 17):
                a.disc(x, y, 5, 6, 0.12, 0)
        a.line([(x0, y0 + 4), (x1, y0 + 4)], 3, 0.1)
    for m in (-1, 1):
        a.limb([(222 - m * 26, 40), (222, 66), (222 + m * 26, 92)], 8)
    a.disc(222, 58, 9, 12)
    for x in np.linspace(190, 300, 5):
        a.line([(x, 388), (x, 418)], 2.5, 0.8)
        a.disc(x, 424, 5, 9, 0.88)

    # A horse with a rider in a crown of feathers.
    a.limb([(500, 380), (490, 430), (492, 455), (478, 482)], [34, 20, 12, 12], 0.62)
    a.limb([(588, 360), (590, 430), (590, 480), (602, 500)], [38, 22, 12, 14])
    a.limb([(630, 340), (678, 366), (690, 398), (668, 440), (656, 468)], [42, 26, 16, 12, 13])
    a.body([(388, 318), (405, 282), (460, 268), (550, 276), (582, 232), (612, 196), (654, 184), (690, 194), (706, 228), (704, 276), (694, 306), (674, 300), (664, 262), (648, 286), (644, 336), (606, 372), (540, 400), (440, 400), (398, 372)],
           dark=[(520, 300, 100, 22, 0.55), (610, 330, 30, 30, 0.3)])
    hair(a, [(586, 240), (612, 206), (650, 190)], (0.5, 0.9), 16, 34)
    trapping(a, [(474, 332), (570, 326), (580, 392), (560, 396), (520, 410), (478, 402)], (524, 354))
    plume(a, (698, 196), (648, 58), (42, -20), 50)
    a.disc(686, 220, 3, tone=0.05, rim=0)
    a.leaf(668, 194, 24, -75, 0.4, lobes=1)
    a.line([(560, 286), (610, 300), (672, 292)], 5, 0.12)
    person(a, 516, 330, 172, 0.92, "crown", (26, 40), seated=True)
    a.leaf(500, 262, 100, 235, 0.45, lobes=6)
    person(a, 418, 526, 246, 0.95, arm=(18, 46))

    # Another horse, whose rider has a long cloak, and its groom.
    a.limb([(860, 380), (868, 430), (858, 462), (868, 490)], [36, 22, 13, 13], 0.62)
    a.limb([(1034, 380), (1056, 420), (1046, 456), (1022, 490)], [36, 22, 13, 13], 0.62)
    a.limb([(780, 350), (776, 420), (790, 470), (800, 514)], [52, 30, 15, 14])
    a.limb([(992, 360), (976, 430), (964, 480), (972, 520)], [50, 28, 15, 15])
    a.bar([(752, 278), (738, 350), (732, 420), (706, 484)], [22, 44, 48, 10], 0.8, rim=0)
    hair(a, [(752, 290), (736, 360), (724, 440)], (-0.1, 1), 14, 38, 0.2)
    a.body([(744, 300), (770, 256), (820, 244), (900, 256), (980, 244), (1010, 206), (1056, 176), (1106, 172), (1138, 196), (1148, 240), (1146, 290), (1122, 292), (1108, 250), (1082, 262), (1066, 306), (1040, 360), (990, 396), (900, 402), (800, 396), (756, 360)],
           dark=[(1015, 320, 26, 55, 0.6), (770, 330, 20, 40, 0.3)])
    hair(a, [(1000, 222), (1040, 188), (1090, 178)], (0.35, 0.9), 18, 42)
    trapping(a, [(766, 262), (860, 256), (988, 262), (974, 392), (960, 416), (930, 402), (905, 424), (872, 408), (850, 392), (752, 398)], (806, 300))
    a.disc(916, 322, 46, 34, 0.12, 0)
    a.disc(916, 322, 38, 27, 0.92, 0)
    trapping(a, [(884, 308), (948, 308), (944, 336), (888, 336)], (916, 312))
    a.disc(1118, 212, 3, tone=0.05, rim=0)
    a.leaf(1122, 182, 26, -70, 0.4, lobes=1)
    cloak = [(766, 240), (820, 150), (868, 70), (900, 58), (924, 96), (916, 170), (880, 206)]
    a.body(cloak, 0.8)
    for i in range(9):
        a.line([(780 + i * 16, 232 - i * 5), (838 + i * 9, 140 - i * 4), (872 + i * 5, 76)], 2.2, 0.2)
    person(a, 940, 312, 196, 0.9, None, (34, 52), seated=True)
    a.limb([(975, 190), (1040, 250), (1100, 350)], [12, 11, 14], 0.85)
    person(a, 1092, 508, 250, 0.95, arm=(8, 70))

    # Furled banners at the stern.
    for i in range(4):
        x = 1200 + i * 17
        a.body([(x - 8, 46 - i * 3), (x + 10, 42 - i * 3), (x + 32 + i * 8, 200), (x + 44 + i * 10, 330 + i * 10), (x + 26 + i * 6, 436 - (3 - i) * 26), (x - 22 + i * 8, 372), (x - 14, 200)], 0.84)
        for j in range(4):
            a.line([(x + j * 4 - 4, 70), (x + 4 + j * 9, 220), (x - 6 + j * 12 + i * 8, 370)], 2.2, 0.2)
        a.limb([(x, 48), (x - 6, 26)], 6)
        a.disc(x - 7, 24, 7)

    # The ship on its stand. It crosses from one part of the photograph to the next.
    end = lambda pts: [((x / (1900 / 560) + 590) * (1900 / 620), y * 560 / 620) for x, y in pts]
    a.lay([[(1340, 460), (2004, 460), (2004, 530), (1340, 530)]], 0.9, rim=2)
    for i in range(9):
        x = 1384 + i * 72
        a.bar(spiral(x, 494, 19, 1.2, 180, count=22), [7, 6, 4], 0.1, rim=0, smooth=False)
        a.bar([(x + 14, 508), (x + 36, 478), (x + 56, 492)], [6, 7, 4], 0.1, rim=0)
    hull = [(1308, 330), (1322, 286), (1356, 276), (1372, 300), (1362, 336), (1392, 376), (1500, 384), (1700, 386), (1880, 384)] + end([(150, 372), (190, 330), (206, 290), (250, 280), (272, 330), (262, 400), (212, 470), (110, 512)]) + [(1800, 462), (1560, 464), (1420, 456), (1346, 420), (1316, 376)]
    a.lay([np.concatenate([curve(hull, 160, closed=True)])], 0.92, [(1700, 440, 260, 14, 0.3)], 2.5)
    for dy, w in ((22, 5), (40, 3), (58, 4)):
        a.line([(1350, 370 + dy * 0.6), (1440, 388 + dy), (1700, 390 + dy), (1880, 386 + dy)] + end([(150, 360 + dy), (215, 320 + dy)]), w, 0.12)
    for i in range(18):
        a.disc(1430 + i * 27, 401, 8, 5, 0.12, 0)
    a.scroll(1344, 312, 26, 1.3, 200, 10, 0.12)
    # Europe on her rock, Britannia with her trident, and the crew.
    a.body([(1380, 378), (1392, 280), (1440, 236), (1496, 236), (1540, 290), (1560, 376)], 0.8)
    for i in range(16):
        a.leaf(1400 + (i % 4) * 36, 262 + (i // 4) * 30, 30, 200 + (i * 47) % 120, 0.5, 0.92, 2)
    for x, y in ((1336, 200), (1350, 236)):
        a.disc(x, y, 20, 24)
        a.scroll(x, y, 14, 1.2, 0, 5, 0.12)
    a.disc(1332, 152, 14, 18)
    a.disc(1332, 152, 7, 10, 0.05, 0)
    person(a, 1396, 292, 156, 0.95, "crown", (30, 82), seated=True)
    a.limb([(1428, 136), (1434, 116)], 7)
    a.disc(1656, 346, 44, 44, 0.9)
    a.disc(1656, 346, 30, 30, 0.2, 0)
    for q in np.radians(range(0, 180, 45)):
        a.line([(1656 - 34 * np.cos(q), 346 - 34 * np.sin(q)), (1656 + 34 * np.cos(q), 346 + 34 * np.sin(q))], 6, 0.9)
    person(a, 1664, 372, 180, 0.95, "crown", (28, 78), seated=True)
    a.body([(1640, 300), (1690, 296), (1714, 372), (1650, 376)], 0.92, [(1670, 350, 14, 20, 0.4)])
    a.line([(1640, 330), (1622, 200)], 5, 0.9)
    for u in (-13, 0, 13):
        a.line([(1621, 208), (1619 + u, 190), (1617 + u, 170)], 4, 0.9)
    for x in (1808, 1846, 1884, 1922, 1974, 2014):
        person(a, x, 414, 106, 0.95, "round", (22, 44), seated=True)
        a.limb([(x - 18, 408), (x - 26, 440), (x - 18, 478), (x - 32, 484)], [15, 13, 10, 9], 0.92)
    second()
    # The lion at the prow, and the flag.
    a.body([(152, 372), (156, 280), (176, 236), (212, 236), (232, 290), (214, 350), (190, 378)], 0.9, [(190, 320, 16, 40, 0.4)])
    hair(a, [(164, 270), (166, 320), (172, 366)], (0.9, 0.3), 12, 24, 0.15)
    a.lay([[(166, 236), (162, 196), (178, 212), (190, 188), (202, 212), (218, 196), (214, 236)]], 0.92)
    a.disc(240, 316, 26, 46, 0.92)
    a.scroll(240, 316, 18, 1.5, 90, 6, 0.12)
    a.line([(176, 44), (178, 230)], 9, 0.92)
    a.disc(172, 40, 9)
    flag = np.array([(166, 58), (110, 62), (60, 92), (36, 160), (18, 256), (62, 232), (92, 290), (128, 240), (164, 204)])
    a.lay([curve(flag, 60, closed=True)], 0.9)
    for p in ([(38, 176), (100, 132), (166, 128)], [(100, 64), (92, 150), (92, 280)]):
        a.line(p, 26, 0.12)
        a.line(p, 14, 0.94)
    for p in ([(160, 66), (100, 140), (30, 236)], [(64, 96), (110, 150), (160, 196)]):
        a.line(p, 5, 0.12)

    # A horse with bales, led by a man in a top hat.
    a.limb([(604, 420), (588, 474), (552, 512), (546, 560)], [40, 24, 13, 14], 0.62)
    a.limb([(404, 410), (420, 470), (440, 520), (430, 582)], [36, 22, 13, 13], 0.62)
    a.limb([(420, 400), (444, 480), (440, 540), (438, 584)], [44, 26, 14, 17])
    a.limb([(658, 390), (690, 460), (704, 520), (704, 584)], [54, 28, 15, 18])
    a.bar([(698, 290), (722, 340), (728, 430), (746, 526)], [16, 30, 40, 10], 0.75, rim=0)
    hair(a, [(712, 310), (722, 390), (734, 470)], (0.15, 1), 14, 36, 0.2)
    a.body([(300, 232), (316, 200), (352, 188), (396, 206), (440, 250), (490, 278), (620, 268), (684, 288), (712, 350), (700, 410), (650, 436), (540, 446), (440, 440), (392, 420), (372, 360), (350, 296), (334, 280), (326, 316), (304, 312), (298, 270)],
           dark=[(645, 340, 42, 48, 0.65), (410, 330, 24, 50, 0.35)])
    hair(a, [(346, 194), (398, 212), (452, 262)], (-0.35, 0.95), 20, 38)
    a.disc(318, 232, 3, tone=0.05, rim=0)
    a.leaf(338, 196, 26, -110, 0.4, lobes=1)
    a.line([(370, 312), (430, 312), (476, 284)], 5, 0.12)
    trapping(a, [(482, 276), (616, 272), (610, 430), (590, 452), (560, 434), (530, 450), (500, 430), (456, 438), (470, 350)], (534, 380))
    for m in range(9):
        q = np.pi * m / 8
        a.disc(548 - 54 * np.cos(q), 296 + 40 * np.sin(q), 11, tone=0.8, rim=2)
    for y0, y1 in ((150, 206), (210, 264)):
        a.body([(492, y0 + 8), (500, y0), (620, y0), (628, y0 + 8), (628, y1 - 6), (620, y1), (500, y1), (492, y1 - 6)], 0.92, [(520, y1, 60, 16, 0.35)], 100)
    a.line([(560, 150), (560, 264)], 5, 0.12)
    plume(a, (320, 188), (404, 68), (-28, -16), 40)
    person(a, 326, 590, 258, 0.95, "top", (30, 60))
    a.line([(262, 440), (274, 578)], 3.5, 0.85)

    # The elephant with its tower of fruit.
    a.limb([(960, 420), (952, 500), (944, 566)], [54, 50, 48], 0.6)
    a.limb([(1090, 420), (1106, 500), (1112, 570)], [60, 50, 46], 0.6)
    a.body([(800, 270), (826, 220), (876, 208), (940, 196), (1080, 176), (1160, 214), (1204, 290), (1210, 380), (1190, 450), (1100, 462), (980, 440), (900, 446), (860, 400), (820, 372), (796, 330)],
           dark=[(1130, 350, 46, 60, 0.65), (900, 400, 30, 40, 0.3)])
    a.limb([(904, 420), (902, 500), (908, 576)], [66, 58, 56], 0.93)
    a.limb([(1140, 420), (1136, 510), (1136, 584)], [84, 66, 62], 0.93)
    for x in (908, 1136):
        for u in (-18, -6, 6, 18):
            a.disc(x + u, 594, 5, 4, 0.15, 0)
    a.limb([(824, 300), (806, 390), (814, 450), (844, 478), (870, 458), (866, 436)], [66, 46, 34, 26, 20, 14], 0.92)
    for i in range(9):
        a.line([(792 + i * 1.2, 366 + i * 12), (826, 370 + i * 11)], 2, 0.3)
    a.body([(836, 232), (870, 222), (886, 262), (884, 330), (862, 372), (842, 340), (834, 284)], 0.9, [(862, 300, 14, 50, 0.5)])
    a.disc(816, 318, 4, tone=0.05, rim=0)
    for y in (372, 388):
        a.limb([(838, y), (800, y + 8), (752, y + 2)], [13, 10, 4], 0.98)
    trapping(a, [(930, 158), (1060, 158), (1062, 440), (930, 432)], (996, 268))
    for i in range(6):
        for j in range(8):
            a.disc(940 + j * 16, 372 + i * 11, 3.4, tone=0.12, rim=0)
    a.lay([curve([(1062, 160), (1130, 176), (1180, 240), (1206, 290), (1130, 236), (1080, 256), (1064, 300)], 40, closed=True)], 0.92, rim=2)
    for i in range(6):
        a.disc(1086 + i * 21, 262 + abs(i - 2.5) * 3, 7, 13, 0.92)
    rng = np.random.default_rng(6)
    for i in range(24):
        x = rng.uniform(984, 1128)
        a.disc(x, 150 - rng.uniform(0, 1) * (90 - abs(x - 1040) * 0.7), 15, 14, 0.85, dark=[(x + 5, 150, 9, 60, 0.3)])
    for x, y, q in ((984, 90, 220), (1036, 66, 262), (1086, 80, 280), (1124, 110, 330), (1008, 74, 240)):
        a.leaf(x, y, 40, q, 0.5, 0.9, 2)
    person(a, 922, 250, 196, 0.92, "round", (-34, 72), seated=True)
    a.limb([(846, 116), (828, 60)], 6)
    a.disc(826, 50, 11, 16)
    a.body([(878, 316), (922, 316), (932, 430), (868, 430)], 0.75)
    for i in range(6):
        a.line([(884 + i * 7, 322), (874 + i * 10, 426)], 2.5, 0.15)
    person(a, 1230, 590, 272, 0.92, None, (20, 60))

    # Reindeer with a cloth and fruit.
    a.limb([(1420, 420), (1390, 470), (1392, 530), (1374, 584)], [34, 18, 11, 12], 0.62)
    a.limb([(1610, 420), (1640, 470), (1600, 530), (1560, 566)], [38, 20, 11, 12], 0.62)
    a.limb([(1390, 400), (1340, 460), (1336, 510), (1366, 574)], [40, 20, 11, 12])
    a.limb([(1640, 390), (1656, 450), (1652, 510), (1624, 572)], [46, 22, 12, 13])
    a.limb([(1568, 420), (1580, 480), (1530, 520), (1510, 566)], [34, 18, 11, 12])
    for dx, dy, tone in ((104, -30, 0.7), (0, 0, 0.93)):
        for sx in (0, 44):
            path = [(1318 + dx + sx * 0.4, 204 + dy), (1346 + dx + sx * 0.7, 160 + dy), (1348 + dx + sx, 110 + dy), (1362 + dx + sx * 0.8, 74 + dy)]
            a.bar(path, [9, 7, 5, 3], tone, rim=0)
            for (x, y), (u, v) in (((1346 + dx + sx * 0.7, 160 + dy), (20, -26)), ((1348 + dx + sx * 0.9, 128 + dy), (-22, -26)), ((1350 + dx + sx, 106 + dy), (20, -22))):
                a.bar([(x, y), (x + u * 0.7, y + v * 0.4), (x + u, y + v)], [5, 4, 2], tone, rim=0, count=8)
        a.body([(1250 + dx, 246 + dy), (1262 + dx, 226 + dy), (1296 + dx, 206 + dy), (1332 + dx, 204 + dy), (1344 + dx, 226 + dy), (1338 + dx, 270 + dy), (1356 + dx * 0.9, 310), (1420, 316), (1430, 390), (1360, 390), (1312 + dx * 0.6, 330), (1296 + dx, 280 + dy), (1282 + dx, 254 + dy), (1262 + dx, 260 + dy)], tone,
               [(1330 + dx * 0.6, 330, 20, 30, 0.35)])
        a.disc(1300 + dx, 224 + dy, 3, tone=0.05, rim=0)
        a.leaf(1332 + dx, 208 + dy, 22, -30, 0.5, tone, 1)
    a.body([(1390, 320), (1460, 280), (1560, 264), (1630, 258), (1668, 290), (1674, 350), (1656, 410), (1600, 440), (1500, 444), (1420, 436), (1376, 390)], 0.93, [(1580, 350, 40, 44, 0.6)])
    trapping(a, [(1408, 286), (1534, 286), (1526, 476), (1500, 520), (1466, 538), (1430, 520), (1404, 470)], (1468, 400))
    for i in range(15):
        a.disc(1412 + i * 8, 500 + 30 * np.sin(np.pi * i / 14), 5, tone=0.8, rim=1)
    a.disc(1504, 252, 58, 32, 0.9)
    for u in (-36, -18, 0, 18, 36):
        a.line([(1504 + u * 0.4, 222), (1504 + u, 252), (1504 + u * 0.5, 282)], 3, 0.15)
    for q, x in ((250, 1490), (290, 1516), (330, 1536), (215, 1474)):
        a.leaf(x, 226, 50, q, 0.6, 0.92, 2)


def tree(a, x, y, h, w, rng, lean=1):
    a.limb([(x, y), (x + 4 * lean, y - h * 0.3), (x - 4 * lean, y - h * 0.6), (x + 2, y - h * 0.86)], [30, 20, 14, 5], 0.8)
    for q in range(5):
        a.limb([(x, y - h * (0.25 + q * 0.12)), (x + (-1) ** q * w * 0.25, y - h * (0.36 + q * 0.12))], [10, 4], 0.75)
    for cx, cy, rx, ry in ((0, 0.86, 0.3, 0.13), (-0.16, 0.62, 0.36, 0.13), (0.16, 0.6, 0.34, 0.12), (-0.24, 0.32, 0.26, 0.12), (0.26, 0.3, 0.24, 0.11)):
        for i in range(70):
            q, s = rng.random() * 2 * np.pi, rng.random() ** 0.5
            px, py = x + w * (cx + rx * s * np.cos(q)), y - h * (cy + ry * s * np.sin(q))
            r = rng.uniform(9, 15)
            o = np.linspace(0, 2 * np.pi, 13)
            a.lay([np.stack([px + r * (1 + 0.25 * np.cos(5 * o + i)) * np.cos(o), py + r * 0.8 * (1 + 0.25 * np.cos(5 * o + i)) * np.sin(o)], 1)], rng.uniform(0.62, 0.95), [(px + r * 0.4, py + r * 0.5, r * 0.7, r * 0.6, 0.45)], 1)


def building(a):
    """The Crystal Palace seen from its corner, between two trees, under a sky of small clouds."""
    a.view(320, 410, 2.5)
    rng = np.random.default_rng(1851)
    for i in range(135):
        x, y = rng.uniform(210, 1760), rng.uniform(70, 345)
        if y > 230 + (x - 210) * 0.085 or y < 70 + max(0, 230 - x) * 0.7:
            continue
        n, d = rng.integers(4, 9), np.radians(-38 + 14 * (x / 1760))
        for j in range(n):
            t = (j - n / 2) * 9
            px, py = x + t * np.cos(d) - rng.normal(0, 2.5), y + t * np.sin(d) + rng.normal(0, 3)
            a.disc(px, py, rng.uniform(8, 12) * (1 - abs(j - n / 2) / n * 0.7), rng.uniform(3, 5), rng.uniform(0.55, 0.9), 0.5)
    for i in range(3600):  # the lawn
        x, y = rng.uniform(60, 1810), rng.uniform(742, 832)
        edge = 742 + 60 * np.exp(-((x - 480) / 260) ** 2)
        path = abs(y - (815 - (x - 1150) * 0.12)) < 9 and x > 1100
        if y < edge - 30 or path:
            continue
        a.lay([[(x - 9, y + 2), (x + 3, y - 3), (x + 15, y), (x + 4, y + 2)]], rng.uniform(0.35, 0.95) * (1.05 - 0.35 * abs(x - 950) / 900), rim=0.4)

    def wall(p0, p1, q1, q0, bays, tone, arches=True):
        """One glazed front: p along the top, q along the foot."""
        p0, p1, q0, q1 = (np.array(v, float) for v in (p0, p1, q0, q1))
        a.lay([[p0, p1, q1, q0]], 0.2, rim=0)
        for i in range(bays):
            s, e = (i + 0.12) / bays, (i + 0.88) / bays
            shade = tone * (0.8 + 0.35 * np.sin(i * 0.37) ** 8 + 0.12 * rng.random())
            top = 0.16 if arches else 0.08
            mix = lambda u, v: (p0 + (p1 - p0) * u) * (1 - v) + (q0 + (q1 - q0) * u) * v
            a.lay([[mix(s, top), mix((s + e) / 2, top - 0.06), mix(e, top), mix(e, 0.93), mix(s, 0.93)]], min(shade, 0.98), rim=0)
        for v, w in ((0.0, 5), (0.97, 5)):
            a.line([p0 + (q0 - p0) * v, p1 + (q1 - p1) * v], w, 0.75, smooth=False)
        n = max(6, bays // 2)
        for i in range(n):  # the cresting along the roof
            x, y = p0 + (p1 - p0) * (i + 0.5) / n
            a.line([(x, y), (x, y - 6)], 2, 0.7, smooth=False)

    # The arched transept behind, then three storeys on each side of the corner.
    for i in range(46):
        x = 1062 + i * 7
        a.line([(x, 520), (x + 1, 500 - i * 0.4), (x + 6, 478 - i * 0.7), (x + 22, 470 - i * 0.62)], 3, 0.68 if i % 2 else 0.4)
    o = np.linspace(np.pi, 2 * np.pi, 30)
    a.lay([np.concatenate([np.stack([1386 + 40 * np.cos(o), 500 + 56 * np.sin(o)], 1), [(1430, 700), (1346, 700)]])], 0.72, rim=2)
    for q in np.radians(range(190, 360, 17)):
        a.line([(1386, 500), (1386 + 36 * np.cos(q), 500 + 50 * np.sin(q))], 2.5, 0.12, smooth=False)
    wall((338, 384), (482, 368), (482, 488), (338, 494), 11, 0.62)
    wall((482, 368), (1200, 500), (1200, 560), (482, 488), 74, 0.62)
    wall((250, 494), (570, 488), (570, 600), (250, 602), 21, 0.72)
    wall((570, 488), (1346, 580), (1346, 638), (570, 600), 78, 0.62)
    wall((186, 604), (690, 604), (690, 742), (186, 742), 38, 0.8)
    wall((690, 604), (1346, 640), (1346, 738), (690, 742), 60, 0.62)
    wall((1430, 548), (1626, 572), (1626, 610), (1430, 602), 28, 0.62)
    wall((1430, 604), (1700, 612), (1700, 652), (1430, 648), 34, 0.6)
    wall((1430, 650), (1724, 656), (1724, 712), (1430, 720), 36, 0.6)
    for i in range(34):  # flags
        x = 340 + i * 21
        y = 384 - (x - 338) * 0.11 if x < 482 else 368 + (x - 482) * 0.184
        a.line([(x, y - 4), (x, y - 26)], 2, 0.8, smooth=False)
        a.lay([[(x, y - 26), (x - 11, y - 23), (x, y - 18)]], 0.85, rim=0)
    a.line([(1392, 444), (1392, 374)], 3, 0.85)
    a.lay([[(1392, 376), (1366, 392), (1366, 424), (1392, 412)]], 0.9)
    a.line([(1366, 408), (1392, 394)], 4, 0.12)
    a.line([(1379, 384), (1379, 418)], 4, 0.12)
    for y0, y1 in ((512, 560), (572, 636), (648, 736)):  # the entrance front
        for u in np.linspace(-32, 32, 9):
            a.line([(1386 + u, y0), (1386 + u, y1)], 3, 0.15, smooth=False)
    tree(a, 158, 770, 510, 200, rng)
    tree(a, 1748, 770, 520, 230, rng, -1)


def medallion(a, x, y):
    for r, tone in ((104, 0.92), (88, 0.12), (82, 0.92), (76, 0.14)):
        a.disc(x, y, r, tone=tone, rim=0)
    for i in range(16):
        q = np.radians(i * 22.5)
        if i % 2 == 0:
            n = np.array([-np.sin(q), np.cos(q)])
            e = np.array([np.cos(q), np.sin(q)])
            c = np.array([x, y])
            a.lay([[c + e * 72, c + e * 26 + n * 13, c + e * 26 - n * 13]], 0.95, rim=1)
            a.line([c + e * 28, c + e * 66], 2, 0.2, smooth=False)
        else:
            for u in (-9, 9, 0):
                a.disc(x + 58 * np.cos(q + u / 70) + (8 * np.cos(q) if u == 0 else 0), y + 58 * np.sin(q + u / 70) + (8 * np.sin(q) if u == 0 else 0), 6, tone=0.85, rim=0)
    a.disc(x, y, 24, tone=0.92)
    a.disc(x, y, 17, tone=0.12, rim=0)
    for q in (0, 90, 180, 270):
        a.disc(x + 7 * np.cos(np.radians(q + 45)), y + 7 * np.sin(np.radians(q + 45)), 6, tone=0.92, rim=0)
    for m in (-1, 1):
        for n in (-1, 1):
            a.bar([(x + m * 108, y), (x + m * 122, y + n * 70), (x + m * 150, y + n * 142), (x + m * 188, y + n * 148)], [16, 20, 20, 14], 0.92, rim=0)
            a.scroll(x + m * 178, y + n * 116, 38, m * n * 1.4, 90 * n, 16)
            a.leaf(x + m * 128, y + n * 92, 74, 90 * n + m * n * 24, 0.5)
            a.leaf(x + m * 166, y + n * 150, 62, 90 - m * 90 + m * n * 30, 0.5)
            a.leaf(x + m * 96, y + n * 50, 50, 90 * n - m * n * 60, 0.45)
            a.scroll(x + m * 34, y + n * 132, 30, -m * n * 1.4, 90 - 90 * m, 14)
        a.leaf(x + m * 120, y, 100, 90 - 90 * m, 0.72, lobes=3)
        for n in (-1, 1):
            a.leaf(x + m * 150, y, 44, 90 - 90 * m + n * 75, 0.7, lobes=2)


def acanthus_pair(a, x, y):
    for m in (-1, 1):
        a.bar([(x + m * 8, y - 60), (x + m * 50, y - 130), (x + m * 130, y - 150), (x + m * 204, y - 96), (x + m * 218, y + 20), (x + m * 170, y + 106), (x + m * 90, y + 130), (x + m * 24, y + 86)], [10, 26, 34, 30, 20, 16, 14, 8], 0.92, 60, 0)
        for i, (u, v, q) in enumerate(((60, -128, 30), (92, -142, 45), (124, -142, 62), (156, -128, 82), (184, -102, 100))):
            a.leaf(x + m * u, y + v, 46, q if m > 0 else 180 - q, 0.45, 0.8, 3)
        a.bar([(x + m * 14, y + 20), (x + m * 26, y - 50), (x + m * 80, y - 84), (x + m * 150, y - 60), (x + m * 170, y)], [9, 12, 12, 9, 5], 0.92, 40, 0)
        for q, length in ((-78, 100), (-48, 104), (-18, 108), (12, 112), (42, 112), (72, 104), (104, 84), (138, 70), (-110, 74)):
            a.leaf(x + m * 98, y + 14, length * 0.86, q if m > 0 else 180 - q, 0.44, 0.9, 5)
        a.leaf(x + m * 26, y + 74, 100, 84 if m > 0 else 96, 0.46, 0.92, 5)
        a.leaf(x + m * 180, y + 70, 66, 70 if m > 0 else 110, 0.6, 0.9, 3)
    a.disc(x, y - 66, 24, 32, 0.92)
    for q in (-130, -110, -90, -70, -50):
        a.leaf(x, y - 92, 44, q, 0.4, 0.9, 2)
    a.lay([[(x - 26, y + 14), (x + 26, y + 14), (x + 20, y + 28), (x - 20, y + 28)]], 0.9)


def arms(a, x, y):
    """The royal arms of the United Kingdom: a crowned lion and a chained unicorn hold the shield."""
    for m in (-1, 1):
        beast = 0.92
        a.limb([(x + m * 160, y + 120), (x + m * 192, y + 170), (x + m * 170, y + 220), (x + m * 196, y + 268)], [54, 30, 18, 22], beast)
        a.limb([(x + m * 126, y + 130), (x + m * 88, y + 166), (x + m * 106, y + 216), (x + m * 82, y + 250)], [44, 26, 16, 20], 0.7)
        a.body([(x + m * 60, y - 10), (x + m * 110, y - 60), (x + m * 160, y - 20), (x + m * 178, y + 60), (x + m * 190, y + 130), (x + m * 150, y + 160), (x + m * 116, y + 120), (x + m * 90, y + 50)], beast, [(x + m * 125, y + 60, 24, 60, 0.45)])
        a.limb([(x + m * 104, y - 10), (x + m * 66, y - 30), (x + m * 40, y - 22)], [34, 22, 16], beast)
        a.limb([(x + m * 112, y + 40), (x + m * 80, y + 34), (x + m * 56, y + 50)], [30, 20, 16], beast)
        a.bar([(x + m * 180, y + 120), (x + m * 224, y + 90), (x + m * 204, y + 20), (x + m * 220, y - 20), (x + m * 194, y - 16)], [9, 8, 7, 8, 12], beast, rim=0)
    # The lion's mane and face.
    a.disc(x - 128, y - 84, 62, 72, 0.88)
    for q in np.radians(range(0, 360, 12)):
        a.line([(x - 128 + 34 * np.cos(q), y - 84 + 40 * np.sin(q)), (x - 128 + 56 * np.cos(q + 0.15), y - 84 + 66 * np.sin(q + 0.15))], 4, 0.18)
    a.disc(x - 126, y - 82, 33, 40, 0.95)
    for u in (-14, 14):
        a.disc(x - 126 + u, y - 92, 5, 4, 0.05, 0)
    a.line([(x - 126, y - 90), (x - 126, y - 70)], 6, 0.35)
    a.line([(x - 142, y - 58), (x - 126, y - 64), (x - 110, y - 58)], 5, 0.12)
    # The unicorn's head, mane and horn.
    a.body([(x + 80, y - 40), (x + 88, y - 84), (x + 92, y - 116), (x + 116, y - 144), (x + 150, y - 130), (x + 168, y - 80), (x + 164, y - 16), (x + 120, y - 10), (x + 116, y - 70), (x + 100, y - 64), (x + 84, y - 62)], 0.93, [(x + 140, y - 60, 16, 40, 0.3)])
    hair(a, [(x + 142, y - 134), (x + 166, y - 90), (x + 170, y - 30)], (-0.8, 0.5), 12, 26, 0.15)
    a.bar([(x + 114, y - 142), (x + 90, y - 176)], [9, 2], 0.95, rim=0, count=6)
    a.disc(x + 112, y - 108, 5, tone=0.05, rim=0)

    def crown(cx, cy, s):
        a.lay([[(cx - 34 * s, cy), (cx - 40 * s, cy - 34 * s), (cx - 20 * s, cy - 20 * s), (cx, cy - 44 * s), (cx + 20 * s, cy - 20 * s), (cx + 40 * s, cy - 34 * s), (cx + 34 * s, cy)]], 0.93, rim=2)
        a.line([(cx - 34 * s, cy - 6 * s), (cx + 34 * s, cy - 6 * s)], 5 * s, 0.15)
        a.disc(cx, cy - 52 * s, 8 * s)

    crown(x - 128, y - 146, 0.85)
    crown(x, y - 74, 1.05)
    # The shield: three lions, one lion, the harp, and three lions again.
    a.body([(x - 58, y - 64), (x, y - 72), (x + 58, y - 64), (x + 62, y + 20), (x + 40, y + 88), (x, y + 116), (x - 40, y + 88), (x - 62, y + 20)], 0.92, rim=3)
    a.line([(x, y - 66), (x, y + 108)], 5, 0.1)
    a.line([(x - 58, y + 16), (x + 58, y + 16)], 5, 0.1)
    for ox, oy in ((-30, -46), (-30, -24), (-30, -2), (28, 36), (26, 56), (22, 76)):
        a.bar([(x + ox - 16, y + oy + 4), (x + ox, y + oy), (x + ox + 14, y + oy - 4)], [5, 9, 6], 0.12, rim=0, count=10)
        for u in (-12, 0, 10):
            a.line([(x + ox + u, y + oy + 2), (x + ox + u + 3, y + oy + 11)], 3, 0.12, smooth=False)
    a.bar([(x + 22, y + 2), (x + 30, y - 20), (x + 34, y - 46)], [16, 14, 11], 0.12, rim=0)
    a.line([(x + 34, y - 26), (x + 48, y - 40)], 5, 0.12)
    a.bar([(x - 40, y + 84), (x - 46, y + 40), (x - 26, y + 32), (x - 14, y + 44)], [5, 7, 6, 4], 0.12, rim=0)
    for u in range(5):
        a.line([(x - 38 + u * 5, y + 42), (x - 36 + u * 4, y + 76 - u * 6)], 2, 0.12, smooth=False)
    # The ribbon with the motto, too small to read on the cloth.
    a.bar([(x - 206, y + 262), (x - 150, y + 236), (x - 90, y + 270), (x - 40, y + 226), (x, y + 250), (x + 40, y + 226), (x + 90, y + 270), (x + 150, y + 236), (x + 206, y + 262)], 32, 0.9, 80, 0)
    for u in np.linspace(-130, 130, 22):
        a.line([(x + u, y + 244 - 6 * np.cos(u / 22)), (x + u + 2, y + 256 - 6 * np.cos(u / 22))], 4, 0.15, smooth=False)


def picture():
    a = Loom()
    building(a)
    # The running border.
    a.view(0, 0, 1)
    for y, flip in ((1050, False), (0, True)):
        a.view(0, 0, 1, flip)
        rinceau(a, 172, 1048, 61, 17)
        for x, m in ((150, 1), (1236, -1)):  # the corners
            a.bar([(x - m * 14, 960), (x - m * 6, 1020), (x + m * 20, 1052)], [5, 9, 6], 0.92, rim=0)
            for v, q in ((1040, 20), (1020, -20), (994, 30), (970, -10)):
                a.leaf(x - m * 4, v, 30, q if m > 0 else 180 - q, 0.5)
            a.scroll(x + m * 12, 1030, 12, m * 1.3, 90, 5)
    a.view(0, 0, 1)
    for x in (136, 1246):
        rinceau(a, x, 168, 55, 15, down=True)
    for flip in (False, True):
        procession(a, flip)
    for left in (110, 1080):
        a.view(left, 300, 3.45)
        medallion(a, 345, 246)
        acanthus_pair(a, 345, 600)
        arms(a, 345, 950)
        acanthus_pair(a, 335, 1370)
        medallion(a, 330, 1712)
    return a.woven()


def coloured():
    red = picture()[..., None]
    rng = np.random.default_rng(3)
    h, w = red.shape[:2]
    slub = 1 + 0.05 * rng.standard_normal((1, w, 1)) + 0.04 * rng.standard_normal((h, 1, 1))
    wool, silk = np.array([16, 21, 62]), np.array([206, 52, 58])
    return Image.fromarray(np.uint8(np.clip((wool * (1 - red) + silk * red) * slub, 0, 255)))


if __name__ == "__main__":
    import sys

    coloured().save(sys.argv[1])
