# townsfolk_lamplighter — Undertown townsfolk: Old Tobias Wick, the lamplighter. A tall, thin old gent in a long
# bottle-green coat with a double row of brass buttons, a knitted scarf (Town_Accent) with a tail over his shoulder,
# a tall battered stovepipe hat, round brass spectacles, a big white walrus moustache and bushy white brows, and a
# long brass lighting pole in his right hand with a little hooded wick burning at the top (Emissive_Wick).
# Origin = floor center, ~0.7 × 2.9 × 0.6 (the pole), front +Z. Articulated + walking legs (see townsfolk_kit):
#   townsfolk_lamplighter → body (0, 0.7, 0) → head (0, 1.32, 0.02) / arm_l (0.21, 1.2, 0) / arm_r (-0.21, 1.2, 0)
#                         → leg_l (0.09, 0.7, 0) → shin_l (0.09, 0.37, 0.01) · leg_r / shin_r mirrored
# The pole rides arm_r: tipping the arm forward (negative rotation.x) reaches the wick up to a 2.8 m lamp head.
import math
import character_common as C
import crew_miner as K
import townsfolk_kit as T

NAME = 'townsfolk_lamplighter'
TORSO = [  # (rx, y, rz, dz)
    (0.165, 0.68, 0.14, 0.0), (0.185, 0.8, 0.15, 0.01), (0.195, 0.95, 0.155, 0.015), (0.205, 1.1, 0.155, 0.015),
    (0.19, 1.2, 0.14, 0.005), (0.13, 1.28, 0.1, 0.0), (0.06, 1.33, 0.06, 0.0)]
HC = (0.0, 1.5, 0.03)
HR = (0.138, 0.158, 0.135)


def mats(L):
    T.kit_mats(L)
    C.material(L, 'Skin', '#e2b08e', 0.0, 0.6)
    C.material(L, 'NoseSoft', '#d98872', 0.0, 0.5)
    C.material(L, 'CoatGreen', '#35553f', 0.0, 0.85, tex=('#1f3828', '#4a7058', 311))
    C.material(L, 'CoatLining', '#7a2f2a', 0.0, 0.8)
    C.material(L, 'Brass', '#c9973a', 0.8, 0.35)
    C.material(L, 'HatBlack', '#2a2626', 0.0, 0.7, tex=('#1a1717', '#3a3434', 312))
    C.material(L, 'HatBand', '#6b4a2a', 0.0, 0.7)
    C.material(L, 'WhiteHair', '#e8e4dc', 0.0, 0.85)
    C.material(L, 'Trousers', '#4a4038', 0.0, 0.9)
    C.material(L, 'Glove', '#5a3a26', 0.0, 0.7)
    C.material(L, 'Emissive_Wick', '#ffd890', 0.0, 0.3, emit='#ffb347', strength=4.0)


def coat(L):
    C.ell_loft(L, TORSO, segs=16, mat='CoatGreen', name='torso')
    T.skirt(L, 0.74, 0.42, 0.19, 0.245, 'CoatGreen', segs=16, flare=0.9)
    # lapels: two dark lining wedges down the chest
    for s in (-1, 1):
        C.front_panel(L, TORSO, 1.02, 1.24, 0.22, 0.12, off=0.012, nu=2, nv=3, mat='CoatLining', thick=0.004,
                      center=s * 0.22, name='lapel')
    # buttons (two rows) + a belt
    for s in (-1, 1):
        for y in (0.82, 0.92, 1.02):
            x = s * 0.07
            L.sphere(0.016, at=K.on_front(L, TORSO, x, y, 0.01), scale=(1, 1, 0.55), mat='Brass', segs=6, rings=4,
                     name='button')
    K.band(L, TORSO, 0.74, 0.79, off=0.012, mat='BeltLeather', bulge=0.004, segs=16, name='belt')
    L.box((0.06, 0.05, 0.02), at=K.on_front(L, TORSO, 0.0, 0.765, 0.022), mat='Brass', bevel=0.006, segs=1,
          name='buckle')
    # scarf: a ring round the neck + a tail thrown back over his left shoulder
    L.torus(0.09, 0.035, at=(0, 1.3, 0.0), axis='y', mat='Town_Accent', segs=12, ring=5, scale_minor=(1.0, 1.4),
            name='scarf')
    L.tube([(0.07, 1.29, 0.06), (0.13, 1.25, 0.0), (0.16, 1.18, -0.1), (0.14, 1.02, -0.16)], 0.03, mat='Town_Accent',
           segs=6, radii=[0.034, 0.032, 0.03, 0.026], name='scarf_tail')
    for k in range(3):
        L.box((0.012, 0.03, 0.006), at=(0.14 + (k - 1) * 0.018, 0.985, -0.165), rot=(10, 0, 0), mat='Town_Accent',
              bevel=0.0, segs=1, name='fringe')


