# brazier — origin = floor center, 0.6 x 1.4 x 0.6. Wrought-iron fire basket on a knopped column with three
# scrolled legs; strap basket with spiked rim heaped with glowing coals (Emissive_Coals).
import math
import random


def build(L):
    rng = random.Random(5)
    # foot ring + column
    L.lathe([(0.0, 0.0), (0.16, 0.0), (0.17, 0.03), (0.12, 0.06), (0.06, 0.1), (0.0, 0.1)], mat='IronBlack', segs=12,
            name='foot')
    L.lathe([(0.04, 0.1), (0.036, 0.3), (0.06, 0.34), (0.06, 0.38), (0.034, 0.42), (0.032, 0.66), (0.055, 0.7),
             (0.055, 0.74), (0.03, 0.78), (0.03, 0.86), (0.12, 0.93), (0.0, 0.93)], mat='IronBlack', segs=10, name='column')
    # three scrolled legs
    for k in range(3):
        a = k / 3 * 2 * math.pi + math.pi / 6
        ca, sa = math.cos(a), math.sin(a)
        pts = []
        for i in range(9):
            t = i / 8
            r = 0.06 + 0.22 * math.sin(t * math.pi * 0.62)
            y = 0.86 - t * 0.84
            pts.append((ca * r, y, sa * r))
        # curl at the foot
        r0 = pts[-1]
        for i in range(1, 5):
            b = i / 4 * math.pi * 1.2
            rr = 0.28 + 0.035 * math.sin(b)
            pts.append((ca * rr, 0.02 + 0.035 * (1 - math.cos(b)) * 0.6, sa * rr))
        L.tube(pts, 0.014, mat='IronBlack', segs=6, name='leg')
        L.sphere(0.022, at=(ca * 0.06, 0.88, sa * 0.06), mat='IronBlack', segs=8, rings=5, name='leg_knob')
    # bowl
    L.lathe([(0.0, 0.92), (0.12, 0.92), (0.2, 0.98), (0.25, 1.06), (0.27, 1.12), (0.24, 1.12), (0.22, 1.07),
             (0.16, 1.0), (0.0, 0.99)], mat='IronRusty', segs=14, name='bowl')
    L.torus(0.265, 0.016, at=(0, 1.12, 0), mat='IronBlack', segs=14, ring=6, name='bowl_rim')
    # basket straps + top ring + spikes
    n = 10
    for k in range(n):
        a = k / n * 2 * math.pi
        ca, sa = math.cos(a), math.sin(a)
        L.tube([(ca * 0.255, 1.1, sa * 0.255), (ca * 0.275, 1.2, sa * 0.275), (ca * 0.285, 1.3, sa * 0.285)], 0.011,
               mat='IronBlack', segs=4, name='strap')
        if k % 2 == 0:
            L.lathe([(0.012, 0.0), (0.0, 0.06)], at=(ca * 0.285, 1.305, sa * 0.285), mat='IronBlack', segs=5, smooth=False,
                    name='spike')
    L.torus(0.285, 0.014, at=(0, 1.3, 0), mat='IronBlack', segs=16, ring=6, name='top_ring')
    L.torus(0.27, 0.01, at=(0, 1.2, 0), mat='IronBlack', segs=16, ring=5, name='mid_ring')
    # coal heap
    L.lathe([(0.0, 1.27), (0.12, 1.25), (0.22, 1.19), (0.25, 1.12), (0.0, 1.1)], mat='Emissive_Coals', segs=14,
            name='coal_bed')
    for k in range(16):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.0, 0.2)
        y = 1.2 + (0.22 - r) * 0.45
        L.ico(rng.uniform(0.045, 0.075), at=(math.cos(a) * r, y, math.sin(a) * r), scale=(1, 0.7, 1),
              mat='Emissive_Coals' if k % 5 else 'Soot', sub=1, jitter=0.25, seed=30 + k, name='coal')
