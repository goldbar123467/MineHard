# townsfolk_baker — Undertown townsfolk: Mabel, the town baker. A round, rosy woman in a dusty-rose dress, a floury
# white apron (bib + skirt part, bow at the back), a red kerchief tied over her grey-brown bun, kind brows and a closed
# smile, short puffed sleeves, and a wicker basket of three crusty loaves hooked on her left forearm.
# Origin = floor center, ~0.8 × 1.55 × 0.6, front +Z. Articulated + walking legs (see townsfolk_kit):
#   townsfolk_baker → body (0, 0.58, 0) → head (0, 1.15, 0.02) / arm_l (0.25, 1.03, 0) / arm_r (-0.25, 1.03, 0)
#                   → leg_l (0.1, 0.58, 0) → shin_l (0.1, 0.31, 0.01)  · leg_r / shin_r mirrored
import math
import character_common as C
import crew_miner as K
import townsfolk_kit as T

NAME = 'townsfolk_baker'
TORSO = [  # (rx, y, rz, dz)
    (0.2, 0.55, 0.17, 0.0), (0.25, 0.66, 0.21, 0.02), (0.265, 0.8, 0.22, 0.03), (0.255, 0.92, 0.215, 0.045),
    (0.22, 1.02, 0.175, 0.025), (0.16, 1.1, 0.12, 0.0), (0.075, 1.16, 0.07, 0.0)]
HC = (0.0, 1.325, 0.035)
HR = (0.168, 0.168, 0.155)
SK_TOP, SK_HEM, SK_R0, SK_R1 = 0.7, 0.3, 0.262, 0.325


def mats(L):
    T.kit_mats(L)
    C.material(L, 'Skin', '#f1c4a4', 0.0, 0.6)
    C.material(L, 'NoseSoft', '#eba58c', 0.0, 0.5)
    C.material(L, 'DressRose', '#b36478', 0.0, 0.9, tex=('#8a4458', '#c87a8e', 301))
    C.material(L, 'Apron', '#f1ebdf', 0.0, 0.85)
    C.material(L, 'Flour', '#fffaf0', 0.0, 0.95)
    C.material(L, 'Kerchief', '#c8443a', 0.0, 0.8)
    C.material(L, 'HairGrey', '#8a7a6c', 0.0, 0.85)
    C.material(L, 'Stocking', '#5a4648', 0.0, 0.85)
    C.material(L, 'Clog', '#6b4126', 0.0, 0.6)
    C.material(L, 'Wicker', '#c08a4a', 0.0, 0.85, tex=('#8a5a2a', '#d8a868', 302))
    C.material(L, 'Bread', '#b8742e', 0.0, 0.7, tex=('#8a4e1a', '#d09048', 303))
    C.material(L, 'BreadScore', '#e8c48a', 0.0, 0.8)
    C.material(L, 'Gingham', '#d9d2c4', 0.0, 0.85)


def skirt_r(y):
    t = (SK_TOP - y) / (SK_TOP - SK_HEM)
    return SK_R0 + (SK_R1 - SK_R0) * max(0.0, min(1.0, t)) ** 0.8


def apron(L):
    # bib on the chest
    C.front_panel(L, TORSO, 0.7, 0.98, 0.62, 0.62, off=0.012, nu=6, nv=4, mat='Apron', thick=0.006, name='apron_bib')
    # skirt part: a curved sheet over the front of the skirt
    def fn(u, v):
        a = -0.95 + 1.9 * u
        y = 0.36 + (0.7 - 0.36) * v
        r = skirt_r(y) + 0.014
        return (r * math.sin(a), y, r * math.cos(a))
    L.surface(fn, 8, 3, mat='Apron', name='apron_skirt')
    K.band(L, TORSO, 0.68, 0.72, off=0.02, mat='Apron', bulge=0.004, segs=16, name='apron_band')
    # bow at the back
    zb = -C.interp(TORSO, 0.7, 2) - 0.03
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * 0.055, 0.71, zb), scale=(0.055, 0.035, 0.02), rot=(0, 0, s * 20), mat='Apron',
                    segs=8, rings=5, name='bow_loop')
        L.box((0.04, 0.13, 0.008), at=(s * 0.03, 0.62, zb - 0.005), rot=(5, 0, s * 12), mat='Apron', bevel=0.003,
              segs=1, name='bow_tail')
    C.ellipsoid(L, 1.0, at=(0, 0.71, zb - 0.006), scale=(0.022, 0.03, 0.02), mat='Apron', segs=6, rings=4,
                name='bow_knot')
    # flour smudges + a little pocket
    for (x, y, sx) in ((0.1, 0.55, 0.035), (-0.07, 0.46, 0.028), (0.06, 0.85, 0.025)):
        r = skirt_r(y) + 0.02 if y < 0.7 else None
        z = math.sqrt(max(0.0, r * r - x * x)) if r else K.body_z(TORSO, x, y, 0.02)
        L.sphere(sx, at=(x, y, z), scale=(1.0, 0.7, 0.18), mat='Flour', segs=6, rings=3, name='flour')
    L.box((0.1, 0.08, 0.012), at=(-0.1, 0.5, skirt_r(0.5) + 0.028), rot=(-8, -18, 0), mat='Apron', bevel=0.004,
          segs=1, name='pocket')


