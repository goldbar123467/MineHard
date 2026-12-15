# building_shed — the Rail Shed, where you buy haul carts and upgrade them. Origin = floor centre of the 9 x 7
# footprint, front = +Z (faces the yard). A board-and-batten timber barn on a rounded-stone plinth under a moss-green
# shingle roof with a vent cupola. The front is a big OPEN cart bay (3.2 m wide): two barn doors swung wide open, a
# warm lantern-lit interior with a rail line running in from the yard, a minecart on the rails, a workbench, a tool
# rack and stacked rail stock. A service hatch with a counter and an awning sits to the right of the bay; the blank
# sign board hangs over the bay. Outside: spare cart wheels against the wall, a rail stack on blocks, a spike barrel.
import math
import random
import buildkit as K

X0, X1 = -4.25, 4.25     # walls
ZB, ZF = -3.15, 2.95     # back / front wall faces
YE = 4.05                # eave
RISE = 1.45
BAY = 1.6                # half width of the cart bay
BAY_H = 3.0
SIGN = (0.0, 3.6, ZF + 0.12, 3.2, 0.56)
ROOF = 'RoofMoss'
WALL_T = 0.14


def boards(L, x0, x1, y0, y1, z, mat='Timber', batten='TimberDark', pitch=0.42, name='board'):
    """Board-and-batten siding on a +Z-facing wall plane at z: wall slab + vertical battens."""
    L.box((x1 - x0, y1 - y0, WALL_T), at=((x0 + x1) / 2, (y0 + y1) / 2, z - WALL_T / 2), mat=mat, bevel=0, name=name)
    n = max(1, int((x1 - x0) / pitch))
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        L.box((0.07, y1 - y0, 0.05), at=(x, (y0 + y1) / 2, z + 0.02), mat=batten, bevel=0, name=name + '_batten')


