# npc_pip — Foreman Larry, the tutorial mentor: a stout gnome-like foreman (~1.2 m) with a bushy ginger beard ending
# in two braids with brass beads, round wire spectacles, a big friendly nose and rosy cheeks, a warm open grin, a
# yellow hard hat with a little brass lamp (Emissive_Glass), a pencil behind his ear, brick-red shirt with rolled
# sleeves, denim overalls, a tool belt (hammer, wrench, pouches, folded map, a rolled plan in the back pouch) and a
# clipboard held in his left hand.
# Origin = floor center, ~0.8 × 1.2 × 0.6, front +Z. Articulated (see character_common.Rig):
#   npc_pip (root) → body  pivot (0, 0, 0)           whole figure incl. legs + tool belt
#                     ├ head   pivot (0, 0.63, 0.02)   neck (look = rotation.y, nod = rotation.x); beard + hat move with it
#                     ├ arm_l  pivot (0.25, 0.555, 0)   shoulder (l = +X = his left), holds the clipboard
#                     └ arm_r  pivot (-0.25, 0.555, 0)  raise forward = negative rotation.x (wave = raise + rotation.z)
import math
import character_common as C
import crew_miner as K

NAME = 'npc_pip'
TORSO = [  # (rx, y, rz, dz)
    (0.17, 0.19, 0.15, 0.0), (0.24, 0.26, 0.21, 0.015), (0.275, 0.35, 0.24, 0.03), (0.28, 0.43, 0.24, 0.035),
    (0.26, 0.51, 0.22, 0.025), (0.215, 0.58, 0.175, 0.01), (0.12, 0.635, 0.1, 0.0)]
HC = (0.0, 0.82, 0.04)        # head center
HR = (0.19, 0.185, 0.175)     # head radii
BC = (0.0, 0.68, 0.115)       # beard (chin) center
BR = (0.205, 0.15, 0.135)


def mats(L):
    K.kit_mats(L)
    C.material(L, 'SkinPip', '#ebb08a', 0.0, 0.6)
    C.material(L, 'NosePip', '#e48b72', 0.0, 0.5)
    C.material(L, 'Ginger', '#b24e1a', 0.0, 0.85)
    C.material(L, 'GingerLight', '#d06a26', 0.0, 0.85)
    C.material(L, 'ShirtMoss', '#5f7d3c', 0.0, 0.85)
    C.material(L, 'Denim', '#42628c', 0.0, 0.85)
    C.material(L, 'DenimDark', '#2f4866', 0.0, 0.85)
    C.material(L, 'HatYellow', '#f6b500', 0.1, 0.42)
    C.material(L, 'Wire', '#6b5a3a', 0.6, 0.4)
    C.material(L, 'PencilYellow', '#f0c040', 0.0, 0.5)
    C.material(L, 'Ink', '#2a3550', 0.0, 0.6)
    C.material(L, 'InkRed', '#b8322a', 0.0, 0.6)


def beard(L):
    C.ellipsoid(L, 1.0, at=BC, scale=BR, mat='Ginger', segs=12, rings=8, name='beard')
    C.ellipsoid(L, 1.0, at=(0, 0.55, 0.19), scale=(0.165, 0.12, 0.1), rot=(-10, 0, 0), mat='Ginger', segs=10, rings=6,
                name='beard_low')
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * 0.165, 0.78, 0.03), scale=(0.06, 0.12, 0.1), rot=(0, 0, s * 10), mat='Ginger',
                    segs=6, rings=4, name='sideburn')
        # fluffy curls on the beard's sides
        C.ellipsoid(L, 1.0, at=(s * 0.15, 0.62, 0.14), scale=(0.075, 0.08, 0.075), mat='Ginger', segs=7, rings=4,
                    name='curl')
        # two braids hanging over the belly, brass beads near the tips
        x = s * 0.058
        for k, (y, z) in enumerate(((0.44, 0.292), (0.395, 0.306))):
            C.ellipsoid(L, 1.0, at=(x * (1 + 0.12 * k), y, z), scale=(0.032, 0.03, 0.026),
                        mat='GingerLight' if k % 2 else 'Ginger', segs=6, rings=4, name='braid')
        L.cyl(0.027, 0.028, at=(x * 1.25, 0.352, 0.31), axis='y', rot=(-10, 0, 0), mat='Brass', segs=8, name='bead')
        L.sphere(0.023, at=(x * 1.3, 0.318, 0.31), scale=(1, 1.35, 1), mat='GingerLight', segs=6, rings=4,
                 name='braid_tip')


