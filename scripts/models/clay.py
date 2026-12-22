"""Figures modelled like clay: soft lumps that blend into each other, then one skin round them all."""
import numpy as np
from skimage import measure

from shapes import Shape, curve


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def frame(forward, up=(0, 1, 0)):
    """Rows: to the figure's left, up, forward."""
    f = unit(forward)
    left = unit(np.cross(up, f))
    return np.array([left, np.cross(f, left), f])


class Clay:
    def __init__(self, low, high, cell):
        self.low, self.cell = np.asarray(low, float), cell
        self.axes = [np.arange(a, b, cell, dtype=np.float32) for a, b in zip(low, high)]
        self.field = np.full([len(a) for a in self.axes], 1e3, np.float32)

    def _place(self, low, high):
        cut = [slice(*np.clip([int((a - o) / self.cell), int((b - o) / self.cell) + 2], 0, len(x))) for a, b, o, x in zip(low, high, self.low, self.axes)]
        x, y, z = (a[c] for a, c in zip(self.axes, cut))
        return tuple(cut), x[:, None, None], y[None, :, None], z[None, None, :]

    def _blend(self, cut, d, k, take=False):
        old = self.field[cut]
        if take:  # cut away
            h = np.maximum(k - np.abs(old + d), 0) / k
            self.field[cut] = np.maximum(old, -d) + h * h * k / 4
        else:
            h = np.maximum(k - np.abs(old - d), 0) / k
            self.field[cut] = np.minimum(old, d) - h * h * k / 4

    def limb(self, a, b, ra, rb=None, k=0.05, take=False, folds=None):
        """A tapered bar. `folds` is (count, depth, twist, phase): ridges that run along it."""
        a, b, rb = np.asarray(a, float), np.asarray(b, float), ra if rb is None else rb
        reach = max(ra, rb) + k + 3 * self.cell + (folds[1] if folds else 0)
        cut, x, y, z = self._place(np.minimum(a, b) - reach, np.maximum(a, b) + reach)
        p = x - a[0], y - a[1], z - a[2]
        along = b - a
        t = np.clip((p[0] * along[0] + p[1] * along[1] + p[2] * along[2]) / max(along @ along, 1e-9), 0, 1)
        q = [p[i] - t * along[i] for i in range(3)]
        d = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) - (ra + (rb - ra) * t)
        if folds:
            count, depth, twist, phase = folds
            f = frame(along, (0, 1, 0) if abs(unit(along)[1]) < 0.9 else (1, 0, 0))
            angle = np.arctan2(*(sum(q[i] * f[j][i] for i in range(3)) for j in (0, 1)))
            wave = np.sin(angle * count + twist * t + phase + 0.9 * np.sin(angle * 2 + 3 * t))
            d = d - depth * (1 - np.abs(wave)) ** 1.0 * (0.35 + 0.65 * t) + depth * 0.4
        self._blend(cut, d.astype(np.float32), k, take)

    def blob(self, centre, radii, turn=None, k=0.05, take=False):
        """An egg with three radii, along the rows of `turn`."""
        c, r = np.asarray(centre, float), np.broadcast_to(np.asarray(radii, float), 3)
        turn = np.eye(3) if turn is None else np.asarray(turn)
        reach = r.max() + k + 3 * self.cell
        cut, x, y, z = self._place(c - reach, c + reach)
        p = x - c[0], y - c[1], z - c[2]
        q = [sum(p[i] * turn[j][i] for i in range(3)) for j in range(3)]
        n = np.sqrt(sum((q[j] / r[j]) ** 2 for j in range(3)))
        m = np.sqrt(sum((q[j] / r[j] ** 2) ** 2 for j in range(3))) + 1e-6
        self._blend(cut, (n * (n - 1) / m).astype(np.float32), k, take)

    def cord(self, points, radii, k=0.04, count=14, take=False, flat=None):
        """A bar along a smooth line. `flat` is (direction, share): squeezed that way, like a strip of cloth."""
        p = curve(points, count)
        r = np.interp(np.linspace(0, 1, count), np.linspace(0, 1, len(np.atleast_1d(radii))), np.atleast_1d(radii))
        reach = r.max() / (flat[1] if flat else 1) + k + 3 * self.cell
        cut, x, y, z = self._place(p.min(0) - reach, p.max(0) + reach)
        best = None
        for a, b, ra, rb in zip(p, p[1:], r, r[1:]):
            along = b - a
            q = x - a[0], y - a[1], z - a[2]
            t = np.clip((q[0] * along[0] + q[1] * along[1] + q[2] * along[2]) / max(along @ along, 1e-9), 0, 1)
            e = [q[i] - t * along[i] for i in range(3)]
            square = e[0] ** 2 + e[1] ** 2 + e[2] ** 2
            if flat:
                n = unit(flat[0])
                square = square * flat[1] ** 2 + (e[0] * n[0] + e[1] * n[1] + e[2] * n[2]) ** 2 * (1 - flat[1] ** 2)
            d = np.sqrt(square) - (ra + (rb - ra) * t)
            best = d if best is None else np.minimum(best, d)
        self._blend(cut, best.astype(np.float32), k, take)

    def cloth(self, centre, radii, y_low, folds, k=0.05):
        """Hanging cloth: a bell from `centre` down to `y_low`. `radii` are (top x, top z, foot x, foot z)."""
        c = np.asarray(centre, float)
        rx, rz = max(radii[0], radii[2]), max(radii[1], radii[3])
        pad = k + folds[1] + 3 * self.cell
        cut, x, y, z = self._place([c[0] - rx - pad, y_low - pad, c[2] - rz - pad], [c[0] + rx + pad, c[1] + pad, c[2] + rz + pad])
        t = np.clip((c[1] - y) / (c[1] - y_low), 0, 1)
        ax, az = radii[0] + (radii[2] - radii[0]) * t, radii[1] + (radii[3] - radii[1]) * t
        px, pz = x - c[0], z - c[2]
        angle = np.arctan2(pz, px)
        count, depth, twist, phase = folds
        wave = 1 - np.abs(np.sin(angle * count / 2 + twist * t + phase + 0.7 * np.sin(angle * 3 + 2 * t)))
        side = (np.sqrt((px / ax) ** 2 + (pz / az) ** 2) - 1) * np.minimum(ax, az) - depth * (wave - 0.4) * (0.3 + 0.7 * t)
        d = np.maximum(side, np.maximum(y_low - y, y - c[1]))
        self._blend(cut, d.astype(np.float32), k)

    def head(self, centre, r, forward, hair="up", child=False, up=(0, 1, 0)):
        """`r` is half the height of the head."""
        f = frame(forward, up)
        c = np.asarray(centre, float)
        at = lambda x, y, z: c + r * (x * f[0] + y * f[1] + z * f[2])
        k = 0.12 * r
        jaw = 0.62 if child else 0.55
        self.blob(at(0, 0.25, -0.08), r * np.array([0.72, 0.74, 0.84]), f, k)
        self.blob(at(0, -0.3, 0.22), r * np.array([jaw, 0.62, 0.58]), f, 3 * k)
        self.blob(at(0, -0.8, 0.52), r * (0.2 if child else 0.17), f, 2 * k)  # chin
        for s in (-1, 1):
            self.blob(at(s * 0.29, 0.02, 0.76), r * np.array([0.19, 0.12, 0.13]), f, k, take=True)
            self.blob(at(s * 0.28, 0.0, 0.66), r * np.array([0.13, 0.1, 0.1]), f, 0.4 * k)
            self.cord([at(s * 0.1, 0.17, 0.79), at(s * 0.3, 0.24, 0.74), at(s * 0.5, 0.12, 0.56)], [0.06 * r, 0.06 * r, 0.04 * r], k, 6)
            self.blob(at(s * 0.36, -0.36, 0.52), r * (0.27 if child else 0.2), f, 2.5 * k)  # cheek
            self.blob(at(s * 0.7, -0.05, -0.02), r * np.array([0.09, 0.22, 0.15]), f, k)  # ear
        self.limb(at(0, 0.12, 0.76), at(0, -0.24, 0.96 if not child else 0.9), 0.05 * r, (0.055 if child else 0.09) * r, k)  # nose
        self.blob(at(0, -0.3, 0.84), r * np.array([0.12 if child else 0.15, 0.05, 0.07]), f, 0.7 * k)
        self.blob(at(0, -0.49, 0.74), r * np.array([0.21, 0.055, 0.1]), f, 0.5 * k)  # lips
        self.blob(at(0, -0.6, 0.72), r * np.array([0.16, 0.055, 0.1]), f, 0.5 * k)
        self.blob(at(0, -0.545, 0.84), r * np.array([0.19, 0.018, 0.08]), f, 0.3 * k, take=True)
        if hair == "up":  # waved back from a middle parting into a knot
            for s in (-1, 1):
                for i in range(6):
                    h = 0.72 - i * 0.14
                    self.cord([at(s * 0.03, 0.98 - i * 0.02, 0.35 - i * 0.12), at(s * (0.5 + i * 0.03), h, 0.42 - i * 0.12), at(s * 0.74, h - 0.35, 0.05 - i * 0.08), at(s * 0.3, 0.1, -0.85)],
                              [0.09 * r, 0.12 * r, 0.12 * r, 0.08 * r], 0.6 * k, 10)
            self.blob(at(0, 0.12, -0.98), r * np.array([0.36, 0.36, 0.3]), f, k)
        elif hair == "curls":
            rng = np.random.default_rng(3)
            for i in range(70):
                v = unit(rng.standard_normal(3))
                if v[1] < -0.35 or (v[2] > 0.45 and v[1] < 0.62):
                    continue
                self.blob(at(v[0] * 0.76, 0.25 + v[1] * 0.78, -0.08 + v[2] * 0.84), r * (0.13 + 0.06 * rng.random()), f, 0.5 * k)
        return at

    def hand(self, wrist, tip, palm, r):
        """A hand with its fingers together. `palm` is the way the palm faces."""
        w, t = np.asarray(wrist, float), np.asarray(tip, float)
        along = unit(t - w)
        across = unit(np.cross(along, palm))
        length = np.linalg.norm(t - w)
        self.limb(w, w + along * length * 0.45, r * 0.75, r * 0.95, r * 0.5)
        for i in range(4):
            side = across * (i - 1.5) * r * 0.5
            reach = (0.92, 1.0, 0.97, 0.82)[i]
            self.limb(w + along * length * 0.4 + side, w + along * length * reach + side * 0.8 + unit(palm) * r * 0.35, r * 0.34, r * 0.24, r * 0.12)
        self.limb(w + along * length * 0.2 - across * r * 0.6, w + along * length * 0.55 - across * r * 1.2 + unit(palm) * r * 0.4, r * 0.34, r * 0.25, r * 0.3)

    def skin(self):
        p, f, _, _ = measure.marching_cubes(self.field, 0, spacing=(self.cell,) * 3)
        shape = Shape(p + self.low, f)
        # Loose crumbs are dropped.
        from scipy.sparse import coo_matrix
        from scipy.sparse.csgraph import connected_components

        n = len(shape.points)
        _, label = connected_components(coo_matrix((np.ones(len(f)), (f[:, 0], f[:, 1])), (n, n)) + coo_matrix((np.ones(len(f)), (f[:, 1], f[:, 2])), (n, n)), False)
        big = np.bincount(label)[label] > n * 0.02
        return Shape(shape.points, shape.faces[big[shape.faces[:, 0]]])
