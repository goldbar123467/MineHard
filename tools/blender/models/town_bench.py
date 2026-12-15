# town_bench — Undertown park bench (1.8 m). Origin = floor centre, front = +Z (where you sit facing).
# Honey-wood slats on cast-iron scrolled ends with brass caps, a little brass plaque on the back rail, a knitted
# cushion at one end and a lantern-moth-green mug left behind. Baked (bakekit).
import math
import buildkit as K


def build(L):
    K.mats(L)
    W = 1.7
    # cast-iron ends: front leg, back leg (raking back into the backrest), armrest with a scroll
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.06)
        K.beam(L, (x, 0.0, 0.2), (x, 0.44, 0.17), 0.05, 0.05, mat='IronBlack', name='leg_front')
        K.beam(L, (x, 0.0, -0.2), (x, 0.44, -0.16), 0.05, 0.05, mat='IronBlack', name='leg_back')
        K.beam(L, (x, 0.44, -0.16), (x, 0.88, -0.3), 0.05, 0.05, mat='IronBlack', name='back_post')
        K.beam(L, (x, 0.42, 0.2), (x, 0.42, -0.18), 0.05, 0.04, mat='IronBlack', name='seat_rail')
        K.beam(L, (x, 0.62, 0.18), (x, 0.66, -0.2), 0.06, 0.04, mat='IronBlack', name='arm')
        K.beam(L, (x, 0.44, 0.17), (x, 0.62, 0.18), 0.04, 0.04, mat='IronBlack', name='arm_post')
        L.torus(0.06, 0.012, at=(x, 0.6, 0.26), axis='x', arc=270, mat='IronBlack', segs=10, ring=3, name='arm_scroll')
        L.torus(0.07, 0.012, at=(x, 0.16, 0.0), axis='x', arc=300, mat='IronBlack', segs=10, ring=3, name='leg_scroll')
        L.sphere(0.03, at=(x, 0.67, 0.2), mat='Brass', segs=8, rings=4, name='arm_cap')
        for z in (0.2, -0.2):
            L.cyl(0.04, 0.02, at=(x, 0.01, z), axis='y', mat='IronBlack', segs=8, name='foot')
    # seat slats + back slats (honey wood with dark gaps)
    for k in range(5):
        z = 0.17 - k * 0.085
        L.box((W - 0.02, 0.035, 0.07), at=(0, 0.46, z), mat='Timber', bevel=0.006, segs=1, name='seat_slat')
    for k in range(3):
        y = 0.56 + k * 0.1
        z = -0.18 - k * 0.04
        L.box((W - 0.02, 0.07, 0.03), at=(0, y, z), rot=(-18, 0, 0), mat='Timber', bevel=0.006, segs=1, name='back_slat')
    L.box((0.22, 0.06, 0.01), at=(0, 0.66, -0.235), rot=(-18, 0, 0), mat='Brass', bevel=0, name='plaque')
    # a knitted cushion and a forgotten mug
    L.box((0.42, 0.07, 0.36), at=(-0.5, 0.515, 0.0), mat='Bloom', bevel=0.03, segs=2, name='cushion')
    for k in range(3):
        L.box((0.42, 0.012, 0.02), at=(-0.5, 0.552, -0.12 + k * 0.12), mat='Plaster', bevel=0, name='cushion_stripe')
    L.cyl(0.04, 0.09, at=(0.58, 0.525, 0.05), axis='y', mat='RoofTeal', segs=10, name='mug')
    L.torus(0.025, 0.008, at=(0.625, 0.53, 0.05), axis='z', mat='RoofTeal', segs=8, ring=3, name='mug_handle')
    K.finish_building(L, bake=True, bake_size=512)
