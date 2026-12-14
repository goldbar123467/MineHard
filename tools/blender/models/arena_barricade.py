# arena_barricade — origin = floor center, 2.4 x 1.2 x 0.5. A ramshackle mine-cart barricade: heavy planks on
# two A-frame trestles, rusty iron straps, a salvaged cart wheel bolted on the front, a bent rail across it and
# sharpened stakes along the top.
import math
import random


def build(L):
    rng = random.Random(13)
    # trestles (A-frames in the YZ plane)
    for x in (-0.95, 0.95):
        for s in (1, -1):
            ln = math.hypot(0.21, 1.02)
            ang = math.degrees(math.atan2(0.21, 1.02))
            L.box((0.1, ln, 0.1), at=(x, 0.51, s * 0.105), rot=(s * ang, 0, 0), mat='WoodDark', bevel=0.015, segs=1,
                  grain=1, name='leg')
        L.box((0.09, 0.08, 0.42), at=(x, 0.32, 0.0), mat='WoodDark', bevel=0.012, segs=1, grain=2, name='brace')
        L.box((0.14, 0.16, 0.14), at=(x, 1.0, 0.0), mat='IronRusty', bevel=0.012, segs=1, name='cap')
    # planks across the front (slightly askew)
    for k, y in enumerate((0.3, 0.58, 0.86)):
        L.box((2.36, 0.24, 0.07), at=(rng.uniform(-0.03, 0.03), y, 0.15), rot=(0, 0, rng.uniform(-2.5, 2.5)),
              mat='WoodPlank', bevel=0.015, segs=1, uv=1.2, grain=0, name='plank')
        for x in (-0.95, 0.95):
            L.box((0.12, 0.27, 0.085), at=(x, y, 0.155), mat='IronRusty', bevel=0.008, segs=1, name='strap')
            L.rivet((x, y + 0.07, 0.2), 'z', r=0.016, mat='IronBlack')
            L.rivet((x, y - 0.07, 0.2), 'z', r=0.016, mat='IronBlack')
    # salvaged cart wheel
    WX, WY, WZ = -0.35, 0.58, 0.215
    L.torus(0.24, 0.028, at=(WX, WY, WZ), axis='z', mat='IronRusty', segs=20, ring=6, scale_minor=(1.0, 1.4), name='rim')
    L.cyl(0.06, 0.07, at=(WX, WY, WZ), axis='z', mat='IronBlack', segs=10, bevel=0.01, bsegs=1, name='hub')
    for k in range(6):
        a = k / 6 * 2 * math.pi
        L.box((0.03, 0.2, 0.025), at=(WX + math.sin(a) * 0.14, WY + math.cos(a) * 0.14, WZ), rot=(0, 0, -math.degrees(a)),
              mat='IronRusty', bevel=0.005, segs=1, name='spoke')
    # bent rail bolted diagonally
    prof = [(-0.035, 0.0), (0.035, 0.0), (0.035, 0.012), (0.01, 0.02), (0.01, 0.06), (0.03, 0.066), (0.03, 0.085),
            (-0.03, 0.085), (-0.03, 0.066), (-0.01, 0.06), (-0.01, 0.02), (-0.035, 0.012)]
    L.prism(prof, 1.3, at=(0.45, 0.6, 0.186), rot=(90, 0, 26), plane='zy', mat='IronRusty', name='rail')
    for x, y in ((0.0, 0.38), (0.9, 0.82)):
        L.rivet((x, y, 0.27), 'z', r=0.02, mat='IronBlack')
    # stakes along the top
    for k, x in enumerate((-1.1, -0.7, -0.3, 0.1, 0.5, 0.85, 1.12)):
        h = rng.uniform(0.3, 0.38)
        lean = rng.uniform(-10, 10)
        L.lathe([(0.032, 0.0), (0.034, h * 0.7), (0.0, h)], at=(x, 0.92, -0.02), rot=(-14, 0, lean), mat='Wood', segs=6,
                smooth=False, name='stake')
