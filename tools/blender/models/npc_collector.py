# npc_collector — Gem Market: Sir Alder Quill, the tall old collector. Stooped, long plum frock coat over a gold
# brocade waistcoat, white cravat, white mutton chops + handlebar mustache, long nose, gold monocle on his left
# eye, a top hat with a jewel pinned to its band, white gloves, and a gold-knobbed cane in his left hand.
# Origin = floor center, ~0.8 × 1.75 × 0.6, front +Z. Articulated (see character_common.Rig):
#   collector (root) → body  pivot (0, 0, 0)        whole figure incl. legs + coat
#                       ├ head   pivot (0, 1.31, 0.03)   neck (look = rotation.y, nod = rotation.x)
#                       ├ arm_l  pivot (0.2, 1.2, 0)      shoulder (l = +X = his left, holds the cane)
#                       └ arm_r  pivot (-0.2, 1.2, 0)     raise forward = negative rotation.x
import character_common as C

NAME = 'npc_collector'
COAT = [  # (rx, y, rz, dz)
    (0.29, 0.3, 0.22, -0.02), (0.23, 0.56, 0.17, -0.01), (0.17, 0.8, 0.125, 0.0), (0.185, 1.0, 0.135, 0.01),
    (0.195, 1.15, 0.135, 0.0), (0.15, 1.24, 0.11, -0.005), (0.06, 1.31, 0.06, 0.02)]


