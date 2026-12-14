# npc_trader — Gem Market: Zibble, the goblin trader. Big green head, huge pointy ears with gold hoops, hooked nose,
# toothy grin with one gold tooth, a saffron turban with a big jewel and a feather, striped scarf + sash, purple
# vest, baggy teal pants, curly-toed slippers, a pack frame with a rolled rug and a copper pot on his back, a gold
# coin in his right hand and a jingling coin pouch in his left.
# Origin = floor center, ~0.8 × 1.45 × 0.6, front +Z. Articulated (see character_common.Rig):
#   trader (root) → body  pivot (0, 0, 0)        whole figure incl. legs + backpack
#                    ├ head   pivot (0, 0.93, 0.03)   neck (look = rotation.y, nod = rotation.x)
#                    ├ arm_l  pivot (0.21, 0.85, 0)    shoulder (l = +X = his left, coin pouch)
#                    └ arm_r  pivot (-0.21, 0.85, 0)   raise forward = negative rotation.x (shows the coin)
import math
import character_common as C

NAME = 'npc_trader'
TORSO = [  # (rx, y, rz, dz)
    (0.19, 0.38, 0.15, 0.0), (0.245, 0.5, 0.2, 0.03), (0.24, 0.64, 0.19, 0.03), (0.2, 0.77, 0.155, 0.0),
    (0.16, 0.86, 0.12, -0.01), (0.07, 0.94, 0.07, 0.0)]


def mats(L):
    C.common_mats(L)
    C.material(L, 'SkinGoblin', '#7fa35a', 0.0, 0.6, tex=('#5f8440', '#93b86a', 81))
    C.material(L, 'SkinGoblinInner', '#c77f74', 0.0, 0.6)
    C.material(L, 'EyeYellow', '#ecd77a', 0.0, 0.3)
    C.material(L, 'Turban', '#d9862b', 0.0, 0.9, tex=('#9a5416', '#f0a848', 82))
    C.material(L, 'VestPurple', '#5b3a7a', 0.0, 0.85, tex=('#36204a', '#7a5498', 83))
    C.material(L, 'PantsTeal', '#2f7a72', 0.0, 0.9, tex=('#1a4a44', '#4a9a90', 84))
    C.material(L, 'ShirtCream', '#e2d3b0', 0.0, 0.9)
    C.material(L, 'SlipperRed', '#a83228', 0.0, 0.7)
    C.material(L, 'HairDark', '#2a2220', 0.0, 0.8)
    C.material(L, 'WoodFrame', '#4f3320', 0.0, 0.85)


