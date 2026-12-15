# resonator_base — Sonic Resonator: a walnut cabinet with a giant brass tuning fork and a gramophone horn aimed at
# the rock. Origin = floor centre, ~1.0 × 1.85 × 1.1, front (+Z) faces the rock. No head model: the sound rings are
# procedural (machineModels2.js buildResonator).
#   Moving children (driven from ONE master: the cycle progress + a decaying ring amplitude):
#     `striker`         felt mallet on an arm, hinge along Z at (0.38, 0.7, -0.1); rest pose = touching the right
#                       tine, the game draws it back with negative rotation.z and swings it in
#     `tine_l`/`tine_r` the fork's tines, origin at their roots, flex about Z
#     `needle`          resonance meter needle on the back, turns about Z, points up at rest
#   Level parts: `lv2` organ pipes · `lv3` two more resonance cells + felt dampers · `lv4` gilded horn rim + antenna
#   with rings · `lv5` gilded cabinet trim, rune plate, floating crystal shards.
import math
import buildkit as K

FORK_X = 0.14             # tine centre lines
TINE_ROOT = 1.14
TINE_TOP = 1.8
FZ = -0.1                 # fork plane z
HINGE = (0.4, 0.7, FZ)
NEEDLE = (0.0, 0.4, -0.395)
HORN_Y, HORN_Z0, HORN_Z1 = 0.98, 0.3, 0.74

