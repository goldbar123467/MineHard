# grand_tumbler — the Polishing Works centrepiece. Origin = floor centre, front (+Z) faces the room's entrance.
# A big eight-staved timber drum with brass hoops and a riveted iron hatch turning on a steel axle between two
# riveted iron A-frames; a feed hopper on a gantry above; on the +X end a drive pulley belted down to a little
# copper steam engine (boiler with a glowing firebox, chimney, gauge) whose flywheel turns the lot; in front a long
# trough spilling over with freshly polished, glowing gems. About 3.4 x 2.7 x 2.0 m.
# Children (they turn in game): `drum` (pivot (0, 1.35, 0), turns about X — drum, hoops, hatch, pulley) and
# `flywheel` (pivot (1.62, 0.62, 0.5), turns about X).
import math
import random
import buildkit as K
import propkit as P

BAKE_NOTE = 'baked through buildkit.finish_building'
AX = (0.0, 1.35, 0.0)        # drum axle
FW = (1.62, 0.62, 0.5)       # flywheel centre
R = 0.64                     # drum radius
HL = 0.8                     # drum half length
MATS_EXTRA = {
    'Steel':      ('#a3aab1', 0.6, 0.32, None, 0),
    'SteelDark':  ('#4f555c', 0.55, 0.45, None, 0),
    'IronBlack':  ('#26282b', 0.6, 0.5, None, 0),
    'IronRivet':  ('#3a3d41', 0.6, 0.45, None, 0),
    'Copper':     ('#b8693e', 0.85, 0.35, None, 0),
    'PaintGreen': ('#3f6b4e', 0.1, 0.55, None, 0),
    'Emissive_Coals': ('#ff7a2a', 0.0, 0.6, '#ff5a10', 2.2),
    'Emissive_Gauge': ('#f4e7c8', 0.0, 0.4, '#ffd58c', 0.6),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    P.mats(L, ['Emissive_Ruby', 'Emissive_Sapphire', 'Emissive_Emerald', 'Emissive_Amethyst', 'Emissive_Amber',
               'Emissive_Aqua', 'Emissive_Topaz', 'Velvet'])
    rng = random.Random(7)

    # ------------------------------------------------------------------ plinth: stone footings under each frame
    for sx in (-1, 1):
        L.box((0.36, 0.14, 1.5), at=(sx * 1.0, 0.07, 0), mat='StoneDark', bevel=0.02, segs=1, name='footing')
    # ------------------------------------------------------------------ A-frames (riveted iron)
    for sx in (-1, 1):
        x = sx * 1.0
        for sz in (-1, 1):
            p0 = (x, 0.14, sz * 0.66)
            p1 = (x, AX[1] - 0.06, sz * 0.08)
            K.beam(L, p0, p1, 0.1, 0.08, mat='IronBlack', name='frame_leg')
        K.beam(L, (x, 0.62, -0.42), (x, 0.62, 0.42), 0.08, 0.06, mat='IronBlack', name='frame_brace')
        for z in (-0.3, 0.3):
            L.rivet((x + sx * 0.052, 0.62, z), 'x' if sx > 0 else '-x', r=0.014, h=0.01, mat='IronRivet')
        # bearing block + cap
        L.box((0.16, 0.16, 0.2), at=(x, AX[1] - 0.06, 0), mat='SteelDark', bevel=0.02, segs=1, name='bearing')
        L.cyl(0.1, 0.18, at=(x, AX[1], 0), axis='x', mat='Brass', segs=12, name='bearing_cap')
        for z in (-0.07, 0.07):
            L.cyl(0.014, 0.05, at=(x, AX[1] + 0.09, z), axis='y', mat='Steel', segs=6, name='bearing_bolt')

    # ------------------------------------------------------------------ the drum (child `drum`)
    L.cyl(0.055, 2.5, at=AX, axis='x', mat='Steel', segs=10, name='drum_axle')
    L.cyl(R, 2 * HL, at=AX, axis='x', mat='WoodPlankDark', segs=8, name='drum_barrel')
    for x in (-HL, HL):
        L.cyl(R * 0.97, 0.04, at=(x + (0.02 if x > 0 else -0.02), AX[1], 0), axis='x', mat='IronBlack', segs=8, name='drum_cap')
        L.cyl(0.14, 0.06, at=(x + (0.05 if x > 0 else -0.05), AX[1], 0), axis='x', mat='Brass', segs=10, name='drum_hub')
    for x in (-HL + 0.08, -0.27, 0.27, HL - 0.08):
        L.cyl(R + 0.025, 0.07, at=(x, AX[1], 0), axis='x', mat='Brass', segs=8, name='drum_hoop')
    # staves seams: dark battens on the octagon's edges
    for k in range(8):
        a = (k + 0.5) / 8 * 2 * math.pi
        y, z = AX[1] + math.cos(a) * (R * 0.93), math.sin(a) * (R * 0.93)
        L.box((2 * HL - 0.02, 0.035, 0.035), at=(0, y, z), rot=(-math.degrees(a), 0, 0), mat='IronBlack', bevel=0, name='drum_batten')
    # riveted iron hatch on one face (between the middle hoops) + latch
    L.box((0.44, 0.04, 0.4), at=(0, AX[1] + R * 0.93 + 0.02, 0), mat='IronBlack', bevel=0.012, segs=1, name='drum_hatch')
    for x in (-0.18, 0.18):
        for z in (-0.16, 0.16):
            L.rivet((x, AX[1] + R * 0.93 + 0.045, z), 'y', r=0.012, h=0.008, mat='Brass')
    L.box((0.06, 0.03, 0.16), at=(0, AX[1] + R * 0.93 + 0.055, 0.12), mat='Brass', bevel=0.006, segs=1, name='drum_latch')
    # drive pulley on the +X end of the axle
    L.cyl(0.32, 0.1, at=(1.3, AX[1], 0), axis='x', mat='IronBlack', segs=16, name='drum_pulley')
    L.cyl(0.29, 0.12, at=(1.3, AX[1], 0), axis='x', mat='Brass', segs=16, name='drum_pulley_rim')
    for k in range(5):
        a = k / 5 * 2 * math.pi
        L.box((0.04, 0.5, 0.05), at=(1.36, AX[1], 0), rot=(math.degrees(a), 0, 0), mat='IronBlack', bevel=0, name='drum_spoke')

    # ------------------------------------------------------------------ feed hopper on a little gantry above
    for sz in (-1, 1):
        K.beam(L, (-1.0, AX[1] + 0.06, sz * 0.12), (-0.25, 2.55, sz * 0.32), 0.07, 0.06, mat='TimberDark', name='gantry')
    L.box((0.12, 0.08, 0.8), at=(-0.25, 2.55, 0), mat='TimberDark', bevel=0.01, segs=1, name='gantry_top')
    L.lathe([(0.06, 0.0), (0.09, 0.0), (0.36, 0.42), (0.38, 0.5), (0.0, 0.5)], at=(-0.25, 2.05, 0), mat='Copper', segs=12,
            name='hopper')
    L.cyl(0.05, 0.26, at=(-0.25, 1.98, 0), axis='y', mat='Copper', segs=8, name='chute')
    for k in range(6):
        P.brilliant(L, 'round', rx=0.035, rz=0.035, crown=0.016, girdle=0.004, pavilion=0.02,
                    at=(-0.25 + rng.uniform(-0.2, 0.2), 2.54 + rng.uniform(0, 0.03), rng.uniform(-0.2, 0.2)),
                    rot=(rng.uniform(-30, 30), rng.uniform(0, 90), 0), mat='Rock', n=8, name='rough')

    # ------------------------------------------------------------------ belt from the pulley down to the flywheel
    for off in (1, -1):
        K.beam(L, (1.3, AX[1] + 0.3 * off, 0.0), (FW[0], FW[1] + 0.34 * off, FW[2]), 0.09, 0.012, mat='Leather', name='belt')

    # ------------------------------------------------------------------ steam engine on the +X end
    BX, BZ = 1.68, -0.38
    L.box((0.9, 0.12, 1.5), at=(1.62, 0.06, 0.05), mat='StoneDark', bevel=0.02, segs=1, name='engine_bed')
    L.cyl(0.3, 0.9, at=(BX, 0.6, BZ), axis='y', mat='Copper', segs=14, name='boiler')
    L.lathe([(0.0, 0.0), (0.3, 0.0), (0.26, 0.12), (0.12, 0.2), (0.0, 0.22)], at=(BX, 1.05, BZ), mat='Copper', segs=14,
            name='boiler_dome')
    for y in (0.25, 0.6, 0.95):
        L.cyl(0.31, 0.04, at=(BX, y, BZ), axis='y', mat='Brass', segs=14, name='boiler_band')
    L.box((0.28, 0.22, 0.08), at=(BX, 0.3, BZ + 0.28), mat='IronBlack', bevel=0.01, segs=1, name='firebox')
    L.box((0.2, 0.14, 0.02), at=(BX, 0.3, BZ + 0.325), mat='Emissive_Coals', bevel=0, name='fire')
    for x in (-0.07, 0.0, 0.07):
        L.box((0.012, 0.15, 0.02), at=(BX + x, 0.3, BZ + 0.335), mat='IronBlack', bevel=0, name='fire_bar')
    L.cyl(0.07, 0.85, at=(BX + 0.12, 1.6, BZ - 0.1), axis='y', mat='IronBlack', segs=10, name='chimney')
    L.cyl(0.1, 0.08, at=(BX + 0.12, 2.04, BZ - 0.1), axis='y', mat='Brass', segs=10, name='chimney_cap')
    L.cyl(0.075, 0.03, at=(BX - 0.2, 0.85, BZ + 0.22), axis='z', rot=(0, -30, 0), mat='Brass', segs=12, name='gauge')
    L.cyl(0.06, 0.01, at=(BX - 0.21, 0.85, BZ + 0.24), axis='z', rot=(0, -30, 0), mat='Emissive_Gauge', segs=12, name='gauge_face')
    # cylinder + crosshead driving the flywheel
    L.cyl(0.09, 0.36, at=(FW[0], 0.62, 0.0), axis='z', mat='PaintGreen', segs=10, name='engine_cyl')
    L.cyl(0.02, 0.36, at=(FW[0], 0.62, 0.3), axis='z', mat='Steel', segs=6, name='piston_rod')
    for sz in (-1, 1):
        L.box((0.06, 0.62, 0.06), at=(FW[0] + 0.16 * sz, 0.43, FW[2]), mat='IronBlack', bevel=0.008, segs=1, name='flystand')
    # flywheel (child `flywheel`)
    L.torus(0.34, 0.035, at=FW, axis='x', mat='IronBlack', segs=20, ring=5, name='fly_rim')
    L.cyl(0.07, 0.14, at=FW, axis='x', mat='Brass', segs=10, name='fly_hub')
    for k in range(6):
        a = k / 6 * 180
        L.box((0.03, 0.66, 0.04), at=FW, rot=(a, 0, 0), mat='IronBlack', bevel=0, name='fly_spoke')
    L.cyl(0.02, 0.06, at=(FW[0] - 0.06, FW[1] + 0.22, FW[2]), axis='x', mat='Steel', segs=6, name='fly_crankpin')

    # ------------------------------------------------------------------ the spill trough of polished gems in front
    TZ = 1.0
    L.box((1.8, 0.08, 0.5), at=(0, 0.3, TZ), mat='TimberDark', bevel=0.012, segs=1, name='trough_base')
    for sz in (-1, 1):
        L.box((1.8, 0.16, 0.05), at=(0, 0.4, TZ + sz * 0.23), mat='Timber', bevel=0.01, segs=1, name='trough_side')
    for sx in (-1, 1):
        L.box((0.05, 0.16, 0.5), at=(sx * 0.9, 0.4, TZ), mat='Timber', bevel=0.01, segs=1, name='trough_end')
        L.box((0.08, 0.3, 0.08), at=(sx * 0.82, 0.15, TZ), mat='TimberDark', bevel=0.01, segs=1, name='trough_leg')
    L.box((1.72, 0.02, 0.42), at=(0, 0.38, TZ), mat='Velvet', bevel=0, name='trough_velvet')
    cuts = ('round', 'oval', 'pear', 'marquise')
    for k in range(16):
        x = -0.78 + (k % 8) * 0.22 + rng.uniform(-0.05, 0.05)
        z = TZ - 0.1 + (k // 8) * 0.2 + rng.uniform(-0.04, 0.04)
        P.brilliant(L, cuts[k % 4], rx=0.04, rz=0.04 + 0.01 * (k % 2), crown=0.018, girdle=0.004, pavilion=0.024,
                    at=(x, 0.42 + rng.uniform(0, 0.02), z), rot=(rng.uniform(-15, 15), rng.uniform(0, 180), 0),
                    mat=P.GEM_MATS[k % 7], n=8, name='polished')
    # a short chute from the drum hatch side down into the trough
    K.beam(L, (0, 0.82, 0.5), (0, 0.5, 0.8), 0.46, 0.03, mat='Copper', name='chute_plate')
    for sx in (-1, 1):
        K.beam(L, (sx * 0.23, 0.85, 0.5), (sx * 0.23, 0.53, 0.8), 0.03, 0.09, mat='Copper', name='chute_lip')

    K.finish_building(L, bake=True, bake_size=512,
                      children={'drum_': ('drum', AX), 'fly_': ('flywheel', FW)})
