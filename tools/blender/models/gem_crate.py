# gem_crate — origin = floor center, 0.7 x 0.75 x 0.7. Open-topped plank crate (dark frame, iron corners, rope
# handles, brass tag) packed with straw and heaped with rough gem crystals in every colour.
import math
import random
import propkit as K

H = 0.56    # crate wall height
S = 0.7


def build(L):
    K.mats(L)
    rng = random.Random(12)
    h = S / 2
    L.box((S - 0.04, 0.05, S - 0.04), at=(0, 0.045, 0), mat='WoodPlank', bevel=0.008, segs=1, uv=1.5, grain=0, name='floor')
    for s in (-1, 1):
        L.box((S - 0.08, H - 0.04, 0.035), at=(0, H / 2 + 0.01, s * (h - 0.04)), mat='WoodPlank', bevel=0.008, segs=1, uv=1.5,
              grain=0, name='wall')
        L.box((0.035, H - 0.04, S - 0.08), at=(s * (h - 0.04), H / 2 + 0.01, 0), mat='WoodPlank', bevel=0.008, segs=1, uv=1.5,
              grain=2, name='wall')
    t = 0.07
    for x in (-h + t / 2, h - t / 2):
        for z in (-h + t / 2, h - t / 2):
            L.box((t, H, t), at=(x, H / 2, z), mat='WoodDark', bevel=0.012, segs=1, uv=1.5, grain=1, name='post')
    for y in (0.035, H - 0.03):
        for s in (-1, 1):
            L.box((S - 0.004, 0.06, 0.05), at=(0, y, s * (h - 0.025)), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=0,
                  name='rim')
            L.box((0.05, 0.06, S - 0.004), at=(s * (h - 0.025), y, 0), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=2,
                  name='rim')
    for x in (-1, 1):
        for z in (-1, 1):
            for y in (0.05, H - 0.045):
                L.box((0.1, 0.1, 0.1), at=(x * (h - 0.045), y, z * (h - 0.045)), mat='Iron', bevel=0.015, segs=1, name='corner')
    # rope handles on the sides
    for s in (-1, 1):
        L.torus(0.07, 0.012, at=(s * (h + 0.005), H * 0.6, 0), axis='x', rot=(180, 0, 0), mat='Rope', segs=10, ring=5,
                arc=180, name='handle')
        for z in (-0.07, 0.07):
            L.cyl(0.02, 0.02, at=(s * (h - 0.002), H * 0.6, z), axis='x', mat='IronBlack', segs=6, name='handle_eye')
    L.box((0.2, 0.09, 0.01), at=(0, H * 0.55, h - 0.018), mat='Brass', bevel=0.003, segs=1, name='tag')
    for x in (-0.08, 0.08):
        L.rivet((x, H * 0.55, h - 0.012), 'z', r=0.008, mat='IronBlack')
    # straw bed
    L.box((S - 0.1, 0.06, S - 0.1), at=(0, H - 0.08, 0), mat='Straw', bevel=0.01, segs=1, uv=3, name='straw')
    for k in range(10):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.15, 0.28)
        L.box((0.12, 0.012, 0.02), at=(math.cos(a) * r, H - 0.04, math.sin(a) * r), rot=(rng.uniform(-20, 20), rng.uniform(0, 180), 0),
              mat='Straw', bevel=0, name='straw_tuft')
    # heap of rough gems (each a little cluster of crystals)
    spots = [(0.0, 0.0, 1.0), (0.14, 0.08, 0.8), (-0.13, 0.1, 0.8), (0.1, -0.13, 0.8), (-0.12, -0.12, 0.75),
             (0.2, -0.02, 0.6), (-0.21, 0.0, 0.6), (0.02, 0.2, 0.65), (-0.03, -0.21, 0.6), (0.2, 0.19, 0.5),
             (-0.2, 0.2, 0.5), (0.21, -0.2, 0.5), (-0.2, -0.2, 0.5)]
    for k, (x, z, sc) in enumerate(spots):
        m = K.GEM_MATS[k % 7]
        base = H - 0.05 + sc * 0.06
        n = 3 if sc > 0.7 else 2
        for j in range(n):
            ln = rng.uniform(0.12, 0.19) * sc
            K.crystal(L, (x + rng.uniform(-0.02, 0.02), base, z + rng.uniform(-0.02, 0.02)), ln, ln * rng.uniform(0.22, 0.3),
                      rng.uniform(5, 40) * (0.5 if j == 0 else 1.2), rng.uniform(0, 360), mat=m, seed=k * 5 + j)
