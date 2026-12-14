# building_office — the Company Office. Origin = floor centre of the 9 x 7 footprint, front = +Z (faces the yard).
# Half-timbered cream house on a rounded-stone plinth under a terracotta shingle roof; a projecting front gable
# holds the big brass clock, the blank sign board and the service (Dutch) door with its counter shelf, bell and a
# little canopy. A shingle-roofed notice board with pinned papers hangs beside the door. Cupola with a pennant on
# the ridge, rounded-stone chimney, copper downpipe into a rain barrel, flower boxes and toadstools.
import math
import random
import buildkit as K

X0, X1 = -3.7, 3.7       # main body
ZB, ZF = -3.05, 1.85     # back / front wall faces
YE = 3.8                 # eave height
RISE = 1.6               # main roof rise
BX = 1.95                # front bay half width
BZ = 2.6                 # front bay face
BRISE = 1.45             # bay gable rise
DOOR_W, DOOR_H = 1.1, 2.15
SIGN = (0.0, 3.36, BZ + 0.12, 3.0, 0.58)   # centre x, y, face z, width, height
ROOF = 'RoofRed'


def build(L):
    K.mats(L)
    rng = random.Random(5)
    # ---- plinth + walls
    K.stone_plinth(L, X0, X1, ZB, ZF, 0.72, sides='flrb', seed=1)
    L.box((X1 - X0, YE - 0.7, ZF - ZB), at=(0, 0.7 + (YE - 0.7) / 2, (ZB + ZF) / 2), mat='Plaster', bevel=0, name='walls')
    # front bay
    K.stone_plinth(L, -BX, BX, ZF, BZ, 0.72, sides='flr', seed=5, gaps=[(-0.75, 0.75)])
    L.box((2 * BX, YE - 0.7, BZ - ZF + 0.1), at=(0, 0.7 + (YE - 0.7) / 2, (BZ + ZF - 0.1) / 2), mat='Plaster', bevel=0,
          name='bay')
    # ---- timber framing (front wall either side of the bay, bay front, sides, back)
    for sx in (-1, 1):
        xa, xb = sorted((sx * BX, sx * X1))
        mid = (xa + xb) / 2
        K.half_timber(L, xa, xb, 0.7, YE, ZF, posts=[xa + 0.08, xb - 0.08], rails=[],
                      braces=[(xa + 0.1, 0.8, xa + 0.55, 1.35) if sx < 0 else (xb - 0.1, 0.8, xb - 0.55, 1.35)])
        _ = mid
    K.half_timber(L, -BX, BX, 0.7, YE, BZ, posts=[-BX + 0.08, BX - 0.08], rails=[2.82])
    for sg, x in ((-1, X0), (1, X1)):
        K.side_timber(L, x, ZB, ZF, 0.7, YE, sg, posts=[ZB + 0.08, -0.6, ZF - 0.08], rails=[2.5],
                      braces=[(ZB + 0.1, 2.55, ZB + 0.9, 3.75), (ZF - 0.1, 2.55, ZF - 0.9, 3.75)])
    for sg, x in ((-1, -BX), (1, BX)):
        K.side_timber(L, x, ZF, BZ, 0.7, YE, sg, posts=[BZ - 0.08], rails=[])
    with K.placed(L, (0, 0, ZB), 180):
        K.half_timber(L, X0, X1, 0.7, YE, 0, posts=[X0 + 0.08, -1.3, 1.3, X1 - 0.08], rails=[2.3])
    # ---- roofs
    K.gable_roof(L, 0, (ZB + ZF) / 2, 'x', X1 - X0, ZF - ZB, YE, RISE, ROOF, ov=0.42, gable_ov=0.3, courses=6)
    for x in (X0 + 0.05, X1 - 0.05):
        K.gable_end(L, x, (ZB + ZF) / 2, 'x', ZF - ZB, YE, RISE, 0.1)
        L.box((0.1, RISE - 0.2, 0.16), at=(x + (0.03 if x > 0 else -0.03), YE + (RISE - 0.2) / 2, (ZB + ZF) / 2),
              mat='TimberDark', bevel=0, name='king_post')
    blen = BZ - (-0.4)
    K.gable_roof(L, 0, (BZ + -0.4) / 2, 'z', blen, 2 * BX, YE, BRISE, ROOF, ov=0.3, gable_ov=0.32, courses=5)
    K.gable_end(L, BZ - 0.05, 0, 'z', 2 * BX, YE, BRISE, 0.1)
    # bargeboards on the front gable
    for sx in (-1, 1):
        K.beam(L, (0, YE + BRISE + 0.12, BZ + 0.3), (sx * (BX + 0.36), YE - 0.13, BZ + 0.3), 0.16, 0.08, mat='TimberDark',
               up=(0, 0, 1), name='barge')
    K.flag(L, 0, YE + BRISE + 0.12, BZ + 0.3, pole=0.75, mat='RoofTeal', size=0.44, yaw=-25)
    # ---- clock in the front gable
    CY = YE + 0.56
    CZ = BZ + 0.02
    L.cyl(0.44, 0.08, at=(0, CY, CZ + 0.04), axis='z', mat='Plaster', segs=24, name='clock_face')
    L.torus(0.46, 0.055, at=(0, CY, CZ + 0.08), axis='z', mat='Brass', segs=24, ring=6, scale_minor=(1, 1.3), name='clock_ring')
    for k in range(12):
        a = k / 12 * 2 * math.pi
        big = k % 3 == 0
        L.box((0.05 if big else 0.03, 0.1 if big else 0.06, 0.02),
              at=(math.sin(a) * 0.35, CY + math.cos(a) * 0.35, CZ + 0.09), rot=(0, 0, -math.degrees(a)),
              mat='TimberDark', bevel=0, name='clock_tick')
    for ang, ln, wd in ((-60, 0.2, 0.05), (55, 0.3, 0.035)):   # ten past ten, the friendliest time
        a = math.radians(ang)
        L.box((wd, ln, 0.02), at=(math.sin(a) * ln / 2, CY + math.cos(a) * ln / 2, CZ + 0.1), rot=(0, 0, -ang),
              mat='IronBlack', bevel=0, name='clock_hand')
    L.cyl(0.045, 0.04, at=(0, CY, CZ + 0.11), axis='z', mat='Brass', segs=8, name='clock_cap')
    # ---- sign board (blank: the game paints the name)
    c, sz = K.sign_board(L, SIGN[0], SIGN[1], SIGN[2], SIGN[3], SIGN[4])
    K.report_sign('building_office', c, sz)
    # ---- service door with counter + canopy
    K.dutch_door(L, 0, BZ, DOOR_W, DOOR_H, accent=ROOF, canopy=0.72, leaves=False)
    L.box((1.7, 0.12, 0.5), at=(0, 0.06, BZ + 0.25), mat='StoneWarm', bevel=0, name='step')
    # ---- notice board beside the door
    NX, NY = -1.28, 1.62
    L.box((0.92, 1.0, 0.06), at=(NX, NY, BZ + 0.05), mat='Timber', bevel=0, name='nb_board')
    for sx in (-1, 1):
        L.box((0.07, 1.12, 0.09), at=(NX + sx * 0.49, NY, BZ + 0.07), mat='TimberDark', bevel=0, name='nb_frame')
    for sy in (-1, 1):
        L.box((1.05, 0.07, 0.09), at=(NX, NY + sy * 0.53, BZ + 0.07), mat='TimberDark', bevel=0, name='nb_frame')
    K.gable_roof(L, NX, BZ + 0.2, 'x', 1.0, 0.36, NY + 0.6, 0.16, ROOF, ov=0.05, gable_ov=0.06, courses=1, t=0.05,
                 ridge=False, sides=(1,))
    notes = [(-0.27, 0.25, 0.3, 0.36, 4), (0.12, 0.28, 0.32, 0.26, -6), (0.26, -0.08, 0.24, 0.32, 5),
             (-0.2, -0.17, 0.34, 0.3, -3), (0.0, -0.36, 0.22, 0.14, 8)]
    for i, (dx, dy, w, h, r) in enumerate(notes):
        L.box((w, h, 0.012), at=(NX + dx, NY + dy, BZ + 0.09 + i * 0.002), rot=(0, 0, r), mat='Paper', bevel=0,
              name='note')
        L.cyl(0.025, 0.03, at=(NX + dx, NY + dy + h / 2 - 0.04, BZ + 0.11), axis='z',
              mat=('Bloom', 'Brass', 'RoofTeal')[i % 3], segs=6, name='pin')
        for k in range(2 if h > 0.2 else 1):   # scribbled lines
            L.box((w * 0.7, 0.018, 0.005), at=(NX + dx, NY + dy - 0.03 - k * 0.07, BZ + 0.1 + i * 0.002), rot=(0, 0, r),
                  mat='TimberDark', bevel=0, name='note_line')
    # lantern on the other side of the door
    K.wall_lantern(L, 1.08, 2.0, BZ + 0.08)
    K.mushroom(L, 1.45, 0.72, BZ + 0.2, 0.32, seed=3)
    K.mushroom(L, 1.2, 0.72, BZ + 0.26, 0.2, seed=4)
    # ---- windows: main front wall, sides, back
    for sx in (-1, 1):
        K.window(L, sx * 2.83, 1.95, ZF, 0.86, 1.2, shutters=ROOF, shutter_w=0.3, seed=2 + sx)
    for sg in (-1, 1):
        with K.placed(L, (sg * X1, 0, 0), 90 * sg):
            for k, zz in enumerate((-1.45, 1.45)):
                K.window(L, zz * sg, 1.95, 0, 1.0, 1.15, shutters=None, flowers=k == 0, seed=7 + k)
            K.round_window(L, 0, YE + 0.62, 0.0, 0.3, spokes=4)
    with K.placed(L, (0, 0, ZB), 180):
        for x in (-2.4, 2.4):
            K.window(L, x, 1.95, 0, 1.0, 1.1, flowers=False)
    # ---- chimney (back slope) + cupola with pennant on the ridge
    K.chimney_stone(L, -2.3, -2.0, 3.6, 5.85, w=0.66, d=0.62, seed=3)
    CX = 2.2
    RY = YE + RISE
    L.box((0.76, 0.62, 0.76), at=(CX, RY + 0.12, -0.6), mat='Plaster', bevel=0, name='cupola')
    for sx in (-1, 1):
        for sz_ in (-1, 1):
            L.box((0.1, 0.62, 0.1), at=(CX + sx * 0.36, RY + 0.12, -0.6 + sz_ * 0.36), mat='TimberDark', bevel=0,
                  name='cupola_post')
    for yaw in (0, 90, 180, 270):
        with K.placed(L, (CX, 0, -0.6), yaw):
            L.box((0.42, 0.34, 0.04), at=(0, RY + 0.16, 0.38), mat='Emissive_Window', bevel=0, name='cupola_glow')
    L.cyl(0.64, 0.34, at=(CX, RY + 0.6, -0.6), axis='y', r2=0.02, mat=ROOF, segs=4, rot=(0, 45, 0), smooth=False,
          name='cupola_roof')
    L.sphere(0.07, at=(CX, RY + 0.8, -0.6), mat='Brass', segs=8, rings=5, name='cupola_ball')
    # ---- copper downpipe + rain barrel, mushrooms by the corner
    K.pipe(L, [(X1 + 0.12, YE - 0.05, ZF - 0.2), (X1 + 0.12, 1.25, ZF - 0.2), (X1 + 0.32, 1.05, ZF + 0.05)], r=0.06,
           mat='Copper', flange_mat='Brass')
    K.barrel(L, X1 + 0.32, ZF + 0.25, h=0.95, r=0.34)
    L.box((0.46, 0.03, 0.08), at=(X1 + 0.32, 1.0, ZF + 0.25), mat='Brass', bevel=0, name='barrel_spout')
    for i, (x, z, s) in enumerate(((X0 - 0.1, ZF + 0.35, 0.46), (X0 + 0.25, ZF + 0.55, 0.28), (X0 + 0.5, ZF + 0.3, 0.2))):
        K.mushroom(L, x, 0, z, s, seed=10 + i)
    K.flower_box(L, -2.82, 0.5, ZF + 0.3, 0.9, seed=11)
    # crate of rolled papers by the door step
    K.crate(L, 2.15, BZ + 0.35, s=0.55, yaw=8)
    for k in range(3):
        L.cyl(0.05, 0.62, at=(2.1 + k * 0.08, 0.66, BZ + 0.3 + rng.uniform(-0.08, 0.08)), axis='x', rot=(0, 0, 35 - k * 9),
              mat='Paper', segs=6, name='scroll')
    K.finish_building(L)
