"""Draws polished oak that repeats without a seam: python scripts/armoire/grain.py out/   (needs numpy and pillow)"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 1024
rng = np.random.default_rng(1851)
fx, fy = np.meshgrid(np.fft.fftfreq(SIZE) * SIZE, np.fft.fftfreq(SIZE) * SIZE)


def streaks(across, along):
    """Noise whose marks are SIZE/across wide and SIZE/along long. It wraps round, because it is made of waves."""
    band = np.exp(-((np.abs(fx) - across) / (across * 0.6)) ** 2 - (fy / along) ** 2)
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((SIZE, SIZE))) * band).real
    return n / n.std()


def step(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


bands = streaks(9, 1.2) * 0.6 + streaks(26, 1.6) * 0.4
fibre = streaks(150, 7) * 0.6 + streaks(320, 14) * 0.4
# Open pores lie mostly in the early wood of each year.
pores = step(streaks(230, 22), 1.5, 2.6) * step(bands, -0.6, 0.9)
# Quarter-sawn oak shows pale flecks that cross the grain at a slant.
flecks = step(np.roll(streaks(46, 40), 0), 2.0, 2.8) * 0.8

dark, mid, pale = (np.array(c, float) for c in ((74, 47, 28), (128, 88, 54), (170, 126, 82)))
tone = np.clip(0.5 + bands * 0.17 + fibre * 0.09, 0, 1)[..., None]
colour = np.where(tone < 0.5, dark + (mid - dark) * tone * 2, mid + (pale - mid) * (tone - 0.5) * 2)
colour = colour * (1 - 0.5 * pores[..., None]) + (pale * 1.05 - colour) * (flecks * 0.45)[..., None]

height = fibre * 0.25 - pores * 3 + flecks * 0.5 + bands * 0.3
dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.22
dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.22
normal = np.stack([-dx, dy, np.ones_like(dx)], -1)
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

out = Path(sys.argv[1])
Image.fromarray(np.clip(colour, 0, 255).astype("uint8")).save(out / "oak.webp", quality=82)
Image.fromarray(((normal + 1) * 127.5).astype("uint8")).save(out / "oak-normal.webp", quality=85)
