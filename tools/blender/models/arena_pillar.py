# arena_pillar — origin = floor center, 1.2 x 4.0 x 1.2. Stacked, chipped stone drums on a stepped plinth with a
# heavy capital, bound by riveted black-iron bands; dark cracks and fallen chunks at the base.
import math
import random


def build(L):
    rng = random.Random(21)
    L.box((1.2, 0.22, 1.2), at=(0, 0.11, 0), mat='Stone', bevel=0.03, segs=1, uv=1.2, name='plinth')
    L.box((1.0, 0.2, 1.0), at=(0, 0.32, 0), mat='Stone', bevel=0.03, segs=1, uv=1.2, name='plinth2')
    # drums
    y = 0.42
    heights = [0.66, 0.62, 0.68, 0.6, 0.64]
    for k, h in enumerate(heights):
        r = 0.4 + rng.uniform(-0.015, 0.015)
        L.cyl(r, h - 0.03, at=(rng.uniform(-0.012, 0.012), y + h / 2, rng.uniform(-0.012, 0.012)), axis='y',
              rot=(0, rng.uniform(0, 45), rng.uniform(-0.8, 0.8)), mat='Rock', segs=8, bevel=0.035, bsegs=1, smooth=False,
              uv_tiles=3, uv_v=1.3, name='drum')
        L.cyl(r - 0.05, 0.04, at=(0, y + h - 0.005, 0), axis='y', mat='Soot', segs=8, name='seam')
        y += h
    top = y
    # capital
    L.box((1.0, 0.22, 1.0), at=(0, top + 0.11, 0), mat='Stone', bevel=0.03, segs=1, uv=1.2, taper=(1.1, 1.1),
          name='capital')
    L.box((1.2, 0.16, 1.2), at=(0, top + 0.3, 0), mat='Stone', bevel=0.03, segs=1, uv=1.2, name='abacus')
    # iron bands
    for by in (1.08, 2.3, 3.5):
        L.cyl(0.43, 0.1, at=(0, by, 0), axis='y', rot=(0, 22.5, 0), mat='IronBlack', segs=8, bevel=0.01, bsegs=1,
              smooth=False, name='band')
        for k in range(8):
            a = (k + 0.5) / 8 * 2 * math.pi + math.radians(22.5)
            rr = 0.43 * math.cos(math.pi / 8)
            L.rivet((math.sin(a) * rr, by, math.cos(a) * rr), (math.sin(a), 0, math.cos(a)), r=0.022, h=0.012,
                    mat='SteelDark')
    # cracks: dark zig-zags pressed into the drums
    for k in range(5):
        a = rng.uniform(0, 2 * math.pi)
        yy = rng.uniform(0.6, 3.2)
        pts = []
        for i in range(5):
            aa = a + rng.uniform(-0.08, 0.08)
            pts.append((math.sin(aa) * 0.405, yy, math.cos(aa) * 0.405))
            yy += rng.uniform(0.07, 0.12)
        L.tube(pts, 0.012, mat='Soot', segs=4, name='crack')
    # broken chunks fallen onto the plinth steps
    for k in range(7):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.44, 0.47)
        L.ico(rng.uniform(0.05, 0.08), at=(math.cos(a) * r, 0.44, math.sin(a) * r), scale=(1, 0.7, 1), mat='Rock',
              sub=1, jitter=0.2, seed=40 + k, flat_bottom=-0.03, name='chunk')
    for k in range(4):
        a = (k + 0.3) / 4 * 2 * math.pi
        L.ico(0.04, at=(math.cos(a) * 0.54, 0.24, math.sin(a) * 0.54), scale=(1, 0.7, 1), mat='Rock', sub=1, jitter=0.2,
              seed=60 + k, flat_bottom=-0.02, name='chunk')
