"""Engraved and printed ornament, drawn flat. It becomes a colour picture and a relief picture."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from shapes import spiral


class Strip:
    """A band of ornament. Lengths are in the model's units, x from the middle and y from the foot."""

    def __init__(self, width, height, density):
        self.width, self.height, self.density = width, height, density
        self.size = round(width * density), round(height * density)
        self.raised = Image.new("L", [2 * s for s in self.size], 0)  # drawn at twice the size
        self.pen = ImageDraw.Draw(self.raised)
        self.place = None

    # Where a point of the model falls in the finished sheet.
    def u(self, x):
        x0, _, sheet = self.place
        return (x0 + (np.clip(np.asarray(x) / self.width, -0.4999, 0.4999) + 0.5) * self.size[0]) / sheet

    def v(self, share):
        _, y0, sheet = self.place
        return 1 - (y0 + (1 - np.clip(share, 0.002, 0.998)) * self.size[1]) / sheet

    def at(self, points):
        p = np.asarray(points, float)
        return [((x + self.width / 2) * self.density * 2, (self.height - y) * self.density * 2) for x, y in p[:, :2]]

    def line(self, points, width, gap=0.0, closed=False, tone=255, ends=True):
        """`gap` clears a margin first, so that one band seems to pass over another."""
        p = self.at(points)
        if closed:
            p = p + p[:2]
        for w, t in ((width + 2 * gap, 0), (width, tone)) if gap else ((width, tone),):
            w = w * self.density * 2
            if len(p) > 4 and not closed:  # a ribbon, which is smoother than many short lines
                q = np.array(p)
                along = np.gradient(q, axis=0)
                side = np.stack([-along[:, 1], along[:, 0]], 1) / (np.linalg.norm(along, axis=1, keepdims=True) + 1e-9) * w / 2
                for i in range(0, len(q) - 1, 12):
                    j = min(i + 13, len(q))
                    self.pen.polygon([tuple(v) for v in np.concatenate([(q + side)[i:j], (q - side)[i:j][::-1]])], fill=t)
            else:
                self.pen.line(p, fill=t, width=max(1, round(w)), joint="curve")
            if t and ends:
                for x, y in (p[0], p[-1]):
                    self.pen.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=t)

    def weave(self, bands, pieces, width, gap, groove=0.05):
        """Bands that pass over and under each other. Each has the same number of points, cut into `pieces`."""
        step = (len(bands[0]) - 1) // pieces
        for i in range(pieces):
            for band in bands if i % 2 else bands[::-1]:
                part = band[i * step : (i + 1) * step + 1]
                self.line(part, width, gap, ends=False)
                self.line(part, groove, tone=0)

    def fill(self, points, tone=255):
        self.pen.polygon(self.at(points), fill=tone)

    def dot(self, x, y, r, tone=255):
        a = np.linspace(0, 2 * np.pi, 32)
        self.fill(np.stack([x + r * np.cos(a), y + r * np.sin(a)], 1), tone)

    def ring(self, x, y, r, width, tone=255, gap=0.0):
        a = np.linspace(0, 2 * np.pi, 72)
        self.line(np.stack([x + r * np.cos(a), y + r * np.sin(a)], 1), width, gap, tone=tone)

    def scroll(self, x, y, r, turns, start, width, gap=0.0):
        self.line(spiral(x, y, r, turns, start), width, gap)
        a = np.radians(start) + turns * 2 * np.pi
        self.dot(x + r * 0.12 * np.cos(a), y + r * 0.12 * np.sin(a), width * 0.9)

    def leaf(self, x, y, length, angle, width=0.7, lobes=3, vein=True):
        """A lobed leaf from its stalk at x, y. The angle is in degrees from +x."""
        t = np.linspace(0, 1, 60)
        half = np.sin(np.pi * t**0.8) ** 0.8 * (0.72 + 0.28 * np.abs(np.sin(np.pi * lobes * t))) * width / 2
        c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
        place = lambda p: np.stack([x + length * (p[:, 0] * c - p[:, 1] * s), y + length * (p[:, 0] * s + p[:, 1] * c)], 1)
        self.fill(place(np.concatenate([np.stack([t, half], 1), np.stack([t, -half], 1)[::-1]])))
        if vein:
            self.line(place(np.array([[0.05, 0], [0.85, 0]])), length * 0.05, tone=0)
            for side in (-1, 1):
                for k in (0.3, 0.55):
                    self.line(place(np.array([[k, 0], [k + 0.2, side * width * 0.3]])), length * 0.035, tone=0)

    def relief(self, bevel):
        """Height from 0 to 1: each raised part is rounded over the width of the bevel."""
        up = np.asarray(self.raised.resize(self.size, Image.BOX), np.float32) / 255
        inside = ndimage.distance_transform_edt(np.asarray(self.raised) > 127)[::2, ::2] / 2
        d = np.clip(inside / (bevel * self.density), 0, 1)
        return np.clip(up, 0, 1) * 0.35 + 0.65 * np.sqrt(1 - (1 - d) ** 2)


