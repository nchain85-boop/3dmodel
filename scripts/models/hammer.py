"""Nasmyth's steam hammer, in metres. It stands on a low plinth that the page draws.

The Royal Collection describes "triangular shaped machinery on two feet with a central shaft" and gives the two
inscriptions. The sizes, the valve gear, the colours and the places of the inscriptions are our reading of the type.

    sh scripts/models/make.sh hammer
"""
import sys
from pathlib import Path

import numpy as np

import carve
from shapes import around, ball, box, course, curve, grid, lathe, mirror, plate, tube, union


def nut(r, h):
    """A six-sided nut on a washer with the end of its bolt, standing up from y = 0."""
    return union([lathe([(r * 1.35, 0), (r * 1.35, h * 0.18), (0.001, h * 0.18)], 16), lathe([(r, h * 0.18), (r, h * 0.85), (r * 0.8, h), (0.001, h)], 6), lathe([(r * 0.5, h), (r * 0.5, h * 1.35), (r * 0.4, h * 1.45), (0.001, h * 1.45)], 12)])


def ring_of_nuts(count, radius, r, h, y):
    return around(nut(r, h).move(radius, y, 0), count, 15)


def block(w, h, d, edge, y=0.0):
    """A box with rounded upright and level edges, standing on y."""
    p = [(-edge, 0), (0, edge), (0, h - edge), (-edge * 0.3, h - edge * 0.3), (-edge, h)]
    side = course(p, w, d, cell=0.12).move(0, y, 0)
    top = grid(np.array([[(x, y + h, z) for x in np.linspace(-1, 1, 6) * (w / 2 - edge)] for z in np.linspace(1, -1, 6) * (d / 2 - edge)]))
    return side + top


