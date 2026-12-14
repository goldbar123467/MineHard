# capsule — origin = centre, a 0.3 m gacha capsule. TWO NAMED CHILD NODES split at y = 0 (no rest rotation):
#   capsule_top    — dome in material `Capsule_Shell` (pale: the game tints it by rarity) with a gold star emblem;
#                    origin ON THE BACK HINGE at (0, 0, −0.148): rotation.x < 0 flips the lid open backwards
#   capsule_bottom — cream base with the gold seam band, latch and hinge knuckle; origin at (0, 0, 0)
# The root node is empty (both halves are children).
import math
import townkit as T

R = 0.142
HINGE = (0.0, 0.0, -0.148)


def build(L):
    T.mats(L)
    # top dome + star emblem
    L.sphere(R, at=(0, 0, 0), mat='Capsule_Shell', segs=24, rings=14, hemi=True, name='toppart_shell')
    L.torus(R - 0.004, 0.006, at=(0, 0.012, 0), axis='y', mat='Capsule_Shell', segs=24, ring=5, name='toppart_lip')
    star = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        rr = 0.045 if k % 2 == 0 else 0.019
        star.append((math.cos(a) * rr, math.sin(a) * rr))
    L.prism(star, 0.012, at=(0, R - 0.002, 0), rot=(-90, 0, 0), mat='Coin', name='toppart_star')
    for k in range(4):
        a = k / 4 * 2 * math.pi + math.pi / 4
        L.sphere(0.009, at=(math.cos(a) * 0.1, 0.1, math.sin(a) * 0.1), mat='Coin', segs=6, rings=4, name='toppart_dot')
    L.box((0.03, 0.02, 0.016), at=(0, 0.008, -R - 0.004), mat='Coin', bevel=0.004, segs=1, name='toppart_knuckle')
    # bottom bowl + band + latch + hinge
    L.sphere(R, at=(0, 0, 0), rot=(180, 0, 0), mat='CapsuleBase', segs=24, rings=14, hemi=True, name='botpart_shell')
    L.torus(R + 0.002, 0.008, at=(0, -0.012, 0), axis='y', mat='Coin', segs=24, ring=5, name='botpart_band')
    L.box((0.036, 0.03, 0.016), at=(0, -0.006, R + 0.006), mat='Coin', bevel=0.005, segs=1, name='botpart_latch')
    for x in (-0.026, 0.026):
        L.box((0.018, 0.02, 0.016), at=(x, -0.008, -R - 0.004), mat='Coin', bevel=0.004, segs=1, name='botpart_knuckle')
    L.cyl(0.005, 0.07, at=(0, 0.0, -R - 0.006), axis='x', mat='IronBlack', segs=6, name='botpart_pin')
    T.keep_children(L, [('toppart', 'capsule_top', HINGE), ('botpart', 'capsule_bottom', (0.0, 0.0, 0.0))],
                    empty_root=True)
