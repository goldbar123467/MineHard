# building_lift — the Mine Lift: where the ore your machines dig comes up into Undertown.
# Origin = floor centre of the 8 x 7 footprint, front = +Z (faces the yard). A timber headframe tower stands over the
# shaft at the front, a big brass-rimmed sheave wheel on its crown; the hoist house (cream plaster, half-timbered,
# slate roof, warm windows, stone chimney) sits behind it with the winding cable running into its gable. The lift
# CAGE is a separate child object `cage` (origin at its floor, centred on the shaft) that the game moves in Y.
# Cozy touches: hazard posts, a ship's bell, a brass pressure gauge on the control box, lanterns on the legs,
# bunting from the tower to the house, a pennant on the crown, a rail stub leading out of the cage gate.
import math
import random
import buildkit as K

SHAFT_Z = 1.55           # shaft centre (z); the cage stands here
COLLAR = 1.45            # half size of the timber collar around the shaft
CROWN_Y = 6.15           # top of the headframe legs
WHEEL_Y = 6.62           # sheave wheel centre
WHEEL_R = 0.72
LEG_TOP = 0.52           # half spacing of the legs at the crown
HX0, HX1 = -3.0, 3.0     # hoist house
HZB, HZF = -3.02, -0.55
HYE = 2.9                # hoist house eave
HRISE = 1.15
SIGN = (0.0, 4.72, None, 2.9, 0.56)   # centre x, y, (face z computed from the legs), width, height
ROOF = 'RoofSlate'


def leg_point(sx, sz, y):
    """Point on the headframe leg at corner (sx, sz) ∈ {-1, 1}² at height y (legs lean in toward the crown)."""
    t = y / CROWN_Y
    half = COLLAR - 0.12 + (LEG_TOP - (COLLAR - 0.12)) * t
    return (sx * half, y, SHAFT_Z + sz * half)


