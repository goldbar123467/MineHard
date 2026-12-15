# crusher_base — Rock Crusher: a mustard-yellow crushing plant on cast-iron mine-cart wheels. Origin = floor centre,
# ~1.2 × 1.6 × 1.35, front (+Z) faces the rock. The jaw head (crusher_head, separate GLB) rides on a procedural arm
# that leaves the front yoke at (0, 0.85, 0.58).
#   Body: riveted iron chassis on four spoked cart wheels, a yellow hopper housing at the front, an engine block at
#   the back with a belt drive to a big flywheel on the right, an inclined conveyor on the left carrying the ore up
#   into an iron bin at the back, an exhaust stack, hazard stripes, a work lamp.
#   Moving children (machineModels2.js buildCrusher drives them from one roller-speed spring):
#     `flywheel`  spoked flywheel on the right, axle along X through FLY
#     `cleats`    the conveyor's cleat row — slides one spacing along the belt (BELT) and wraps, reads as endless
#     `pile`      the ore heap in the rear bin, origin on the bin floor (the game scales it up as ore comes in)
#   Level parts: `lv2` side skirts + tool rack · `lv3` brass belt guard + ore chute · `lv4` twin stacks + cooling fins
#   · `lv5` gilded trim + rune lamp.
import math
import buildkit as K
from mathutils import Vector as V

ARM = (0.0, 0.85, 0.58)
FLY = (0.5, 0.78, -0.12)
BELT_FROM = V((-0.36, 0.62, 0.46))
BELT_TO = V((-0.36, 1.06, -0.4))
CLEAT = 0.13
BIN = (-0.3, 0.72, -0.5)        # bin floor centre

MATS_EXTRA = {
    'PaintCrusher':  ('#d6a12e', 0.0, 0.5, None, 0),
    'PaintMustard':  ('#c9962e', 0.0, 0.55, None, 0),
    'Steel':         ('#8d949b', 0.6, 0.35, None, 0),
    'SteelDark':     ('#5a6068', 0.55, 0.45, None, 0),
    'Rubber':        ('#2b2725', 0.0, 0.92, None, 0),
    'OreRock':       ('#8a6a4a', 0.0, 0.9, None, 0),
    'OreCopper':     ('#d9822b', 0.3, 0.5, None, 0),
    'Emissive_Rune': ('#7ff0e0', 0.0, 0.3, '#3fe0d0', 1.6),
}


