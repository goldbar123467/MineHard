# building_bunkhouse — the crew's Bunkhouse. Origin = floor centre of the 9 x 7 footprint, front = +Z.
# A honey-log cabin on a rounded-stone plinth under a slate-blue shingle roof with a dormer, a big stone chimney on
# the left gable, and a deep front porch: plank deck, two steps, railings, a lantern-lit shed roof carrying the
# blank sign board, a bench + a rocking chair, firewood, a little laundry line and toadstool planters.
# Service (Dutch) door with a counter shelf at the front centre; 2.1 m of clear porch in front of it.
import math
import random
import buildkit as K

X0, X1 = -3.75, 3.75     # log walls
ZB, ZF = -3.05, 1.15     # back / front wall faces
YP = 0.55                # plinth top (log walls start here)
YE = 3.15                # eave
RISE = 1.95
PZ = 3.3                 # porch front edge
DECK = 0.38              # porch deck height
LR = 0.15                # log radius
ROOF = 'RoofSlate'
SIGN = (0.0, 3.25, PZ - 0.2, 2.7, 0.55)


def logs_x(L, z, x0, x1, y0, y1, ends=0.28, seed=0):
    """Log wall along X at z: stacked logs from y0 to y1 with ends poking past the corners."""
    n = int(round((y1 - y0) / (2 * LR)))
    for i in range(n):
        y = y0 + LR + i * 2 * LR
        L.cyl(LR, x1 - x0 + 2 * ends, at=((x0 + x1) / 2, y, z), axis='x', mat='Timber', segs=8, name='log')
        for x in (x0 - ends, x1 + ends):
            K.disc(L, (x + (0.006 if x > 0 else -0.006), y, z), LR * 0.8, axis='x', mat='Plaster', segs=8, name='log_end')


def logs_z(L, x, z0, z1, y0, y1, ends=0.28):
    n = int(round((y1 - y0) / (2 * LR)))
    for i in range(n):
        y = y0 + LR + i * 2 * LR + LR      # interlocked: half a log higher
        if y > y1:
            break
        L.cyl(LR, z1 - z0 + 2 * ends, at=(x, y, (z0 + z1) / 2), axis='z', mat='Timber', segs=8, name='log')
        for z in (z0 - ends, z1 + ends):
            K.disc(L, (x, y, z + (0.006 if z > z0 else -0.006)), LR * 0.8, axis='z', mat='Plaster', segs=8, name='log_end')