def mats(L):
    C.common_mats(L)
    C.material(L, 'SkinPale', '#e9c3a6', 0.0, 0.6)
    C.material(L, 'SkinPaleNose', '#e3a990', 0.0, 0.5)
    C.material(L, 'HairWhite', '#e9e5dc', 0.0, 0.8, tex=('#b8b2a6', '#fbf8f2', 71))
    C.material(L, 'CoatPlum', '#4c2442', 0.0, 0.85, tex=('#2c1026', '#6a3a5e', 72))
    C.material(L, 'Brocade', '#b38a2c', 0.3, 0.5, tex=('#6e5218', '#e0b84c', 73))
    C.material(L, 'Linen', '#ece6d6', 0.0, 0.8)
    C.material(L, 'TrouserGrey', '#55565e', 0.0, 0.9, tex=('#34353c', '#73747e', 74))
    C.material(L, 'HatBlack', '#1c1a1f', 0.1, 0.55, tex=('#0e0d10', '#2e2b33', 75))


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        # pointy shoes + thin trouser legs
        for s in (-1, 1):
            C.blob(L, (0.12, 0.08, 0.27), at=(s * 0.095, 0.04, 0.05), taper=(0.8, 0.9), mat='PaintBlack', levels=2,
                   name='shoe')
            C.limb(L, (s * 0.095, 0.07, 0.0), (s * 0.1, 0.62, 0.0), 0.055, 0.065, mat='TrouserGrey', segs=8, steps=1,
                   name='leg')
        # long frock coat (closed below the waist, open over the waistcoat above)
        C.ell_loft(L, COAT, segs=16, mat='CoatPlum', name='coat')
        L.torus(0.29, 0.018, at=(0, 0.31, -0.02), axis='y', mat='CoatPlum', segs=16, ring=4, scale_minor=(1.0, 1.6),
                name='hem')
        C.front_panel(L, COAT, 0.78, 1.21, 0.42, 0.5, off=0.006, nu=6, nv=4, mat='Brocade', thick=0.0, name='waistcoat')
        # the coat parts below the waist: trousers show through the split
        C.front_panel(L, COAT, 0.29, 0.8, 0.2, 0.0, off=0.004, nu=2, nv=3, mat='TrouserGrey', thick=0.0, name='split')
        for s in (-1, 1):
            L.box((0.1, 0.022, 0.03), at=(s * 0.15, 0.66, 0.15), rot=(0, s * 40, -s * 6), mat='CoatPlum', bevel=0.006,
                  segs=1, name='pocket_flap')
        # lapels
        for s in (-1, 1):
            L.box((0.07, 0.3, 0.02), at=(s * 0.09, 1.07, 0.14), rot=(-12, s * 28, -s * 14), mat='CoatPlum', bevel=0.008,
                  segs=1, taper=(1.4, 1.0), name='lapel')
            L.sphere(0.014, at=(s * 0.09, 0.84, 0.13), mat='Gold', segs=6, rings=4, name='coat_button')
        for k in range(3):
            L.sphere(0.011, at=(0.0, 0.85 + k * 0.09, 0.14 + 0.01 * k), mat='Gold', segs=6, rings=4, name='button')
        # pocket watch chain across the waistcoat
        L.tube([(0.0, 0.95, 0.148), (0.04, 0.92, 0.147), (0.08, 0.93, 0.142), (0.11, 0.96, 0.13)], 0.005, mat='Gold',
               segs=4, name='watch_chain')
        # high collar + cravat
        L.torus(0.085, 0.028, at=(0, 1.29, 0.0), axis='y', rot=(-10, 0, 0), mat='CoatPlum', segs=12, ring=5,
                scale_minor=(0.7, 1.8), name='collar')
        for s in (-1, 1):
            C.ellipsoid(L, 1.0, at=(s * 0.022, 1.235, 0.115), scale=(0.03, 0.032, 0.022), rot=(0, 0, s * 30), mat='Linen',
                        segs=8, rings=5, name='cravat_bow')
        C.ellipsoid(L, 1.0, at=(0, 1.18, 0.125), scale=(0.03, 0.055, 0.02), rot=(-10, 0, 0), mat='Linen', segs=8,
                    rings=5, name='cravat')
        L.sphere(0.013, at=(0, 1.235, 0.135), mat='Emissive_Gem', segs=6, rings=4, name='cravat_pin')
    with rig.joint('head', pivot=(0, 1.31, 0.03), parent='body'):
        C.ellipsoid(L, 1.0, at=(0, 1.45, 0.05), scale=(0.115, 0.15, 0.125), mat='SkinPale', segs=12, rings=9, name='skull')
        for s in (-1, 1):
            C.ellipsoid(L, 1.0, at=(s * 0.115, 1.45, 0.04), scale=(0.025, 0.045, 0.03), mat='SkinPale', segs=8, rings=5,
                        name='ear')
            C.eye(L, (s * 0.045, 1.475, 0.152), r=0.021, name='eye')
            # heavy white brows, mutton chops, handlebar mustache
            C.blob(L, (0.065, 0.025, 0.035), at=(s * 0.05, 1.505, 0.158), rot=(0, 0, s * 18), mat='HairWhite',
                   levels=1, name='brow')
            C.ellipsoid(L, 1.0, at=(s * 0.095, 1.39, 0.08), scale=(0.045, 0.08, 0.06), mat='HairWhite', segs=8, rings=6,
                        name='chop')
            L.tube([(s * 0.012, 1.405, 0.195), (s * 0.05, 1.395, 0.19), (s * 0.085, 1.4, 0.175), (s * 0.1, 1.425, 0.165)],
                   0.02, mat='HairWhite', segs=6, radii=[0.022, 0.02, 0.012, 0.005], name='mustache')
        # long hooked nose
        C.limb(L, (0, 1.47, 0.16), (0, 1.43, 0.23), 0.026, 0.022, mat='SkinPaleNose', segs=8, steps=1, name='nose')
        L.sphere(0.026, at=(0, 1.425, 0.235), mat='SkinPaleNose', segs=8, rings=5, name='nose_tip')
        # monocle on his left eye (+X) with a short chain
        L.torus(0.032, 0.006, at=(0.045, 1.475, 0.176), axis='z', mat='Gold', segs=12, ring=4, name='monocle')
        L.cyl(0.028, 0.004, at=(0.045, 1.475, 0.177), axis='z', mat='Lens', segs=12, name='monocle_lens')
        L.tube([(0.075, 1.465, 0.17), (0.1, 1.41, 0.16), (0.11, 1.35, 0.13), (0.1, 1.31, 0.11)], 0.004, mat='Gold',
               segs=4, name='monocle_chain')
        # back hair under the hat
        C.ellipsoid(L, 1.0, at=(0, 1.47, -0.03), scale=(0.115, 0.08, 0.08), mat='HairWhite', segs=10, rings=6,
                    name='hair')
        # top hat with a jewel on the band
        L.cyl(0.19, 0.014, at=(0, 1.56, 0.04), axis='y', rot=(-6, 0, 0), mat='HatBlack', segs=18, bevel=0.004, name='brim')
        L.cyl(0.105, 0.18, at=(0, 1.655, 0.03), axis='y', r2=0.115, rot=(-6, 0, 0), mat='HatBlack', segs=16,
              bevel=0.006, name='crown')
        L.cyl(0.11, 0.03, at=(0, 1.585, 0.038), axis='y', r2=0.109, rot=(-6, 0, 0), mat='CoatPlum', segs=16,
              name='hat_band')
        L.lathe([(0.0, -0.02), (0.024, 0.0), (0.017, 0.012), (0.0, 0.014)], at=(0, 1.585, 0.15), rot=(84, 0, 0),
                mat='Emissive_Gem', segs=8, smooth=False, name='hat_gem')
        L.torus(0.026, 0.005, at=(0, 1.585, 0.148), axis='z', rot=(-6, 0, 0), mat='Gold', segs=10, ring=4,
                name='gem_setting')
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.2, 1.2, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            elbow = (s * 0.265, 0.95, -0.02)
            wrist = (s * 0.3, 0.74, 0.08) if s > 0 else (s * 0.28, 0.72, 0.05)
            L.sphere(0.065, at=sh, mat='CoatPlum', segs=8, rings=5, name='shoulder')
            C.limb(L, sh, elbow, 0.06, 0.055, mat='CoatPlum', segs=8, steps=1, name='upper_arm')
            L.sphere(0.055, at=elbow, mat='CoatPlum', segs=8, rings=5, name='elbow')
            C.limb(L, elbow, wrist, 0.055, 0.06, mat='CoatPlum', segs=8, steps=1, name='forearm')
            L.torus(0.05, 0.015, at=wrist, axis='y', rot=(-25 if s > 0 else -10, 0, 0), mat='Linen', segs=10, ring=4,
                    name='cuff')
            hand = (wrist[0], wrist[1] - 0.055, wrist[2] + 0.02)
            C.mitten(L, hand, s, size=0.085, mat='Linen', rot=(-15, 0, 0), name='glove')
            if s > 0:   # gold-knobbed cane down to the floor
                L.sphere(0.03, at=(hand[0], hand[1] + 0.035, hand[2] + 0.01), mat='Gold', segs=8, rings=5, name='knob')
                C.limb(L, (hand[0], hand[1], hand[2] + 0.01), (s * 0.36, 0.02, 0.17), 0.013, 0.011, mat='WoodDark', segs=6,
                       steps=1, name='cane')
                L.cyl(0.015, 0.04, at=(s * 0.36, 0.02, 0.17), axis='y', mat='Brass', segs=6, name='ferrule')
    rig.install()
