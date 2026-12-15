# holiday_tree — the miners' winter tree by the spawn. Origin = floor centre, front +Z. ~1.5 m wide, 2.6 m tall.
# A stylised pine of five stacked, slightly twisted, scalloped cone tiers in two greens with a dusting of snow on each
# tier's rim, standing in a banded timber tub; hung with gem baubles (glowing gem materials), small brass bells and a
# string of warm bulbs spiralling up; a glowing gold star on top; three wrapped gifts with ribbons and bows at its feet.
# Child `star` (pivot at the star, turns about Y in game).
import math
import random
import buildkit as K
import propkit as P

BAKE_NOTE = 'baked through buildkit.finish_building'
STAR = (0.0, 2.48, 0.0)
MATS_EXTRA = {
    'Pine':        ('#2f6b3f', 0.0, 0.85, None, 0),
    'PineDark':    ('#22502f', 0.0, 0.9, None, 0),
    'Snow':        ('#eef3f6', 0.0, 0.6, None, 0),
    'GiftRed':     ('#b8322a', 0.0, 0.55, None, 0),
    'GiftGreen':   ('#2f7a52', 0.0, 0.55, None, 0),
    'GiftBlue':    ('#2f5fa8', 0.0, 0.55, None, 0),
    'Ribbon':      ('#e8c24a', 0.3, 0.4, None, 0),
    'RibbonWhite': ('#f2ede2', 0.0, 0.5, None, 0),
    'Emissive_Star':  ('#ffe08a', 0.0, 0.3, '#ffc83a', 3.0),
    'Emissive_Bulb':  ('#ffd58c', 0.0, 0.4, '#ffb347', 2.2),
}


