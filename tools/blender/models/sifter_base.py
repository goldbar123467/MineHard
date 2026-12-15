# sifter_base — Gem Sifter: a teal-and-timber sorting table. Origin = floor centre, ~1.1 × 1.5 × 1.2, front (+Z)
# faces the rock. A rake (sifter_head, separate GLB) on a procedural timber arm drags rubble from the rock's foot up
# a ramp onto a shaking sieve; whatever glitters ends up in the glass gem jar.
#   Moving children (machineModels2.js buildSifter):
#     `sieve`  the riddle tray (timber frame + wire mesh + a little rubble), rides on leaf springs — shakes along X
#     `cam`    the eccentric drive wheel on the front-right, turns about Z
#   The gem jar's glass is material Emissive_GemJar (the game makes it glint when a gem turns up).
#   Level parts: `lv2` a second jar · `lv3` wash basin + copper pump · `lv4` jeweller's loupe on a swing arm + lamp ·
#   `lv5` gilded trim, rune plate, floating shards.
import math
import buildkit as K

ARM = (0.0, 0.45, 0.58)
CAM = (0.44, 0.72, 0.3)
SIEVE_Y = 0.92

MATS_EXTRA = {
    'PaintSifter':   ('#3f8f86', 0.0, 0.5, None, 0),
    'Steel':         ('#8d949b', 0.6, 0.35, None, 0),
    'SteelDark':     ('#5a6068', 0.55, 0.45, None, 0),
    'Rubble':        ('#8a7a6a', 0.0, 0.95, None, 0),
    'Emissive_GemJar': ('#c8f6ff', 0.0, 0.1, '#7fe6ff', 1.2),
    'Emissive_Gem':  ('#ff7ac8', 0.0, 0.1, '#ff4ab0', 1.4),
    'Emissive_Rune': ('#7ff0e0', 0.0, 0.3, '#3fe0d0', 1.6),
}