def build(L):
    K.mats(L)
    rng = random.Random(11)

    # ------------------------------------------------------------------ plinth, floor, walls
    K.stone_plinth(L, X0, X1, ZB, ZF, 0.5, sides='lrb', seed=3)
    for sx in (-1, 1):   # front plinth either side of the bay
        xa, xb = sorted((sx * (BAY + 0.15), sx * X1))
        K.stone_plinth(L, xa, xb, ZF - 0.4, ZF, 0.5, sides='f', seed=5 + sx)
    L.box((X1 - X0 - 0.1, 0.06, ZF - ZB - 0.1), at=(0, 0.03, (ZB + ZF) / 2), mat='StoneDark', bevel=0, name='floor')
    # side walls + back wall (board and batten), inner faces darker
    with K.placed(L, (0, 0, ZB), 180):
        boards(L, X0, X1, 0.5, YE, 0)
    for sg, x in ((-1, X0), (1, X1)):
        with K.placed(L, (x, 0, (ZB + ZF) / 2), 90 * sg):
            boards(L, -(ZF - ZB) / 2, (ZF - ZB) / 2, 0.5, YE, 0)
    L.box((X1 - X0 - 0.3, YE - 0.4, 0.04), at=(0, 0.4 + (YE - 0.4) / 2, ZB + 0.16), mat='TimberDark', bevel=0, name='inner_back')
    for sx in (-1, 1):
        L.box((0.04, YE - 0.4, ZF - ZB - 0.3), at=(sx * (X1 - 0.16), 0.4 + (YE - 0.4) / 2, (ZB + ZF) / 2), mat='TimberDark',
              bevel=0, name='inner_side')
    # front wall either side of the bay + the header above it
    for sx in (-1, 1):
        xa, xb = sorted((sx * BAY, sx * X1))
        boards(L, xa, xb, 0.5, YE, ZF)
    boards(L, -BAY, BAY, BAY_H, YE, ZF)
    # heavy timber bay frame: posts, lintel, knee braces
    for sx in (-1, 1):
        L.box((0.26, BAY_H + 0.1, 0.3), at=(sx * (BAY + 0.1), (BAY_H + 0.1) / 2, ZF + 0.05), mat='TimberDark', bevel=0.02,
              segs=1, name='bay_post')
        K.beam(L, (sx * (BAY + 0.05), BAY_H - 0.75, ZF + 0.12), (sx * (BAY - 0.6), BAY_H - 0.06, ZF + 0.12), 0.14, 0.14,
               mat='TimberDark', name='knee')
    L.box((2 * BAY + 0.6, 0.3, 0.34), at=(0, BAY_H + 0.08, ZF + 0.06), mat='TimberDark', bevel=0.02, segs=1, name='lintel')
    for sx in (-1, 1):
        for k in range(2):
            L.cyl(0.035, 0.04, at=(sx * (BAY + 0.1), 0.9 + k * 1.4, ZF + 0.22), axis='z', mat='Brass', segs=6, name='bolt')
    # two sliding barn doors parked to the left of the bay on an iron top track (Z-brace pattern)
    L.box((5.6, 0.08, 0.08), at=(-1.15, BAY_H + 0.32, ZF + 0.36), mat='IronBlack', bevel=0, name='door_track')
    for k in range(3):
        L.box((0.06, 0.3, 0.3), at=(-3.85 + k * 2.65, BAY_H + 0.24, ZF + 0.22), mat='IronBlack', bevel=0, name='track_bracket')
    dw = BAY * 1.0
    for k, cx in enumerate((-BAY - 0.15 - dw / 2, -BAY - 0.15 - dw / 2 - 0.55)):
        z = ZF + 0.3 - k * 0.1
        L.box((dw, BAY_H - 0.2, 0.08), at=(cx, 0.12 + (BAY_H - 0.2) / 2, z), mat='Timber', bevel=0, name='door_leaf')
        for y in (0.45, BAY_H - 0.35):
            L.box((dw, 0.16, 0.05), at=(cx, y, z + 0.06), mat='TimberDark', bevel=0, name='door_rail')
        K.beam(L, (cx - dw / 2 + 0.1, 0.5, z + 0.07), (cx + dw / 2 - 0.1, BAY_H - 0.42, z + 0.07), 0.14, 0.04,
               mat='TimberDark', up=(0, 0, 1), name='door_brace')
        for sx in (-1, 1):
            L.cyl(0.08, 0.05, at=(cx + sx * dw * 0.32, BAY_H + 0.32, z + 0.06), axis='z', mat='Brass', segs=10, name='door_roller')
        L.box((0.06, 0.3, 0.06), at=(cx + dw / 2 - 0.12, 1.25, z + 0.09), mat='IronBlack', bevel=0, name='door_handle')

    # ------------------------------------------------------------------ roof, gables, cupola
    K.gable_roof(L, 0, (ZB + ZF) / 2, 'x', X1 - X0, ZF - ZB, YE, RISE, ROOF, ov=0.4, gable_ov=0.25, courses=6)
    for x in (X0 + 0.05, X1 - 0.05):
        K.gable_end(L, x, (ZB + ZF) / 2, 'x', ZF - ZB, YE, RISE, 0.1, mat='Timber')
    for sg in (-1, 1):
        with K.placed(L, (sg * X1, 0, (ZB + ZF) / 2), 90 * sg):
            K.round_window(L, 0, YE + 0.55, 0.06, 0.3, spokes=4)
    CY = YE + RISE
    L.box((0.9, 0.55, 0.9), at=(0, CY + 0.12, -0.1), mat='Timber', bevel=0, name='vent')
    for k in range(4):
        for yaw in (0, 180):
            with K.placed(L, (0, 0, -0.1), yaw):
                L.box((0.76, 0.05, 0.04), at=(0, CY - 0.05 + k * 0.12, 0.47), rot=(-30, 0, 0), mat='TimberDark', bevel=0, name='louver')
    K.gable_roof(L, 0, -0.1, 'x', 1.0, 1.0, CY + 0.38, 0.34, ROOF, ov=0.12, gable_ov=0.1, courses=1, t=0.06)
    K.flag(L, 0.0, CY + 0.72, -0.1, pole=0.5, mat='Bloom', size=0.36, yaw=30)

    # ------------------------------------------------------------------ the sign over the bay
    c, sz = K.sign_board(L, SIGN[0], SIGN[1], SIGN[2], SIGN[3], SIGN[4])
    K.report_sign('building_shed', c, sz)
    K.wall_lantern(L, BAY + 0.42, 2.4, ZF + 0.08)
    K.wall_lantern(L, -BAY - 0.42, 3.75, ZF + 0.08)

    # ------------------------------------------------------------------ inside the bay (lit, with a cart on rails)
    for sx in (-0.5, 0.5):
        L.box((0.07, 0.08, ZF - ZB - 0.6), at=(sx, 0.1, (ZB + ZF) / 2 + 0.3), mat='IronBlack', bevel=0, name='in_rail')
    for k in range(8):
        L.box((1.35, 0.06, 0.2), at=(0, 0.06, ZB + 0.6 + k * 0.72), mat='TimberDark', bevel=0, name='in_tie')
    L.box((2 * BAY - 0.4, 1.6, 0.04), at=(0, 1.9, ZB + 0.19), mat='Emissive_Window', bevel=0, name='back_glow')
    # minecart on the rails
    CZ = -1.0
    L.box((1.0, 0.55, 1.35), at=(0, 0.6, CZ), mat='Copper', bevel=0.04, taper=(1.12, 1.08), name='cart_tub')
    L.box((0.86, 0.06, 1.2), at=(0, 0.9, CZ), mat='Soot', bevel=0, name='cart_inside')
    for sz_ in (-1, 1):
        L.box((1.14, 0.07, 0.07), at=(0, 0.9, CZ + sz_ * 0.66), mat='IronBlack', bevel=0, name='cart_rim')
    for sx in (-1, 1):
        for sz_ in (-1, 1):
            L.cyl(0.17, 0.07, at=(sx * 0.48, 0.22, CZ + sz_ * 0.42), axis='x', mat='IronBlack', segs=12, name='cart_wheel')
            L.cyl(0.06, 0.09, at=(sx * 0.5, 0.22, CZ + sz_ * 0.42), axis='x', mat='Brass', segs=8, name='cart_hub')
    # workbench (left) with a vice, tool rack on the back wall, rail stock (right)
    WX = -2.85
    L.box((1.3, 0.08, 0.7), at=(WX, 0.92, -1.9), mat='Timber', bevel=0, name='bench_top')
    for sx in (-1, 1):
        for sz_ in (-1, 1):
            L.box((0.08, 0.9, 0.08), at=(WX + sx * 0.55, 0.46, -1.9 + sz_ * 0.28), mat='TimberDark', bevel=0, name='bench_leg')
    L.box((0.22, 0.16, 0.2), at=(WX + 0.4, 1.04, -1.75), mat='IronBlack', bevel=0.01, name='vice')
    L.box((1.4, 0.7, 0.05), at=(WX, 1.85, ZB + 0.2), mat='Timber', bevel=0, name='rack')
    for k in range(5):   # spanners + hammers hung on the rack
        x = WX - 0.5 + k * 0.25
        L.box((0.05, 0.42, 0.03), at=(x, 1.85, ZB + 0.25), rot=(0, 0, rng.uniform(-8, 8)), mat='IronBlack', bevel=0, name='tool')
        L.box((0.14, 0.07, 0.04), at=(x, 2.07, ZB + 0.26), mat='IronBlack' if k % 2 else 'Brass', bevel=0, name='tool_head')
    for k in range(4):
        L.box((0.09, 0.09, 2.2), at=(2.8 + (k % 2) * 0.12, 0.62 + k * 0.1, -1.2), mat='IronBlack', bevel=0, name='rail_stock')
    for z in (-2.2, -0.2):
        L.box((0.5, 0.5, 0.2), at=(2.86, 0.3, z), mat='TimberDark', bevel=0, name='stock_block')
    K.hanging_lantern(L, 0, YE - 0.1, -0.2, chain=0.4, s=1.2)
    K.hanging_lantern(L, -2.6, YE - 0.1, -1.4, chain=0.3)

    # ------------------------------------------------------------------ service hatch (right of the bay)
    HX = 2.85
    L.box((1.3, 0.95, 0.06), at=(HX, 1.75, ZF + 0.005), mat='Emissive_Window', bevel=0, name='hatch_glow')
    for sx in (-1, 1):
        L.box((0.12, 1.15, 0.14), at=(HX + sx * 0.7, 1.75, ZF + 0.06), mat='TimberDark', bevel=0, name='hatch_jamb')
    L.box((1.55, 0.12, 0.16), at=(HX, 2.34, ZF + 0.06), mat='TimberDark', bevel=0, name='hatch_lintel')
    L.box((1.6, 0.08, 0.46), at=(HX, 1.22, ZF + 0.2), mat='Timber', bevel=0.01, name='hatch_counter')
    for sx in (-1, 1):
        K.beam(L, (HX + sx * 0.6, 0.86, ZF + 0.02), (HX + sx * 0.6, 1.18, ZF + 0.38), 0.07, 0.07, mat='TimberDark', name='counter_brace')
    # striped awning over the hatch
    for k in range(6):
        L.box((0.29, 0.04, 0.62), at=(HX - 0.73 + k * 0.29 + 0.145, 2.62, ZF + 0.3), rot=(24, 0, 0),
              mat=(ROOF if k % 2 else 'Plaster'), bevel=0, name='awning')
    L.cyl(0.05, 0.05, at=(HX - 0.3, 1.3, ZF + 0.3), axis='y', mat='Brass', segs=10, name='counter_bell')
    L.sphere(0.06, at=(HX - 0.3, 1.36, ZF + 0.3), mat='Brass', segs=8, rings=4, hemi=True, name='counter_bell_dome')
    K.flower_box(L, HX, 0.85, ZF + 0.22, 1.1, seed=12, mush=True)

    # ------------------------------------------------------------------ outside clutter
    for k, (x, z) in enumerate(((-3.55, ZF + 0.3), (-3.1, ZF + 0.36))):   # spare wheels leaning on the wall
        L.torus(0.3, 0.05, at=(x, 0.32, z), axis='z', rot=(0, 0, 0), mat='IronBlack', segs=16, ring=5, name='spare_wheel')
        for a in range(4):
            L.box((0.03, 0.56, 0.03), at=(x, 0.32, z), rot=(0, 0, a * 45), mat='IronBlack', bevel=0, name='spare_spoke')
        L.cyl(0.07, 0.08, at=(x, 0.32, z), axis='z', mat='Brass', segs=8, name='spare_hub')
    K.barrel(L, -2.45, ZF + 0.45, h=0.8, r=0.28)
    for k in range(6):
        L.box((0.03, 0.22, 0.03), at=(-2.45 + rng.uniform(-0.12, 0.12), 0.88, ZF + 0.45 + rng.uniform(-0.12, 0.12)),
              rot=(rng.uniform(-15, 15), 0, rng.uniform(-15, 15)), mat='IronBlack', bevel=0, name='spike')
    for i, (x, z, s) in enumerate(((X1 + 0.15, ZF - 0.2, 0.38), (X1 + 0.05, ZF + 0.15, 0.24), (X0 - 0.1, -1.0, 0.3))):
        K.mushroom(L, x, 0, z, s, seed=21 + i)
    K.bunting(L, (-BAY + 0.05, BAY_H - 0.1, ZF + 0.3), (BAY - 0.05, BAY_H - 0.1, ZF + 0.3), 7, sag=0.25)
    K.finish_building(L)
