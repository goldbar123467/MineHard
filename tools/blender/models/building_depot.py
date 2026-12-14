# building_depot — the Ore Depot. Origin = floor centre of the 9 x 7 footprint, front = +Z.
# A sturdy warehouse: two courses of rounded stone below, honey board-and-batten walls above, a moss-green shingle
# roof with a front loft gable (loft door, hoist beam, pulley, rope + hook), a wide loading counter at the front
# centre (warm hatch, propped-up flap, brass balance scale, ledger) with the door beside it, slatted ore bins heaped
# with ore either side, a copper pipe + gauge, lanterns, a weather-vane pennant and a few crates and sacks.
import math
import random
import buildkit as K

X0, X1 = -3.8, 3.8
ZB, ZF = -3.0, 1.75
YS = 1.25                # top of the stone courses
YE = 3.35                # eave
RISE = 1.85
GX = 1.85                # loft gable half width
GZ = 2.3                 # loft gable front face
GRISE = 1.45
ROOF = 'RoofMoss'
SIGN = (0.0, 2.98, GZ + 0.12, 3.0, 0.56)
ORE = ['StoneDark', 'StoneDark', 'Copper', 'StoneWarm', 'RoofTeal', 'StoneDark', 'Brass']


def ore_heap(L, x, y, z, w, d, seed=0):
    rng = random.Random(seed)
    K.pebble(L, (x, y, z), (w * 0.46, 0.16, d * 0.46), mat='StoneDark', seed=seed, jitter=0.18)
    for i in range(9):
        px = x + rng.uniform(-w * 0.36, w * 0.36)
        pz = z + rng.uniform(-d * 0.34, d * 0.34)
        top = 0.16 * (1 - (abs(px - x) / (w * 0.5)) ** 2)
        L.ico(rng.uniform(0.09, 0.14), at=(px, y + top + 0.02, pz), mat=ORE[i % len(ORE)], sub=1, jitter=0.25,
              seed=seed * 13 + i, name='ore')


def ore_bin(L, x, z, w=1.3, d=0.95, h=0.85, seed=0):
    """Slatted open-top bin heaped with ore."""
    L.box((w, 0.1, d), at=(x, 0.05, z), mat='TimberDark', bevel=0, name='bin_floor')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.12, h + 0.08, 0.12), at=(x + sx * (w / 2 - 0.06), (h + 0.08) / 2, z + sz * (d / 2 - 0.06)),
                  mat='TimberDark', bevel=0, name='bin_post')
    for k in range(3):
        y = 0.22 + k * (h - 0.25) / 2
        for sz in (-1, 1):
            L.box((w - 0.04, 0.18, 0.05), at=(x, y, z + sz * (d / 2 - 0.03)), mat='Timber', bevel=0, name='bin_slat')
        for sx in (-1, 1):
            L.box((0.05, 0.18, d - 0.04), at=(x + sx * (w / 2 - 0.03), y, z), mat='Timber', bevel=0, name='bin_slat')
    L.box((w * 0.55, 0.22, 0.03), at=(x, h * 0.55, z + d / 2 + 0.01), mat='Plaster', bevel=0, name='bin_label')
    ore_heap(L, x, h - 0.05, z, w, d, seed=seed)


