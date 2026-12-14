# crystal_cluster — origin = base center, ~0.8 × 1.0 × 0.8. Pale emissive crystals (Emissive_Crystal, tinted in
# game) growing out of a rock base.
import math
import random


def crystal(L, at, length, radius, tilt, yaw, seed):
    rng = random.Random(seed)
    tip = length * rng.uniform(0.2, 0.28)
    prof = [(0.0, -0.05), (radius * 0.85, -0.05), (radius, length * 0.15), (radius * 0.96, length - tip), (0.0, length)]
    L.lathe(prof, at=at, rot=(tilt, yaw, 0), mat='Emissive_Crystal', segs=6, smooth=False, name='crystal')


def build(L):
    # rock base
    L.ico(0.36, at=(0, 0.05, 0), scale=(1.0, 0.42, 0.95), mat='Rock', sub=2, jitter=0.1, seed=1, flat_bottom=-0.05,
          name='rock')
    for k, (x, z, r) in enumerate(((0.28, 0.12, 0.12), (-0.25, -0.18, 0.11), (-0.12, 0.3, 0.09))):
        L.ico(r, at=(x, 0.03, z), scale=(1, 0.6, 1), mat='Rock', sub=1, jitter=0.15, seed=10 + k, flat_bottom=-0.03,
              name='pebble')
    # crystals: (x, z, length, radius, tilt deg, yaw deg)
    spec = [
        (0.0, 0.0, 0.93, 0.12, 4, 0),
        (0.1, 0.06, 0.62, 0.085, 24, 70),
        (-0.11, 0.05, 0.55, 0.08, 26, -60),
        (0.03, -0.12, 0.58, 0.085, 24, 175),
        (-0.06, 0.12, 0.42, 0.065, 38, -20),
        (0.14, -0.06, 0.38, 0.06, 40, 120),
        (-0.15, -0.08, 0.34, 0.055, 44, -130),
        (0.18, 0.15, 0.24, 0.045, 52, 40),
        (-0.2, 0.16, 0.2, 0.04, 55, -45),
        (0.22, -0.2, 0.18, 0.035, 58, 150),
        (-0.05, -0.24, 0.22, 0.04, 50, 190),
        (0.06, 0.24, 0.26, 0.045, 46, 10),
        (-0.26, 0.0, 0.16, 0.035, 62, -95),
        (0.27, 0.02, 0.15, 0.03, 64, 95),
    ]
    for i, (x, z, ln, r, tilt, yaw) in enumerate(spec):
        crystal(L, (x, 0.12, z), ln, r, tilt, yaw, i)
