# magnet_base — Lodestone Crane: a little slewing crane with a big electromagnet that tugs loose ore off the rock and
# drops it in a bin. Origin = floor centre, ~1.3 × 2.3 × 1.6, front (+Z) faces the rock.
#   Moving children (one master: the cycle progress):
#     `turret`  everything above the slewing ring (cab, boom, generator), turns about Y (slews a little)
#     `magnet`  the electromagnet hanging from the boom tip on its cable, pivot at the boom tip; swings about X/Z
#   Glow: `Emissive_Arc` (coil windings + the magnet face) pulses as it pulls.
#   Level parts: `lv2` a second ore bin · `lv3` a counterweight with a warning stripe + beacon · `lv4` a capacitor bank
#   with copper coils · `lv5` gilded boom tip + a lodestone crystal on the cab roof.
# The flying ore chunks are procedural (machineModels2.js buildMagnet).
import math
import random
import buildkit as K

TURRET = (0.0, 0.42, -0.05)
TIP = (0.0, 1.98, 1.18)           # boom tip (cable start); the magnet hangs below it
MAG = (0.0, 1.28, 1.18)           # magnet centre (rest)
MATS_EXTRA = {
    'PaintMagnet':  ('#3f6f8f', 0.3, 0.5, None, 0),
    'PaintYellow':  ('#d9a21c', 0.2, 0.5, None, 0),
    'PaintBlack':   ('#1e1e20', 0.2, 0.6, None, 0),
    'Steel':        ('#8d949b', 0.6, 0.35, None, 0),
    'SteelDark':    ('#4f555c', 0.55, 0.45, None, 0),
    'IronBlack':    ('#26282b', 0.6, 0.5, None, 0),
    'Copper':       ('#b8693e', 0.85, 0.35, None, 0),
    'OreLump':      ('#8a7a66', 0.1, 0.8, None, 0),
    'OreCopper':    ('#c9773a', 0.4, 0.5, None, 0),
    'Gold':         ('#e0b040', 0.9, 0.3, None, 0),
    'Emissive_Arc': ('#bfe8ff', 0.0, 0.25, '#6fd0ff', 2.0),
    'Emissive_Beacon': ('#ffb347', 0.0, 0.3, '#ff8a1c', 2.2),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(21)
    # ------------------------------------------------------------------ fixed base: plinth, slewing ring, ore bin
    L.cyl(0.62, 0.22, at=(0, 0.11, -0.05), axis='y', mat='IronBlack', segs=16, name='plinth')
    for k in range(8):
        a = k / 8 * 2 * math.pi
        L.box((0.12, 0.05, 0.05), at=(math.cos(a) * 0.6, 0.2, -0.05 + math.sin(a) * 0.6), rot=(0, -math.degrees(a), 0),
              mat='PaintYellow', bevel=0, name='plinth_stripe')
    L.cyl(0.46, 0.1, at=(0, 0.3, -0.05), axis='y', mat='SteelDark', segs=18, name='ring')
    L.torus(0.46, 0.02, at=(0, 0.35, -0.05), axis='y', mat='Steel', segs=24, ring=4, name='ring_teeth')
    # ore bin at the front-right, catching what the magnet drops
    L.box((0.5, 0.36, 0.42), at=(0.5, 0.18, 0.45), mat='TimberDark', bevel=0.012, segs=1, name='bin')
    for x in (0.27, 0.73):
        L.box((0.04, 0.38, 0.44), at=(x, 0.19, 0.45), mat='IronBlack', bevel=0, name='bin_strap')
    for k in range(7):
        L.ico(0.07 + rng.uniform(0, 0.03), at=(0.5 + rng.uniform(-0.17, 0.17), 0.36 + rng.uniform(0, 0.04), 0.45 + rng.uniform(-0.13, 0.13)),
              mat='OreCopper' if k % 3 == 0 else 'OreLump', sub=0, jitter=0.25, seed=k, name='bin_ore')

    # ------------------------------------------------------------------ turret (child): cab, generator, boom, cable
    with K.prefixed(L, 'turret_'):
        L.box((0.7, 0.08, 0.8), at=(0, 0.42, -0.05), mat='PaintMagnet', bevel=0.01, segs=1, name='turret_deck')
        # cab
        L.box((0.48, 0.52, 0.44), at=(-0.1, 0.72, -0.2), mat='PaintMagnet', bevel=0.02, segs=1, name='turret_cab')
        L.box((0.36, 0.24, 0.02), at=(-0.1, 0.8, 0.025), mat='GlassDark' if 'GlassDark' in K.MATS else 'Steel', bevel=0, name='turret_window')
        L.box((0.54, 0.04, 0.5), at=(-0.1, 1.0, -0.2), mat='PaintBlack', bevel=0.01, segs=1, name='turret_roof')
        # generator with copper coils (glowing windings)
        L.box((0.26, 0.3, 0.36), at=(0.26, 0.61, -0.3), mat='SteelDark', bevel=0.012, segs=1, name='turret_gen')
        for k in range(3):
            L.cyl(0.07, 0.1, at=(0.26, 0.8, -0.42 + k * 0.12), axis='y', mat='Copper', segs=10, name='turret_coil')
            L.torus(0.072, 0.012, at=(0.26, 0.8, -0.42 + k * 0.12), axis='y', mat='Emissive_Arc', segs=10, ring=3, name='turret_wind')
        # lattice boom: two chords + zig-zag lacing from the deck up to the tip
        base = (0.0, 0.55, 0.15)
        for sx in (-1, 1):
            K.beam(L, (base[0] + sx * 0.09, base[1], base[2]), (TIP[0] + sx * 0.05, TIP[1], TIP[2] - 0.04), 0.04, 0.04, mat='PaintYellow', name='turret_chord')
        n = 6
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            p0 = [base[j] + (TIP[j] - base[j]) * t0 for j in range(3)]
            p1 = [base[j] + (TIP[j] - base[j]) * t1 for j in range(3)]
            s0 = 0.09 + (0.05 - 0.09) * t0
            s1 = 0.09 + (0.05 - 0.09) * t1
            K.beam(L, (p0[0] - s0, p0[1], p0[2]), (p1[0] + s1, p1[1], p1[2]), 0.02, 0.02, mat='PaintBlack', name='turret_lace')
        L.cyl(0.05, 0.14, at=(TIP[0], TIP[1], TIP[2] - 0.02), axis='x', mat='Steel', segs=10, name='turret_sheave')
        # back stay from the cab roof to the tip
        K.beam(L, (-0.1, 1.02, -0.3), (TIP[0], TIP[1] + 0.02, TIP[2] - 0.06), 0.025, 0.025, mat='IronBlack', name='turret_stay')
    # ------------------------------------------------------------------ magnet (child): cable + electromagnet
    with K.prefixed(L, 'magnet_'):
        L.cyl(0.008, TIP[1] - MAG[1] - 0.12, at=(MAG[0], (TIP[1] + MAG[1] + 0.12) / 2, MAG[2]), axis='y', mat='IronBlack', segs=4, name='magnet_cable')
        L.box((0.08, 0.06, 0.04), at=(MAG[0], MAG[1] + 0.13, MAG[2]), mat='Steel', bevel=0.006, segs=1, name='magnet_hook')
        L.cyl(0.2, 0.12, at=(MAG[0], MAG[1] + 0.04, MAG[2]), axis='y', mat='PaintMagnet', segs=18, name='magnet_body')
        L.torus(0.2, 0.02, at=(MAG[0], MAG[1] + 0.1, MAG[2]), axis='y', mat='PaintYellow', segs=18, ring=3, name='magnet_band')
        L.cyl(0.17, 0.03, at=(MAG[0], MAG[1] - 0.035, MAG[2]), axis='y', mat='Emissive_Arc', segs=18, name='magnet_face')
        for k in range(4):
            a = k / 4 * 2 * math.pi
            L.cyl(0.02, 0.06, at=(MAG[0] + math.cos(a) * 0.12, MAG[1] + 0.13, MAG[2] + math.sin(a) * 0.12), axis='y', mat='Copper', segs=6, name='magnet_lug')

    # ------------------------------------------------------------------ level parts (on the fixed base, so they don't slew)
    with K.prefixed(L, 'lv2_'):
        L.box((0.4, 0.3, 0.36), at=(-0.52, 0.15, 0.42), mat='TimberDark', bevel=0.012, segs=1, name='lv2_bin')
        for k in range(5):
            L.ico(0.07, at=(-0.52 + rng.uniform(-0.12, 0.12), 0.32, 0.42 + rng.uniform(-0.1, 0.1)), mat='OreLump', sub=0, jitter=0.25,
                  seed=40 + k, name='lv2_ore')
    with K.prefixed(L, 'lv3_'):
        L.box((0.4, 0.3, 0.3), at=(0.0, 0.37, -0.62), mat='SteelDark', bevel=0.02, segs=1, name='lv3_weight')
        for k in range(3):
            L.box((0.08, 0.32, 0.31), at=(-0.12 + k * 0.12, 0.37, -0.62), rot=(0, 0, 30), mat='PaintYellow', bevel=0, name='lv3_stripe')
        L.cyl(0.02, 0.5, at=(-0.45, 0.47, -0.5), axis='y', mat='IronBlack', segs=6, name='lv3_post')
        L.sphere(0.045, at=(-0.45, 0.75, -0.5), mat='Emissive_Beacon', segs=8, rings=5, name='lv3_beacon')
    with K.prefixed(L, 'lv4_'):
        for k in range(3):
            x = 0.55 - k * 0.0
            L.cyl(0.08, 0.3, at=(0.62, 0.15 + 0.0, -0.4 + k * 0.18), axis='y', mat='SteelDark', segs=10, name='lv4_cap')
            L.cyl(0.085, 0.06, at=(0.62, 0.32, -0.4 + k * 0.18), axis='y', mat='Copper', segs=10, name='lv4_cap_top')
    with K.prefixed(L, 'lv5_'):
        L.cyl(0.07, 0.18, at=(TIP[0], TIP[1], TIP[2] - 0.02), axis='x', mat='Gold', segs=10, name='lv5_tip')
        L.cyl(0.07, 0.02, at=(-0.1, 1.03, -0.2), axis='y', mat='Gold', segs=8, name='lv5_plinth')

    K.finish_building(L, bake=True, bake_size=512, children={
        'turret_': ('turret', TURRET), 'magnet_': ('magnet', TIP),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