def build(L):
    K.mats(L)
    rng = random.Random(4)
    zc = (ZB + ZF) / 2
    # ---- stone courses + board walls
    K.stone_plinth(L, X0, X1, ZB, ZF, YS, sides='flrb', seed=4, rows=2, spacing=0.66, gaps=[(-3.15, -2.05), (-1.95, 1.95)])
    K.stone_plinth(L, -GX, GX, ZF, GZ, YS, sides='flr', seed=9, rows=2, spacing=0.66, gaps=[(-1.15, 1.15)])
    L.box((X1 - X0, YE - YS + 0.05, ZF - ZB), at=(0, (YE + YS) / 2, zc), mat='Timber', bevel=0, name='walls')
    L.box((2 * GX, YE - YS + 0.05, GZ - ZF + 0.1), at=(0, (YE + YS) / 2, (GZ + ZF - 0.1) / 2), mat='Timber', bevel=0,
          name='bay')
    # battens (vertical dark strips) on the board walls
    def battens(x0, x1, z, step=0.42):
        n = int((x1 - x0) / step)
        for i in range(1, n):
            x = x0 + (x1 - x0) * i / n
            L.box((0.06, YE - YS - 0.1, 0.03), at=(x, (YE + YS) / 2, z + 0.015), mat='TimberDark', bevel=0, name='batten')
    battens(X0, -GX, ZF)
    battens(GX, X1, ZF)
    with K.placed(L, (0, 0, ZB), 180):
        battens(X0, X1, 0)
    for sg in (-1, 1):
        with K.placed(L, (sg * X1, 0, zc), 90 * sg):
            battens(ZB - zc, ZF - zc, 0)
    # corner posts + a heavy beam over the stone
    for (x, z) in ((X0, ZF), (X1, ZF), (X0, ZB), (X1, ZB), (-GX, GZ), (GX, GZ)):
        L.box((0.22, YE - YS + 0.1, 0.22), at=(x, (YE + YS) / 2, z), mat='TimberDark', bevel=0, name='corner_post')
    L.box((X1 - X0 + 0.2, 0.18, 0.12), at=(0, YS + 0.05, ZF + 0.04), mat='TimberDark', bevel=0, name='beam')
    L.box((2 * GX + 0.2, 0.18, 0.12), at=(0, YS + 0.05, GZ + 0.04), mat='TimberDark', bevel=0, name='beam')
    L.box((2 * GX + 0.2, 0.16, 0.12), at=(0, YE - 0.05, GZ + 0.04), mat='TimberDark', bevel=0, name='beam')
    # ---- roofs
    K.gable_roof(L, 0, zc, 'x', X1 - X0, ZF - ZB, YE, RISE, ROOF, ov=0.45, gable_ov=0.32, courses=6)
    for x in (X0 + 0.05, X1 - 0.05):
        K.gable_end(L, x, zc, 'x', ZF - ZB, YE, RISE, 0.1, mat='Timber')
        with K.placed(L, (x + (0.06 if x > 0 else -0.06), 0, zc), 90 if x > 0 else -90):
            K.round_window(L, 0, YE + 0.7, 0.0, 0.3, spokes=4)
    K.gable_roof(L, 0, (GZ - 0.3) / 2 + 0.1, 'z', GZ + 0.1, 2 * GX, YE, GRISE, ROOF, ov=0.3, gable_ov=0.3, courses=4)
    K.gable_end(L, GZ - 0.05, 0, 'z', 2 * GX, YE, GRISE, 0.1, mat='Timber')
    for sx in (-1, 1):
        K.beam(L, (0, YE + GRISE + 0.12, GZ + 0.28), (sx * (GX + 0.34), YE - 0.12, GZ + 0.28), 0.16, 0.08,
               mat='TimberDark', up=(0, 0, 1), name='barge')
    # loft door + hoist
    L.box((0.86, 0.95, 0.06), at=(0, YE + 0.5, GZ + 0.03), mat='TimberDark', bevel=0, name='loft_door')
    for k in (-1, 1):
        L.box((0.05, 0.85, 0.03), at=(k * 0.2, YE + 0.5, GZ + 0.07), mat='Timber', bevel=0, name='loft_plank')
    K.beam(L, (-0.32, YE + 0.18, GZ + 0.07), (0.32, YE + 0.82, GZ + 0.07), 0.07, 0.03, mat='Timber', up=(0, 0, 1),
           name='loft_z')
    HY = YE + 1.16
    L.box((0.2, 0.2, 1.25), at=(0, HY, GZ + 0.45), mat='TimberDark', bevel=0, name='hoist_beam')
    K.beam(L, (0, YE + 0.18, GZ + 0.06), (0, HY - 0.08, GZ + 0.75), 0.1, mat='TimberDark', name='hoist_brace')
    L.cyl(0.13, 0.08, at=(0, HY - 0.22, GZ + 0.95), axis='x', mat='Brass', segs=10, name='pulley')
    L.box((0.04, 0.2, 0.04), at=(0, HY - 0.12, GZ + 0.95), mat='IronBlack', bevel=0, name='pulley_strap')
    L.cyl(0.015, 0.75, at=(0, HY - 0.6, GZ + 1.07), axis='y', mat='Rope', segs=4, name='rope')
    L.torus(0.06, 0.018, at=(0, HY - 1.02, GZ + 1.07), axis='z', mat='IronBlack', segs=8, ring=4, arc=260, rot=(0, 0, 130),
            name='hook')
    L.cyl(0.015, 1.0, at=(0, HY - 0.75, GZ + 0.83), axis='y', rot=(14, 0, 0), mat='Rope', segs=4, name='rope')
    # ---- sign board
    c, sz = K.sign_board(L, SIGN[0], SIGN[1], SIGN[2], SIGN[3], SIGN[4])
    K.report_sign('building_depot', c, sz)
    # ---- loading counter (front centre): warm hatch, counter top, propped flap, scale + ledger
    CW = 2.1
    CT = 1.05
    L.box((CW, 1.25, 0.04), at=(0, CT + 0.65, GZ + 0.01), mat='Emissive_Window', bevel=0, name='hatch_glow')
    L.box((CW + 0.1, CT, 0.3), at=(0, CT / 2, GZ + 0.12), mat='Timber', bevel=0, name='counter_body')
    for k in (-1, 0, 1):
        L.box((0.08, CT - 0.1, 0.04), at=(k * 0.7, CT / 2, GZ + 0.29), mat='TimberDark', bevel=0, name='counter_trim')
    L.box((CW + 0.4, 0.09, 0.62), at=(0, CT + 0.045, GZ + 0.22), mat='TimberDark', bevel=0, name='counter_top')
    L.box((CW + 0.4, 0.03, 0.03), at=(0, CT + 0.06, GZ + 0.54), mat='Brass', bevel=0, name='counter_edge')
    for sx in (-1, 1):
        L.box((0.14, 1.4, 0.16), at=(sx * (CW / 2 + 0.07), CT + 0.7, GZ + 0.08), mat='TimberDark', bevel=0, name='hatch_post')
    # propped-up flap
    FY = CT + 1.38
    K.obox(L, (0, FY + 0.12, GZ + 0.42), (CW / 2 + 0.15, 0, 0), (0, 0.11, -0.4), (0, 0.02, 0.006), ROOF, name='flap')
    for sx in (-1, 1):
        K.beam(L, (sx * (CW / 2 - 0.05), CT + 0.1, GZ + 0.45), (sx * (CW / 2 - 0.05), FY + 0.2, GZ + 0.78), 0.04,
               mat='TimberDark', name='flap_stick')
    # balance scale + ledger + coins
    SX_ = -0.6
    L.cyl(0.1, 0.04, at=(SX_, CT + 0.11, GZ + 0.25), axis='y', mat='Brass', segs=10, name='scale_base')
    L.cyl(0.018, 0.42, at=(SX_, CT + 0.32, GZ + 0.25), axis='y', mat='Brass', segs=6, name='scale_post')
    L.box((0.56, 0.025, 0.025), at=(SX_, CT + 0.52, GZ + 0.25), mat='Brass', bevel=0, name='scale_beam')
    for dx in (-0.26, 0.26):
        L.cyl(0.005, 0.2, at=(SX_ + dx, CT + 0.42, GZ + 0.25), axis='y', mat='IronBlack', segs=3, name='scale_string')
        L.cyl(0.09, 0.025, at=(SX_ + dx, CT + 0.31, GZ + 0.25), axis='y', r2=0.11, mat='Brass', segs=10, name='scale_pan')
    L.ico(0.07, at=(SX_ - 0.26, CT + 0.37, GZ + 0.25), mat='Copper', sub=1, seed=3, name='ore')
    L.box((0.42, 0.06, 0.3), at=(0.55, CT + 0.12, GZ + 0.26), rot=(0, -10, 0), mat='Bloom', bevel=0, name='ledger')
    L.box((0.39, 0.04, 0.27), at=(0.55, CT + 0.13, GZ + 0.27), rot=(0, -10, 0), mat='Paper', bevel=0, name='ledger_pages')
    for k in range(4):
        L.cyl(0.04, 0.012, at=(0.12, CT + 0.1 + k * 0.014, GZ + 0.32), axis='y', mat='Brass', segs=8, name='coin')
    K.hanging_lantern(L, 0.0, YE - 0.02, GZ + 0.55, chain=0.08)
    # ---- the door (left of the counter), with a little canopy
    DXP = -2.6
    K.dutch_door(L, DXP, ZF, 0.95, 2.15, accent=ROOF, bell=False, leaves=False)
    L.box((1.4, 0.12, 0.45), at=(DXP, 0.06, ZF + 0.22), mat='StoneWarm', bevel=0, name='step')
    K.wall_lantern(L, DXP + 0.68, 2.1, ZF + 0.02)
    # window on the right front wall
    K.window(L, 2.85, 2.25, ZF, 0.9, 0.9, frame='TimberDark', seed=6)
    # ---- ore bins either side
    ore_bin(L, -3.88, 2.75, w=1.1, d=1.0, seed=1)
    ore_bin(L, 3.45, 2.75, w=1.4, d=1.0, seed=2)
    # copper pipe along the right wall with a pressure gauge
    K.pipe(L, [(X1 + 0.12, 0.3, ZF - 0.5), (X1 + 0.12, 2.6, ZF - 0.5), (X1 + 0.12, 2.6, -1.8), (X1 + 0.12, 4.2, -1.8)],
           r=0.07, mat='Copper', flange_mat='Brass')
    L.cyl(0.16, 0.06, at=(X1 + 0.2, 1.8, ZF - 0.5), axis='x', mat='Brass', segs=12, name='gauge')
    K.disc(L, (X1 + 0.235, 1.8, ZF - 0.5), 0.12, axis='x', mat='Paper', segs=12, name='gauge_face')
    L.box((0.01, 0.1, 0.02), at=(X1 + 0.24, 1.83, ZF - 0.49), rot=(30, 0, 0), mat='Bloom', bevel=0, name='gauge_needle')
    L.cyl(0.11, 0.25, at=(X1 + 0.12, 4.3, -1.8), axis='y', r2=0.16, mat='Brass', segs=8, name='pipe_cap')
    # side windows + back
    for sg in (-1, 1):
        with K.placed(L, (sg * X1, 0, zc), 90 * sg):
            K.window(L, 0.0 if sg < 0 else 1.0, 2.3, 0, 0.9, 0.8, frame='TimberDark', flowers=sg < 0, seed=8)
    # crates + sacks by the left bin, pennant weather-vane on the ridge
    K.crate(L, -1.65, 3.05, s=0.55, yaw=12)
    K.crate(L, -1.7, 3.0, s=0.42, y=0.55, yaw=-8)
    for i, (x, z) in enumerate(((2.25, 2.95), (2.0, 3.25))):
        K.pebble(L, (x, 0.28, z), (0.24, 0.3, 0.2), mat='Paper', seed=50 + i, jitter=0.08)
        L.cyl(0.07, 0.08, at=(x, 0.6, z), axis='y', mat='Rope', segs=6, name='sack_tie')
    K.flag(L, -2.4, YE + RISE + 0.1, zc, pole=0.55, mat='Bloom', size=0.42, yaw=-15)
    K.mushroom(L, X0 - 0.1, 0, ZB + 0.6, 0.4, seed=12)
    K.mushroom(L, X0 + 0.15, 0, ZB + 0.25, 0.25, seed=13, cap='RoofOchre')
    _ = (rng, math)
    K.finish_building(L)