def tier(L, y0, h, r, twist, mat, k):
    """One scalloped cone tier: a lathe-like loft whose rim waves in and out (branch tips)."""
    n = 18
    secs = []
    rows = 5
    for j in range(rows + 1):
        t = j / rows
        y = y0 + h * t
        rr = r * (1 - t) ** 1.05 + 0.02
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n + twist * t + k * 0.3
            wav = 1 + (0.16 if i % 2 == 0 else -0.06) * (1 - t)
            droop = -0.05 * (1 - t) * (1 if i % 2 == 0 else 0)
            ring.append((math.cos(a) * rr * wav, y + droop, math.sin(a) * rr * wav))
        secs.append(ring)
    L.loft(secs, mat=mat, angle=50, name='tier')
    # snow dusting on the rim's tips (flattened blobs)
    for i in range(0, n, 2):
        a = 2 * math.pi * i / n + k * 0.3
        L.sphere(0.05, at=(math.cos(a) * r * 1.1, y0 + 0.01, math.sin(a) * r * 1.1), scale=(1.3, 0.35, 1.0), mat='Snow',
                 segs=6, rings=3, name='snow')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    P.mats(L, ['Emissive_Ruby', 'Emissive_Sapphire', 'Emissive_Emerald', 'Emissive_Amethyst', 'Emissive_Amber', 'Emissive_Aqua'])
    rng = random.Random(12)
    # tub
    L.lathe([(0.0, 0.0), (0.3, 0.0), (0.36, 0.42), (0.0, 0.42)], at=(0, 0, 0), mat='Timber', segs=14, name='tub')
    for y in (0.1, 0.32):
        L.cyl(0.33 + y * 0.12, 0.04, at=(0, y, 0), axis='y', mat='IronBlack', segs=14, name='tub_band')
    L.cyl(0.33, 0.02, at=(0, 0.41, 0), axis='y', mat='Soil' if 'Soil' in K.MATS else 'TimberDark', segs=14, name='tub_soil')
    L.cyl(0.07, 0.5, at=(0, 0.55, 0), axis='y', mat='TimberDark', segs=8, name='trunk')
    # tiers, bottom up
    tiers = [(0.62, 0.62, 0.82), (0.98, 0.55, 0.68), (1.3, 0.5, 0.54), (1.6, 0.45, 0.4), (1.86, 0.48, 0.26)]
    for k, (y0, h, r) in enumerate(tiers):
        tier(L, y0, h, r, 0.5, 'Pine' if k % 2 == 0 else 'PineDark', k)
    # baubles: gem materials, hung around the tiers
    gems = ['Emissive_Ruby', 'Emissive_Sapphire', 'Emissive_Emerald', 'Emissive_Amethyst', 'Emissive_Amber', 'Emissive_Aqua']
    for k, (y0, h, r) in enumerate(tiers[:4]):
        cnt = 6 - k
        for i in range(cnt):
            a = 2 * math.pi * (i + 0.5 * (k % 2)) / cnt + 0.4 * k
            x, z = math.cos(a) * r * 1.0, math.sin(a) * r * 1.0
            y = y0 - 0.02
            L.sphere(0.05, at=(x, y - 0.06, z), mat=gems[(i + k) % 6], segs=7, rings=5, name='bauble')
            L.cyl(0.012, 0.02, at=(x, y - 0.005, z), axis='y', mat='Brass', segs=6, name='bauble_cap')
            L.cyl(0.003, 0.05, at=(x, y + 0.02, z), axis='y', mat='Brass', segs=3, name='bauble_hook')
    # brass bells on the upper tiers
    for k in (2, 3):
        y0, h, r = tiers[k]
        for i in range(3):
            a = 2 * math.pi * i / 3 + 1.1 + k
            L.lathe([(0.0, 0.0), (0.035, 0.0), (0.03, 0.03), (0.015, 0.05), (0.0, 0.055)], at=(math.cos(a) * r * 0.85, y0 + 0.02, math.sin(a) * r * 0.85),
                    mat='Brass', segs=8, name='bell')
    # a spiral string of warm bulbs
    turns, steps = 3.2, 46
    for i in range(steps):
        t = i / steps
        y = 0.7 + t * 1.55
        r = 0.78 * (1 - t) + 0.12
        a = 2 * math.pi * turns * t
        L.ico(0.022, at=(math.cos(a) * r, y, math.sin(a) * r), mat='Emissive_Bulb', sub=0, jitter=0.0, seed=i, name='bulb')
    # star (child)
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = 0.16 if i % 2 == 0 else 0.07
        pts.append((math.cos(a) * rr, math.sin(a) * rr))
    L.prism(pts, 0.05, at=STAR, plane='xy', mat='Emissive_Star', name='star_face')
    L.cyl(0.03, 0.1, at=(0, STAR[1] - 0.15, 0), axis='y', mat='Brass', segs=8, name='star_stem')
    # gifts at its feet
    for (x, z, s, yaw, m, rib) in [(0.55, 0.35, 0.3, 20, 'GiftRed', 'Ribbon'), (-0.5, 0.42, 0.24, -15, 'GiftBlue', 'RibbonWhite'),
                                   (0.05, 0.62, 0.2, 40, 'GiftGreen', 'Ribbon')]:
        L.box((s, s * 0.85, s), at=(x, s * 0.425, z), rot=(0, yaw, 0), mat=m, bevel=0.01, segs=1, name='gift')
        c, sn = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        L.box((s + 0.01, s * 0.86, 0.04), at=(x, s * 0.425, z), rot=(0, yaw, 0), mat=rib, bevel=0, name='ribbon')
        L.box((0.04, s * 0.86, s + 0.01), at=(x, s * 0.425, z), rot=(0, yaw, 0), mat=rib, bevel=0, name='ribbon')
        for sgn in (-1, 1):
            L.torus(0.04, 0.012, at=(x + c * sgn * 0.03, s * 0.85 + 0.03, z - sn * sgn * 0.03), axis='z', rot=(0, yaw, sgn * 35),
                    mat=rib, segs=8, ring=3, name='bow')
    K.finish_building(L, bake=True, bake_size=512, children={'star_': ('star', STAR)})