def ear(L, s):
    """Big flattened pointy ear sticking out sideways and up; gold hoop on the lobe."""
    prof = [(0.03, 0.0, 0.05), (0.05, 0.06, 0.075), (0.045, 0.13, 0.06), (0.025, 0.19, 0.035), (0.004, 0.24, 0.006)]
    at = (s * 0.14, 1.08, 0.02)
    rot = (0, s * 15, -s * 68)
    C.ell_loft(L, [(p[0], p[1], p[2]) for p in prof], segs=8, mat='SkinGoblin', at=at, rot=rot, name='ear')
    C.ell_loft(L, [(p[0] * 0.5, p[1] + 0.02, p[2] * 0.6, 0.022) for p in prof[:-1]], segs=6, mat='SkinGoblinInner',
               at=at, rot=rot, name='ear_inner')
    L.torus(0.03, 0.006, at=(s * 0.19, 1.04, 0.05), axis='z', rot=(0, s * 20, 0), mat='Gold', segs=8, ring=3,
            name='earring')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        # curly-toed slippers + baggy pants
        for s in (-1, 1):
            C.ellipsoid(L, 1.0, at=(s * 0.1, 0.045, 0.04), scale=(0.065, 0.045, 0.115), mat='SlipperRed', segs=10, rings=6,
                        name='slipper')
            L.tube([(s * 0.1, 0.05, 0.13), (s * 0.1, 0.06, 0.2), (s * 0.1, 0.1, 0.24), (s * 0.1, 0.14, 0.22)], 0.03,
                   mat='SlipperRed', segs=6, radii=[0.04, 0.03, 0.02, 0.008], name='curl')
            L.sphere(0.014, at=(s * 0.1, 0.14, 0.22), mat='Gold', segs=6, rings=4, name='bell')
            C.limb(L, (s * 0.1, 0.08, 0.0), (s * 0.11, 0.44, 0.0), 0.06, 0.1, mat='PantsTeal', segs=8, steps=3,
                   bulge=0.35, name='leg')
            L.torus(0.055, 0.015, at=(s * 0.1, 0.09, 0.0), axis='y', mat='VestPurple', segs=8, ring=3, name='ankle_cuff')
        # pear torso (shirt) + purple vest open at the front
        C.ell_loft(L, TORSO, segs=16, mat='ShirtCream', name='torso')
        C.front_panel(L, TORSO, 0.42, 0.88, math.pi - 0.32, math.pi - 0.62, off=0.012, nu=12, nv=4, mat='VestPurple',
                      center=math.pi, name='vest')
        # striped sash around the belly with a knot and hanging ends
        L.torus(0.25, 0.04, at=(0, 0.47, 0.03), axis='y', mat='Canvas', segs=16, ring=4, scale_minor=(0.6, 1.3),
                name='sash')
        C.ellipsoid(L, 1.0, at=(0.12, 0.46, 0.22), scale=(0.05, 0.045, 0.035), mat='Canvas', segs=8, rings=5,
                    name='knot')
        for k, dx in enumerate((0.1, 0.15)):
            L.box((0.06, 0.18, 0.015), at=(dx, 0.36, 0.22 - k * 0.02), rot=(-8, 0, 10 + k * 12), mat='Canvas',
                  bevel=0.004, segs=1, name='sash_end')
        # scarf around the neck, one end over the chest
        L.torus(0.12, 0.045, at=(0, 0.88, 0.01), axis='y', rot=(-8, 0, 0), mat='Canvas', segs=12, ring=5, name='scarf')
        L.box((0.07, 0.2, 0.02), at=(-0.07, 0.76, 0.17), rot=(-15, 0, -8), mat='Canvas', bevel=0.005, segs=1,
              name='scarf_end')
        # pack frame on his back: sack, rolled rug on top, copper pot hanging on the side
        for s in (-1, 1):
            L.box((0.03, 0.62, 0.03), at=(s * 0.15, 0.75, -0.2), rot=(-6, 0, 0), mat='WoodFrame', bevel=0, segs=1,
                  name='frame_post')
            L.cyl(0.012, 0.22, at=(s * 0.12, 0.82, -0.06), axis='z', rot=(-30, 0, 0), mat='Leather', segs=4,
                  name='pack_strap')
        for y in (0.52, 0.98):
            L.box((0.34, 0.03, 0.03), at=(0, y, -0.2 - (y - 0.75) * 0.1), mat='WoodFrame', bevel=0, segs=1,
                  name='frame_bar')
        C.blob(L, (0.3, 0.36, 0.16), at=(0, 0.72, -0.24), mat='Leather', levels=1, name='sack')
        L.cyl(0.075, 0.44, at=(0, 1.06, -0.21), axis='x', mat='Canvas', segs=10, uv_tiles=2, name='rug')
        for s in (-1, 1):
            L.cyl(0.078, 0.025, at=(s * 0.12, 1.06, -0.21), axis='x', mat='Rope', segs=10, name='rug_tie')
        L.lathe([(0.0, 0.0), (0.055, 0.005), (0.075, 0.05), (0.07, 0.09), (0.05, 0.1), (0.06, 0.11), (0.0, 0.11)],
                at=(0.21, 0.5, -0.22), mat='Copper', segs=10, name='pot')
        L.torus(0.04, 0.005, at=(0.21, 0.63, -0.22), axis='x', mat='IronBlack', segs=8, ring=3, name='pot_handle')
    with rig.joint('head', pivot=(0, 0.93, 0.03), parent='body'):
        C.ellipsoid(L, 1.0, at=(0, 1.08, 0.05), scale=(0.165, 0.15, 0.155), mat='SkinGoblin', segs=12, rings=8,
                    name='skull')
        # jowly jaw for the grin
        C.ellipsoid(L, 1.0, at=(0, 1.0, 0.08), scale=(0.14, 0.08, 0.12), mat='SkinGoblin', segs=10, rings=5, name='jaw')
        for s in (-1, 1):
            ear(L, s)
            C.eye(L, (s * 0.065, 1.115, 0.175), r=0.032, look=(s * -0.1, 0.05, 1), white='EyeYellow', pr=0.5, name='eye')
            C.blob(L, (0.075, 0.025, 0.03), at=(s * 0.068, 1.16, 0.19), rot=(0, 0, s * 20), mat='HairDark', levels=1,
                   name='brow')
        # hooked nose
        C.limb(L, (0, 1.1, 0.19), (0, 1.05, 0.27), 0.04, 0.03, mat='SkinGoblin', segs=8, steps=1, name='nose')
        L.sphere(0.032, at=(0, 1.04, 0.27), scale=(1, 1, 1), mat='SkinGoblin', segs=8, rings=6, name='nose_tip')
        # toothy grin with one gold tooth
        C.ellipsoid(L, 1.0, at=(0, 0.985, 0.18), scale=(0.1, 0.03, 0.035), rot=(0, 0, 0), mat='Soot', segs=10, rings=5,
                    name='mouth')
        for k, x in enumerate((-0.06, -0.02, 0.02, 0.06)):
            L.box((0.03, 0.028, 0.012), at=(x, 0.997, 0.212 - abs(x) * 0.35), rot=(0, x * 330, 0),
                  mat='Gold' if k == 2 else 'EyeWhite', bevel=0, segs=1, name='tooth')
        # turban: wrapped bands + crown, jewel brooch and a feather
        for k, (r, y, tilt) in enumerate(((0.17, 1.2, 6), (0.165, 1.26, -8), (0.15, 1.31, 10))):
            L.torus(r, 0.05, at=(0, y, 0.03), axis='y', rot=(tilt, 0, tilt * 0.6), mat='Turban', segs=14, ring=5,
                    scale_minor=(1.0, 0.85), name='turban_wrap')
        L.lathe([(0.15, 1.2), (0.15, 1.32), (0.12, 1.38), (0.06, 1.405), (0.0, 1.41)], at=(0, 0, 0.03), mat='Turban',
                segs=16, name='turban_top')
        L.torus(0.04, 0.01, at=(0, 1.25, 0.22), axis='z', rot=(-10, 0, 0), mat='Gold', segs=12, ring=4,
                name='brooch')
        L.lathe([(0.0, -0.03), (0.035, 0.0), (0.025, 0.016), (0.0, 0.018)], at=(0, 1.25, 0.215), rot=(80, 0, 0),
                mat='Emissive_Gem', segs=8, smooth=False, name='turban_gem')
        L.tube([(0.0, 1.27, 0.2), (0.02, 1.34, 0.17), (0.05, 1.4, 0.12), (0.09, 1.44, 0.06)], 0.02, mat='PantsTeal',
               segs=6, radii=[0.012, 0.03, 0.025, 0.006], name='feather')
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.21, 0.85, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            elbow = (s * 0.27, 0.66, 0.0)
            wrist = (s * 0.28, 0.5, 0.1) if s > 0 else (s * 0.27, 0.56, 0.18)
            # puffy shirt sleeve + green forearm + big hand
            C.ellipsoid(L, 1.0, at=(s * 0.245, 0.75, 0.0), scale=(0.07, 0.11, 0.07), rot=(0, 0, s * 15),
                        mat='ShirtCream', segs=8, rings=6, name='sleeve')
            L.torus(0.05, 0.016, at=elbow, axis='y', mat='VestPurple', segs=8, ring=4, name='cuff')
            C.limb(L, elbow, wrist, 0.048, 0.042, mat='SkinGoblin', segs=8, steps=1, name='forearm')
            hand = (wrist[0], wrist[1] - 0.05, wrist[2] + 0.02) if s > 0 else (wrist[0], wrist[1] - 0.02, wrist[2] + 0.05)
            C.mitten(L, hand, s, size=0.1, mat='SkinGoblin', rot=(-15 if s > 0 else -55, 0, 0))
            if s > 0:   # coin pouch hanging from the left hand
                C.ellipsoid(L, 1.0, at=(hand[0], hand[1] - 0.1, hand[2]), scale=(0.07, 0.075, 0.065), mat='Leather',
                            segs=10, rings=6, name='pouch')
                L.torus(0.025, 0.008, at=(hand[0], hand[1] - 0.04, hand[2]), axis='y', mat='Gold', segs=8, ring=4,
                        name='pouch_tie')
                L.cyl(0.02, 0.006, at=(hand[0] + 0.03, hand[1] - 0.03, hand[2] + 0.05), axis='z', rot=(20, 30, 0),
                      mat='Gold', segs=8, name='coin')
            else:       # gold coin held up between finger and thumb
                L.cyl(0.032, 0.008, at=(hand[0] + 0.01, hand[1] + 0.05, hand[2] + 0.06), axis='z', rot=(-20, 20, 0),
                      mat='Gold', segs=12, name='coin')
    rig.install()
