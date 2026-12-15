# townsfolk_kid — Undertown townsfolk: a mine kid. Big round head under a far-too-big yellow miner's helmet with a
# glowing headlamp (Emissive_Lamp), freckles and a gap-toothed grin, a striped shirt (stripes = Town_Accent, tinted per
# kid in game), denim overalls with a bib pocket and brass clips, patched knees, red sneakers, and a little wooden toy
# pickaxe in the right hand.
# Origin = floor center, ~0.6 × 1.15 × 0.5, front +Z. Articulated + walking legs (see townsfolk_kit):
#   townsfolk_kid → body (0, 0.4, 0) → head (0, 0.76, 0.02) / arm_l (0.155, 0.68, 0) / arm_r (-0.155, 0.68, 0)
#                 → leg_l (0.07, 0.4, 0) → shin_l (0.07, 0.21, 0.01) · leg_r / shin_r mirrored
import math
import character_common as C
import crew_miner as K
import townsfolk_kit as T

NAME = 'townsfolk_kid'
TORSO = [  # (rx, y, rz, dz)
    (0.135, 0.37, 0.115, 0.0), (0.15, 0.46, 0.125, 0.01), (0.152, 0.56, 0.125, 0.012), (0.145, 0.65, 0.115, 0.005),
    (0.11, 0.72, 0.09, 0.0), (0.05, 0.76, 0.05, 0.0)]
HC = (0.0, 0.9, 0.03)
HR = (0.158, 0.155, 0.148)


def mats(L):
    T.kit_mats(L)
    C.material(L, 'Skin', '#d9a07a', 0.0, 0.6)
    C.material(L, 'NoseSoft', '#d08a6c', 0.0, 0.5)
    C.material(L, 'Freckle', '#a8603a', 0.0, 0.7)
    C.material(L, 'ShirtCream', '#ece2cc', 0.0, 0.85)
    C.material(L, 'Denim', '#3f5f8e', 0.0, 0.9, tex=('#2a4268', '#5578a8', 321))
    C.material(L, 'DenimPatch', '#9a7a4e', 0.0, 0.9)
    C.material(L, 'Brass', '#c9973a', 0.8, 0.35)
    C.material(L, 'HelmetYellow', '#e2b53a', 0.1, 0.45)
    C.material(L, 'HairRed', '#a0461e', 0.0, 0.85)
    C.material(L, 'Sneaker', '#c23b30', 0.0, 0.6)
    C.material(L, 'Sock', '#efe8dc', 0.0, 0.85)
    C.material(L, 'ToyWood', '#b07a42', 0.0, 0.75)
    C.material(L, 'ToyHead', '#8f9aa6', 0.3, 0.5)
    C.material(L, 'Emissive_Lamp', '#fff2c8', 0.0, 0.2, emit='#ffd27a', strength=3.0)


def shirt_and_overalls(L):
    C.ell_loft(L, TORSO, segs=14, mat='ShirtCream', name='torso')
    for y in (0.5, 0.58, 0.66):
        K.band(L, TORSO, y, y + 0.035, off=0.004, mat='Town_Accent', segs=14, bulge=0.002, name='stripe')
    K.band(L, TORSO, 0.34, 0.47, off=0.012, mat='Denim', segs=14, bulge=0.006, name='overall_waist')
    C.front_panel(L, TORSO, 0.45, 0.63, 0.62, 0.55, off=0.016, nu=4, nv=3, mat='Denim', thick=0.006, name='bib')
    L.box((0.07, 0.05, 0.008), at=K.on_front(L, TORSO, 0.0, 0.56, 0.026), mat='Denim', bevel=0.004, segs=1,
          name='bib_pocket')
    for s in (-1, 1):
        K.strap(L, TORSO, 0.6, 0.73, s * 0.55, width=0.035, off=0.016, nv=2, mat='Denim', name='overall_strap')
        K.strap(L, TORSO, 0.45, 0.72, math.pi - s * 0.5, width=0.035, off=0.016, nv=3, mat='Denim',
                name='overall_strap_back')
        L.sphere(0.014, at=K.on_front(L, TORSO, s * 0.065, 0.625, 0.026), scale=(1, 1, 0.5), mat='Brass', segs=6,
                 rings=3, name='clip')
    L.torus(0.05, 0.014, at=(0, 0.745, 0.0), axis='y', mat='ShirtCream', segs=10, ring=3, name='collar')