def leg():
    """The right-hand standard: a hollow cast leg that curves out to its foot, with a thick rim."""
    n = 44
    inner = curve([(1.42, 0.12), (1.12, 0.42), (0.78, 0.95), (0.56, 1.45), (0.53, 1.8), (0.53, 2.4), (0.53, 3.02)], n)
    outer = curve([(2.0, 0.12), (1.86, 0.5), (1.55, 1.1), (1.24, 1.8), (1.03, 2.4), (0.93, 2.75), (0.9, 3.02)], n)
    # Across the leg: a deep rim at each edge and a sunken panel between them.
    across = np.array([(0, 0.33), (0.0, 0.36), (0.03, 0.375), (0.13, 0.375), (0.16, 0.36), (0.19, 0.22), (0.24, 0.2), (0.5, 0.2), (0.76, 0.2), (0.81, 0.22), (0.84, 0.36), (0.87, 0.375), (0.97, 0.375), (1, 0.36), (1, 0.33)])
    rows = inner[:, None] + (outer - inner)[:, None] * across[None, :, :1]
    front = np.concatenate([rows, np.repeat(across[None, :, 1:], n, 0)], 2)
    back = (front * [1, 1, -1])[:, ::-1]
    body = grid(np.concatenate([front, back], 1), wrap_u=True)
    parts = [body]
    # A raised bead in the panel, and three cross ribs.
    middle = (inner + outer) / 2
    t = np.linspace(5, 38, 26).astype(int)
    loop = np.concatenate([np.column_stack([middle[t] + (outer - inner)[t] * 0.2, np.full(26, 0.205)]), np.column_stack([middle[t[::-1]] - (outer - inner)[t[::-1]] * 0.2, np.full(26, 0.205)])])
    for z in (1, -1):
        parts.append(tube(loop * [1, 1, z], 0.018, 6, closed=True))
    # The foot, with gussets and bolts.
    parts.append(block(0.98, 0.13, 1.5, 0.025).move(1.68, 0.0, 0))
    for z in (-1, 1):
        parts.append(tube([(1.45, 0.14, z * 0.4), (1.95, 0.14, z * 0.4)], 0.05, 8))
        for x in (1.52, 1.7, 1.86):
            g = grid(np.array([[(x + s * 0.025, 0.12 + 0.3 * u * (1 - v) ** 1.6, z * (0.34 + 0.32 * v)) for v in np.linspace(0, 1, 8)] for s, u in ((-1, 0), (-1, 1), (1, 1), (1, 0))]))
            parts.append(g if z < 0 else g.flip())
    bolts = [nut(0.055, 0.1).move(x, 0.13, z * 0.63) for x in (1.32, 1.57, 1.85, 2.08) for z in (-1, 1)]
    return union(parts), union(bolts)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    carve.begin()
    iron, steel, brass, nuts = [], [], [], []

    # The bed and the anvil.
    leg_, bolts = leg()
    iron.append(mirror(leg_))
    nuts.append(mirror(bolts))
    iron.append(block(1.5, 0.34, 1.35, 0.03))
    iron.append(course([(0.0, 0.34), (-0.06, 0.38), (-0.16, 0.66), (-0.18, 0.74)], 1.24, 1.1, cell=0.1))
    iron.append(block(0.94, 0.12, 0.8, 0.02, 0.72))
    steel.append(block(0.6, 0.16, 0.56, 0.018, 0.84))
    steel.append(box(0.07, 0.07, 0.98, 0.34, 0.87, 0))  # its key
    # The slides that guide the hammer.
    for x in (-1, 1):
        steel.append(box(0.07, 1.62, 0.3, x * 0.485, 2.2, 0))
        iron.append(union(box(0.14, 0.1, 0.5, x * 0.55, y, 0) for y in (1.44, 1.95, 2.45, 2.95)))
        nuts.append(union(nut(0.026, 0.045).turn(x=90).move(x * 0.55, y, z * 0.25).scale(1, 1, z) for y in (1.44, 1.95, 2.45, 2.95) for z in (1,)))
    # The hammer block, its die and its rod.
    steel.append(block(0.86, 0.3, 0.6, 0.02, 2.12))
    steel.append(block(0.78, 0.56, 0.56, 0.03, 1.58))
    steel.append(course([(0.02, 1.4), (0.02, 1.52), (-0.03, 1.6)], 0.52, 0.46) + box(0.52, 0.12, 0.46, 0, 1.46, 0))
    steel.append(box(0.06, 0.08, 0.86, -0.2, 1.62, 0))
    steel.append(lathe([(0.17, 2.41), (0.17, 2.52), (0.13, 2.58), (0.085, 2.6), (0.085, 3.6)], 32))
    nuts.append(union(nut(0.035, 0.06).move(x, 2.42, z) for x in (-0.32, 0.32) for z in (-0.2, 0.2)))

    # The entablature that joins the legs.
    head = [(-0.02, 2.98), (0.05, 3.0), (0.07, 3.06), (0.02, 3.1), (0.0, 3.13), (0.0, 3.42), (0.02, 3.45), (0.06, 3.47), (0.11, 3.53), (0.11, 3.58), (-0.02, 3.6)]
    iron.append(course(head, 1.96, 0.92, cell=0.1))
    iron.append(box(1.94, 0.02, 0.9, 0, 3.595, 0) + box(1.94, 0.02, 0.9, 0, 2.985, 0))
    brass.append(carve.lettering("J. NASMYTH'S PATENT", 0.115, 0.024, 1.08).move(0, 3.275, 0.465))
    nuts.append(union(nut(0.045, 0.08).move(x, 3.6, z) for x in (-0.9, 0.9) for z in (-0.36, 0.36)))
    iron.append(plate([(-0.62, -0.12), (0.62, -0.12), (0.62, 0.12), (-0.62, 0.12)], 0.03).move(0, 0.17, 0.675))
    brass.append((carve.lettering("J. NASMYTH & CO.", 0.075, 0.016, 1.05).move(0, 0.045, 0) + carve.lettering("ENGINEERS, MANCHESTER", 0.055, 0.016, 1.05).move(0, -0.055, 0)).move(0, 0.17, 0.712))
    # The cylinder, with its lagging, bands and covers.
    slats = lambda a, y: 1 + 0.008 * np.abs(np.cos(a * 14)) ** 0.3
    iron.append(lathe([(0.001, 3.6), (0.56, 3.6), (0.56, 3.68), (0.43, 3.7), (0.41, 3.76)], 48))
    iron.append(lathe([(0.405, y) for y in np.linspace(3.74, 4.6, 8)], 168, slats))
    brass.append(union(lathe([(0.41, y - 0.03), (0.425, y - 0.03), (0.425, y + 0.03), (0.41, y + 0.03)], 64) for y in (3.86, 4.17, 4.48)))
    iron.append(lathe([(0.41, 4.56), (0.43, 4.6), (0.54, 4.62), (0.55, 4.64), (0.55, 4.72), (0.53, 4.735), (0.53, 4.8), (0.5, 4.82), (0.4, 4.83), (0.32, 4.88), (0.17, 4.92), (0.001, 4.93)], 64))
    nuts.append(ring_of_nuts(14, 0.475, 0.028, 0.05, 4.815))
    nuts.append(ring_of_nuts(10, 0.5, 0.03, 0.055, 3.68))
    brass.append(lathe([(0.07, 4.92), (0.07, 4.95), (0.045, 4.97), (0.045, 5.03), (0.06, 5.05), (0.06, 5.07), (0.03, 5.1), (0.02, 5.13), (0.001, 5.14)], 24))

    # The steam chest on the right, with its valve, its pipe and its hand wheel.
    iron.append(block(0.34, 0.72, 0.46, 0.02, 3.82).move(0.6, 0, 0))
    iron.append(block(0.1, 0.8, 0.54, 0.015, 3.78).move(0.8, 0, 0))
    nuts.append(union(nut(0.02, 0.035).turn(z=-90).move(0.85, y, z) for y in np.linspace(3.84, 4.52, 6) for z in (-0.22, 0.22)))
    brass.append(lathe([(0.06, 3.7), (0.075, 3.72), (0.075, 3.78), (0.05, 3.82)], 24).move(0.66, 0, 0.0))
    pipe = curve([(0.62, 4.5, 0), (0.62, 4.75, -0.02), (0.68, 4.9, -0.18), (0.86, 4.94, -0.4), (1.06, 4.86, -0.56), (1.12, 4.6, -0.62), (1.12, 3.6, -0.62), (1.16, 2.4, -0.64), (1.3, 1.0, -0.7), (1.3, 0.06, -0.7)], 60)
    iron.append(tube(pipe, 0.075, 16))
    for i in (20, 33, 46, 58):
        a, b = pipe[i], pipe[min(i + 1, 59)]
        d = (b - a) / np.linalg.norm(b - a) * 0.03
        iron.append(tube([a - d, a + d], 0.125, 20))
    waste = curve([(-0.38, 4.3, -0.1), (-0.62, 4.36, -0.2), (-0.72, 4.6, -0.24), (-0.72, 5.3, -0.24)], 24)
    iron.append(tube(waste, 0.055, 14) + lathe([(0.07, 5.28), (0.085, 5.3), (0.07, 5.34), (0.05, 5.34)], 20).move(-0.72, 0, -0.24))
    wheel = tube([(0.16 * np.cos(a), 0.16 * np.sin(a), 0) for a in np.linspace(0, 2 * np.pi, 36, endpoint=False)], 0.016, 8, closed=True)
    wheel = wheel + union(tube([(0, 0, 0), (0.16 * np.cos(a), 0.16 * np.sin(a), 0)], 0.011, 6) for a in np.radians((0, 60, 120, 180, 240, 300))) + ball(0.03, detail=8)
    brass.append(wheel.move(1.12, 3.0, -0.38))
    steel.append(tube([(1.12, 3.0, -0.6), (1.12, 3.0, -0.36)], 0.018, 10))
    iron.append(ball(0.13, 1.12, 3.0, -0.62, 12))

    # The valve gear in front: long rods, a trip lever and the driver's handles.
    z = 0.44
    steel.append(tube([(0.66, 3.75, 0), (0.66, 3.5, 0.3), (0.66, 3.4, z + 0.12)], 0.018, 8))
    for x, low, high in ((0.72, 1.25, 3.95), (0.84, 1.05, 3.6)):
        steel.append(tube([(x, low, z), (x, high, z)], 0.02, 12))
        for y in (1.5, 2.2, 2.85):
            brass.append(lathe([(0.021, y - 0.05), (0.045, y - 0.05), (0.05, y), (0.045, y + 0.05), (0.021, y + 0.05)], 16).move(x, 0, z))
            iron.append(tube([(x, y, z), (x - 0.02, y, 0.3)], 0.022, 8))
    for x, y, reach, tilt in ((0.72, 1.3, 0.62, 12), (0.84, 1.1, 0.7, -10)):
        steel.append(tube([(0, 0, 0), (0.3, 0.01, 0.12), (reach, 0.05, 0.3)], [0.022, 0.018, 0.014], 10).turn(z=tilt).move(x, y, z) + ball(0.032, 0, 0, 0, 8).turn(z=tilt).move(x + reach * np.cos(np.radians(tilt)), y + reach * np.sin(np.radians(tilt)) + 0.045, z + 0.3))
        brass.append(ball(0.04, x, y, z, 10))
    steel.append(tube([(0.38, 2.27, 0.3), (0.52, 2.27, z), (0.72, 2.3, z)], [0.03, 0.026, 0.018], 10))
    spring = [(0.72 + 0.045 * np.cos(q), 3.6 + 0.3 * q / 44, z + 0.045 * np.sin(q)) for q in np.linspace(0, 44, 150)]
    steel.append(tube(spring, 0.009, 6))
    # Oil cups on the slides.
    for x in (-1, 1):
        brass.append(lathe([(0.012, 0), (0.012, 0.05), (0.035, 0.07), (0.038, 0.12), (0.03, 0.13), (0.012, 0.14), (0.001, 0.15)], 16).move(x * 0.46, 2.97, 0.3))

    m = carve.material
    parts = [
        carve.build("castings", union(iron), m("castings", (0.045, 0.062, 0.055), 0, 0.42), 32, 0.16),
        carve.build("bright", union(steel), m("bright", (0.52, 0.51, 0.49), 1, 0.33), 32, 0.14),
        carve.build("brasswork", union(brass), m("brasswork", (0.72, 0.47, 0.16), 1, 0.3), 32, 0.2),
        carve.build("nuts", union(nuts), m("nuts", (0.2, 0.19, 0.18), 1, 0.45), 30),
    ]
    carve.bake(parts, 0.35, 1.3, 0.25, samples=4 if carve.FAST else 12)
    if "--export" in sys.argv:
        carve.export(parts, out / "hammer.glb")
        carve.export_far(parts, out / "hammer-far.glb", 6000)
    else:
        carve.preview(out / "a.png", (2.4, 3.2, 10), (0, 2.55, 0), (800, 1000), 58, 16)
        carve.preview(out / "b.png", (2.4, 3.6, 4.2), (0.2, 3.1, 0), (900, 900), 50, 16)


main()
