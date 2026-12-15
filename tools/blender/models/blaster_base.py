# blaster_base — Blast Rig: an old mine cart loaded with a crate of dynamite, a plunger detonator box at its front
# and a cable reel on its side. Origin = floor centre, ~1.2 × 1.35 × 1.3, front (+Z) faces the rock. The charge on the
# rock face, the firing wire and the fuse spark are procedural (machineModels2.js buildBlaster).
#   Moving children (one master: the cycle progress):
#     `plunger`  the T-handle + rod of the detonator, origin at the box top; the game lifts it (+Y) slowly and slams
#                it down just before the blast
#     `reel`     the cable reel, turns about X (pays out a little wire each cycle)
#   Glow: `Emissive_Warn` red lamp on a post (the game flashes it while the fuse burns).
#   Level parts: `lv2` a second crate of charges on the back · `lv3` red/white hazard pole with a pennant + lantern ·
#   `lv4` a sandbag blast wall along the front · `lv5` brass siren horn on the post + gold bands on the cart.
import math
import random
import buildkit as K

DET = (0.0, 0.62, 0.42)        # detonator box centre
PLUNGER = (0.0, 0.74, 0.42)    # plunger pivot (box top)
REEL = (0.5, 0.62, 0.0)        # cable reel axle (X axis)
MATS_EXTRA = {
    'PaintRed':      ('#a8301f', 0.1, 0.55, None, 0),
    'PaintWhite':    ('#e9e2d2', 0.0, 0.6, None, 0),
    'Dynamite':      ('#c23a24', 0.0, 0.7, None, 0),
    'Paper':         ('#e7dcc0', 0.0, 0.85, None, 0),
    'Steel':         ('#8d949b', 0.6, 0.35, None, 0),
    'IronBlack':     ('#26282b', 0.6, 0.5, None, 0),
    'Sandbag':       ('#a8946a', 0.0, 0.95, None, 0),
    'Gold':          ('#e0b040', 0.9, 0.3, None, 0),
    'Emissive_Warn': ('#ff5a3a', 0.0, 0.3, '#ff2a10', 2.4),
    'Emissive_Window': ('#ffd58c', 0.0, 0.45, '#ffa647', 1.6),
}


