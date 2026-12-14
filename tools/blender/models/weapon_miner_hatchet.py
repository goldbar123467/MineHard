# weapon_miner_hatchet — common. Origin = grip, haft along +Y (-0.08 → 0.70), head at the top: cutting edge toward
# +Z (z≈0.22), flat hammer poll toward -Z. Iron head with a honed steel edge, ash haft, leather + rope grip.
import gearkit as G


def head_sec(z, t, yb, yt, zb=None, zt=None):
    zb = z if zb is None else zb
    zt = z if zt is None else zt
    ym = (yb + yt) / 2
    return [(t, yb, zb), (t, ym, z), (t, yt, zt), (-t, yt, zt), (-t, ym, z), (-t, yb, zb)]


def build(L):
    L.lathe([(0.0, -0.08), (0.02, -0.08), (0.027, -0.07), (0.026, -0.05), (0.019, -0.035), (0.018, 0.3),
             (0.02, 0.6), (0.019, 0.70), (0.0, 0.70)], mat='Wood', segs=10, grain_axis=True, uv_tiles=0.5, uv_v=1.2,
            name='haft')
    G.grip(L, -0.03, 0.14, 0.0205, mat='Leather', wrap='Rope', turns=5)
    # head: poll -> eye -> bearded blade
    secs = [
        head_sec(-0.08, 0.024, 0.612, 0.676),
        head_sec(-0.05, 0.027, 0.605, 0.684),
        head_sec(-0.015, 0.03, 0.6, 0.69),
        head_sec(0.03, 0.026, 0.598, 0.69),
        head_sec(0.09, 0.014, 0.585, 0.692),
        head_sec(0.15, 0.009, 0.555, 0.697, zb=0.142, zt=0.148),
        head_sec(0.19, 0.0055, 0.535, 0.7, zb=0.176, zt=0.183),
    ]
    L.loft(secs, mat='Iron', angle=32, name='head')
    L.loft([secs[-1], head_sec(0.22, 0.0015, 0.53, 0.702, zb=0.198, zt=0.208)], mat='Steel', angle=32, name='edge')
    L.box((0.062, 0.016, 0.062), at=(0, 0.69 + 0.004, 0.0), mat='IronBlack', bevel=0.004, segs=1, name='wedge')
    for sx in (-1, 1):
        L.rivet((sx * 0.03, 0.645, -0.03), 'x' if sx > 0 else '-x', r=0.009, h=0.006, mat='Brass')
