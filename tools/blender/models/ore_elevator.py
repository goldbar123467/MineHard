# ore_elevator — the bottom of the Mine Lift: a timber-framed bucket elevator standing against the cave wall.
# Origin = floor centre, front (+Z) faces into the cave. ~1.5 x 6.3 x 1.4 m.
# A stone-and-timber boot with an ore hopper (heaped with ore) and a lift-fill gauge; two open timber legs (X-braced)
# with the chain strands running up the inside; a head house at the top with a big head pulley showing through its
# open front; a discharge chute from the head back into a dark shaft in the wall; a work lantern.
# The game adds the moving buckets (instanced) on the chain loop: up the +X strand (x = +0.3) from the boot pulley
# (0, 0.95) to the head pulley (0, 5.55), radius 0.3, and back down the -X strand.
# Children: `head_pulley` (pivot (0, 5.55, 0.02), turns about Z), `boot_pulley` (pivot (0, 0.95, 0.02), about Z),
# `needle` (pivot (0.0, 0.62, 0.6), the gauge needle, about Z).
import math
import random
import buildkit as K

BAKE_NOTE = 'baked through buildkit.finish_building'
HP = (0.0, 5.55, 0.02)
BP = (0.0, 0.95, 0.02)
NP = (0.0, 0.62, 0.6)
MATS_EXTRA = {
    'Steel':          ('#a3aab1', 0.6, 0.32, None, 0),
    'SteelDark':      ('#4f555c', 0.55, 0.45, None, 0),
    'IronBlack':      ('#26282b', 0.6, 0.5, None, 0),
    'Chain':          ('#55585c', 0.7, 0.45, None, 0),
    'OreLump':        ('#8a7a66', 0.1, 0.8, None, 0),
    'OreCopper':      ('#c9773a', 0.4, 0.5, None, 0),
    'Soot':           ('#121010', 0.0, 1.0, None, 0),
    'GaugeFace':      ('#efe4c8', 0.0, 0.6, None, 0),
    'PaintRed':       ('#9a2d22', 0.1, 0.55, None, 0),
    'Emissive_Lamp':  ('#ffd58c', 0.0, 0.45, '#ffb347', 1.8),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(4)
    # ------------------------------------------------------------------ boot: stone footing + timber box + hopper
    K.stone_plinth(L, -0.75, 0.75, -0.6, 0.55, 0.3, sides='fslr', seed=3)
    L.box((1.3, 0.95, 0.95), at=(0, 0.3 + 0.475, -0.05), mat='TimberDark', bevel=0.02, segs=1, name='boot')
    for y in (0.45, 0.95):
        L.box((1.34, 0.06, 0.99), at=(0, y, -0.05), mat='IronBlack', bevel=0.006, segs=1, name='boot_strap')
    for sx in (-1, 1):
        for z in (-0.45, 0.4):
            L.rivet((sx * 0.6, 0.45, z + 0.02), 'z', r=0.016, h=0.01, mat='Brass')
    # hopper on the boot's front-right: a sloped box heaped with ore
    L.prism([(-0.05, 0.0), (0.4, 0.0), (0.5, 0.42), (-0.15, 0.42)], 0.6, at=(0.2, 0.62, 0.4), plane='zy', mat='Timber',
            name='hopper')
    for k in range(9):
        L.ico(0.07 + rng.uniform(0, 0.04), at=(0.2 + rng.uniform(-0.22, 0.22), 1.02 + rng.uniform(0, 0.05),
                                            0.55 + rng.uniform(-0.12, 0.14)),
              mat='OreCopper' if k % 3 == 0 else 'OreLump', sub=0, jitter=0.25, seed=k, name='ore_heap')
    # lift-fill gauge on the boot's front-left (the game turns `needle`)
    L.cyl(0.16, 0.05, at=(-0.32, 0.62, 0.45), axis='z', mat='Brass', segs=16, name='gauge_rim')
    L.cyl(0.135, 0.02, at=(-0.32, 0.62, 0.48), axis='z', mat='GaugeFace', segs=16, name='gauge_face')
    for k in range(7):
        a = math.radians(-120 + k * 40)
        L.box((0.008, 0.03, 0.004), at=(-0.32 + math.sin(a) * 0.11, 0.62 + math.cos(a) * 0.11, 0.492), rot=(0, 0, -math.degrees(a)),
              mat='IronBlack' if k < 6 else 'PaintRed', bevel=0, name='gauge_tick')
    L.box((0.07, 0.04, 0.004), at=(-0.32 + 0.09, 0.62 + 0.03, 0.493), rot=(0, 0, -60), mat='PaintRed', bevel=0, name='gauge_red')
    # needle child: drawn pointing straight up from the gauge centre (the game rotates it about Z)
    L.box((0.012, 0.11, 0.006), at=(-0.32, 0.62 + 0.05, 0.5), mat='IronBlack', bevel=0, name='needle_arm')
    L.cyl(0.018, 0.012, at=(-0.32, 0.62, 0.5), axis='z', mat='Brass', segs=8, name='needle_hub')

    # ------------------------------------------------------------------ the two legs: open timber frames with X braces
    TOP = 5.15
    for sx in (-1, 1):
        x = sx * 0.3
        for dx in (-0.14, 0.14):
            for z in (-0.18, 0.18):
                L.box((0.07, TOP - 1.25, 0.07), at=(x + dx, 1.25 + (TOP - 1.25) / 2, z), mat='Timber', bevel=0.01, segs=1,
                      name='leg_post')
        y = 1.3
        while y < TOP - 0.5:
            for z in (-0.18, 0.18):
                K.beam(L, (x - 0.14, y, z), (x + 0.14, y + 0.9, z), 0.04, 0.03, mat='TimberDark', name='brace')
                K.beam(L, (x + 0.14, y, z), (x - 0.14, y + 0.9, z), 0.04, 0.03, mat='TimberDark', name='brace')
            L.box((0.36, 0.05, 0.42), at=(x, y, 0), mat='TimberDark', bevel=0.006, segs=1, name='leg_tie')
            y += 0.9
        # chain strand running up the middle of each leg (the buckets ride on it)
        L.box((0.025, TOP - 0.95, 0.025), at=(x, 0.95 + (TOP - 0.95) / 2 + 0.2, 0.02), mat='Chain', bevel=0, name='chain')
    # ties between the legs
    for y in (1.75, 3.1, 4.45):
        L.box((0.6, 0.06, 0.06), at=(0, y, -0.22), mat='TimberDark', bevel=0.006, segs=1, name='leg_bridge')

    # ------------------------------------------------------------------ head house
    HY = TOP
    L.box((1.2, 0.08, 0.7), at=(0, HY, -0.05), mat='TimberDark', bevel=0.01, segs=1, name='head_floor')
    for sx in (-1, 1):
        L.box((0.08, 1.0, 0.7), at=(sx * 0.6, HY + 0.5, -0.05), mat='Timber', bevel=0.01, segs=1, name='head_wall')
    L.box((1.2, 1.0, 0.06), at=(0, HY + 0.5, -0.38), mat='Timber', bevel=0.01, segs=1, name='head_back')
    K.gable_roof(L, 0, -0.05, 'x', 1.4, 0.9, HY + 1.0, 0.35, 'RoofSlate', ov=0.12, gable_ov=0.1, t=0.06, courses=3)
    for sx in (-1, 1):
        L.cyl(0.06, 0.16, at=(sx * 0.42, HP[1], 0.02), axis='z', mat='SteelDark', segs=10, name='head_bearing')
    L.cyl(0.04, 0.9, at=(0, HP[1], 0.02), axis='x', mat='Steel', segs=8, name='head_shaft')
    # head pulley child: rim + spokes, turning about Z
    L.torus(0.3, 0.035, at=HP, axis='z', mat='IronBlack', segs=20, ring=5, name='head_pulley_rim')
    L.cyl(0.06, 0.1, at=HP, axis='z', mat='Brass', segs=10, name='head_pulley_hub')
    for k in range(4):
        L.box((0.035, 0.58, 0.03), at=HP, rot=(0, 0, k * 45), mat='IronBlack', bevel=0, name='head_pulley_spoke')
    # boot pulley child (half hidden inside the open top of the boot)
    L.torus(0.3, 0.035, at=BP, axis='z', mat='IronBlack', segs=20, ring=5, name='boot_pulley_rim')
    L.cyl(0.06, 0.1, at=BP, axis='z', mat='Brass', segs=10, name='boot_pulley_hub')
    for k in range(3):
        L.box((0.035, 0.58, 0.03), at=BP, rot=(0, 0, k * 60), mat='IronBlack', bevel=0, name='boot_pulley_spoke')
    # discharge chute from the head back into the wall shaft
    K.beam(L, (-0.1, HY + 0.35, -0.3), (-0.1, HY - 0.1, -1.2), 0.42, 0.03, mat='SteelDark', name='chute')
    for sx in (-1, 1):
        K.beam(L, (-0.1 + sx * 0.2, HY + 0.4, -0.3), (-0.1 + sx * 0.2, HY - 0.05, -1.2), 0.03, 0.1, mat='SteelDark', name='chute_lip')
    L.box((1.0, 0.9, 0.3), at=(-0.05, HY + 0.05, -1.32), mat='Soot', bevel=0, name='shaft_mouth')
    L.box((1.16, 0.1, 0.34), at=(-0.05, HY + 0.55, -1.3), mat='TimberDark', bevel=0.01, segs=1, name='shaft_lintel')
    for sx in (-1, 1):
        L.box((0.1, 1.0, 0.34), at=(-0.05 + sx * 0.55, HY + 0.05, -1.3), mat='TimberDark', bevel=0.01, segs=1, name='shaft_jamb')
    # work lantern on the right leg
    K.hanging_lantern(L, 0.62, 2.6, 0.22, glass='Emissive_Lamp', chain=0.1, s=0.8)
    L.box((0.3, 0.04, 0.04), at=(0.5, 2.62, 0.22), mat='IronBlack', bevel=0, name='lantern_arm')

    K.finish_building(L, bake=True, bake_size=512,
                      children={'head_pulley': ('head_pulley', HP), 'boot_pulley': ('boot_pulley', BP),
                                'needle_': ('needle', (-0.32, 0.62, 0.5))})
