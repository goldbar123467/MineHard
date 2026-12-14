# gem_shelf — origin = floor centre, 2.4 × 2.2 × 0.6. The Gem Vault's display shelf: 4 shelves × 5 slots for
# gem_jar. JAR SLOTS (where a gem_jar's floor origin goes): x ∈ {−0.88, −0.44, 0, +0.44, +0.88},
# y (shelf tops) ∈ {0.32, 0.80, 1.28, 1.76}, z = −0.02. Timber sides with brass trim, a planked back, brass slot plates
# on each shelf edge (blank: the game may label them), drawers in the plinth, and a carved crest with a brass gem.
import math
import townkit as T

SLOT_X = (-0.88, -0.44, 0.0, 0.44, 0.88)
SHELF_Y = (0.32, 0.80, 1.28, 1.76)
Z0, Z1 = -0.28, 0.24     # carcass depth


def build(L):
    T.mats(L)
    zc = (Z0 + Z1) / 2
    D = Z1 - Z0
    # sides
    for s in (-1, 1):
        L.box((0.07, 2.02, D), at=(s * 1.155, 1.01, zc), mat='TimberDark', bevel=0.015, segs=1, name='side')
        L.box((0.075, 0.03, D + 0.02), at=(s * 1.155, 0.12, zc), mat='Brass', bevel=0.006, segs=1, name='side_band')
        L.box((0.09, 0.1, D + 0.04), at=(s * 1.155, 0.05, zc), mat='TimberDark', bevel=0.015, segs=1, name='foot')
    # back: vertical boards
    for k in range(9):
        x = -1.0 + k * 0.25
        L.box((0.245, 1.95, 0.03), at=(x, 1.0, Z0 + 0.015), mat='Timber' if k % 2 else 'TimberLight', bevel=0.006, segs=1,
              name='back')
    # plinth with 4 drawers
    L.box((2.24, 0.24, D), at=(0, 0.14, zc), mat='TimberDark', bevel=0.012, segs=1, name='plinth')
    for k in range(4):
        x = -0.825 + k * 0.55
        L.box((0.5, 0.14, 0.02), at=(x, 0.15, Z1 + 0.005), mat='Timber', bevel=0.006, segs=1, name='drawer')
        L.sphere(0.022, at=(x, 0.15, Z1 + 0.025), mat='Brass', segs=8, rings=5, name='knob')
    # shelves + lips + slot plates
    for y in SHELF_Y:
        L.box((2.24, 0.04, D - 0.02), at=(0, y - 0.02, zc + 0.01), mat='TimberLight', bevel=0.008, segs=1, name='shelf')
        L.box((2.24, 0.05, 0.03), at=(0, y - 0.035, Z1 + 0.01), mat='TimberDark', bevel=0.008, segs=1, name='shelf_edge')
        L.cyl(0.008, 2.22, at=(0, y + 0.035, Z1 - 0.005), axis='x', mat='Brass', segs=6, name='guard_rod')
        for x in SLOT_X:
            L.box((0.14, 0.035, 0.006), at=(x, y - 0.035, Z1 + 0.028), mat='Brass', bevel=0, name='slot_plate')
        for x in (-1.12, 1.12):
            L.cyl(0.012, 0.03, at=(x, y + 0.035, Z1 - 0.005), axis='x', mat='Brass', segs=6, name='rod_end')
    # crown: cornice + arched crest + brass gem
    L.box((2.42, 0.08, D + 0.06), at=(0, 2.04, zc + 0.01), mat='TimberDark', bevel=0.02, segs=1, name='cornice')
    L.box((2.36, 0.03, D + 0.04), at=(0, 1.99, zc + 0.01), mat='Brass', bevel=0.006, segs=1, name='cornice_trim')
    crest = [(0.55 * math.cos(math.pi * k / 10), 0.04 + 0.12 * math.sin(math.pi * k / 10)) for k in range(11)]
    L.prism(crest + [(-0.55, 0.0), (0.55, 0.0)], 0.05, at=(0, 2.08, zc), mat='TimberDark', name='crest')
    L.cyl(0.07, 0.03, at=(0, 2.13, zc + 0.03), axis='z', mat='Brass', segs=12, name='medallion')
    L.lathe([(0.0, -0.04), (0.035, 0.0), (0.025, 0.02), (0.0, 0.025)], at=(0, 2.13, zc + 0.05), axis='z', mat='Emissive_Gem',
            segs=8, smooth=False, name='crest_gem')