MATS_EXTRA = {
    'WalnutWood':    ('#6a4428', 0.0, 0.6, None, 0),
    'Felt':          ('#a3372c', 0.0, 1.0, None, 0),
    'Steel':         ('#8d949b', 0.6, 0.35, None, 0),
    'Emissive_Sonic': ('#c8fff0', 0.0, 0.2, '#5fffc8', 1.6),
    'Emissive_Rune': ('#7ff0e0', 0.0, 0.3, '#3fe0d0', 1.6),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # ------------------------------------------------------------------ cabinet
    L.box((0.86, 0.56, 0.76), at=(0, 0.34, 0), mat='WalnutWood', bevel=0.02, segs=1, name='cabinet')
    L.box((0.9, 0.05, 0.8), at=(0, 0.645, 0), mat='WalnutWood', bevel=0.01, segs=1, name='cabinet_top')
    L.box((0.9, 0.06, 0.8), at=(0, 0.07, 0), mat='TimberDark', bevel=0.01, segs=1, name='cabinet_plinth')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.sphere(0.045, at=(sx * 0.4, 0.035, sz * 0.35), mat='Brass', segs=8, rings=4, name='foot')
            L.box((0.05, 0.56, 0.05), at=(sx * 0.43, 0.34, sz * 0.38), mat='Brass', bevel=0, name='corner')
    # panel mouldings on the sides
    for sx in (-1, 1):
        L.box((0.012, 0.36, 0.52), at=(sx * 0.434, 0.34, 0), mat='TimberDark', bevel=0, name='panel')
    # resonance meter on the back (needle = child)
    nx, ny, nz = NEEDLE
    L.cyl(0.11, 0.03, at=(nx, ny, nz + 0.012), axis='z', mat='Brass', segs=18, name='meter_ring')
    L.cyl(0.095, 0.006, at=(nx, ny, nz - 0.004), axis='z', mat='Plaster', segs=18, name='meter_face')
    for k in range(7):
        a = math.radians(-60 + 20 * k)
        L.box((0.006, 0.022, 0.004), at=(nx + math.sin(a) * 0.075, ny + math.cos(a) * 0.075, nz - 0.008),
              rot=(0, 0, -math.degrees(a)), mat='Bloom' if k >= 5 else 'IronBlack', bevel=0, name='tick')
    # three glowing resonance cells on the left side, in brass cages
    for k, z in enumerate((-0.2, 0.0, 0.2)):
        L.cyl(0.045, 0.24, at=(-0.47, 0.36, z), axis='y', mat='Emissive_Sonic', segs=10, name='cell')
        for y in (0.23, 0.49):
            L.cyl(0.055, 0.025, at=(-0.47, y, z), axis='y', mat='Brass', segs=10, name='cell_cap')
    # a little brass name plate on the back
    L.box((0.22, 0.06, 0.01), at=(0, 0.2, -0.385), mat='Brass', bevel=0, name='plate')
    # ------------------------------------------------------------------ fork column + yoke + stem
    L.lathe([(0.11, 0.67), (0.09, 0.71), (0.05, 0.76), (0.045, 0.95), (0.06, 0.99), (0.05, 1.03)], at=(0, 0, FZ),
            mat='Brass', segs=16, name='column')
    L.box((0.12, 0.06, 0.1), at=(0, 1.06, FZ), mat='Felt', bevel=0.01, segs=1, name='clamp')
    L.box(((FORK_X + 0.035) * 2, 0.07, 0.075), at=(0, TINE_ROOT - 0.035, FZ), mat='Brass', bevel=0.01, segs=1,
          name='yoke')
    for sx in (-1, 1):
        L.cyl(0.035, 0.07, at=(sx * FORK_X, TINE_ROOT - 0.035, FZ), axis='z', mat='Brass', segs=12, name='yoke_end')
    # striker hinge post (right of the cabinet top)
    L.box((0.08, 0.1, 0.12), at=(HINGE[0], 0.69, FZ), mat='IronBlack', bevel=0.01, segs=1, name='hinge_post')
    # ------------------------------------------------------------------ horn: brass gramophone bell + sound pipe
    # an OPEN bell: the profile runs out along the outside to the rim, then back down the inside (wall 1.2 cm),
    # so the mouth shows the dark throat instead of a capped disc
    outer = [(0.045 + 0.24 * (k / 11) ** 2.6, HORN_Z0 + (HORN_Z1 - HORN_Z0) * (k / 11)) for k in range(12)]
    inner = [(max(0.02, r - 0.012), z - 0.004) for (r, z) in reversed(outer)]
    L.lathe(outer + inner, at=(0, HORN_Y, 0), axis='z', mat='Brass', segs=22, name='horn')
    L.torus(0.29, 0.014, at=(0, HORN_Y, HORN_Z1), axis='z', mat='Brass', segs=24, ring=4, name='horn_rim')
    L.cyl(0.034, 0.03, at=(0, HORN_Y, HORN_Z0 + 0.05), axis='z', mat='Soot', segs=10, name='horn_throat')
    L.tube([(0, 0.98, FZ + 0.05), (0, 0.98, 0.12), (0, HORN_Y, HORN_Z0 + 0.01)], 0.03, mat='Copper', segs=8, name='sound_pipe')
    L.box((0.06, 0.32, 0.06), at=(0, 0.8, 0.3), mat='IronBlack', bevel=0, name='horn_bracket')
    # ------------------------------------------------------------------ moving children
    for (pre, sx) in (('tine_l', -1), ('tine_r', 1)):
        h = TINE_TOP - TINE_ROOT
        L.box((0.07, h, 0.07), at=(sx * FORK_X, TINE_ROOT + h / 2, FZ), mat='Brass', bevel=0.012, segs=1, name=pre + '_bar')
        L.cyl(0.036, 0.07, at=(sx * FORK_X, TINE_TOP, FZ), axis='z', mat='Brass', segs=12, name=pre + '_cap')
    # striker: arm from the hinge up-left to a felt mallet resting against the right tine's outer face
    hx, hy, hz = HINGE
    mx, my = FORK_X + 0.035 + 0.06, 1.48          # mallet centre (just outside the right tine)
    K.beam(L, (hx, hy, hz), (mx + 0.04, my - 0.06, hz), 0.03, mat='TimberDark', name='striker_arm')
    L.cyl(0.055, 0.14, at=(mx, my, hz), axis='z', mat='Felt', segs=12, name='striker_mallet')
    L.cyl(0.03, 0.16, at=(mx, my, hz), axis='z', mat='Brass', segs=8, name='striker_ferrule')
    L.cyl(0.03, 0.14, at=HINGE, axis='z', mat='Brass', segs=8, name='striker_pin')
    # meter needle
    L.box((0.008, 0.07, 0.004), at=(nx, ny + 0.03, nz - 0.012), mat='Bloom', bevel=0, name='needle_bar')
    L.cyl(0.012, 0.01, at=(nx, ny, nz - 0.014), axis='z', mat='Brass', segs=8, name='needle_hub')

    # ------------------------------------------------------------------ level parts
    # lv2: three brass organ pipes behind the fork
    for k, (x, h) in enumerate(((-0.24, 0.55), (-0.12, 0.7), (0.24, 0.5))):
        L.cyl(0.035, h, at=(x, 0.67 + h / 2, -0.3), axis='y', mat='Brass', segs=10, name='lv2_pipe')
        L.box((0.05, 0.03, 0.02), at=(x, 0.67 + h * 0.25, -0.265), mat='Soot', bevel=0, name='lv2_pipe_mouth')
    # lv3: two more cells on the right side + felt dampers on the fork yoke
    for z in (-0.1, 0.1):
        L.cyl(0.045, 0.24, at=(0.47, 0.36, z), axis='y', mat='Emissive_Sonic', segs=10, name='lv3_cell')
        L.cyl(0.055, 0.025, at=(0.47, 0.49, z), axis='y', mat='Brass', segs=10, name='lv3_cell_cap')
    for sx in (-1, 1):
        L.box((0.05, 0.06, 0.1), at=(sx * (FORK_X + 0.07), TINE_ROOT - 0.035, FZ), mat='Felt', bevel=0.008, segs=1,
              name='lv3_damper')
    # lv4: gilded horn rim + a tall antenna with resonance rings
    L.torus(0.3, 0.022, at=(0, HORN_Y, HORN_Z1 + 0.01), axis='z', mat='Copper', segs=24, ring=4, name='lv4_rim')
    L.cyl(0.015, 0.8, at=(-0.3, 1.05, 0.2), axis='y', mat='Brass', segs=6, name='lv4_antenna')
    for k, y in enumerate((1.15, 1.3, 1.42)):
        L.torus(0.07 - k * 0.015, 0.01, at=(-0.3, y, 0.2), axis='y', mat='Copper', segs=12, ring=3, name='lv4_ring')
    L.sphere(0.03, at=(-0.3, 1.47, 0.2), mat='Emissive_Sonic', segs=8, rings=4, name='lv4_tip')
    # lv5: gilded trim on the cabinet, rune plate, floating shards over the cabinet top
    for sz in (-1, 1):
        L.box((0.88, 0.03, 0.012), at=(0, 0.6, sz * 0.385), mat='Brass', bevel=0, name='lv5_trim')
    L.box((0.12, 0.08, 0.008), at=(0.25, 0.4, -0.392), mat='Emissive_Rune', bevel=0, name='lv5_rune')
    for k in range(3):
        a = k / 3 * 2 * math.pi + 0.5
        L.sphere(0.03, at=(math.cos(a) * 0.3, 0.86, 0.12 + math.sin(a) * 0.15), scale=(0.7, 1.6, 0.7),
                 mat='Emissive_Rune', segs=4, rings=2, smooth=False, name='lv5_shard')

    K.finish_building(L, bake=True, bake_size=512, children={
        'tine_l_': ('tine_l', (-FORK_X, TINE_ROOT, FZ)),
        'tine_r_': ('tine_r', (FORK_X, TINE_ROOT, FZ)),
        'striker_': ('striker', HINGE),
        'needle_': ('needle', NEEDLE),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
