# weapon_rusty_shortsword — common. Origin = grip (where the hand holds), blade along +Y to y≈0.85, pommel below
# (y≈-0.12). Cutting edges face +/-Z (the swing leads with +Z), flat of the blade faces +/-X.
# Pitted rusty iron blade with paler honed edges, plain iron guard, wheel pommel, worn leather grip.
import gearkit as G


def build(L):
    L.cyl(0.034, 0.03, at=(0, -0.1, 0), axis='x', mat='IronRusty', segs=10, bevel=0.006, bsegs=1, name='pommel')
    L.cyl(0.016, 0.03, at=(0, -0.075, 0), mat='IronRusty', segs=8, name='pommel_neck')
    G.grip(L, -0.07, 0.058, 0.018, mat='Leather', wrap='Rope', turns=4.5)
    L.cyl(0.021, 0.012, at=(0, 0.062, 0), mat='IronRusty', segs=10, name='collar')
    # straight guard along Z with flared ends
    L.box((0.032, 0.026, 0.14), at=(0, 0.078, 0), mat='IronRusty', bevel=0.006, segs=1, name='guard')
    for s in (1, -1):
        L.box((0.036, 0.034, 0.026), at=(0, 0.08, s * 0.08), mat='IronRusty', bevel=0.007, segs=1, name='guard_end')
    G.blade(L, 0.09, 0.85, 0.04, 0.008, tip=0.13, core='IronRusty', edge='SteelDark', edge_frac=0.3,
            fuller='IronBlack', fuller_w=0.008)
