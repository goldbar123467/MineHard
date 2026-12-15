# npc_cat — Biscuit, the mine cat: a chunky ginger tabby with cream socks, chest and muzzle, a red collar with a
# brass bell. Origin = floor centre under the body, front +Z, ~0.62 m long, 0.36 m to the ear tips.
# Articulated (see character_common.Rig):
#   npc_cat (root) → body   pivot (0, 0.2, 0)            torso centre (pitch = rotation.x for sitting / loafing)
#                     ├ head    pivot (0, 0.27, 0.17)      neck (nod = rotation.x, look = rotation.y, tilt = z)
#                     │   └ eyes   pivot (0, 0.3, 0.27)    the eye line (scale.y → 0.1 closes them: blinks, naps)
#                     ├ leg_fl / leg_fr   pivot (±0.065, 0.17, 0.13)   shoulders (stride = rotation.x)
#                     ├ leg_bl / leg_br   pivot (±0.07, 0.17, -0.14)   hips
#                     └ tail1 pivot (0, 0.24, -0.22) → tail2 → tail3 (sway = rotation.y/z, lift = rotation.x)
# Rest pose: standing, tail held up in a gentle question mark.
import math
import character_common as C

NAME = 'npc_cat'


def mats(L):
    C.common_mats(L)
    C.material(L, 'FurGinger', '#d98a3e', 0.0, 0.85, tex=('#b4652a', '#efa65a', 41))
    C.material(L, 'FurStripe', '#a5541f', 0.0, 0.9)
    C.material(L, 'FurCream', '#f4e4c6', 0.0, 0.85, tex=('#e2cda6', '#fff4e0', 42))
    C.material(L, 'NosePink', '#e88f8f', 0.0, 0.5)
    C.material(L, 'EarPink', '#e9a49a', 0.0, 0.7)
    C.material(L, 'CatEye', '#7fbf4a', 0.0, 0.2)
    C.material(L, 'CollarRed', '#b8322a', 0.0, 0.55)
    C.material(L, 'BellBrass', '#d8a743', 0.85, 0.3)


