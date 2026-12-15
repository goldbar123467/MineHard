# town_fountain — the Crystal Fountain in Undertown's square (2.8 m). Origin = floor centre, front = +Z.
# Octagonal dressed-stone basin with a moulded rim full of softly glowing teal cave water, a fluted column with
# an upper brass-rimmed bowl, four brass spouts pouring into the basin, and a glowing crystal crown on top.
# Offering coins on the rim, flowers and toadstools around the foot. Baked (bakekit) — water + crystals keep glowing.
import math
import random
import buildkit as K


def build(L):
    K.mats(L)
    rng = random.Random(3)
    R = 1.32
    # basin: a hollow octagonal ring (wall + moulded rim lip + floor), water surface inside
    L.lathe([(0.0, 0.08), (R - 0.16, 0.08), (R - 0.16, 0.6), (R - 0.04, 0.66), (R + 0.1, 0.62), (R + 0.1, 0.52), (R, 0.48),
             (R, 0.12), (R + 0.07, 0.1), (R + 0.07, 0.0), (0.0, 0.0)], at=(0, 0, 0), mat='StoneWarm', segs=8, smooth=False,
            name='basin')
    L.cyl(R - 0.17, 0.03, at=(0, 0.47, 0), axis='y', mat='Emissive_Water', segs=8, rot=(0, 22.5, 0), smooth=False, name='water')
    for k in range(8):   # carved panels on the basin wall
        a = (k + 0.5) / 8 * 2 * math.pi
        L.box((0.62, 0.26, 0.03), at=(math.sin(a) * (R * 0.93), 0.28, math.cos(a) * (R * 0.93)), rot=(0, math.degrees(a), 0),
              mat='Plaster', bevel=0.01, segs=1, name='panel')
    # column + upper bowl
    L.lathe([(0.28, 0.0), (0.24, 0.12), (0.16, 0.2), (0.14, 0.9), (0.2, 1.0), (0.24, 1.08)], at=(0, 0.5, 0), mat='Plaster',
            segs=16, name='column')
    for k in range(8):
        a = k / 8 * 2 * math.pi
        L.box((0.03, 0.66, 0.03), at=(math.sin(a) * 0.145, 1.05, math.cos(a) * 0.145), mat='StoneWarm', bevel=0, name='flute')
    L.lathe([(0.06, 0.0), (0.42, 0.12), (0.6, 0.26), (0.62, 0.3), (0.56, 0.3), (0.38, 0.18), (0.0, 0.16)], at=(0, 1.55, 0),
            mat='StoneWarm', segs=20, name='bowl')
    L.torus(0.61, 0.03, at=(0, 1.85, 0), axis='y', mat='Brass', segs=20, ring=4, name='bowl_rim')
    L.cyl(0.52, 0.03, at=(0, 1.8, 0), axis='y', mat='Emissive_Water', segs=16, name='bowl_water')
    # crystal crown
    for k in range(7):
        a = k / 7 * 2 * math.pi
        tilt = 0 if k == 0 else 24
        h = 0.5 if k == 0 else rng.uniform(0.24, 0.36)
        off = 0 if k == 0 else 0.09
        L.cyl(0.07 if k == 0 else 0.045, h, at=(math.sin(a) * off, 1.86 + h / 2, math.cos(a) * off), axis='y', r2=0.0,
              mat='Emissive_Crystal', segs=6, rot=(tilt * math.cos(a), 0, -tilt * math.sin(a)), smooth=False, name='crystal')
    # water spilling over the upper bowl's lip into the basin (8 thin falls)
    for k in range(8):
        a = (k + 0.5) / 8 * 2 * math.pi
        sx, sz = math.sin(a), math.cos(a)
        pts = [(sx * (0.62 + t * 0.22), 1.84 - (t ** 1.6) * 1.36, sz * (0.62 + t * 0.22)) for t in (0, 0.2, 0.45, 0.7, 1.0)]
        L.tube(pts, 0.03, mat='Emissive_Water', segs=5, radii=[0.035, 0.03, 0.026, 0.024, 0.03], name='fall')
    # offering coins on the rim, flowers + toadstools around the foot
    for k in range(9):
        a = rng.uniform(0, 2 * math.pi)
        L.cyl(0.04, 0.012, at=(math.sin(a) * (R + 0.03), 0.635, math.cos(a) * (R + 0.03)), axis='y', mat='Brass', segs=8,
              rot=(rng.uniform(-8, 8), 0, rng.uniform(-8, 8)), name='coin')
    for k in range(4):
        a = (k + 0.5) / 4 * 2 * math.pi
        x, z = math.sin(a) * (R + 0.28), math.cos(a) * (R + 0.28)
        for j in range(4):
            L.ico(0.09, at=(x + rng.uniform(-0.12, 0.12), 0.08, z + rng.uniform(-0.12, 0.12)), mat='Leaf', sub=1, jitter=0.2,
                  seed=k * 7 + j, name='shrub')
            L.sphere(0.035, at=(x + rng.uniform(-0.12, 0.12), 0.16, z + rng.uniform(-0.12, 0.12)), mat=('Bloom', 'RoofOchre')[j % 2],
                     segs=6, rings=4, name='flower')
        K.mushroom(L, x + 0.12, 0, z - 0.08, 0.22, seed=20 + k)
    K.finish_building(L, bake=True, bake_size=512)