def face(L):
    T.head_base(L, HC, HR, 'Skin', nose_r=0.036)
    K.eyes(L, HC, HR, 0.052, 1.52, 0.026, pr=0.6)
    # round brass spectacles
    for s in (-1, 1):
        ex = s * 0.052
        z = K.surf_z(HC, HR, ex, 1.52, 0.006)
        L.torus(0.032, 0.005, at=(ex, 1.52, z), axis='z', mat='Brass', segs=12, ring=3, name='spec_rim')
    L.cyl(0.004, 0.035, at=(0, 1.527, K.surf_z(HC, HR, 0, 1.527, 0.008)), axis='x', mat='Brass', segs=4,
          name='spec_bridge')
    K.brow(L, HC, HR, 0.06, 1.565, 0.058, 0.02, 'WhiteHair', tilt=14, off=0.012)
    # walrus moustache
    for s in (-1, 1):
        C.blob(L, (0.085, 0.035, 0.04), at=(s * 0.042, 1.455, K.surf_z(HC, HR, s * 0.042, 1.455, 0.018)),
               rot=(0, s * 10, s * 22), mat='WhiteHair', levels=1, name='moustache')
    K.smile(L, HC, HR, 1.425, 0.03, 0.01, r=0.006)
    # white tufts over the ears (bald under the hat)
    for s in (-1, 1):
        C.blob(L, (0.05, 0.07, 0.09), at=(s * 0.12, 1.52, -0.02), rot=(0, 0, s * 10), mat='WhiteHair', levels=1,
               name='tuft')


def hat(L):
    with K.frame(L, (0, 1.6, 0.0), (-4, 0, 3)):
        L.cyl(0.21, 0.02, at=(0, 0.01, 0), axis='y', mat='HatBlack', segs=16, name='brim')
        L.lathe([(0.125, 0.015), (0.128, 0.1), (0.132, 0.2), (0.135, 0.26), (0.0, 0.265)], mat='HatBlack', segs=16,
                name='crown')
        L.cyl(0.13, 0.045, at=(0, 0.045, 0), axis='y', mat='HatBand', segs=16, name='band')
        # a dent near the top + a little brass badge with a flame on the band
        L.sphere(0.04, at=(0.07, 0.21, 0.1), scale=(1.0, 0.6, 0.4), mat='HatBlack', segs=6, rings=4, name='dent')
        L.cyl(0.022, 0.008, at=(0, 0.048, 0.132), axis='z', mat='Brass', segs=8, name='badge')


def pole(s, hp, L):
    if s != -1:
        return
    x, y, z = hp[0] - 0.005, hp[1], hp[2] + 0.02
    L.cyl(0.013, 2.05, at=(x, y + 0.86, z), axis='y', mat='Brass', segs=6, name='pole')
    L.cyl(0.018, 0.05, at=(x, y - 0.17, z), axis='y', mat='Brass', segs=6, name='ferrule')
    top = y + 1.88
    # hooked crook for opening the lamp + a little hooded wick cup
    L.torus(0.05, 0.01, at=(x, top + 0.06, z + 0.05), axis='x', arc=200, rot=(0, 0, 0), mat='Brass', segs=8, ring=3,
            name='crook')
    L.lathe([(0.012, top - 0.03), (0.026, top), (0.03, top + 0.02)], at=(x, 0, z), mat='Brass', segs=8, name='cup')
    L.sphere(0.018, at=(x, top + 0.045, z), scale=(1, 1.7, 1), mat='Emissive_Wick', segs=6, rings=4, name='wick')
    L.cyl(0.04, 0.012, at=(x, top + 0.11, z), axis='y', r2=0.012, mat='Brass', segs=8, name='hood')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0.7, 0)):
        coat(L)
    with rig.joint('head', pivot=(0, 1.32, 0.02), parent='body'):
        face(L)
        hat(L)
    T.arms(rig, L, 0.21, 1.2, (0.25, 0.96, 0.02), (0.27, 0.76, 0.1), (0.068, 0.062, 0.056, 0.05), 'CoatGreen',
           'CoatGreen', hand_mat='Glove', hand=0.11, cuff='CoatLining', extra=lambda s, hp: pole(s, hp, L))
    T.legs(rig, L, 0.7, 0.37, 0.09, thigh=(0.075, 0.062), shin=(0.058, 0.05), pants='Trousers', boot='BootBrown',
           boot_size=(0.13, 0.12, 0.26))
    rig.install()