def leg(L, x, z, front):
    """One leg from the shoulder/hip pivot (x, 0.17, z) down to a cream paw on the floor."""
    top = (x, 0.17, z)
    mid = (x * 1.05, 0.09, z + (0.012 if front else -0.02))
    foot = (x * 1.05, 0.03, z + (0.02 if front else 0.0))
    C.limb(L, top, mid, 0.04 if front else 0.05, 0.033, mat='FurGinger', segs=8, steps=2, bulge=0.15, name='leg_up')
    C.limb(L, mid, foot, 0.033, 0.03, mat='FurCream', segs=8, steps=1, name='leg_sock')
    C.ellipsoid(L, 1.0, at=(foot[0], 0.022, foot[2] + 0.015), scale=(0.036, 0.024, 0.045), mat='FurCream', segs=10, rings=6,
                name='paw')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    # ------------------------------------------------------------------ body
    with rig.joint('body', pivot=(0, 0.2, 0)):
        C.ellipsoid(L, 1.0, at=(0, 0.2, -0.01), scale=(0.105, 0.095, 0.2), mat='FurGinger', segs=14, rings=10, name='torso')
        C.ellipsoid(L, 1.0, at=(0, 0.215, 0.11), scale=(0.095, 0.095, 0.1), mat='FurGinger', segs=14, rings=8, name='chest')
        C.ellipsoid(L, 1.0, at=(0, 0.19, 0.15), scale=(0.07, 0.075, 0.06), mat='FurCream', segs=12, rings=8, name='bib')
        C.ellipsoid(L, 1.0, at=(0, 0.15, 0.0), scale=(0.075, 0.05, 0.15), mat='FurCream', segs=12, rings=6, name='belly')
        C.ellipsoid(L, 1.0, at=(0, 0.19, -0.14), scale=(0.1, 0.09, 0.1), mat='FurGinger', segs=14, rings=8, name='haunch')
        # tabby stripes: flat darker bands lying on the back (read from above, where you see a cat from)
        for k, z in enumerate((-0.11, -0.055, 0.0, 0.055)):
            f = math.sqrt(max(0.0, 1 - ((z + 0.01) / 0.2) ** 2))
            y = 0.2 + 0.095 * f
            C.ellipsoid(L, 1.0, at=(0, y - 0.01, z), scale=(0.058 * f, 0.013, 0.015), mat='FurStripe', segs=10, rings=4,
                        name='stripe')
        # collar + bell
        L.torus(0.07, 0.012, at=(0, 0.262, 0.17), axis='z', rot=(-58, 0, 0), mat='CollarRed', segs=16, ring=5, name='collar')
        L.sphere(0.017, at=(0, 0.205, 0.215), mat='BellBrass', segs=10, rings=6, name='bell')
        L.torus(0.006, 0.0025, at=(0, 0.224, 0.214), axis='x', mat='BellBrass', segs=6, ring=3, name='bell_loop')
    # ------------------------------------------------------------------ head
    with rig.joint('head', pivot=(0, 0.27, 0.17), parent='body'):
        C.ellipsoid(L, 1.0, at=(0, 0.31, 0.23), scale=(0.106, 0.09, 0.095), mat='FurGinger', segs=14, rings=10, name='skull')
        for s in (-1, 1):  # cheek fluff
            C.ellipsoid(L, 1.0, at=(s * 0.06, 0.285, 0.255), scale=(0.045, 0.04, 0.04), mat='FurGinger', segs=10, rings=6,
                        name='cheek')
        C.ellipsoid(L, 1.0, at=(0, 0.283, 0.305), scale=(0.05, 0.035, 0.034), mat='FurCream', segs=12, rings=8, name='muzzle')
        C.ellipsoid(L, 1.0, at=(0, 0.264, 0.297), scale=(0.03, 0.02, 0.025), mat='FurCream', segs=10, rings=6, name='chin')
        L.sphere(0.012, at=(0, 0.297, 0.337), scale=(1.3, 0.8, 0.8), mat='NosePink', segs=8, rings=5, name='nose')
        # ears: a fur cone with a pink inside, leaning out a little
        for s in (-1, 1):
            base = (s * 0.056, 0.372, 0.21)
            L.cyl(0.036, 0.075, at=(base[0] + s * 0.008, base[1] + 0.03, base[2]), axis='y', r2=0.003, rot=(-8, 0, -s * 16),
                  mat='FurGinger', segs=4, name='ear')
            L.cyl(0.024, 0.056, at=(base[0] + s * 0.006, base[1] + 0.026, base[2] + 0.012), axis='y', r2=0.002,
                  rot=(-8, 0, -s * 16), mat='EarPink', segs=4, name='ear_in')
        # forehead "M" stripes
        for s in (-1, 0, 1):
            L.box((0.008, 0.004, 0.04), at=(s * 0.022, 0.385 - abs(s) * 0.006, 0.255), rot=(-25, s * 12, 0), mat='FurStripe',
                  bevel=0, name='m_stripe')
        # whiskers
        for s in (-1, 1):
            for k in (-1, 1):
                L.box((0.09, 0.002, 0.002), at=(s * 0.08, 0.285 + k * 0.006, 0.318), rot=(0, s * 12, s * k * 8),
                      mat='EyeWhite', bevel=0, name='whisker')
    with rig.joint('eyes', pivot=(0, 0.322, 0.31), parent='head'):
        for s in (-1, 1):
            C.ellipsoid(L, 1.0, at=(s * 0.042, 0.322, 0.308), scale=(0.026, 0.03, 0.015), rot=(0, s * 14, 0), mat='CatEye',
                        segs=10, rings=6, name='eye')
            C.ellipsoid(L, 1.0, at=(s * 0.043, 0.322, 0.32), scale=(0.008, 0.023, 0.006), rot=(0, s * 14, 0), mat='EyeDark',
                        segs=8, rings=5, name='pupil')
            L.sphere(0.0055, at=(s * 0.042 + 0.007, 0.332, 0.324), mat='EyeWhite', segs=6, rings=4, name='glint')
    # ------------------------------------------------------------------ legs
    for jn, x, z, front in (('leg_fl', 0.062, 0.12, True), ('leg_fr', -0.062, 0.12, True),
                            ('leg_bl', 0.068, -0.14, False), ('leg_br', -0.068, -0.14, False)):
        with rig.joint(jn, pivot=(x, 0.17, z), parent='body'):
            leg(L, x, z, front)
    # ------------------------------------------------------------------ tail: three segments rising behind
    pts = [(0, 0.24, -0.21), (0, 0.3, -0.29), (0, 0.39, -0.32), (0, 0.46, -0.29)]
    radii = [0.03, 0.027, 0.024, 0.02]
    for k in range(3):
        name = 'tail%d' % (k + 1)
        parent = 'body' if k == 0 else 'tail%d' % k
        with rig.joint(name, pivot=pts[k], parent=parent):
            C.limb(L, pts[k], pts[k + 1], radii[k], radii[k + 1], mat='FurGinger' if k < 2 else 'FurStripe', segs=8,
                   steps=2, name='tail')
            L.sphere(radii[k + 1], at=pts[k + 1], mat='FurGinger' if k < 2 else 'FurCream', segs=8, rings=5, name='tail_joint')
            if k == 2:
                C.ellipsoid(L, 1.0, at=(0, 0.475, -0.28), scale=(0.022, 0.03, 0.022), mat='FurCream', segs=8, rings=5,
                            name='tail_tip')
    rig.install()