def face(L):
    T.head_base(L, HC, HR, 'Skin', nose_r=0.03)
    K.eyes(L, HC, HR, 0.064, 1.345, 0.03, pr=0.64)
    K.brow(L, HC, HR, 0.068, 1.395, 0.052, 0.014, 'HairGrey', tilt=16, off=0.008)
    K.smile(L, HC, HR, 1.252, 0.05, 0.022, r=0.009)
    # hair: grey-brown, peeking under the kerchief at the front + a bun behind
    for (x, r) in ((-0.08, 25), (0.08, -25)):
        C.blob(L, (0.08, 0.05, 0.05), at=(x, 1.43, K.surf_z(HC, HR, x, 1.43, -0.01)), rot=(-15, 0, r),
               mat='HairGrey', levels=1, name='hair_front')
    # kerchief over the top/back of the head, knot under the bun
    L.sphere(1.0, at=(0, 1.35, 0.0), rot=(-112, 0, 0), scale=(0.182, 0.19, 0.185), mat='Kerchief', segs=14,
             rings=6, hemi=True, name='kerchief')
    C.ellipsoid(L, 1.0, at=(0, 1.25, -0.165), scale=(0.045, 0.035, 0.035), mat='Kerchief', segs=7, rings=4,
                name='kerchief_knot')
    for s in (-1, 1):
        L.box((0.035, 0.08, 0.008), at=(s * 0.035, 1.2, -0.175), rot=(-10, 0, s * 25), mat='Kerchief', bevel=0.003,
              segs=1, name='kerchief_tail')


def basket(s, hp, L):
    if s != 1:
        return
    x, y, z = hp[0] + 0.05, hp[1] - 0.02, hp[2] + 0.07
    L.lathe([(0.085, y - 0.06), (0.11, y - 0.045), (0.125, y + 0.03), (0.13, y + 0.04)], at=(x, 0, z), mat='Wicker',
            segs=12, name='basket')
    L.torus(0.13, 0.012, at=(x, y + 0.04, z), axis='y', mat='Wicker', segs=12, ring=3, name='basket_rim')
    L.torus(0.12, 0.011, at=(x, y + 0.04, z), axis='x', arc=180, mat='Wicker', segs=10, ring=3, name='basket_handle')
    # gingham cloth tucked in + three loaves
    L.sphere(0.1, at=(x - 0.02, y + 0.035, z - 0.03), scale=(1.0, 0.35, 0.9), mat='Gingham', segs=8, rings=4,
             name='cloth')
    for k, (dx, dz, ry) in enumerate(((-0.04, 0.03, 20), (0.045, -0.01, -30), (0.0, -0.06, 80))):
        lp = (x + dx, y + 0.075, z + dz)
        C.ellipsoid(L, 1.0, at=lp, rot=(0, ry, 10), scale=(0.075, 0.045, 0.04), mat='Bread', segs=10, rings=6,
                    name='loaf')
        for j in (-1, 0, 1):
            ox = math.cos(math.radians(ry)) * j * 0.035
            oz = -math.sin(math.radians(ry)) * j * 0.035
            L.box((0.01, 0.006, 0.05), at=(lp[0] + ox, lp[1] + 0.042, lp[2] + oz), rot=(0, ry + 30, 0),
                  mat='BreadScore', bevel=0.0, segs=1, name='score')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0.58, 0)):
        C.ell_loft(L, TORSO, segs=16, mat='DressRose', name='torso')
        T.skirt(L, SK_TOP, SK_HEM, SK_R0, SK_R1, 'DressRose', segs=18, flare=1.0)
        apron(L)
        L.torus(0.065, 0.02, at=(0, 1.13, 0.0), axis='y', mat='Apron', segs=10, ring=3, name='collar')
    with rig.joint('head', pivot=(0, 1.15, 0.02), parent='body'):
        face(L)
    T.arms(rig, L, 0.245, 1.03, (0.3, 0.83, 0.02), (0.31, 0.67, 0.1), (0.078, 0.07, 0.062, 0.054), 'DressRose', 'Skin',
           hand_mat='Skin', hand=0.115, cuff='Apron', extra=lambda s, hp: basket(s, hp, L))
    T.legs(rig, L, 0.58, 0.31, 0.1, thigh=(0.088, 0.072), shin=(0.064, 0.052), pants='Stocking', boot='Clog',
           boot_size=(0.13, 0.11, 0.23))
    rig.install()
