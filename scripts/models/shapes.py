"""Shapes as plain arrays. The page's axes: y is up and the front faces +z."""
import numpy as np


class Shape:
    """Points, triangles and, where there is a picture, a place in it for each corner."""

    def __init__(self, points, faces, uv=None):
        self.points = np.asarray(points, float).reshape(-1, 3)
        self.faces = np.asarray(faces, int).reshape(-1, 3)
        self.uv = np.zeros((len(self.faces), 3, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 3, 2)

    def __add__(self, other):
        return union([self, other])

    def move(self, x=0, y=0, z=0):
        return Shape(self.points + [x, y, z], self.faces, self.uv)

    def scale(self, x, y=None, z=None):
        y, z = x if y is None else y, x if z is None else z
        flip = x * y * z < 0
        return Shape(self.points * [x, y, z], self.faces[:, ::-1] if flip else self.faces, self.uv[:, ::-1] if flip else self.uv)

    def turn(self, x=0, y=0, z=0):
        """Degrees, applied in the order x, y, z."""
        p = self.points
        for axis, angle in enumerate((x, y, z)):
            if angle:
                p = p @ rotation(axis, angle).T
        return Shape(p, self.faces, self.uv)

    def flip(self):
        """Turns the faces to the other side."""
        return Shape(self.points, self.faces[:, ::-1], self.uv[:, ::-1])

    def bend(self, change):
        return Shape(change(self.points.copy()), self.faces, self.uv)


def rotation(axis, degrees):
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    a, b = (axis + 1) % 3, (axis + 2) % 3
    m = np.eye(3)
    m[a, a] = m[b, b] = c
    m[a, b], m[b, a] = -s, s
    return m


def union(shapes):
    shapes = list(shapes)
    starts = np.cumsum([0] + [len(s.points) for s in shapes])
    return Shape(
        np.concatenate([s.points for s in shapes]),
        np.concatenate([s.faces + n for s, n in zip(shapes, starts)]),
        np.concatenate([s.uv for s in shapes]),
    )


def around(shape, count, start=0.0):
    """Copies in a ring about the upright axis."""
    return union(shape.turn(y=start + 360 * i / count) for i in range(count))


def mirror(shape):
    return shape + shape.scale(-1, 1, 1)


def curve(points, count=24, closed=False):
    """A smooth line through the points (Catmull-Rom). Works for any number of values in each point."""
    p = np.asarray(points, float)
    if len(p) < 3 and not closed:
        return np.linspace(p[0], p[-1], count)
    ends = (p[-1:], p[:2]) if closed else (2 * p[:1] - p[1:2], 2 * p[-1:] - p[-2:-1])
    q = np.concatenate([ends[0], p, ends[1]])
    t = np.linspace(0, len(p) if closed else len(p) - 1, count, endpoint=not closed)
    i = np.minimum(t.astype(int), len(q) - 4)
    f = (t - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)


def grid(points, wrap_u=False, wrap_v=False, uv=None):
    """Joins a table of points [row][column] into faces."""
    rows, columns = points.shape[:2]
    r = np.arange(rows if wrap_v else rows - 1)
    c = np.arange(columns if wrap_u else columns - 1)
    r, c = (x.ravel() for x in np.meshgrid(r, c, indexing="ij"))
    r1, c1 = r + 1, c + 1
    index = lambda i, j: (i % rows) * columns + j % columns
    quads = (index(r, c), index(r, c1), index(r1, c1), index(r1, c))
    faces = np.concatenate([np.stack([quads[0], quads[1], quads[2]], 1), np.stack([quads[0], quads[2], quads[3]], 1)])
    places = None
    if uv is not None:
        c1 = c1 % uv.shape[1]
        at = [uv[r, c], uv[r, c1], uv[r1, c1], uv[r1, c]]
        places = np.concatenate([np.stack([at[0], at[1], at[2]], 1), np.stack([at[0], at[2], at[3]], 1)])
    return Shape(points.reshape(-1, 3), faces, places)


def lathe(profile, sides=48, wave=None):
    """A turned shape from radius, height pairs. `wave(angle, height)` scales the radius, for flutes and lobes."""
    p = np.asarray(profile, float)
    angle = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    r = np.repeat(p[:, :1], sides, 1)
    y = np.repeat(p[:, 1:2], sides, 1)
    if wave:
        r = r * wave(angle[None, :], y)
    return grid(np.stack([r * np.sin(angle), y, r * np.cos(angle)], 2), wrap_u=True)


def box(w, h, d, x=0, y=0, z=0):
    """Its centre is at x, y, z."""
    c = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]) * [w / 2, h / 2, d / 2] + [x, y, z]
    quads = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return Shape(c, [t for a, b, e, f in quads for t in ((a, b, e), (a, e, f))])


def ball(r, x=0, y=0, z=0, detail=12):
    a = np.linspace(-np.pi / 2, np.pi / 2, detail)
    return lathe(np.stack([r * np.cos(a), r * np.sin(a)], 1), detail * 2).move(x, y, z)


