# cat_flowers — Biscuit's flower crown: a ring of little daisies and buttercups with leaves. Origin = the ring's centre
# where it rests on her head, front +Z. ~0.16 across.
import math
import random
import buildkit as K

MATS_EXTRA = {
    'Petal':     ('#f6f2ea', 0.0, 0.6, None, 0),
    'PetalPink': ('#f2a6c0', 0.0, 0.6, None, 0),
    'Buttercup': ('#f4c430', 0.0, 0.5, None, 0),
    'LeafGreen': ('#4f8a3a', 0.0, 0.7, None, 0),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(3)
    L.torus(0.07, 0.008, at=(0, 0, 0), axis='y', mat='LeafGreen', segs=18, ring=4, name='vine')
    for k in range(8):
        a = k / 8 * 2 * math.pi
        x, z = math.cos(a) * 0.072, math.sin(a) * 0.072
        petal = 'PetalPink' if k % 3 == 1 else 'Petal'
        for p in range(5):
            b = p / 5 * 2 * math.pi
            L.sphere(0.011, at=(x + math.cos(b) * 0.012, 0.01, z + math.sin(b) * 0.012), scale=(1.0, 0.4, 1.0), mat=petal, segs=6, rings=3, name='petal')
        L.sphere(0.007, at=(x, 0.013, z), mat='Buttercup', segs=6, rings=3, name='heart')
        L.sphere(0.012, at=(math.cos(a + 0.4) * 0.075, 0.002, math.sin(a + 0.4) * 0.075), scale=(1.4, 0.3, 0.6), rot=(0, -math.degrees(a), 0),
                 mat='LeafGreen', segs=6, rings=3, name='leaf')
    K.finish_building(L, bake=False)
