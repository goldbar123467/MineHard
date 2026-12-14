# building_hall — the Hiring Hall (crew capsules). Origin = floor centre of the 9 x 7 footprint, front = +Z.
# A festive little show hall: a tall cream false-front with an arched crest and a big gold star on top, plum
# pilasters with brass ball finials, a big round "capsule globe" window (warm glass, a heap of colourful capsules
# inside, brass ring and band), gold stars + coin medallions, bunting swags and pennant poles, a striped awning
# over the ticket door (Dutch door with counter + bell), arched side windows and a plum shingle roof behind.
import math
import random
import buildkit as K

FX = 3.9                 # facade half width
FZ = 2.35                # facade front face
FT = 0.35                # facade thickness
X0, X1 = -3.7, 3.7       # hall body behind the facade
ZB = -3.05
YE = 3.9                 # body eave
RISE = 1.35
CREST = 5.85             # facade crest top (centre)
SHOULDER = 5.05          # facade shoulder height
GY, GR = 4.55, 0.86      # capsule globe window
SIGN = (0.0, 3.2, FZ + 0.12, 3.1, 0.6)
ROOF = 'RoofPlum'


def crest_pts(n=12, off=0.0):
    """Arched crest of the facade from the right shoulder to the left one."""
    pts = []
    xs = 2.35
    for i in range(n + 1):
        t = i / n
        a = math.pi * t
        x = xs * math.cos(a)
        y = SHOULDER + (CREST - SHOULDER) * math.sin(a) ** 0.8
        pts.append((x, y + off))
    return pts