def face(L):
    T.head_base(L, HC, HR, 'Skin', nose_r=0.024)
    K.eyes(L, HC, HR, 0.06, 0.915, 0.032, pr=0.66)
    K.brow(L, HC, HR, 0.062, 0.965, 0.045, 0.012, 'HairRed', tilt=-4, off=0.008)
    K.grin(L, HC, HR, 0.845, 0.05, 0.03, curve=0.014, teeth=True, gap=0.04, tongue=True)
    for s in (-1, 1):
        for (dx, dy) in ((0.07, 0.882), (0.09, 0.874), (0.08, 0.862)):
            x = s * dx
            L.sphere(0.005, at=(x, dy, K.surf_z(HC, HR, x, dy, 0.0)), mat='Freckle', segs=4, rings=3, name='freckle')
    # red hair sticking out under the helmet
    for (x, z, r) in ((-0.13, 0.02, 30), (0.13, 0.02, -30), (-0.08, -0.12, 20), (0.08, -0.12, -20), (0.0, -0.14, 0)):
        C.blob(L, (0.06, 0.07, 0.05), at=(x, 0.94, z), rot=(0, 0, r), mat='HairRed', levels=1, name='hair')


def helmet(L):
    with K.frame(L, (0, 0.99, 0.0), (-10, 0, -6)):
        L.lathe([(0.0, 0.17), (0.09, 0.16), (0.15, 0.12), (0.18, 0.06), (0.19, 0.0)], mat='HelmetYellow', segs=16,
                name='helmet')
        L.sphere(1.0, at=(0, 0.0, 0.0), rot=(90, 0, 0), scale=(0.25, 0.25, 0.02), mat='HelmetYellow', segs=16,
                 rings=3, name='helmet_brim')
        L.cyl(0.042, 0.05, at=(0, 0.075, 0.165), axis='z', mat='Brass', segs=10, name='lamp_body')
        L.cyl(0.032, 0.008, at=(0, 0.075, 0.192), axis='z', mat='Emissive_Lamp', segs=10, name='lamp_lens')


def toy_pick(s, hp, L):
    if s != -1:
        return
    x, y, z = hp[0], hp[1], hp[2] + 0.03
    L.cyl(0.014, 0.32, at=(x, y + 0.05, z + 0.02), axis='y', rot=(25, 0, 0), mat='ToyWood', segs=6, name='toy_haft')
    L.box((0.2, 0.035, 0.035), at=(x, y + 0.19, z + 0.085), rot=(25, 0, 0), mat='ToyHead', bevel=0.012, segs=2,
          name='toy_head')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0.4, 0)):
        shirt_and_overalls(L)
    with rig.joint('head', pivot=(0, 0.76, 0.02), parent='body'):
        face(L)
        helmet(L)
    T.arms(rig, L, 0.155, 0.68, (0.19, 0.55, 0.02), (0.2, 0.43, 0.07), (0.052, 0.046, 0.042, 0.038), 'ShirtCream',
           'Skin', hand_mat='Skin', hand=0.085, cuff='Town_Accent', extra=lambda s, hp: toy_pick(s, hp, L))
    T.legs(rig, L, 0.4, 0.21, 0.07, thigh=(0.06, 0.05), shin=(0.045, 0.04), pants='Denim', boot='Sneaker',
           boot_size=(0.1, 0.09, 0.17), sock='Sock', knee_cap='DenimPatch')
    rig.install()