def sheet(strips, size, bevel, depth, low, high, grain=0.04, seed=1851):
    """Packs the strips into one square sheet. Gives the colour and the relief (normal) pictures."""
    height = np.zeros((size, size), np.float32)
    x = y = row = 0
    for s in sorted(strips, key=lambda s: -s.size[1]):
        w, h = s.size
        if x + w > size:
            x, y, row = 0, y + row + 8, 0
        if w > size or y + h > size:
            raise ValueError(f"The sheet is full: {w} by {h} at {x}, {y}")
        r = s.relief(bevel)
        height[y : y + h, x : x + w] = r
        height[y + h : y + h + 4, x : x + w] = r[-1:]
        if y >= 4:
            height[y - 4 : y, x : x + w] = r[:1]
        s.place = x, y, size
        x, row = x + w + 8, max(row, h)
    rng = np.random.default_rng(seed)
    noise = ndimage.gaussian_filter(rng.standard_normal((size, size)).astype(np.float32), 1.2)
    noise /= noise.std()
    hollow = np.clip(height - ndimage.gaussian_filter(height, 6) + 0.5, 0, 1)
    tone = np.clip(height * 0.75 + (hollow - 0.5) * 0.6 + 0.1, 0, 1)[..., None]
    colour = (np.array(low) * (1 - tone) + np.array(high) * tone) * (1 + grain * noise[..., None])
    dy, dx = np.gradient(ndimage.gaussian_filter(height, 0.6) + noise * 0.004)
    normal = np.stack([-dx * depth, dy * depth, np.ones_like(dx)], 2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return Image.fromarray(np.uint8(np.clip(colour, 0, 1) * 255)), Image.fromarray(np.uint8((normal * 0.5 + 0.5) * 255))




class Painting(Strip):
    """A coloured picture on china or cloth. Gilding is kept apart, because it shines like metal."""

    def __init__(self, width, height, density, ground):
        super().__init__(width, height, density)
        big = [2 * s for s in self.size]
        self.colour = Image.new("RGB", big, ground)
        self.gilt = Image.new("L", big, 0)
        self.pens = ImageDraw.Draw(self.colour), ImageDraw.Draw(self.gilt)

    def area(self, points, colour, gilt=False):
        p = self.at(points)
        self.pens[0].polygon(p, fill=colour)
        self.pens[1].polygon(p, fill=255 if gilt else 0)

    def stroke(self, points, width, colour, gilt=False, taper=False):
        q = np.asarray(points, float)[:, :2]
        along = np.gradient(q, axis=0)
        side = np.stack([-along[:, 1], along[:, 0]], 1) / (np.linalg.norm(along, axis=1, keepdims=True) + 1e-9) * width / 2
        if taper:
            side = side * np.linspace(1, 0.1, len(q))[:, None]
        for i in range(0, len(q) - 1, 12):
            j = min(i + 13, len(q))
            self.area(np.concatenate([(q + side)[i:j], (q - side)[i:j][::-1]]), colour, gilt)

    def spot(self, x, y, r, colour, gilt=False, squash=1.0, turn=0.0):
        a = np.linspace(0, 2 * np.pi, 28)
        px, py = r * np.cos(a), r * squash * np.sin(a)
        c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
        self.area(np.stack([x + px * c - py * s, y + px * s + py * c], 1), colour, gilt)

    def petal(self, x, y, length, angle, width, colour, gilt=False):
        t = np.linspace(0, 1, 16)
        half = np.sin(np.pi * t**0.75) * width / 2
        c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
        p = np.concatenate([np.stack([t * length, half], 1), np.stack([t * length, -half], 1)[::-1]])
        self.area(np.stack([x + p[:, 0] * c - p[:, 1] * s, y + p[:, 0] * s + p[:, 1] * c], 1), colour, gilt)

    def rose(self, x, y, r, dark, mid, light, rng):
        self.spot(x, y, r, dark)
        for ring, count, tone in ((0.72, 7, mid), (0.45, 5, light), (0.2, 3, mid)):
            for i in range(count):
                q = 2 * np.pi * i / count + rng.random()
                self.spot(x + r * ring * np.cos(q), y + r * ring * np.sin(q), r * (0.42 if ring > 0.3 else 0.24), tone, squash=0.75, turn=np.degrees(q) + 90)
                self.stroke(np.stack([x + r * ring * 1.2 * np.cos(q + np.linspace(-0.4, 0.4, 6)), y + r * ring * 1.2 * np.sin(q + np.linspace(-0.4, 0.4, 6))], 1), r * 0.08, dark)
        self.spot(x, y, r * 0.16, dark)


def painted_sheet(pictures, size, rough=0.12, gilt_rough=0.28):
    """Packs paintings into one square sheet. Gives the colour, and the roughness (green) and metal (blue) picture."""
    colour, gilt = Image.new("RGB", (size, size), (255, 255, 255)), Image.new("L", (size, size), 0)
    x = y = row = 0
    for s in sorted(pictures, key=lambda s: -s.size[1]):
        w, h = s.size
        if x + w > size:
            x, y, row = 0, y + row + 6, 0
        if w > size or y + h > size:
            raise ValueError(f"The sheet is full: {w} by {h} at {x}, {y}")
        colour.paste(s.colour.resize(s.size, Image.BOX), (x, y))
        gilt.paste(s.gilt.resize(s.size, Image.BOX), (x, y))
        s.place = x, y, size
        x, row = x + w + 6, max(row, h)
    g = np.asarray(gilt, np.float32) / 255
    surface = np.stack([np.zeros_like(g), rough + (gilt_rough - rough) * g, g], 2)
    return colour, Image.fromarray(np.uint8(surface * 255))
