# building_vault — the Gem Vault: every gem you own is on display inside. Origin = floor centre of the 10 x 7
# footprint, front = +Z (faces the yard). A cozy little treasury in pale dressed stone with corner quoins, a plum
# shingle roof whose front gable carries the blank sign board, and a big round-arched OPEN front: the round vault door
# (brass rim, locking bolts, spoked wheel) stands swung open inside against the left wall. Inside: a checkered stone
# floor, three glowing niches in the back wall and a brass chandelier — the floor stays EMPTY for the game's gem
# shelves (inner floor reported in the build log). Outside: fluted pilasters with brass capitals, a gem keystone,
# brass rope stanchions with a velvet rope, lanterns, flower boxes and a gem finial on the roof.
import math
import random
import buildkit as K

X0, X1 = -4.85, 4.85     # outer walls
ZB, ZF = -3.35, 3.0      # back / front outer faces
T = 0.42                 # wall thickness
YE = 5.0                 # eave
RISE = 1.35
OW = 2.2                 # half width of the arched opening
SPRING = 2.55            # arch springing height (arch top = SPRING + OW)
ROOF = 'RoofPlum'
SIGN = (0.0, YE + 0.5, ZF + 0.12, 2.6, 0.52)


def arch_wall(L, z, depth, mat='Plaster', name='front_wall'):
    """Front wall (faces +Z, outer face at z) with a round-topped opening at the bottom centre."""
    poly = [(X0, 0.0), (X0, YE), (X1, YE), (X1, 0.0), (OW, 0.0), (OW, SPRING)]
    n = 16
    for k in range(1, n):
        a = math.pi * k / n
        poly.append((math.cos(a) * OW, SPRING + math.sin(a) * OW))
    poly += [(-OW, SPRING), (-OW, 0.0)]
    L.prism(poly, depth, at=(0, 0, z - depth / 2), mat=mat, plane='xy', name=name)