def wheel(L, x, z, name='wheel'):
    L.cyl(0.16, 0.06, at=(x, 0.16, z), axis='x', mat='IronBlack', segs=14, name=name)
    L.cyl(0.05, 0.08, at=(x, 0.16, z), axis='x', mat='Steel', segs=8, name=name + '_hub')
    L.torus(0.16, 0.015, at=(x + (0.03 if x > 0 else -0.03), 0.16, z), axis='x', mat='Steel', segs=14, ring=3, name=name + '_flange')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(9)
    # ------------------------------------------------------------------ cart: chassis, wheels, tub
    L.box((0.78, 0.08, 1.0), at=(0, 0.26, 0), mat='IronBlack', bevel=0.01, segs=1, name='chassis')
    for x in (-0.36, 0.36):
        for z in (-0.32, 0.32):
            wheel(L, x, z)
        L.cyl(0.025, 0.86, at=(0, 0.16, 0), axis='x', mat='Steel', segs=6, name='axle')
    # tub: tapered timber box with iron corner straps
    L.prism([(-0.4, 0.0), (0.4, 0.0), (0.46, 0.42), (-0.46, 0.42)], 0.94, at=(0, 0.3, 0), plane='xy', mat='TimberDark',
            name='tub')
    for z in (-0.46, 0.46):
        for x in (-0.42, 0.42):
            K.beam(L, (x, 0.3, z), (x * 1.12, 0.72, z), 0.05, 0.03, mat='IronBlack', name='strap')
    for z in (-0.47, 0.47):
        L.box((0.96, 0.04, 0.05), at=(0, 0.73, z), mat='IronBlack', bevel=0.006, segs=1, name='rim')
    for x in (-0.46, 0.46):
        L.box((0.05, 0.04, 0.98), at=(x, 0.73, 0), mat='IronBlack', bevel=0.006, segs=1, name='rim')
    L.box((0.84, 0.02, 0.88), at=(0, 0.56, 0), mat='Soot' if 'Soot' in K.MATS else 'IronBlack', bevel=0, name='tub_floor')
    # crate of dynamite in the tub (sticks poking out of the top)
    L.box((0.6, 0.3, 0.5), at=(0, 0.72, -0.12), mat='Timber', bevel=0.012, segs=1, name='crate')
    L.box((0.62, 0.05, 0.08), at=(0, 0.8, 0.13), mat='TimberDark', bevel=0.006, segs=1, name='crate_slat')
    for i in range(10):
        x = -0.22 + (i % 5) * 0.11 + rng.uniform(-0.01, 0.01)
        z = -0.24 + (i // 5) * 0.12
        h = 0.26 + rng.uniform(0, 0.05)
        L.cyl(0.032, h, at=(x, 0.76 + h / 2 - 0.06, z), axis='y', rot=(rng.uniform(-6, 6), 0, rng.uniform(-6, 6)), mat='Dynamite', segs=8,
              name='stick')
        L.cyl(0.033, 0.03, at=(x, 0.76 + h - 0.06, z), axis='y', mat='Paper', segs=8, name='stick_band')
    # stencilled warning plate on the cart's side
    L.box((0.02, 0.16, 0.34), at=(-0.47, 0.5, 0), mat='PaintWhite', bevel=0, name='plate')
    for k in range(3):
        L.box((0.022, 0.03, 0.3), at=(-0.475, 0.44 + k * 0.06, 0), rot=(30, 0, 0), mat='PaintRed', bevel=0, name='plate_stripe')

    # ------------------------------------------------------------------ detonator box on the front lip
    L.box((0.3, 0.24, 0.22), at=DET, mat='Timber', bevel=0.015, segs=1, name='det_box')
    L.box((0.32, 0.03, 0.24), at=(DET[0], DET[1] + 0.12, DET[2]), mat='TimberDark', bevel=0.006, segs=1, name='det_lid')
    for sx in (-1, 1):
        L.cyl(0.018, 0.04, at=(DET[0] + sx * 0.1, DET[1] + 0.15, DET[2] + 0.07), axis='y', mat='Brass', segs=8, name='det_terminal')
    L.box((0.18, 0.06, 0.005), at=(DET[0], DET[1], DET[2] + 0.112), mat='PaintRed', bevel=0, name='det_label')
    # plunger child: rod + T handle (rest pose = pushed down, the game lifts it)
    L.cyl(0.014, 0.22, at=(PLUNGER[0], PLUNGER[1] + 0.06, PLUNGER[2]), axis='y', mat='Steel', segs=8, name='plunger_rod')
    L.cyl(0.022, 0.26, at=(PLUNGER[0], PLUNGER[1] + 0.17, PLUNGER[2]), axis='x', mat='TimberDark', segs=8, name='plunger_bar')
    for sx in (-1, 1):
        L.sphere(0.026, at=(PLUNGER[0] + sx * 0.13, PLUNGER[1] + 0.17, PLUNGER[2]), mat='PaintRed', segs=8, rings=5, name='plunger_knob')

    # ------------------------------------------------------------------ cable reel on the right side
    for sz in (-1, 1):
        K.beam(L, (0.47, 0.3, sz * 0.18), (REEL[0] + 0.02, REEL[1], sz * 0.06), 0.04, 0.03, mat='IronBlack', name='reel_stand')
    L.cyl(0.02, 0.2, at=REEL, axis='x', mat='Steel', segs=6, name='reel_axle')
    for dx in (-0.07, 0.07):
        L.cyl(0.17, 0.02, at=(REEL[0] + dx, REEL[1], REEL[2]), axis='x', mat='TimberDark', segs=14, name='reel_side')
    L.cyl(0.13, 0.12, at=REEL, axis='x', mat='IronBlack', segs=14, name='reel_wire')
    L.box((0.12, 0.03, 0.03), at=(REEL[0], REEL[1] + 0.15, REEL[2]), mat='Brass', bevel=0, name='reel_mark')
    L.cyl(0.012, 0.12, at=(REEL[0] + 0.12, REEL[1] + 0.1, REEL[2] + 0.1), axis='x', mat='TimberDark', segs=6, name='reel_crank')

    # ------------------------------------------------------------------ warning lamp on a post (back left)
    L.cyl(0.025, 0.7, at=(-0.36, 1.0, -0.38), axis='y', mat='IronBlack', segs=8, name='post')
    L.cyl(0.06, 0.03, at=(-0.36, 1.36, -0.38), axis='y', mat='IronBlack', segs=10, name='lamp_base')
    L.sphere(0.055, at=(-0.36, 1.42, -0.38), scale=(1, 0.8, 1), mat='Emissive_Warn', segs=10, rings=6, name='lamp')
    L.cyl(0.065, 0.02, at=(-0.36, 1.47, -0.38), axis='y', mat='IronBlack', segs=10, name='lamp_cap')

    # ------------------------------------------------------------------ level parts
    with K.prefixed(L, 'lv2_'):
        L.box((0.4, 0.26, 0.34), at=(0.18, 0.86, -0.34), rot=(0, 12, 0), mat='Timber', bevel=0.012, segs=1, name='lv2_crate')
        for i in range(4):
            L.cyl(0.03, 0.24, at=(0.08 + i * 0.07, 1.06, -0.36), axis='y', mat='Dynamite', segs=8, name='lv2_stick')
    with K.prefixed(L, 'lv3_'):
        L.cyl(0.02, 1.2, at=(0.38, 1.0, -0.42), axis='y', mat='PaintWhite', segs=8, name='lv3_pole')
        for k in range(4):
            L.cyl(0.022, 0.12, at=(0.38, 0.5 + k * 0.28, -0.42), axis='y', mat='PaintRed', segs=8, name='lv3_pole_band')
        L.prism([(0.0, 0.0), (0.32, -0.08), (0.0, -0.18)], 0.01, at=(0.4, 1.58, -0.42), plane='xy', mat='PaintRed', name='lv3_pennant')
        K.hanging_lantern(L, 0.5, 1.25, -0.42, glass='Emissive_Window', chain=0.08, s=0.55)
    with K.prefixed(L, 'lv4_'):
        for i in range(5):
            x = -0.48 + i * 0.24
            L.sphere(0.13, at=(x, 0.1, 0.66), scale=(1.0, 0.55, 0.7), mat='Sandbag', segs=8, rings=5, name='lv4_bag')
        for i in range(4):
            x = -0.36 + i * 0.24
            L.sphere(0.13, at=(x, 0.24, 0.66), scale=(1.0, 0.55, 0.7), mat='Sandbag', segs=8, rings=5, name='lv4_bag')
    with K.prefixed(L, 'lv5_'):
        L.lathe([(0.0, 0.0), (0.03, 0.0), (0.05, 0.08), (0.12, 0.2), (0.0, 0.2)], at=(-0.36, 1.5, -0.38), rot=(70, 0, 0),
                mat='Brass', segs=12, name='lv5_horn')
        for z in (-0.47, 0.47):
            L.box((0.96, 0.03, 0.02), at=(0, 0.6, z), mat='Gold', bevel=0, name='lv5_band')

    K.finish_building(L, bake=True, bake_size=512, children={
        'plunger_': ('plunger', PLUNGER), 'reel_': ('reel', REEL),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