def face(L):
    C.ellipsoid(L, 1.0, at=HC, scale=HR, mat='SkinPip', segs=12, rings=8, name='skull')
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * HR[0] * 0.97, 0.82, HC[2]), scale=(0.042, 0.062, 0.032), rot=(0, s * -20, 0),
                    mat='SkinPip', segs=6, rings=4, name='ear')
    K.eyes(L, HC, HR, 0.072, 0.857, 0.034, pr=0.62)
    K.brow(L, HC, HR, 0.078, 0.93, 0.08, 0.028, 'Ginger', tilt=14, off=0.02)
    K.cheeks(L, HC, HR, 0.122, 0.79, 0.036)
    K.nose(L, (0, 0.812, K.surf_z(HC, HR, 0, 0.812, 0.018)), 0.056, 'NosePip')
    # spectacles: two wire rims, bridge, temples back to the ears
    zr = K.surf_z(HC, HR, 0.072, 0.857, 0.02)
    for s in (-1, 1):
        L.torus(0.047, 0.0065, at=(s * 0.074, 0.857, zr), axis='z', rot=(0, s * 14, 0), mat='Wire', segs=10, ring=3,
                name='rim')
        L.tube([(s * 0.118, 0.862, zr - 0.012), (s * 0.17, 0.866, 0.08), (s * 0.19, 0.85, 0.0)], 0.006, mat='Wire',
               segs=4, name='temple')
    L.tube([(-0.03, 0.866, zr + 0.004), (0, 0.874, zr + 0.012), (0.03, 0.866, zr + 0.004)], 0.006, mat='Wire', segs=4,
           name='bridge')
    beard(L)
    # mustache: two big curls sweeping up (happy), the grin peeks out of the beard below it
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * 0.068, 0.772, K.surf_z(BC, BR, s * 0.068, 0.772, 0.02)), scale=(0.085, 0.034, 0.045),
                    rot=(0, s * 22, s * 16), mat='GingerLight', segs=8, rings=5, name='mustache')
        L.sphere(0.026, at=(s * 0.14, 0.795, K.surf_z(BC, BR, s * 0.14, 0.795, 0.0)), mat='GingerLight', segs=6,
                 rings=3, name='mustache_curl')
    K.grin(L, BC, BR, 0.735, 0.062, 0.04, curve=0.016, teeth=True, tongue=True, off=0.004)
    # ginger hair covering the back of the head under the hat
    L.sphere(1.0, at=(0, 0.83, 0.02), rot=(-100, 0, 0), scale=(0.2, 0.19, 0.2), mat='Ginger', segs=12, rings=6,
             hemi=True, name='hair')
    # pencil behind his right ear
    with K.frame(L, (-0.2, 0.885, 0.02), (-35, -8, 0)):
        L.cyl(0.0095, 0.13, axis='z', mat='PencilYellow', segs=6, name='pencil')
        L.cyl(0.0095, 0.025, at=(0, 0, 0.077), axis='z', r2=0.002, mat='WoodFlat', segs=6, name='pencil_tip')
        L.cyl(0.01, 0.018, at=(0, 0, -0.072), axis='z', mat='NosePip', segs=6, name='eraser')