def tube(path, radius, sides=8, flat=1.0, closed=False):
    """A round bar along a path. `radius` may be one value or one for each point; `flat` squeezes it."""
    p = np.asarray(path, float)
    n = len(p)
    radius = np.broadcast_to(radius, n) if np.ndim(radius) == 0 else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(radius)), radius)
    along = np.roll(p, -1, 0) - np.roll(p, 1, 0) if closed else np.gradient(p, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True) + 1e-12
    side = np.cross(along[0], [0, 0, 1.0])
    if np.linalg.norm(side) < 0.1:
        side = np.cross(along[0], [1.0, 0, 0])
    frames = []
    for t in along:
        side = side - t * (side @ t)
        side /= np.linalg.norm(side)
        frames.append((side, np.cross(t, side)))
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    f = np.array(frames)
    ring = f[:, 0, None] * np.cos(a)[None, :, None] + f[:, 1, None] * np.sin(a)[None, :, None] * flat
    body = grid(p[:, None] + ring * radius[:, None, None], wrap_u=True, wrap_v=closed)
    if closed:
        return body
    caps = [[0, i, i + 1] for i in range(1, sides - 1)] + [[(n - 1) * sides, (n - 1) * sides + i + 1, (n - 1) * sides + i] for i in range(1, sides - 1)]
    return body + Shape(body.points, caps)


def spiral(x, y, r, turns, start, inner=0.12, count=40, z=0.0):
    """A flat scroll that winds in from its outer end. Angles in degrees; negative turns wind the other way."""
    t = np.linspace(0, 1, count)
    a = np.radians(start) + t * turns * 2 * np.pi
    s = r * (inner / 1.0) ** t
    return np.stack([x + s * np.cos(a), y + s * np.sin(a), np.full(count, z)], 1)


def course(profile, w, d, strip=None, cell=0.25):
    """A moulding round a w by d block: pairs of how far it stands out, and height.
    With a `strip`, its picture runs along each side, centred."""
    p = np.asarray(profile, float)
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    out = []
    for turn, half, depth in ((0, w / 2, d / 2), (90, d / 2, w / 2), (180, w / 2, d / 2), (270, d / 2, w / 2)):
        n = max(2, int(2 * half / cell) + 1)
        s = np.linspace(-1, 1, n)
        x = s[None] * (half + p[:, :1])
        points = np.stack([x, np.repeat(p[:, 1:2], n, 1), np.repeat(depth + p[:, :1], n, 1)], 2)
        uv = None
        if strip:
            uv = np.stack([strip.u(x), np.repeat(strip.v(run / run[-1])[:, None], n, 1)], 2)
        out.append(grid(points, uv=uv).turn(y=turn))
    return union(out)


def slab(w, d, y, strip=None, cell=0.3):
    """A flat top."""
    x, z = np.meshgrid(np.linspace(-w / 2, w / 2, int(w / cell) + 2), np.linspace(d / 2, -d / 2, int(d / cell) + 2))
    uv = np.stack([strip.u(x), strip.v(0.5 - z / d)], 2) if strip else None
    return grid(np.stack([x, np.full_like(x, y), z], 2), uv=uv)


def plate(outline, depth, dome=0.0, strip=None):
    """A flat cut-out facing +z, with its back at z = 0. The outline must be seen whole from its middle."""
    o = np.asarray(outline, float)
    if np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]) < 0:
        o = o[::-1]
    c = (o.max(0) + o.min(0)) / 2
    rows = [(1, 0), (1, depth * 0.8), (0.97, depth), (0.6, depth + dome * 0.7), (0.001, depth + dome)]
    points = np.array([np.column_stack([c + (o - c) * s, np.full(len(o), z)]) for s, z in rows])
    uv = np.stack([strip.u(points[..., 0]), strip.v((points[..., 1] - o[:, 1].min()) / np.ptp(o[:, 1]))], 2) if strip else None
    return grid(points, wrap_u=True, uv=uv)


def leaf(length, width, thick, curl=0.0, lobes=3):
    """An acanthus leaf that grows up from the origin, faces +z and curls forward at its tip."""
    t, s = np.linspace(0, 1, 6 * lobes + 1), np.linspace(-1, 1, 9)
    outline = np.sin(np.pi * np.clip(t * 0.93 + 0.07, 0, 1)) ** 0.7 * (0.78 + 0.22 * np.cos(2 * np.pi * lobes * t + np.pi)) * (1 - 0.35 * t)
    x = s[None] * outline[:, None] * width / 2
    bulge = thick * (1 - s[None] ** 2 * 0.7 + 0.25 * np.cos(s[None] * np.pi * 3)) * np.sin(np.pi * np.clip(t * 0.9 + 0.08, 0, 1))[:, None] ** 0.5
    z = bulge + curl * t[:, None] ** 3
    y = t[:, None] * length - abs(curl) * 0.4 * t[:, None] ** 4 + np.zeros_like(x)
    front = np.stack([x, y, z], 2)
    back = np.stack([x, y, z - bulge * 0.9 - thick * 0.15], 2)[:, ::-1]
    return grid(np.concatenate([front, back], 1), wrap_u=True)