def wheel(L, x, z, r=0.2):
    """Cast-iron mine-cart wheel: rim + flange + six spokes + hub, axle along X."""
    L.torus(r - 0.02, 0.03, at=(x, r, z), axis='x', mat='IronBlack', segs=18, ring=5, name='wheel_rim')
    L.cyl(r + 0.02, 0.02, at=(x - math.copysign(0.03, x), r, z), axis='x', mat='IronBlack', segs=18, name='wheel_flange')
    for k in range(6):
        a = k / 6 * 180
        L.box((0.025, r * 2 - 0.06, 0.03), at=(x, r, z), rot=(a, 0, 0), mat='IronBlack', bevel=0, name='wheel_spoke')
    L.cyl(0.05, 0.08, at=(x, r, z), axis='x', mat='Brass', segs=10, name='wheel_hub')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # ------------------------------------------------------------------ chassis + wheels
    L.box((0.92, 0.12, 1.24), at=(0, 0.3, 0), mat='IronBlack', bevel=0.012, segs=1, name='chassis')
    for sz in (-1, 1):
        L.box((1.0, 0.08, 0.08), at=(0, 0.2, sz * 0.4), mat='SteelDark', bevel=0, name='axle_beam')
        for sx in (-1, 1):
            wheel(L, sx * 0.5, sz * 0.4)
    for sx in (-1, 1):
        for k in range(6):
            L.sphere(0.014, at=(sx * 0.462, 0.33, -0.5 + k * 0.2), mat='Brass', segs=5, rings=3, name='rivet')
    # hazard stripes on the front sill
    y0, y1, sl, w = 0.25, 0.35, 0.05, 0.06
    x = -0.4
    while x + w + sl <= 0.42:
        L.prism([(x, y0), (x + w, y0), (x + w + sl, y1), (x + sl, y1)], 0.012, at=(0, 0, 0.626), plane='xy',
                mat='PaintMustard', bevel=0, smooth=False, name='hazard')
        x += 2 * w
    # ------------------------------------------------------------------ hopper housing (front) + arm yoke
    hop = [(-0.32, 0.36), (0.32, 0.36), (0.36, 0.98), (-0.36, 0.98)]
    L.prism(hop, 0.5, at=(0.06, 0, 0.3), plane='xy', mat='PaintCrusher', bevel=0.015, segs=1, name='hopper')
    # open hopper: an iron rim frame round a dark mouth with a grizzly grate
    for (dx, dz, w, dd) in ((0, -0.25, 0.78, 0.05), (0, 0.25, 0.78, 0.05), (-0.365, 0, 0.05, 0.5), (0.365, 0, 0.05, 0.5)):
        L.box((w, 0.05, dd), at=(0.06 + dx, 1.0, 0.3 + dz), mat='IronBlack', bevel=0, name='hopper_lip')
    L.box((0.66, 0.02, 0.44), at=(0.06, 0.96, 0.3), mat='Soot', bevel=0, name='hopper_mouth')
    for k in range(5):
        L.box((0.025, 0.03, 0.44), at=(-0.18 + k * 0.12, 0.985, 0.3), mat='SteelDark', bevel=0, name='grate')
    L.box((0.46, 0.3, 0.12), at=(ARM[0], ARM[1], ARM[2] - 0.05), mat='IronBlack', bevel=0.02, segs=1, name='yoke')
    for sx in (-1, 1):
        L.cyl(0.05, 0.14, at=(sx * 0.15, ARM[1], ARM[2] + 0.02), axis='z', mat='Brass', segs=10, name='yoke_bush')
    L.cyl(0.07, 0.08, at=(0, ARM[1] + 0.09, ARM[2]), axis='z', mat='SteelDark', segs=10, name='ram_mount')
    # ------------------------------------------------------------------ engine block (back) + belt drive + stack
    L.box((0.6, 0.42, 0.42), at=(0.12, 0.57, -0.36), mat='PaintCrusher', bevel=0.02, segs=1, name='engine')
    for k in range(4):
        L.box((0.62, 0.02, 0.3), at=(0.12, 0.66 + k * 0.05, -0.38), mat='SteelDark', bevel=0, name='engine_fin')
    L.cyl(0.06, 0.12, at=(0.44, 0.5, -0.36), axis='x', mat='Brass', segs=12, name='pulley')
    # drive belt: pulley → flywheel hub (static loop)
    fx, fy, fz = FLY
    L.tube([(0.52, 0.56, -0.36), (0.52, fy + 0.08, fz - 0.02)], 0.018, mat='Rubber', segs=6, name='belt_a')
    L.tube([(0.52, 0.44, -0.36), (0.52, fy - 0.08, fz - 0.06)], 0.018, mat='Rubber', segs=6, name='belt_b')
    L.box((0.1, 0.5, 0.16), at=(0.44, 0.5, fz), mat='IronBlack', bevel=0.01, segs=1, name='fly_pedestal')
    L.cyl(0.06, 0.12, at=(0.46, fy, fz), axis='x', mat='Brass', segs=12, name='fly_bearing')
    L.cyl(0.05, 0.55, at=(0.3, 1.02, -0.5), axis='y', mat='IronBlack', segs=12, r2=0.055, name='stack')
    L.cyl(0.07, 0.05, at=(0.3, 1.32, -0.5), axis='y', mat='Brass', segs=12, name='stack_cap')
    # work lamp on the hopper
    L.cyl(0.05, 0.06, at=(0.32, 0.92, 0.58), axis='z', mat='Brass', segs=12, name='lamp_cup')
    L.cyl(0.04, 0.01, at=(0.32, 0.92, 0.615), axis='z', mat='Emissive_Window', segs=12, name='lamp_lens')
    # ------------------------------------------------------------------ conveyor (left) + rear bin
    d = (BELT_TO - BELT_FROM)
    ln = d.length
    dn = d.normalized()
    mid = (BELT_FROM + BELT_TO) / 2
    up = V((0, 1, 0)).cross(dn).cross(dn).normalized() * -1      # belt normal (up-ish)
    side = V((1, 0, 0))
    for sx in (-1, 1):   # side rails
        K.obox(L, mid + side * (sx * 0.12), dn * (ln / 2 + 0.05), up * 0.05, side * 0.015, 'SteelDark', name='belt_rail')
    K.obox(L, mid - up * 0.012, dn * (ln / 2), up * 0.01, side * 0.105, 'Rubber', name='belt_surface')
    for p in (BELT_FROM, BELT_TO):
        L.cyl(0.04, 0.24, at=tuple(p - up * 0.03), axis='x', mat='Steel', segs=10, name='belt_roller')
    for t in (0.25, 0.75):   # legs under the belt
        q = BELT_FROM + d * t
        L.box((0.04, q.y - 0.35, 0.04), at=(q.x, (q.y + 0.35) / 2 - 0.02, q.z), mat='IronBlack', bevel=0, name='belt_leg')
    # rear bin (open top) under the belt's upper end
    bx, by, bz = BIN
    L.box((0.42, 0.04, 0.3), at=(bx, by, bz), mat='IronBlack', bevel=0, name='bin_floor')
    for (sx, sz, w, dd) in ((0, -1, 0.42, 0.03), (0, 1, 0.42, 0.03), (-1, 0, 0.03, 0.3), (1, 0, 0.03, 0.3)):
        L.box((w, 0.22, dd), at=(bx + sx * 0.2, by + 0.11, bz + sz * 0.14), mat='SteelDark', bevel=0, name='bin_wall')
    L.box((0.42, 0.36, 0.06), at=(bx, by - 0.18, bz), mat='IronBlack', bevel=0, name='bin_stand')

    # ------------------------------------------------------------------ moving children
    # flywheel: rim, band, spokes, hub
    L.torus(0.26, 0.035, at=(fx + 0.04, fy, fz), axis='x', mat='IronBlack', segs=24, ring=6, name='flywheel_rim')
    L.torus(0.29, 0.012, at=(fx + 0.04, fy, fz), axis='x', mat='PaintCrusher', segs=24, ring=4, name='flywheel_band')
    for k in range(5):
        a = k / 5 * 180
        L.box((0.03, 0.5, 0.04), at=(fx + 0.04, fy, fz), rot=(a, 0, 0), mat='IronBlack', bevel=0, name='flywheel_spoke')
    L.cyl(0.06, 0.1, at=(fx + 0.05, fy, fz), axis='x', mat='Brass', segs=12, name='flywheel_hub')
    # cleats: one spacing beyond the belt's length so the row covers it at every slide offset
    n = int(ln / CLEAT) + 1
    for k in range(n):
        c = BELT_FROM + dn * (k * CLEAT) + up * 0.012
        K.obox(L, tuple(c), dn * 0.012, up * 0.02, side * 0.1, 'SteelDark', name='cleats_bar')
    # the ore heap (a lumpy mound; origin on the bin floor)
    # a mound that crowns over the bin rim when full (the game scales it from ~15 % up to 100 %)
    lumps = ((0, 0, 0.15, 0.2), (-0.1, 0.05, 0.1, 0.12), (0.1, -0.04, 0.11, 0.13), (0.06, 0.07, 0.09, 0.1),
             (-0.09, -0.07, 0.09, 0.1), (0.0, 0.0, 0.08, 0.3), (-0.04, 0.03, 0.07, 0.24))
    for k, (ox, oz, r, h) in enumerate(lumps):
        L.ico(r, at=(bx + ox, by + 0.02 + h, bz + oz), scale=(1.15, 0.9, 1.05), mat='OreCopper' if k % 2 else 'OreRock',
              sub=1, jitter=0.15, seed=k + 3, name='pile_lump')

    # ------------------------------------------------------------------ level parts
    for sx in (-1, 1):
        L.box((0.02, 0.18, 0.95), at=(sx * 0.58, 0.32, 0), mat='PaintCrusher', bevel=0, name='lv2_skirt')
    for k in range(3):
        L.box((0.02, 0.24, 0.03), at=(0.6, 0.6, -0.1 + k * 0.08), mat='Timber', bevel=0, name='lv2_tool')
    L.box((0.04, 0.04, 0.3), at=(0.6, 0.72, 0.0), mat='SteelDark', bevel=0, name='lv2_rack')
    for sx in (-1, 1):   # brass handrails along the belt (the cleats stay visible)
        K.obox(L, mid + up * 0.1 + side * (sx * 0.125), dn * (ln / 2 - 0.06), up * 0.012, side * 0.012, 'Brass', name='lv3_rail')
        for t in (0.15, 0.5, 0.85):
            q = BELT_FROM + d * t + side * (sx * 0.125)
            K.obox(L, q + up * 0.05, up * 0.05, side * 0.008, dn * 0.008, 'Brass', name='lv3_post')
    L.box((0.24, 0.04, 0.3), at=(-0.36, 0.6, 0.6), rot=(-35, 0, 0), mat='SteelDark', bevel=0, name='lv3_chute')
    L.cyl(0.045, 0.45, at=(0.42, 1.0, -0.5), axis='y', mat='IronBlack', segs=12, name='lv4_stack')
    L.cyl(0.06, 0.05, at=(0.42, 1.24, -0.5), axis='y', mat='Brass', segs=12, name='lv4_stack_cap')
    for k in range(3):
        L.box((0.64, 0.02, 0.05), at=(0.12, 0.62 + k * 0.08, -0.13), mat='Steel', bevel=0, name='lv4_fin')
    for sz in (-1, 1):
        L.box((0.94, 0.025, 0.012), at=(0, 0.36, sz * 0.625), mat='Brass', bevel=0, name='lv5_trim')
    L.sphere(0.045, at=(-0.2, 1.05, 0.45), mat='Emissive_Rune', segs=10, rings=6, name='lv5_rune')
    L.cyl(0.05, 0.04, at=(-0.2, 1.01, 0.45), axis='y', mat='Brass', segs=10, name='lv5_rune_cup')

    K.finish_building(L, bake=True, bake_size=512, children={
        'flywheel_': ('flywheel', FLY),
        'cleats_': ('cleats', (0, 0, 0)),
        'pile_': ('pile', (BIN[0], BIN[1] + 0.02, BIN[2])),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