def hard_hat(L):
    with K.frame(L, (0, 0.94, 0.0), (-8, 0, 5)):
        L.lathe([(0.205, 0.0), (0.205, 0.025), (0.198, 0.08), (0.178, 0.14), (0.14, 0.19), (0.08, 0.224), (0.0, 0.234)],
                mat='HatYellow', segs=16, name='hat')
        L.lathe([(0.19, -0.012), (0.252, -0.006), (0.258, 0.006), (0.2, 0.018)], at=(0, 0, 0.012), mat='HatYellow',
                segs=16, name='hat_brim')
        L.torus(0.226, 0.017, axis='x', arc=130, rot=(25, 0, 0), mat='HatYellow', segs=10, ring=3, name='hat_ridge')
        # little brass lamp on the front
        L.box((0.045, 0.06, 0.03), at=(0, 0.085, 0.192), rot=(-22, 0, 0), mat='Brass', bevel=0.008, segs=1,
              name='lamp_bracket')
        L.cyl(0.038, 0.055, at=(0, 0.095, 0.222), axis='z', mat='Brass', segs=10, name='lamp')
        L.cyl(0.031, 0.008, at=(0, 0.095, 0.25), axis='z', mat='Emissive_Glass', segs=10, name='lamp_lens')


def tool_belt(L):
    K.band(L, TORSO, 0.235, 0.295, off=0.03, mat='BeltLeather', name='tool_belt')
    L.box((0.08, 0.065, 0.02), at=K.on_front(L, TORSO, 0, 0.265, 0.042), mat='Brass', bevel=0.008, segs=1,
          name='buckle')
    L.box((0.05, 0.035, 0.022), at=K.on_front(L, TORSO, 0, 0.265, 0.046), mat='BeltLeather', bevel=0.005, segs=1,
          name='buckle_hole')
    # pouches on both hips + one at the back with a rolled plan sticking out
    for s in (-1, 1):
        C.blob(L, (0.09, 0.1, 0.1), at=(s * 0.27, 0.22, 0.08), rot=(0, s * 30, 0), mat='BeltLeather', levels=1,
               name='pouch')
        L.box((0.095, 0.03, 0.105), at=(s * 0.272, 0.275, 0.082), rot=(0, s * 30, 0), mat='WoodDarkFlat', bevel=0.0,
              segs=1, name='pouch_flap')
    C.blob(L, (0.17, 0.12, 0.09), at=(0.02, 0.23, -0.245), mat='BeltLeather', levels=1, name='back_pouch')
    L.cyl(0.03, 0.2, at=(0.08, 0.33, -0.255), axis='y', rot=(0, 0, -22), mat='Paper', segs=8, name='rolled_plan')
    L.torus(0.031, 0.006, at=(0.093, 0.36, -0.255), axis='y', rot=(0, 0, -22), mat='InkRed', segs=8, ring=3,
            name='plan_tie')
    # hammer hanging in a loop on the left side
    L.torus(0.025, 0.008, at=(0.3, 0.255, -0.05), axis='y', mat='Steel', segs=8, ring=3, name='hammer_loop')
    L.cyl(0.014, 0.2, at=(0.3, 0.18, -0.05), axis='y', mat='WoodFlat', segs=6, name='hammer_handle')
    L.box((0.04, 0.04, 0.12), at=(0.3, 0.29, -0.05), mat='SteelDark', bevel=0.008, segs=1, name='hammer_head')
    # wrench tucked on the right
    L.box((0.024, 0.15, 0.012), at=(-0.25, 0.2, 0.14), rot=(0, -35, 8), mat='Steel', bevel=0.004, segs=1,
          name='wrench')
    L.torus(0.022, 0.009, at=(-0.252, 0.29, 0.135), axis='z', rot=(0, -35, 0), mat='Steel', segs=8, ring=3, arc=290,
            name='wrench_jaw')
    # folded map tucked in the belt front-right
    L.box((0.085, 0.1, 0.014), at=K.on_front(L, TORSO, -0.12, 0.3, 0.045), rot=(-8, -22, 6), mat='Paper', bevel=0.003,
          segs=1, name='map')
    L.box((0.087, 0.01, 0.016), at=K.on_front(L, TORSO, -0.12, 0.32, 0.047), rot=(-8, -22, 6), mat='InkRed',
          bevel=0.0, segs=1, name='map_line')


