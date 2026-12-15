# decor_mushrooms — Mine Decor: a patch of glowing cave mushrooms on a mossy mound with a few stones. Origin = floor
# centre, ~1.6 × 0.9 × 1.4. Three big glowcaps (Emissive_Glowcap, soft teal), a ring of small ones, a couple of warm
# amber ones (Emissive_Ambercap), moss blobs, pebbles. Front (+Z) faces the cave.
import math
import random
import buildkit as K

BAKE_NOTE = 'baked through buildkit.finish_building'
MATS_EXTRA = {
    'Moss':            ('#3f5a34', 0.0, 0.95, None, 0),
    'MossDark':        ('#2c4026', 0.0, 0.95, None, 0),
    'Stem':            ('#e8dcc4', 0.0, 0.8, None, 0),
    'Emissive_Glowcap':  ('#7fffe0', 0.0, 0.35, '#3fe8c8', 2.2),
    'Emissive_Ambercap': ('#ffc27a', 0.0, 0.35, '#ff9a3c', 2.0),
}


def cap(L, x, z, h, r, mat, tilt=0.0, seed=0, y0=0.0):
    """One glowing mushroom: a slender stem, a domed cap with a frilled underside."""
    L.cyl(r * 0.22, h, at=(x, y0 + h / 2, z), axis='y', r2=r * 0.16, rot=(tilt * 8, 0, tilt * 10), mat='Stem', segs=7, name='stem')
    top = (x + tilt * h * 0.15, y0 + h, z + tilt * h * 0.12)
    L.lathe([(0.0, 0.0), (r, 0.0), (r * 0.95, r * 0.18), (r * 0.7, r * 0.42), (r * 0.35, r * 0.56), (0.0, r * 0.6)],
            at=(top[0], top[1] - r * 0.08, top[2]), mat=mat, segs=12, angle=60, name='cap')
    L.cyl(r * 0.92, r * 0.05, at=(top[0], top[1] - r * 0.09, top[2]), axis='y', mat='Stem', segs=12, name='gill')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(8)
    # mossy mound + blobs
    L.sphere(0.75, at=(0, -0.04, 0), scale=(1.05, 0.26, 0.85), mat='MossDark', segs=16, rings=8, name='mound')
    for k in range(7):
        a = k / 7 * 2 * math.pi + 0.3
        L.sphere(0.22 + rng.uniform(0, 0.08), at=(math.cos(a) * 0.55, 0.02, math.sin(a) * 0.45), scale=(1.2, 0.45, 1.0), mat='Moss',
                 segs=10, rings=5, name='moss')
    for k in range(6):
        a = rng.uniform(0, 2 * math.pi)
        sz = 0.1 + rng.uniform(0, 0.06)
        K.pebble(L, (math.cos(a) * 0.75, 0.0, math.sin(a) * 0.62), (sz, sz * 0.6, sz * 0.8), mat='StoneDark', seed=k, name='pebble')
    # three big glowcaps
    for (x, z, h, r, t) in [(-0.12, -0.05, 0.62, 0.26, -0.4), (0.22, 0.12, 0.48, 0.2, 0.5), (-0.36, 0.2, 0.36, 0.16, -0.8)]:
        cap(L, x, z, h, r, 'Emissive_Glowcap', tilt=t, y0=0.2)
    # small ones around
    for k in range(9):
        a = k / 9 * 2 * math.pi + rng.uniform(-0.2, 0.2)
        d = 0.42 + rng.uniform(-0.06, 0.12)
        mat = 'Emissive_Ambercap' if k % 4 == 1 else 'Emissive_Glowcap'
        cap(L, math.cos(a) * d, math.sin(a) * d * 0.85, 0.12 + rng.uniform(0, 0.12), 0.06 + rng.uniform(0, 0.04), mat, tilt=rng.uniform(-1, 1),
            y0=0.04)
    K.finish_building(L, bake=True, bake_size=256)
