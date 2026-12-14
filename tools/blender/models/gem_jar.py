# gem_jar — origin = floor centre, 0.24 × 0.32 × 0.24. A cosy glass storage jar (alpha-blended `GlassClear`) with a
# cork stopper, brass neck band and a little paper tag, holding a pile of glowing gems (`Emissive_Gem`: tinted per gem
# by the game). Kept light (~450 triangles): a Vault shelf holds 20.
import math
import random
import townkit as T


def build(L):
    T.mats(L)
    rng = random.Random(3)
    L.lathe([(0.0, 0.0), (0.085, 0.0), (0.105, 0.02), (0.11, 0.08), (0.108, 0.2), (0.09, 0.235), (0.07, 0.25),
             (0.068, 0.265), (0.0, 0.265)], mat='GlassClear', segs=14, name='jar')
    L.cyl(0.076, 0.022, at=(0, 0.255, 0), axis='y', mat='Brass', segs=14, name='band')
    L.cyl(0.062, 0.06, at=(0, 0.29, 0), axis='y', r2=0.068, mat='Cork', segs=12, name='cork')
    L.cyl(0.004, 0.08, at=(0.07, 0.235, 0.03), axis='y', rot=(0, 0, 25), mat='Rope', segs=4, name='string')
    L.box((0.05, 0.035, 0.004), at=(0.088, 0.19, 0.06), rot=(0, 30, 8), mat='Paper', bevel=0, name='tag')
    # gem pile
    L.cyl(0.095, 0.03, at=(0, 0.03, 0), axis='y', r2=0.085, mat='Emissive_Gem', segs=10, name='gem_bed')
    for k in range(8):
        a = rng.uniform(0, 2 * math.pi)
        rr = rng.uniform(0.0, 0.06)
        T.chunk(L, (math.cos(a) * rr, 0.055 + rng.uniform(0.0, 0.05) + (0.03 if rr < 0.03 else 0), math.sin(a) * rr),
                rng.uniform(0.025, 0.035), seed=50 + k, mat='Emissive_Gem', squash=0.9, sub=1, name='gem')