def clipboard(L):
    with K.frame(L, (0.17, 0.335, 0.272), (-15, 30, 0)):
        L.box((0.2, 0.27, 0.014), mat='WoodFlat', bevel=0.006, segs=1, name='board')
        L.box((0.17, 0.215, 0.004), at=(0, -0.015, 0.009), mat='Paper', bevel=0.0, segs=1, name='paper')
        L.box((0.085, 0.03, 0.02), at=(0, 0.118, 0.013), mat='Brass', bevel=0.006, segs=1, name='clip')
        for k in range(4):
            y = 0.06 - k * 0.042
            L.box((0.1, 0.008, 0.003), at=(0.005, y, 0.0125), mat='Ink', bevel=0.0, segs=1, name='line')
        for k in range(2):   # two ticks done
            y = 0.06 - k * 0.042
            L.tube([(-0.075, y + 0.004, 0.016), (-0.067, y - 0.006, 0.016), (-0.052, y + 0.016, 0.016)], 0.0035,
                   mat='InkRed', segs=4, name='tick')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        for s in (-1, 1):
            K.boot(L, s * 0.115, z=0.05, w=0.17, h=0.13, d=0.27, lite=True)   # mostly under his belly
            C.limb(L, (s * 0.11, 0.1, 0.01), (s * 0.12, 0.26, 0.0), 0.085, 0.1, mat='Denim', segs=10, steps=1,
                   name='leg')
        C.ell_loft(L, TORSO, segs=14, mat='ShirtMoss', name='torso')
        # overalls: trousers part + bib + straps with brass buttons
        K.band(L, TORSO, 0.17, 0.41, off=0.012, mat='Denim', bulge=0.006, name='overalls')
        C.front_panel(L, TORSO, 0.4, 0.56, 0.78, 0.56, off=0.014, nu=6, nv=3, mat='Denim', thick=0.0, name='bib')
        L.box((0.09, 0.065, 0.014), at=K.on_front(L, TORSO, 0.0, 0.5, 0.03), rot=(-10, 0, 0), mat='DenimDark',
              bevel=0.005, segs=1, name='bib_pocket')
        for s in (-1, 1):
            K.strap(L, TORSO, 0.54, 0.6, s * 0.5, width=0.05, off=0.014, nv=1, mat='Denim', name='strap')
            K.strap(L, TORSO, 0.38, 0.6, math.pi - s * 0.42, width=0.05, off=0.014, nv=3, mat='Denim',
                    name='strap_back')
            L.sphere(0.016, at=K.on_front(L, TORSO, s * 0.12, 0.545, 0.03), mat='Brass', segs=6, rings=3,
                     name='button')
        tool_belt(L)
    with rig.joint('head', pivot=(0, 0.63, 0.02), parent='body'):
        face(L)
        hard_hat(L)
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.25, 0.555, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            if s > 0:    # clipboard arm: forearm forward, hand gripping the board's edge
                elbow, wrist, hnd, hrot = (0.33, 0.42, 0.03), (0.29, 0.34, 0.175), (0.275, 0.33, 0.218), (-70, 0, -20)
            else:        # relaxed, a little forward
                elbow, wrist, hnd, hrot = (-0.33, 0.41, 0.02), (-0.34, 0.28, 0.08), (-0.34, 0.23, 0.1), (-15, 0, 0)
            K.arm(L, s, sh, elbow, wrist, r=(0.085, 0.075, 0.064, 0.056), sleeve='ShirtMoss', fore='SkinPip',
                  cuff='ShirtMoss', cuff_r=0.07)
            K.hand(L, hnd, s, 0.115, 'SkinPip', rot=hrot, lite=True)
            if s > 0:
                clipboard(L)
    rig.install()