def jar(L, x, z, pre=''):
    L.cyl(0.075, 0.03, at=(x, 0.53, z), axis='y', mat='Brass', segs=12, name=pre + 'jar_base')
    L.cyl(0.065, 0.2, at=(x, 0.645, z), axis='y', mat='Emissive_GemJar', segs=12, name=pre + 'jar_glass')
    L.cyl(0.07, 0.03, at=(x, 0.76, z), axis='y', mat='Brass', segs=12, name=pre + 'jar_lid')
    L.sphere(0.018, at=(x, 0.785, z), mat='Brass', segs=6, rings=3, name=pre + 'jar_knob')
    for k in range(3):   # gems glinting inside
        a = k * 2.1
        L.sphere(0.025, at=(x + math.cos(a) * 0.03, 0.58 + k * 0.03, z + math.sin(a) * 0.03), scale=(1, 1.3, 1),
                 mat='Emissive_Gem', segs=4, rings=2, smooth=False, name=pre + 'jar_gem')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # ------------------------------------------------------------------ base cabinet + legs
    L.box((0.96, 0.42, 1.0), at=(0, 0.27, -0.06), mat='PaintSifter', bevel=0.02, segs=1, name='cabinet')
    L.box((1.0, 0.06, 1.04), at=(0, 0.06, -0.06), mat='TimberDark', bevel=0.01, segs=1, name='plinth')
    L.box((1.0, 0.04, 1.04), at=(0, 0.5, -0.06), mat='Timber', bevel=0.008, segs=1, name='top')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.07, 0.42, 0.07), at=(sx * 0.46, 0.27, -0.06 + sz * 0.48), mat='TimberDark', bevel=0, name='post')
    # dust trough under the sieve
    L.box((0.78, 0.06, 0.62), at=(0, 0.55, -0.12), mat='SteelDark', bevel=0, name='trough')
    L.box((0.72, 0.02, 0.56), at=(0, 0.585, -0.12), mat='Rubble', bevel=0, name='trough_dust')
    # leaf springs the sieve rides on
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.04, 0.3, 0.06), at=(sx * 0.36, 0.74, -0.12 + sz * 0.24), rot=(0, 0, sx * -8), mat='SteelDark', bevel=0,
                  name='spring')
    # ramp from the rake to the sieve's front edge
    L.box((0.4, 0.03, 0.5), at=(0, 0.7, 0.38), rot=(38, 0, 0), mat='Timber', bevel=0, name='ramp')
    for sx in (-1, 1):
        L.box((0.03, 0.08, 0.52), at=(sx * 0.21, 0.73, 0.38), rot=(38, 0, 0), mat='TimberDark', bevel=0, name='ramp_side')
    # arm pivot block (the timber arm leaves here)
    L.box((0.2, 0.18, 0.12), at=(ARM[0], ARM[1], ARM[2] - 0.06), mat='IronBlack', bevel=0.01, segs=1, name='pivot')
    L.cyl(0.04, 0.26, at=(ARM[0], ARM[1], ARM[2] - 0.02), axis='x', mat='Brass', segs=10, name='pivot_pin')
    # drive: motor box + link to the sieve (the cam wheel itself is a child)
    L.box((0.18, 0.2, 0.2), at=(0.44, 0.62, 0.12), mat='IronBlack', bevel=0.01, segs=1, name='motor')
    L.cyl(0.05, 0.08, at=(0.44, 0.62, 0.24), axis='z', mat='Copper', segs=10, name='motor_cap')
    L.box((0.32, 0.025, 0.025), at=(0.3, CAM[1] + 0.05, CAM[2] - 0.02), rot=(0, 0, 12), mat='Steel', bevel=0, name='link')
    # gem jar on the left + a brass scale
    jar(L, -0.36, 0.25)
    L.box((0.16, 0.02, 0.1), at=(-0.36, 0.53, 0.06), mat='Brass', bevel=0, name='scale_pan')
    # ------------------------------------------------------------------ moving: the sieve + the cam wheel
    L.box((0.8, 0.07, 0.6), at=(0, SIEVE_Y, -0.12), mat='Timber', bevel=0.01, segs=1, name='sieve_frame_solid')
    L.box((0.7, 0.06, 0.5), at=(0, SIEVE_Y - 0.01, -0.12), mat='Soot', bevel=0, name='sieve_hole')
    for k in range(9):
        L.box((0.012, 0.012, 0.5), at=(-0.32 + k * 0.08, SIEVE_Y + 0.03, -0.12), mat='Steel', bevel=0, name='sieve_wire')
    for k in range(7):
        L.box((0.7, 0.012, 0.012), at=(0, SIEVE_Y + 0.036, -0.33 + k * 0.07), mat='Steel', bevel=0, name='sieve_wire')
    for k, (x, z, r) in enumerate(((-0.15, -0.05, 0.05), (0.08, -0.2, 0.04), (0.2, 0.02, 0.045), (-0.05, -0.28, 0.035))):
        L.ico(r, at=(x, SIEVE_Y + 0.05, z), scale=(1.2, 0.6, 1), mat='Rubble', sub=0, jitter=0.2, seed=k, name='sieve_rubble')
    L.sphere(0.03, at=(0.0, SIEVE_Y + 0.05, -0.1), scale=(1, 1.3, 1), mat='Emissive_Gem', segs=4, rings=2, smooth=False,
             name='sieve_gem')
    cx, cy, cz = CAM
    L.cyl(0.12, 0.04, at=CAM, axis='z', mat='Brass', segs=16, name='cam_wheel')
    L.cyl(0.03, 0.06, at=(cx + 0.06, cy, cz + 0.02), axis='z', mat='IronBlack', segs=8, name='cam_pin')
    for k in range(3):
        a = k / 3 * 180
        L.box((0.02, 0.22, 0.02), at=(cx, cy, cz + 0.025), rot=(0, 0, a), mat='IronBlack', bevel=0, name='cam_spoke')

    # ------------------------------------------------------------------ level parts
    with K.prefixed(L, 'lv2_'):
        jar(L, -0.36, -0.42)
    L.box((0.3, 0.12, 0.24), at=(0.3, 0.58, -0.45), mat='Copper', bevel=0.02, segs=1, name='lv3_basin')
    L.box((0.26, 0.02, 0.2), at=(0.3, 0.63, -0.45), mat='Emissive_GemJar', bevel=0, name='lv3_water')
    L.cyl(0.02, 0.4, at=(0.46, 0.75, -0.45), axis='y', mat='Copper', segs=6, name='lv3_pump')
    L.box((0.18, 0.025, 0.025), at=(0.4, 0.95, -0.45), mat='Brass', bevel=0, name='lv3_handle')
    L.cyl(0.02, 0.62, at=(-0.46, 0.81, -0.4), axis='y', mat='Brass', segs=6, name='lv4_pole')
    L.box((0.3, 0.02, 0.02), at=(-0.32, 1.12, -0.3), rot=(0, -35, 0), mat='Brass', bevel=0, name='lv4_swing')
    L.torus(0.07, 0.012, at=(-0.2, 1.08, -0.22), axis='y', mat='Brass', segs=14, ring=3, name='lv4_loupe')
    L.cyl(0.06, 0.006, at=(-0.2, 1.08, -0.22), axis='y', mat='Emissive_GemJar', segs=14, name='lv4_lens')
    L.sphere(0.04, at=(-0.46, 1.16, -0.4), mat='Emissive_Window', segs=8, rings=5, name='lv4_lamp')
    for sz in (-1, 1):
        L.box((1.02, 0.025, 0.012), at=(0, 0.46, -0.06 + sz * 0.505), mat='Brass', bevel=0, name='lv5_trim')
    L.box((0.12, 0.08, 0.008), at=(0, 0.3, -0.565), mat='Emissive_Rune', bevel=0, name='lv5_rune')
    for k in range(3):
        a = k / 3 * 2 * math.pi
        L.sphere(0.03, at=(-0.36 + math.cos(a) * 0.12, 0.98, 0.25 + math.sin(a) * 0.12), scale=(0.7, 1.6, 0.7),
                 mat='Emissive_Rune', segs=4, rings=2, smooth=False, name='lv5_shard')

    K.finish_building(L, bake=True, bake_size=512, children={
        'sieve_': ('sieve', (0, SIEVE_Y, -0.12)),
        'cam_': ('cam', CAM),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