def build(L):
    K.mats(L)
    rng = random.Random(7)

    # ------------------------------------------------------------------ hoist house (behind the shaft)
    K.stone_plinth(L, HX0, HX1, HZB, HZF, 0.62, sides='flrb', seed=2)
    L.box((HX1 - HX0, HYE - 0.6, HZF - HZB), at=(0, 0.6 + (HYE - 0.6) / 2, (HZB + HZF) / 2), mat='Plaster', bevel=0,
          name='house_walls')
    K.half_timber(L, HX0, HX1, 0.6, HYE, HZF, posts=[HX0 + 0.08, -1.0, 1.0, HX1 - 0.08], rails=[2.05],
                  braces=[(HX0 + 0.1, 0.7, HX0 + 0.6, 1.3), (HX1 - 0.1, 0.7, HX1 - 0.6, 1.3)])
    for sg, x in ((-1, HX0), (1, HX1)):
        K.side_timber(L, x, HZB, HZF, 0.6, HYE, sg, posts=[HZB + 0.08, HZF - 0.08], rails=[2.05])
    with K.placed(L, (0, 0, HZB), 180):
        K.half_timber(L, HX0, HX1, 0.6, HYE, 0, posts=[HX0 + 0.08, 0, HX1 - 0.08], rails=[2.05])
    K.gable_roof(L, 0, (HZB + HZF) / 2, 'x', HX1 - HX0, HZF - HZB, HYE, HRISE, ROOF, ov=0.38, gable_ov=0.28, courses=5)
    for x in (HX0 + 0.05, HX1 - 0.05):
        K.gable_end(L, x, (HZB + HZF) / 2, 'x', HZF - HZB, HYE, HRISE, 0.1)
    # windows facing the yard (either side of the tower), a round one in each gable
    for sx in (-1, 1):
        K.window(L, sx * 2.05, 1.7, HZF, 0.8, 0.95, shutters='RoofOchre', shutter_w=0.26, seed=3 + sx)
    for sg in (-1, 1):
        with K.placed(L, (sg * HX1, 0, (HZB + HZF) / 2), 90 * sg):
            K.round_window(L, 0, HYE + 0.45, 0.0, 0.26, spokes=4)
    # side door (left) with a step and a lantern
    with K.placed(L, (HX0, 0, (HZB + HZF) / 2), -90):
        L.box((0.95, 1.95, 0.08), at=(0, 0.6 + 0.98, 0.03), mat='Timber', bevel=0, name='side_door')
        for k in range(4):
            L.box((0.92, 0.04, 0.02), at=(0, 0.9 + k * 0.45, 0.08), mat='TimberDark', bevel=0, name='door_plank')
        L.cyl(0.04, 0.05, at=(0.32, 1.55, 0.1), axis='z', mat='Brass', segs=8, name='door_knob')
        L.box((1.2, 0.12, 0.5), at=(0, 0.06, 0.3), mat='StoneWarm', bevel=0, name='step')
        K.wall_lantern(L, 0.72, 2.25, 0.05)
    K.chimney_stone(L, 2.1, -2.6, 3.3, 5.0, w=0.62, d=0.6, seed=4)
    # winding drum seen through the big front opening of the hoist room (warm light inside)
    L.box((1.5, 1.25, 0.06), at=(0, 1.5, HZF + 0.005), mat='Emissive_Window', bevel=0, name='hoist_glow')
    L.box((1.72, 0.12, 0.14), at=(0, 2.19, HZF + 0.06), mat='TimberDark', bevel=0, name='hoist_lintel')
    for sx in (-1, 1):
        L.box((0.12, 1.4, 0.14), at=(sx * 0.82, 1.5, HZF + 0.06), mat='TimberDark', bevel=0, name='hoist_jamb')
    L.cyl(0.42, 1.3, at=(0, 1.42, HZF + 0.38), axis='x', mat='TimberDark', segs=14, name='drum')
    for sx in (-1, 1):
        L.cyl(0.52, 0.07, at=(sx * 0.66, 1.42, HZF + 0.38), axis='x', mat='Brass', segs=16, name='drum_flange')
    for k in range(3):
        L.torus(0.43, 0.035, at=(-0.36 + k * 0.36, 1.42, HZF + 0.38), axis='x', mat='Rope', segs=10, ring=4,
                name='drum_rope')

    # ------------------------------------------------------------------ shaft collar + pit
    L.box((2 * COLLAR - 0.3, 0.03, 2 * COLLAR - 0.3), at=(0, 0.015, SHAFT_Z), mat='Soot', bevel=0, name='pit')
    for s in (-1, 1):
        L.box((2 * COLLAR + 0.3, 0.3, 0.3), at=(0, 0.15, SHAFT_Z + s * COLLAR), mat='Timber', bevel=0.02, segs=1, name='collar')
        L.box((0.3, 0.3, 2 * COLLAR - 0.3), at=(s * COLLAR, 0.15, SHAFT_Z), mat='Timber', bevel=0.02, segs=1, name='collar')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.36, 0.36, 0.36), at=(sx * COLLAR, 0.2, SHAFT_Z + sz * COLLAR), mat='IronBlack', bevel=0,
                  name='collar_corner')
    # stones heaped around the collar sides + back
    for side in ('l', 'r', 'b'):
        if side == 'b':
            K.stone_row(L, (-COLLAR - 0.3, SHAFT_Z - COLLAR - 0.28), (COLLAR + 0.3, SHAFT_Z - COLLAR - 0.28), 0.14, 0.26,
                        (0, -1), seed=9, spacing=0.5)
        else:
            sx = -1 if side == 'l' else 1
            K.stone_row(L, (sx * (COLLAR + 0.28), SHAFT_Z - COLLAR), (sx * (COLLAR + 0.28), SHAFT_Z + COLLAR - 0.2), 0.14,
                        0.26, (sx, 0), seed=11 + sx, spacing=0.5)

    # ------------------------------------------------------------------ headframe tower
    for sx in (-1, 1):
        for sz in (-1, 1):
            K.beam(L, leg_point(sx, sz, 0.05), leg_point(sx, sz, CROWN_Y), 0.24, 0.24, mat='Timber', name='leg')
    for y in (2.15, 4.15):
        for sz in (-1, 1):   # front / back rails
            K.beam(L, leg_point(-1, sz, y), leg_point(1, sz, y), 0.16, 0.16, mat='TimberDark', name='rail')
        for sx in (-1, 1):   # side rails
            K.beam(L, leg_point(sx, -1, y), leg_point(sx, 1, y), 0.16, 0.16, mat='TimberDark', name='rail')
    # X braces on the two sides and the back (the front stays open for the cage)
    for (ya, yb) in ((0.3, 2.15), (2.15, 4.15), (4.15, CROWN_Y - 0.1)):
        for sx in (-1, 1):
            K.beam(L, leg_point(sx, -1, ya), leg_point(sx, 1, yb), 0.11, 0.11, mat='TimberDark', name='brace')
            K.beam(L, leg_point(sx, 1, ya), leg_point(sx, -1, yb), 0.11, 0.11, mat='TimberDark', name='brace')
        K.beam(L, leg_point(-1, -1, ya), leg_point(1, -1, yb), 0.11, 0.11, mat='TimberDark', name='brace')
        K.beam(L, leg_point(1, -1, ya), leg_point(-1, -1, yb), 0.11, 0.11, mat='TimberDark', name='brace')
    # iron plates + bolts where the braces cross
    for y in (2.15, 4.15):
        for sx in (-1, 1):
            p = leg_point(sx, 1, y)
            L.box((0.3, 0.3, 0.05), at=(p[0], p[1], p[2] + 0.13), mat='IronBlack', bevel=0, name='plate')
    # crown platform with a railing, the sheave wheel on its bearings
    L.box((2 * LEG_TOP + 0.6, 0.16, 2 * LEG_TOP + 0.6), at=(0, CROWN_Y + 0.08, SHAFT_Z), mat='Timber', bevel=0.02,
          name='crown_deck')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.07, 0.55, 0.07), at=(sx * (LEG_TOP + 0.26), CROWN_Y + 0.42, SHAFT_Z + sz * (LEG_TOP + 0.26)),
                  mat='IronBlack', bevel=0, name='crown_post')
        L.box((0.05, 0.05, 2 * LEG_TOP + 0.56), at=(sx * (LEG_TOP + 0.26), CROWN_Y + 0.66, SHAFT_Z), mat='IronBlack',
              bevel=0, name='crown_rail')
    for sx in (-1, 1):
        L.box((0.18, 0.5, 0.36), at=(sx * 0.2, WHEEL_Y - 0.28, SHAFT_Z), mat='IronBlack', bevel=0, name='bearing')
    L.torus(WHEEL_R, 0.065, at=(0, WHEEL_Y, SHAFT_Z), axis='x', mat='Brass', segs=28, ring=6, name='wheel_rim')
    L.torus(WHEEL_R - 0.09, 0.03, at=(0, WHEEL_Y, SHAFT_Z), axis='x', mat='IronBlack', segs=28, ring=4, name='wheel_groove')
    for k in range(8):
        a = k * math.pi / 4
        L.box((0.05, WHEEL_R * 2 - 0.12, 0.05), at=(0, WHEEL_Y, SHAFT_Z), rot=(math.degrees(a), 0, 0), mat='IronBlack',
              bevel=0, name='wheel_spoke')
    L.cyl(0.13, 0.42, at=(0, WHEEL_Y, SHAFT_Z), axis='x', mat='Brass', segs=12, name='wheel_hub')
    # winding cable: down from the front of the wheel into the shaft, and from the back of the wheel to the drum
    L.cyl(0.022, WHEEL_Y - 0.3, at=(0, (WHEEL_Y + 0.3) / 2 - 0.15, SHAFT_Z + WHEEL_R - 0.05), axis='y', mat='Rope', segs=6,
          name='cable_down')
    K.beam(L, (0, WHEEL_Y + 0.05, SHAFT_Z - WHEEL_R + 0.08), (0, 1.62, HZF + 0.3), 0.04, 0.04, mat='Rope', name='cable_back')
    K.flag(L, LEG_TOP + 0.26, CROWN_Y + 0.7, SHAFT_Z + LEG_TOP + 0.26, pole=0.55, mat='RoofOchre', size=0.4, yaw=-20)
    # ladder up the back-left leg
    pa, pb = leg_point(-1, -1, 0.05), leg_point(-1, -1, CROWN_Y)
    for s in (-0.22, 0.22):
        K.beam(L, (pa[0] - 0.2, pa[1], pa[2] + s), (pb[0] - 0.2, pb[1], pb[2] + s), 0.05, 0.05, mat='TimberDark', name='ladder')
    for k in range(17):
        t = (k + 0.5) / 17
        y = pa[1] + (pb[1] - pa[1]) * t
        x = pa[0] + (pb[0] - pa[0]) * t - 0.2
        z = pa[2] + (pb[2] - pa[2]) * t
        L.box((0.04, 0.04, 0.46), at=(x, y, z), mat='Timber', bevel=0, name='rung')

    # ------------------------------------------------------------------ the front: sign, gate, bell, gauge, lanterns
    fz = leg_point(1, 1, SIGN[1])[2] + 0.18
    for sx in (-1, 1):   # the sign hangs from the upper front rail on two iron straps
        p = leg_point(sx * 0.62, 1, 4.15)
        L.box((0.05, 0.55, 0.05), at=(sx * 1.05, 4.15 + 0.3, fz - 0.06), mat='IronBlack', bevel=0, name='sign_strap')
    c, sz = K.sign_board(L, SIGN[0], SIGN[1], fz, SIGN[3], SIGN[4])
    K.report_sign('building_lift', c, sz)
    # hazard posts (ochre + black bands) either side of the gate
    gz = SHAFT_Z + COLLAR + 0.22
    for sx in (-1, 1):
        x = sx * (COLLAR + 0.08)
        for k in range(5):
            L.cyl(0.1, 0.24, at=(x, 0.12 + k * 0.24, gz), axis='y', mat=('RoofOchre', 'IronBlack')[k % 2], segs=8,
                  name='hazard')
        L.sphere(0.11, at=(x, 1.32, gz), mat='Brass', segs=8, rings=5, name='hazard_cap')
    # ship's bell on the right front leg, rope hanging down
    bx, by, bz = leg_point(1, 1, 2.75)
    L.box((0.4, 0.06, 0.06), at=(bx + 0.18, by + 0.22, bz + 0.16), mat='IronBlack', bevel=0, name='bell_arm')
    L.lathe([(0.0, 0.0), (0.17, 0.0), (0.15, 0.06), (0.1, 0.22), (0.06, 0.28), (0.0, 0.3)],
            at=(bx + 0.34, by - 0.12, bz + 0.16), mat='Brass', segs=14, name='bell')
    L.cyl(0.012, 0.75, at=(bx + 0.34, by - 0.5, bz + 0.16), axis='y', mat='Rope', segs=5, name='bell_rope')
    # control box with a lever and a brass pressure gauge (right of the gate)
    CBX, CBZ = 2.35, 2.55
    L.box((0.7, 1.05, 0.5), at=(CBX, 0.52, CBZ), mat='Timber', bevel=0.02, name='ctrl_box')
    L.box((0.76, 0.06, 0.56), at=(CBX, 1.07, CBZ), mat='TimberDark', bevel=0, name='ctrl_top')
    L.cyl(0.17, 0.06, at=(CBX - 0.12, 0.72, CBZ + 0.26), axis='z', mat='Plaster', segs=16, name='gauge_face')
    L.torus(0.17, 0.025, at=(CBX - 0.12, 0.72, CBZ + 0.29), axis='z', mat='Brass', segs=16, ring=5, name='gauge_ring')
    L.box((0.015, 0.12, 0.01), at=(CBX - 0.12 + 0.03, 0.75, CBZ + 0.3), rot=(0, 0, -25), mat='Bloom', bevel=0, name='needle')
    L.cyl(0.03, 0.55, at=(CBX + 0.18, 1.32, CBZ + 0.05), axis='y', rot=(0, 0, -18), mat='IronBlack', segs=6, name='lever')
    L.sphere(0.06, at=(CBX + 0.26, 1.58, CBZ + 0.05), mat='Bloom', segs=8, rings=5, name='lever_knob')
    K.pipe(L, [(CBX, 1.1, CBZ - 0.18), (CBX, 1.45, CBZ - 0.18), (1.2, 1.45, HZF + 0.3)], r=0.045, mat='Copper',
           flange_mat='Brass')
    # lanterns hanging inside the front legs (light the cage)
    for sx in (-1, 1):
        p = leg_point(sx, 1, 3.3)
        K.hanging_lantern(L, p[0] - sx * 0.25, p[1], p[2] + 0.12, chain=0.2)
    # rail stub from the cage gate to the front edge (track in the yard continues it)
    for sx in (-0.5, 0.5):
        L.box((0.07, 0.08, 0.44), at=(sx, 0.07, 3.26), mat='IronBlack', bevel=0, name='rail_stub')
    L.box((1.35, 0.06, 0.2), at=(0, 0.03, 3.3), mat='TimberDark', bevel=0, name='tie')
    # bunting from the tower to the hoist house gable
    K.bunting(L, leg_point(-1, -1, 3.6), (HX0 + 0.3, HYE + 0.2, HZF + 0.1), 7, sag=0.3)
    K.bunting(L, leg_point(1, -1, 3.6), (HX1 - 0.3, HYE + 0.2, HZF + 0.1), 7, sag=0.3)
    # ore crates + a shovel by the house, mushrooms at the corners
    K.crate(L, -2.45, 0.35, s=0.62, yaw=12)
    K.crate(L, -2.55, 1.05, s=0.48, yaw=-6, y=0.0)
    for k in range(5):
        L.ico(0.09 + rng.uniform(0, 0.04), at=(-2.45 + rng.uniform(-0.18, 0.18), 0.66, 0.35 + rng.uniform(-0.18, 0.18)),
              mat='Copper', sub=1, jitter=0.2, seed=20 + k, name='ore_lump')
    K.barrel(L, 2.55, 0.25, h=0.9, r=0.3)
    for i, (x, z, s) in enumerate(((-3.3, -0.25, 0.42), (-3.05, 0.05, 0.25), (3.25, -0.3, 0.3))):
        K.mushroom(L, x, 0, z, s, seed=30 + i)

    # ------------------------------------------------------------------ the cage (child object `cage`)
    cw, ch = 1.85, 2.3
    cz = SHAFT_Z
    L.box((cw, 0.1, cw), at=(0, 0.05, cz), mat='TimberDark', bevel=0.01, name='cage_floor')
    for k in range(5):
        L.box((cw - 0.05, 0.02, 0.025), at=(0, 0.105, cz - cw / 2 + (k + 0.5) * cw / 5), mat='Timber', bevel=0, name='cage_plank')
    L.box((cw + 0.1, 0.12, cw + 0.1), at=(0, ch, cz), mat='IronBlack', bevel=0.02, name='cage_roof')
    L.box((cw * 0.5, 0.12, cw * 0.5), at=(0, ch + 0.12, cz), mat='Brass', bevel=0.02, name='cage_cap')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.08, ch, 0.08), at=(sx * cw / 2, ch / 2, cz + sz * cw / 2), mat='IronBlack', bevel=0, name='cage_post')
    for k in range(7):
        t = -cw / 2 + (k + 0.5) * cw / 7
        for sx in (-1, 1):
            L.box((0.03, ch - 0.15, 0.03), at=(sx * cw / 2, ch / 2, cz + t), mat='IronBlack', bevel=0, name='cage_bar')
        L.box((0.03, ch - 0.15, 0.03), at=(t, ch / 2, cz - cw / 2), mat='IronBlack', bevel=0, name='cage_bar')
    for y in (0.6, 1.6):
        for sx in (-1, 1):
            L.box((0.05, 0.05, cw), at=(sx * cw / 2, y, cz), mat='IronBlack', bevel=0, name='cage_band')
        L.box((cw, 0.05, 0.05), at=(0, y, cz - cw / 2), mat='IronBlack', bevel=0, name='cage_band')
    L.box((cw, 0.07, 0.07), at=(0, 1.1, cz + cw / 2), mat='RoofOchre', bevel=0, name='cage_gate')
    L.box((cw, 0.07, 0.07), at=(0, 0.55, cz + cw / 2), mat='RoofOchre', bevel=0, name='cage_gate')
    L.cyl(0.11, 0.2, at=(0, ch - 0.22, cz), axis='y', mat='Emissive_Window', segs=8, name='cage_lamp')
    L.cyl(0.14, 0.06, at=(0, ch - 0.1, cz), axis='y', mat='Brass', segs=8, name='cage_lamp_cap')
    # a little ore cart waiting in the cage
    L.box((0.9, 0.42, 0.66), at=(0.2, 0.42, cz - 0.25), mat='Copper', bevel=0.03, taper=(1.1, 1.1), name='cage_cart')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.cyl(0.1, 0.06, at=(0.2 + sx * 0.3, 0.2, cz - 0.25 + sz * 0.36), axis='z', mat='IronBlack', segs=10,
                  name='cage_wheel')
    for k in range(6):
        L.ico(0.1 + rng.uniform(0, 0.05), at=(0.2 + rng.uniform(-0.3, 0.3), 0.68, cz - 0.25 + rng.uniform(-0.2, 0.2)),
              mat=('Copper', 'StoneWarm', 'Brass')[k % 3], sub=1, jitter=0.2, seed=40 + k, name='cage_ore')

    K.finish_building(L, children={'cage': ('cage', (0.0, 0.0, SHAFT_Z))})