def build(L):
    K.mats(L)
    rng = random.Random(9)
    # ---- plinth + log walls (a plaster core keeps the box closed)
    K.stone_plinth(L, X0, X1, ZB, ZF, YP, sides='lrb', seed=3)
    L.box((X1 - X0 - 0.1, YE - YP, ZF - ZB - 0.1), at=(0, (YE + YP) / 2, (ZB + ZF) / 2), mat='TimberDark', bevel=0,
          name='core')
    logs_x(L, ZF - LR, X0, X1, YP, YE)
    logs_x(L, ZB + LR, X0, X1, YP, YE)
    logs_z(L, X0 + LR, ZB, ZF, YP, YE)
    logs_z(L, X1 - LR, ZB, ZF, YP, YE)
    # ---- roof + gables (plaster with a timber cross and a round window)
    zc = (ZB + ZF) / 2
    span = ZF - ZB
    K.gable_roof(L, 0, zc, 'x', X1 - X0, span, YE, RISE, ROOF, ov=0.42, gable_ov=0.4, courses=6)
    for sg, x in ((-1, X0 + 0.1), (1, X1 - 0.1)):
        K.gable_end(L, x, zc, 'x', span, YE, RISE, 0.12)
        with K.placed(L, (x + sg * 0.06, 0, zc), 90 * sg):
            L.box((span - 0.2, 0.16, 0.08), at=(0, YE + 0.08, 0.02), mat='TimberDark', bevel=0, name='gable_tie')
            K.round_window(L, 0, YE + 0.75, 0.0, 0.34, spokes=4)
    # dormer on the front slope (little gable with a warm window + flower box)
    DX = -2.25
    dz0, dz1 = zc + 0.3, ZF + 0.15
    dy = K.roof_y(YE, RISE, span, dz1 - zc)
    L.box((1.3, 1.25, dz1 - dz0), at=(DX, dy + 0.42, (dz0 + dz1) / 2), mat='Plaster', bevel=0, name='dormer')
    K.gable_end(L, dz1 - 0.04, DX, 'z', 1.3, dy + 1.0, 0.55, 0.08)
    K.gable_roof(L, DX, (dz0 + dz1) / 2 + 0.05, 'z', dz1 - dz0 + 0.1, 1.3, dy + 1.0, 0.55, ROOF, ov=0.18, gable_ov=0.12,
                 courses=2, t=0.07, ridge_w=0.12)
    K.window(L, DX, dy + 0.55, dz1, 0.62, 0.55, flowers=False)
    K.flower_box(L, DX, dy + 0.12, dz1 + 0.14, 0.8, seed=4, mush=True)
    # ---- chimney: big stone stack on the left gable
    CX = X0 - 0.36
    L.box((0.7, 3.4, 1.2), at=(CX, 1.7, zc), mat='StoneDark', bevel=0, name='chimney_base')
    for i, y in enumerate((0.35, 1.0, 1.65, 2.3, 2.95)):
        for j, z in enumerate((-0.32, 0.32) if i % 2 == 0 else (0.0,)):
            K.pebble(L, (CX - 0.33, y, zc + z), (0.08, 0.3, 0.28 if i % 2 == 0 else 0.4), seed=40 + i * 3 + j)
    for i, y in enumerate((0.4, 1.3, 2.2)):
        K.pebble(L, (CX, y, zc + 0.6), (0.3, 0.34, 0.07), seed=60 + i)
    K.chimney_stone(L, CX, zc, 3.4, 5.35, w=0.62, d=0.8, seed=8)
    # ---- porch: deck on stone footings, steps, posts, railings, shed roof
    L.box((X1 - X0 + 0.3, 0.12, PZ - ZF), at=(0, DECK - 0.06, (ZF + PZ) / 2), mat='Timber', bevel=0, name='deck')
    for k in range(int((X1 - X0 + 0.3) / 0.45)):
        x = X0 - 0.15 + 0.45 * (k + 1)
        if x < X1 + 0.1:
            K.strip(L, x - 0.015, x + 0.015, DECK + 0.003, ZF, PZ, name='deck_gap')
    L.box((X1 - X0 + 0.3, 0.16, 0.08), at=(0, DECK - 0.2, PZ - 0.04), mat='TimberDark', bevel=0, name='deck_fascia')
    for x in (X0 + 0.1, -1.05, 1.05, X1 - 0.1):
        K.pebble(L, (x, 0.12, PZ - 0.2), (0.22, 0.16, 0.2), seed=int(x * 10) + 90)
    L.box((X1 - X0 + 0.2, DECK - 0.12, PZ - ZF - 0.1), at=(0, (DECK - 0.12) / 2, (ZF + PZ) / 2), mat='StoneDark',
          bevel=0, name='deck_under')
    for i, (h, dz) in enumerate(((0.25, 0.25), (0.12, 0.5))):
        L.box((1.5 + 0.1 * i, h, 0.26), at=(0, h / 2, PZ + dz - 0.13), mat='Timber', bevel=0, name='step')
    PY = 2.75                       # porch roof height at the posts
    for x in (X0 + 0.1, -1.05, 1.05, X1 - 0.1):
        L.box((0.18, PY - DECK, 0.18), at=(x, (PY + DECK) / 2, PZ - 0.2), mat='TimberDark', bevel=0, name='porch_post')
        for sx in (-1, 1):
            if (x < -3 and sx < 0) or (x > 3 and sx > 0):
                continue
            K.beam(L, (x, PY - 0.55, PZ - 0.2), (x + sx * 0.45, PY - 0.08, PZ - 0.2), 0.1, mat='TimberDark',
                   up=(0, 0, 1), name='porch_brace')
    L.box((X1 - X0 + 0.2, 0.2, 0.2), at=(0, PY, PZ - 0.2), mat='TimberDark', bevel=0, name='porch_beam')
    # shed roof from the wall down to the porch beam
    y_wall = YE - 0.15
    ln = math.hypot(PZ + 0.3 - ZF, y_wall - (PY + 0.05))
    ang = math.degrees(math.atan2(y_wall - PY - 0.1, PZ + 0.3 - ZF))
    n = 3
    for i in range(n):
        f0, f1 = i / n, (i + 1) / n + 0.08
        za, zb = ZF + (PZ + 0.3 - ZF) * f0, ZF + (PZ + 0.3 - ZF) * min(1.0, f1)
        ya = y_wall - (y_wall - PY - 0.1) * f0 + 0.12
        yb = y_wall - (y_wall - PY - 0.1) * min(1.0, f1) + 0.12 + 0.05
        K.beam(L, (0, ya, za), (0, yb, zb), 0.08, X1 - X0 + 0.5, mat=ROOF, up=(1, 0, 0), name='porch_roof')
    _ = (ln, ang)
    # railings either side of the steps
    for xa, xb in ((X0 + 0.1, -1.05), (1.05, X1 - 0.1)):
        L.box((xb - xa, 0.08, 0.1), at=((xa + xb) / 2, DECK + 0.78, PZ - 0.2), mat='Timber', bevel=0, name='rail')
        L.box((xb - xa, 0.06, 0.06), at=((xa + xb) / 2, DECK + 0.12, PZ - 0.2), mat='Timber', bevel=0, name='rail_low')
        k = int((xb - xa) / 0.32)
        for j in range(1, k):
            x = xa + (xb - xa) * j / k
            L.box((0.06, 0.66, 0.05), at=(x, DECK + 0.45, PZ - 0.2), mat='TimberDark', bevel=0, name='baluster')
    # hanging lanterns under the porch roof + a laundry line
    for x in (-2.4, 2.4):
        K.hanging_lantern(L, x, PY - 0.1, PZ - 0.2, chain=0.3)
    K.bunting(L, (-1.05, PY - 0.3, PZ - 0.2), (X0 + 0.1, PY - 0.3, PZ - 0.2), 0, sag=0.18)
    for i, (x, w, h, m) in enumerate(((-1.5, 0.34, 0.42, 'Plaster'), (-2.05, 0.3, 0.3, 'Bloom'), (-2.6, 0.4, 0.5, 'RoofTeal'),
                                      (-3.15, 0.22, 0.36, 'Plaster'))):
        t = (x - (-1.05)) / (X0 + 0.1 - (-1.05))
        y = PY - 0.3 - 0.18 * 4 * t * (1 - t)
        L.box((w, h, 0.02), at=(x, y - h / 2 + 0.02, PZ - 0.2), rot=(0, 0, rng.uniform(-4, 4)), mat=m, bevel=0, name='laundry')
    # ---- front wall: Dutch door at the centre, two windows with mushroom flower boxes
    K.dutch_door(L, 0, ZF, 1.1, 2.15, accent=ROOF, leaves=True)
    for sx in (-1, 1):
        K.window(L, sx * 2.45, 1.85, ZF, 1.05, 1.05, shutters=None, seed=5 + sx, mush=True)
    K.wall_lantern(L, 1.28, 2.0, ZF + 0.02)
    # bench (right) and rocking chair (left) on the porch
    BX_ = 2.45
    L.box((1.5, 0.07, 0.42), at=(BX_, DECK + 0.45, ZF + 0.55), mat='Timber', bevel=0, name='bench_seat')
    L.box((1.5, 0.32, 0.06), at=(BX_, DECK + 0.78, ZF + 0.36), rot=(-10, 0, 0), mat='Timber', bevel=0, name='bench_back')
    for sx in (-1, 1):
        L.box((0.08, 0.45, 0.4), at=(BX_ + sx * 0.66, DECK + 0.22, ZF + 0.55), mat='TimberDark', bevel=0, name='bench_leg')
        L.box((0.08, 0.36, 0.06), at=(BX_ + sx * 0.66, DECK + 0.68, ZF + 0.35), mat='TimberDark', bevel=0, name='bench_leg')
    L.box((0.5, 0.1, 0.36), at=(BX_ - 0.4, DECK + 0.53, ZF + 0.55), mat='Bloom', bevel=0, name='cushion')
    RX = -2.3
    L.box((0.56, 0.06, 0.5), at=(RX, DECK + 0.48, ZF + 1.15), rot=(-4, 20, 0), mat='Timber', bevel=0, name='chair_seat')
    with K.placed(L, (RX, 0, ZF + 1.15), 20):
        L.box((0.56, 0.62, 0.06), at=(0, DECK + 0.82, -0.25), rot=(-12, 0, 0), mat='Timber', bevel=0, name='chair_back')
        for sx in (-1, 1):
            L.torus(0.5, 0.03, at=(sx * 0.25, DECK + 0.5, 0.0), axis='x', mat='TimberDark', segs=12, ring=4, arc=70,
                    rot=(-125, 0, 0), name='rocker')
            for sz in (-1, 1):
                L.box((0.05, 0.42, 0.05), at=(sx * 0.25, DECK + 0.25, sz * 0.2), mat='TimberDark', bevel=0, name='chair_leg')
    # firewood stack against the left porch rail
    for i in range(3):
        for j in range(4 - i):
            L.cyl(0.08, 0.6, at=(X0 + 0.45, DECK + 0.08 + i * 0.14, ZF + 0.3 + j * 0.17 + i * 0.085), axis='x',
                  mat='Timber' if (i + j) % 2 else 'TimberDark', segs=6, name='firewood')
    # toadstool planters by the steps
    for sx in (-1, 1):
        L.box((0.44, 0.34, 0.44), at=(sx * 1.05, 0.17, PZ + 0.18), mat='TimberDark', bevel=0, name='planter')
        K.pebble(L, (sx * 1.05, 0.36, PZ + 0.18), (0.2, 0.08, 0.2), mat='Leaf', seed=70 + sx)
        K.mushroom(L, sx * 1.05 + 0.04, 0.34, PZ + 0.18, 0.55, seed=80 + sx)
        K.mushroom(L, sx * 1.05 - 0.14, 0.34, PZ + 0.3, 0.28, seed=82 + sx, cap='RoofOchre')
    # ---- sign board on the porch roof front, flag on the ridge
    SX, SY, SZ, SW, SH = SIGN
    for sx in (-1, 1):
        L.box((0.1, 0.7, 0.1), at=(SX + sx * (SW / 2 - 0.25), SY - 0.42, SZ - 0.12), mat='TimberDark', bevel=0,
              name='sign_post')
    c, sz = K.sign_board(L, SX, SY, SZ, SW, SH)
    K.report_sign('building_bunkhouse', c, sz)
    K.flag(L, X1 + 0.3, YE + RISE - 0.05, zc, pole=0.7, mat='Bloom', size=0.42, yaw=-10)
    # back wall windows
    with K.placed(L, (0, 0, ZB), 180):
        for x in (-2.0, 2.0):
            K.window(L, x, 1.85, 0.0, 0.9, 0.9, flowers=False)
    K.finish_building(L)