def build(L):
    K.mats(L)
    rng = random.Random(21)
    # ---- hall body + plum roof (ridge runs front-to-back behind the false front)
    K.stone_plinth(L, X0, X1, ZB, FZ - FT, 0.6, sides='lrb', seed=2)
    L.box((X1 - X0, YE - 0.58, FZ - FT - ZB), at=(0, 0.58 + (YE - 0.58) / 2, (ZB + FZ - FT) / 2), mat='Plaster', bevel=0,
          name='walls')
    for sg, x in ((-1, X0), (1, X1)):
        K.side_timber(L, x, ZB, FZ - FT, 0.58, YE, sg, posts=[ZB + 0.08, -1.6, 0.2], rails=[])
    K.gable_roof(L, 0, (ZB + FZ - FT / 2) / 2 - 0.15, 'z', FZ - FT / 2 - ZB - 0.3, X1 - X0, YE, RISE, ROOF, ov=0.4,
                 gable_ov=0.3, courses=5)
    K.gable_end(L, ZB + 0.05, 0, 'z', X1 - X0, YE, RISE, 0.1)
    # ---- the false front
    poly = [(-FX, 0.0), (FX, 0.0), (FX, SHOULDER - 0.25), (2.35 + 0.35, SHOULDER - 0.25)]
    poly += [(x, y) for (x, y) in crest_pts()]
    poly += [(-2.35 - 0.35, SHOULDER - 0.25), (-FX, SHOULDER - 0.25)]
    L.prism(poly, FT, at=(0, 0, FZ - FT / 2), plane='xy', mat='Plaster', name='facade')
    # crest trim (plum band + brass piping) and shoulder caps
    L.tube([(x, y + 0.02, FZ + 0.02) for (x, y) in crest_pts()], 0.07, mat='Brass', segs=6, name='crest_trim')
    for sx in (-1, 1):
        L.box((FX - 2.35 + 0.1, 0.16, FT + 0.12), at=(sx * (FX + 2.35) / 2, SHOULDER - 0.17, FZ - FT / 2), mat=ROOF, bevel=0,
              name='shoulder_cap')
    # plum pilasters with brass balls
    for x in (-FX + 0.15, -1.55, 1.55, FX - 0.15):
        top = SHOULDER - 0.1 if abs(x) > 3 else 3.75
        L.box((0.3, top - 0.6, 0.14), at=(x, 0.6 + (top - 0.6) / 2, FZ + 0.06), mat=ROOF, bevel=0, name='pilaster')
        L.box((0.4, 0.14, 0.22), at=(x, top + 0.02, FZ + 0.08), mat='Brass', bevel=0, name='capital')
        if abs(x) > 3:
            L.sphere(0.16, at=(x, SHOULDER + 0.12, FZ - FT / 2), mat='Brass', segs=10, rings=6, name='ball')
    L.box((2 * FX, 0.6, FT + 0.12), at=(0, 0.3, FZ - FT / 2 + 0.02), mat='StoneDark', bevel=0, name='plinth_front')
    K.stone_row(L, (-FX, FZ + 0.06), (FX, FZ + 0.06), 0.3, 0.6, (0, 1), gaps=[(-0.85, 0.85)], seed=7)
    L.box((2 * FX - 0.2, 0.12, 0.14), at=(0, 3.78, FZ + 0.04), mat='TimberDark', bevel=0, name='cornice')
    # ---- capsule globe window
    K.round_window(L, 0, GY, FZ, GR, spokes=0, segs=24)
    L.box((2 * GR + 0.1, 0.12, 0.08), at=(0, GY - 0.12, FZ + 0.08), mat='Brass', bevel=0, name='globe_band')
    cols = ['Bloom', 'RoofTeal', 'Plaster', 'RoofOchre', 'Bloom', 'RoofTeal', ROOF, 'RoofOchre']
    caps = [(-0.5, -0.55), (-0.18, -0.66), (0.16, -0.64), (0.48, -0.52), (-0.33, -0.36), (0.0, -0.4), (0.33, -0.33),
            (-0.6, -0.27), (0.62, -0.24), (-0.15, -0.16), (0.18, -0.12)]
    for i, (dx, dy) in enumerate(caps):
        r = 0.17 + 0.03 * ((i * 7) % 3) / 2
        if math.hypot(dx, dy) + r * 0.6 > GR:
            continue
        L.sphere(r, at=(dx, GY + dy, FZ + 0.03), scale=(1, 1, 0.45), mat=cols[i % len(cols)], segs=8, rings=5,
                 name='capsule')
        L.box((r * 1.6, 0.025, 0.02), at=(dx, GY + dy, FZ + 0.03 + r * 0.42), rot=(0, 0, (i * 23) % 40 - 20),
              mat='Plaster' if cols[i % len(cols)] != 'Plaster' else 'Bloom', bevel=0, name='capsule_seam')
    L.sphere(0.12, at=(0, GY + GR + 0.18, FZ + 0.05), mat='Brass', segs=8, rings=5, name='globe_knob')
    # ---- stars + coin medallions
    K.star(L, (0, CREST + 0.2, FZ - FT / 2), 0.42, depth=0.12, mat='Brass', name='star_top')
    for sx in (-1, 1):
        K.star(L, (sx * 2.65, 4.45, FZ + 0.04), 0.36, depth=0.08, mat='Brass', rot=sx * 8, name='star')
        for (x, y, r) in ((sx * 1.6, 5.15, 0.16), (sx * 3.4, 4.0, 0.14)):
            K.star(L, (x, y, FZ + 0.03), r, depth=0.06, mat='RoofOchre', rot=sx * 14, name='star_small')
    # ---- sign board
    c, sz = K.sign_board(L, SIGN[0], SIGN[1], SIGN[2], SIGN[3], SIGN[4])
    K.report_sign('building_hall', c, sz)
    # ---- ticket door + striped awning
    K.dutch_door(L, 0, FZ, 1.15, 2.2, accent=ROOF, leaves=False)
    L.box((1.9, 0.12, 0.55), at=(0, 0.06, FZ + 0.27), mat='StoneWarm', bevel=0, name='step')
    AY0, AY1, AZ1 = 2.72, 2.42, FZ + 0.95
    n = 8
    for i in range(n):
        x0 = -1.15 + 2.3 * i / n
        x1 = x0 + 2.3 / n
        K.obox(L, ((x0 + x1) / 2, (AY0 + AY1) / 2, (FZ + AZ1) / 2), ((x1 - x0) / 2, 0, 0),
               (0, 0.02, 0), (0, (AY1 - AY0) / 2, (AZ1 - FZ) / 2), 'Bloom' if i % 2 == 0 else 'Plaster', name='awning')
        # scallop
        L.raw([(x0, AY1 + 0.01, AZ1), (x1, AY1 + 0.01, AZ1), ((x0 + x1) / 2, AY1 - 0.16, AZ1)], [(0, 1, 2)],
              mat='Bloom' if i % 2 == 0 else 'Plaster', name='awning_scallop')
    for sx in (-1, 1):
        K.beam(L, (sx * 1.12, 2.0, FZ + 0.02), (sx * 1.12, AY1 + 0.02, AZ1 - 0.05), 0.05, mat='IronBlack', name='awning_rod')
    # ---- arched windows either side of the door
    for sx in (-1, 1):
        wx = sx * 2.65
        K.window(L, wx, 1.75, FZ, 0.95, 1.2, frame='Timber', shutters=None, seed=3 + sx, mush=sx > 0)
        L.cyl(0.475, 0.04, at=(wx, 2.35, FZ + 0.015), axis='z', mat='Emissive_Window', segs=12, name='arch_glass')
        L.torus(0.52, 0.06, at=(wx, 2.35, FZ + 0.05), axis='z', mat='Timber', segs=12, ring=4, arc=180, name='arch_frame')
        L.box((0.05, 0.45, 0.06), at=(wx, 2.57, FZ + 0.05), mat='Timber', bevel=0, name='arch_mullion')
        # coin medallion above
        L.cyl(0.26, 0.07, at=(wx, 3.38, FZ + 0.04), axis='z', mat='Brass', segs=14, name='coin')
        L.cyl(0.17, 0.02, at=(wx, 3.38, FZ + 0.085), axis='z', mat='RoofOchre', segs=14, name='coin_face')
        K.star(L, (wx, 3.38, FZ + 0.1), 0.11, depth=0.02, mat='Brass', name='coin_star')
    # ---- pennant poles at the front corners + bunting swags
    for sx in (-1, 1):
        px = sx * 4.25
        L.cyl(0.06, 3.6, at=(px, 1.8, FZ + 0.75), axis='y', mat='TimberDark', segs=6, name='pole')
        L.cyl(0.16, 0.3, at=(px, 0.15, FZ + 0.75), axis='y', mat='StoneWarm', segs=8, name='pole_foot')
        K.flag(L, px, 3.6, FZ + 0.75, pole=0.5, mat='RoofTeal' if sx < 0 else 'Bloom', size=0.5, yaw=0 if sx < 0 else 180)
        K.bunting(L, (px, 3.45, FZ + 0.75), (sx * (FX - 0.15), SHOULDER + 0.05, FZ + 0.05), 4, sag=0.12,
                  mats_=('Bloom', 'RoofOchre', 'RoofTeal', 'Plaster'))
        K.bunting(L, (px, 3.0, FZ + 0.75), (sx * 1.55, 3.85, FZ + 0.1), 6, sag=0.3,
                  mats_=('RoofOchre', 'Bloom', 'Plaster', 'RoofTeal'))
    for sx in (-1, 1):
        K.hanging_lantern(L, sx * 0.9, AY1 - 0.05, AZ1 - 0.25, chain=0.15)
    # ---- side windows (arched) + a back door lamp
    for sg in (-1, 1):
        with K.placed(L, (sg * X1, 0, 0), 90 * sg):
            for zz in (-1.9, 0.0):
                wz = zz * sg
                K.window(L, wz, 1.9, 0, 0.9, 1.1, flowers=False)
                L.cyl(0.45, 0.04, at=(wz, 2.45, 0.015), axis='z', mat='Emissive_Window', segs=12, name='arch_glass')
                L.torus(0.5, 0.06, at=(wz, 2.45, 0.05), axis='z', mat='Timber', segs=12, ring=4, arc=180, name='arch_frame')
    # little potted mushrooms + a barrel of confetti by the door
    for sx in (-1, 1):
        L.cyl(0.24, 0.42, at=(sx * 1.25, 0.21, FZ + 0.45), axis='y', r2=0.29, mat='RoofTeal', segs=10, name='pot')
        K.pebble(L, (sx * 1.25, 0.44, FZ + 0.45), (0.24, 0.08, 0.24), mat='Leaf', seed=30 + sx)
        K.mushroom(L, sx * 1.25, 0.42, FZ + 0.45, 0.5, seed=31 + sx, cap='Bloom' if sx < 0 else 'RoofOchre')
    _ = rng
    K.finish_building(L)