def build(L):
    K.mats(L, list(K.MATS.keys()))
    rng = random.Random(13)

    # ------------------------------------------------------------------ shell: plinth, walls, quoins
    K.stone_plinth(L, X0, X1, ZB, ZF, 0.55, sides='lrb', seed=6)
    for sx in (-1, 1):
        xa, xb = sorted((sx * (OW + 0.5), sx * X1))
        K.stone_plinth(L, xa, xb, ZF - 0.5, ZF, 0.55, sides='f', seed=8 + sx)
    arch_wall(L, ZF, T)
    L.box((X1 - X0, YE, T), at=(0, YE / 2, ZB + T / 2), mat='Plaster', bevel=0, name='back_wall')
    for sx in (-1, 1):
        L.box((T, YE, ZF - ZB - 2 * T), at=(sx * (X1 - T / 2), YE / 2, (ZB + ZF) / 2), mat='Plaster', bevel=0, name='side_wall')
    # corner quoins (alternating long / short dressed stones)
    for sx in (-1, 1):
        for sz, z in ((1, ZF), (-1, ZB)):
            for k in range(7):
                long_ = k % 2 == 0
                y = 0.65 + k * 0.62
                L.box((0.62 if long_ else 0.4, 0.5, 0.14), at=(sx * (X1 - (0.31 if long_ else 0.2)), y, z + sz * 0.04),
                      mat='StoneWarm', bevel=0.02, segs=1, name='quoin')
                L.box((0.14, 0.5, 0.4 if long_ else 0.62), at=(sx * (X1 + 0.04), y, z - sz * (0.2 if long_ else 0.31)),
                      mat='StoneWarm', bevel=0.02, segs=1, name='quoin')
    # string course under the eave
    L.box((X1 - X0 + 0.2, 0.16, 0.18), at=(0, YE - 0.1, ZF + 0.06), mat='StoneWarm', bevel=0, name='cornice')
    for sx in (-1, 1):
        L.box((0.18, 0.16, ZF - ZB + 0.2), at=(sx * (X1 + 0.06), YE - 0.1, (ZB + ZF) / 2), mat='StoneWarm', bevel=0, name='cornice')

    # ------------------------------------------------------------------ the arch: voussoirs, keystone gem, pilasters
    n = 11
    for k in range(n):
        a0 = math.pi * k / n
        a1 = math.pi * (k + 1) / n
        am = (a0 + a1) / 2
        r = OW + 0.2
        x, y = math.cos(am) * r, SPRING + math.sin(am) * r
        L.box((0.42, 0.62 * (a1 - a0) * r * 1.6, 0.2), at=(x, y, ZF + 0.08), rot=(0, 0, math.degrees(am) - 90),
              mat='StoneWarm' if k != n // 2 else 'Brass', bevel=0.02, segs=1, name='voussoir')
    L.ico(0.26, at=(0, SPRING + OW + 0.24, ZF + 0.24), scale=(1, 1.25, 0.6), mat='Emissive_Gem', sub=1, jitter=0.0,
          seed=1, name='keygem')
    for sx in (-1, 1):
        px = sx * (OW + 0.55)
        L.box((0.62, 0.3, 0.42), at=(px, 0.7, ZF + 0.12), mat='StoneWarm', bevel=0.02, segs=1, name='pil_base')
        L.cyl(0.22, SPRING - 0.9, at=(px, 0.85 + (SPRING - 0.9) / 2, ZF + 0.12), axis='y', mat='Plaster', segs=12, name='pil_shaft')
        for f in range(6):
            a = f / 6 * 2 * math.pi
            L.box((0.03, SPRING - 1.0, 0.03), at=(px + math.sin(a) * 0.21, 0.85 + (SPRING - 0.9) / 2, ZF + 0.12 + math.cos(a) * 0.21),
                  mat='StoneWarm', bevel=0, name='flute')
        L.box((0.62, 0.22, 0.46), at=(px, SPRING - 0.02, ZF + 0.12), mat='Brass', bevel=0.02, segs=1, name='pil_cap')
    # threshold step + a little brass plaque under the left pilaster
    L.box((2 * OW + 0.6, 0.12, 0.7), at=(0, 0.06, ZF + 0.3), mat='StoneWarm', bevel=0.01, segs=1, name='step')
    L.box((0.5, 0.3, 0.03), at=(-(OW + 0.55), 1.3, ZF + 0.36), mat='Brass', bevel=0, name='plaque')

    # ------------------------------------------------------------------ roof (gable to the front) + sign + finial
    K.gable_roof(L, 0, (ZB + ZF) / 2, 'z', ZF - ZB, X1 - X0, YE, RISE, ROOF, ov=0.35, gable_ov=0.3, courses=6)
    for z in (ZF - 0.05, ZB + 0.05):
        K.gable_end(L, z, 0, 'z', X1 - X0, YE, RISE, 0.12)
    c, sz = K.sign_board(L, SIGN[0], SIGN[1], SIGN[2], SIGN[3], SIGN[4])
    K.report_sign('building_vault', c, sz)
    RY = YE + RISE
    L.cyl(0.36, 0.34, at=(0, RY + 0.12, -0.2), axis='y', mat='Plaster', segs=12, name='drum')
    L.sphere(0.4, at=(0, RY + 0.29, -0.2), mat=ROOF, segs=14, rings=8, hemi=True, name='dome')
    L.cyl(0.04, 0.3, at=(0, RY + 0.82, -0.2), axis='y', mat='Brass', segs=6, name='finial_rod')
    L.ico(0.13, at=(0, RY + 1.05, -0.2), scale=(1, 1.4, 1), mat='Emissive_Gem', sub=1, jitter=0.0, seed=2, name='finial_gem')

    # ------------------------------------------------------------------ inside (kept clear for the gem shelves)
    IX0, IX1 = X0 + T, X1 - T
    IZB, IZF = ZB + T, ZF - T
    for i in range(int(round(IX1 - IX0))):
        for j in range(int(round(IZF - IZB))):
            x = IX0 + (IX1 - IX0) * (i + 0.5) / round(IX1 - IX0)
            z = IZB + (IZF - IZB) * (j + 0.5) / round(IZF - IZB)
            L.box(((IX1 - IX0) / round(IX1 - IX0) - 0.02, 0.05, (IZF - IZB) / round(IZF - IZB) - 0.02), at=(x, 0.025, z),
                  mat='StoneWarm' if (i + j) % 2 == 0 else 'Plaster', bevel=0, name='tile')
    L.box((IX1 - IX0, 0.06, IZF - IZB), at=(0, YE - 0.2, (IZB + IZF) / 2), mat='Plaster', bevel=0, name='ceiling')
    for x in (-2.6, 0.0, 2.6):   # glowing niches in the back wall
        L.box((1.1, 1.6, 0.04), at=(x, 3.35, IZB + 0.01), mat='Emissive_Window', bevel=0, name='niche_glow')
        L.torus(0.56, 0.06, at=(x, 4.15, IZB + 0.04), axis='z', arc=180, mat='Brass', segs=12, ring=4, name='niche_arch')
        for sx in (-1, 1):
            L.box((0.1, 1.6, 0.1), at=(x + sx * 0.58, 3.35, IZB + 0.05), mat='Brass', bevel=0, name='niche_jamb')
    # wainscot rail + velvet-red lower walls inside
    L.box((IX1 - IX0, 1.0, 0.03), at=(0, 0.55, IZB + 0.02), mat='Bloom', bevel=0, name='wainscot')
    for sx in (-1, 1):
        L.box((0.03, 1.0, IZF - IZB), at=(sx * (IX1 - 0.02), 0.55, (IZB + IZF) / 2), mat='Bloom', bevel=0, name='wainscot')
    L.box((IX1 - IX0, 0.07, 0.06), at=(0, 1.08, IZB + 0.05), mat='Brass', bevel=0, name='rail')
    # chandelier
    L.cyl(0.015, 0.8, at=(0, YE - 0.6, -0.3), axis='y', mat='IronBlack', segs=4, name='chain')
    L.torus(0.55, 0.035, at=(0, YE - 1.05, -0.3), axis='y', mat='Brass', segs=18, ring=4, name='chandelier')
    for k in range(6):
        a = k / 6 * 2 * math.pi
        L.cyl(0.05, 0.16, at=(math.cos(a) * 0.55, YE - 0.95, -0.3 + math.sin(a) * 0.55), axis='y', mat='Emissive_Window',
              segs=6, name='candle')
    # the vault door, swung open flat against the inside of the left wall
    VR = 1.25
    with K.placed(L, (IX0 + 0.26, 0, 1.25), 90):
        L.cyl(VR, 0.3, at=(0, VR + 0.12, 0), axis='z', mat='IronBlack', segs=28, name='vdoor')
        L.torus(VR, 0.08, at=(0, VR + 0.12, 0.16), axis='z', mat='Brass', segs=28, ring=6, name='vdoor_rim')
        L.torus(VR * 0.62, 0.04, at=(0, VR + 0.12, 0.17), axis='z', mat='Brass', segs=24, ring=4, name='vdoor_ring')
        for k in range(10):
            a = k / 10 * 2 * math.pi
            L.cyl(0.07, 0.1, at=(math.cos(a) * (VR - 0.2), VR + 0.12 + math.sin(a) * (VR - 0.2), 0.18), axis='z',
                  mat='Brass', segs=8, name='vdoor_bolt')
        for k in range(3):
            L.box((0.06, VR * 1.0, 0.05), at=(0, VR + 0.12, 0.24), rot=(0, 0, k * 60), mat='Brass', bevel=0, name='vdoor_spoke')
        L.cyl(0.14, 0.12, at=(0, VR + 0.12, 0.26), axis='z', mat='Brass', segs=12, name='vdoor_hub')
        L.box((0.24, 0.6, 0.24), at=(0, 0.3, -0.2), mat='IronBlack', bevel=0, name='vdoor_foot')

    # ------------------------------------------------------------------ outside details
    for sx in (-1, 1):   # rope stanchions + velvet rope either side of the entrance
        for k, x in enumerate((sx * (OW + 0.4), sx * (OW + 1.35))):
            L.cyl(0.05, 0.95, at=(x, 0.48, ZF + 0.75), axis='y', mat='Brass', segs=8, name='stanchion')
            L.cyl(0.16, 0.05, at=(x, 0.03, ZF + 0.75), axis='y', mat='Brass', segs=10, name='stanchion_foot')
            L.sphere(0.07, at=(x, 0.98, ZF + 0.75), mat='Brass', segs=8, rings=5, name='stanchion_ball')
        xa, xb = sx * (OW + 0.4), sx * (OW + 1.35)
        pts = [(xa + (xb - xa) * t / 6, 0.88 - 0.16 * math.sin(math.pi * t / 6), ZF + 0.75) for t in range(7)]
        L.tube(pts, 0.03, mat='Bloom', segs=6, name='velvet_rope')
    for sx in (-1, 1):
        K.wall_lantern(L, sx * (OW + 1.55), 2.65, ZF + 0.02)
        K.window(L, sx * 3.6, 2.4, ZF, 0.7, 1.3, frame='Brass', shutters=None, flowers=True, seed=4 + sx)
    for sg in (-1, 1):
        with K.placed(L, (sg * X1, 0, (ZB + ZF) / 2), 90 * sg):
            for zz in (-1.4, 1.4):
                K.round_window(L, zz, 3.2, 0.0, 0.32, spokes=4)
    for i, (x, z, s) in enumerate(((X0 - 0.1, ZF + 0.3, 0.4), (X0 + 0.2, ZF + 0.5, 0.24), (X1 + 0.05, ZF + 0.35, 0.32))):
        K.mushroom(L, x, 0, z, s, seed=40 + i)
    K.flag(L, 0.0, RY + 0.05, ZB + 0.3, pole=0.6, mat='Brass', size=0.32, yaw=-30)
    print('BVVAULT inner floor x %.2f..%.2f z %.2f..%.2f (door on the left wall near the front)' % (IX0, IX1, IZB, IZF))
    K.finish_building(L)
