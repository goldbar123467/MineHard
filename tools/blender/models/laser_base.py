# laser_base — Laser Cutter v2: a cozy plum-and-brass crystal lens turret. Origin = floor centre, ~1.0 × 1.4 × 1.0,
# front (+Z) faces the rock. laser_head (separate GLB) pivots at (0, 1.25, 0) between the yoke arms; the beam is
# procedural.
#   Body: octagonal iron plinth with a brass lip and hazard stripes, a plum drum with glowing portholes, a crystal
#   chamber (brass posts round a glowing crystal), capacitor jars cabled to the drum, a control box at the back.
#   Moving children (the game drives them from the laser's charge + aim, see machineModels.js buildLaser):
#     `yoke`         turntable + two arms holding the head; yaws with the head about Y through the origin
#     `ring_a`/`ring_b`  gimbal rings round the crystal at (0, 0.64, 0); spin about Y faster as it charges
#     `meter`        charge bar on the control box, origin at its bottom (0.07 left of centre); scale.y = charge
#     `lever`        operator lever on the control box, hinge along X at (0.07, 0.3, -0.45); pulled back while firing
#   Level parts: `lv2` two more capacitor jars · `lv3` copper cooling coil round the drum + valve ·
#   `lv4` Tesla spire with a glowing ball at the back · `lv5` gilded trim, rune plate, floating crystal shards.
import math
import buildkit as K

HEAD_Y = 1.25
CHAMBER_Y = 0.64
LEVER = (0.07, 0.3, -0.45)
METER = (-0.07, 0.165, -0.456)

MATS_EXTRA = {
    'PaintPlum':      ('#5c3266', 0.0, 0.5, None, 0),
    'PaintMustard':   ('#c9962e', 0.0, 0.55, None, 0),
    'Steel':          ('#8d949b', 0.6, 0.35, None, 0),
    'SteelDark':      ('#5a6068', 0.55, 0.45, None, 0),
    'Rubber':         ('#2b2725', 0.0, 0.92, None, 0),
    'Emissive_Energy': ('#ffb8f4', 0.0, 0.25, '#ff4ae0', 2.0),
    'Emissive_Rune':  ('#7ff0e0', 0.0, 0.3, '#3fe0d0', 1.6),
}


def at_angle(a_deg, r, y):
    a = math.radians(a_deg)
    return (math.sin(a) * r, y, math.cos(a) * r)


def jar(L, a_deg, prefix=''):
    """Capacitor jar on the plinth at angle a (from +Z), cabled to the drum."""
    x, _, z = at_angle(a_deg, 0.4, 0)
    L.cyl(0.075, 0.03, at=(x, 0.135, z), axis='y', mat='Brass', segs=12, name=prefix + 'jar_foot')
    L.cyl(0.055, 0.18, at=(x, 0.24, z), axis='y', mat='Emissive_Energy', segs=12, name=prefix + 'jar_glass')
    for y in (0.19, 0.29):
        L.torus(0.058, 0.009, at=(x, y, z), axis='y', mat='Copper', segs=12, ring=3, name=prefix + 'jar_band')
    L.cyl(0.066, 0.03, at=(x, 0.345, z), axis='y', mat='Brass', segs=12, name=prefix + 'jar_cap')
    L.sphere(0.022, at=(x, 0.38, z), mat='Brass', segs=8, rings=4, name=prefix + 'jar_ball')
    d = at_angle(a_deg, 1.0, 0)
    L.tube([(x, 0.38, z), (x - d[0] * 0.03, 0.43, z - d[2] * 0.03), (d[0] * 0.3, 0.38, d[2] * 0.3)], 0.014,
           mat='Rubber', segs=6, name=prefix + 'jar_cable')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    oct_r = 0.48 / math.cos(math.pi / 8)
    # ------------------------------------------------------------------ plinth
    L.cyl(oct_r, 0.12, at=(0, 0.06, 0), axis='y', rot=(0, 22.5, 0), mat='IronBlack', segs=8, smooth=False, name='plinth')
    L.cyl(oct_r * 1.015, 0.025, at=(0, 0.125, 0), axis='y', rot=(0, 22.5, 0), mat='Brass', segs=8, smooth=False,
          name='plinth_lip')
    for k in range(8):
        x, _, z = at_angle(k * 45 + 22.5, 0.43, 0)
        L.sphere(0.016, at=(x, 0.14, z), mat='Brass', segs=5, rings=3, name='rivet')
    y0, y1, sl, w = 0.025, 0.1, 0.035, 0.045      # hazard stripes on the front flat
    xx = -0.17
    while xx + w + sl <= 0.18:
        L.prism([(xx, y0), (xx + w, y0), (xx + w + sl, y1), (xx + sl, y1)], 0.01, at=(0, 0, 0.484), plane='xy',
                mat='PaintMustard', bevel=0, smooth=False, name='hazard')
        xx += 2 * w
    # ------------------------------------------------------------------ plum drum + portholes
    L.lathe([(0.36, 0.13), (0.36, 0.2), (0.32, 0.4), (0.27, 0.45)], mat='PaintPlum', segs=18, name='drum')
    L.torus(0.36, 0.014, at=(0, 0.2, 0), axis='y', mat='Brass', segs=20, ring=3, name='drum_band')
    for a in (90, 180, 270):
        n = at_angle(a, 1.0, 0)
        p = at_angle(a, 0.338, 0.29)
        L.rivet(p, (n[0], 0.18, n[2]), r=0.055, mat='Brass', h=0.02, segs=12)
        L.rivet((p[0] + n[0] * 0.012, p[1] + 0.002, p[2] + n[2] * 0.012), (n[0], 0.18, n[2]), r=0.038,
                mat='Emissive_Energy', h=0.02, segs=10)
    # ------------------------------------------------------------------ crystal chamber
    L.cyl(0.26, 0.04, at=(0, 0.47, 0), axis='y', mat='Brass', segs=20, name='chamber_floor')
    L.cyl(0.2, 0.004, at=(0, 0.492, 0), axis='y', mat='Soot', segs=16, name='chamber_inlay')
    for k in range(4):
        x, _, z = at_angle(45 + k * 90, 0.225, 0)
        L.cyl(0.016, 0.36, at=(x, 0.67, z), axis='y', mat='Brass', segs=6, name='post')
    L.cyl(0.27, 0.04, at=(0, 0.86, 0), axis='y', mat='IronBlack', segs=20, name='chamber_roof')
    L.torus(0.27, 0.012, at=(0, 0.86, 0), axis='y', mat='Brass', segs=20, ring=3, name='roof_rim')
    L.lathe([(0.05, 0.49), (0.035, 0.52), (0.02, 0.53)], mat='Brass', segs=8, name='crystal_seat')
    L.sphere(0.07, at=(0, CHAMBER_Y, 0), scale=(1, 1.9, 1), mat='Emissive_Energy', segs=4, rings=2, smooth=False,
             name='crystal')
    L.sphere(0.07, at=(0, CHAMBER_Y, 0), rot=(0, 45, 0), scale=(0.75, 1.5, 0.75), mat='Emissive_Energy', segs=4,
             rings=2, smooth=False, name='crystal')
    # ------------------------------------------------------------------ capacitor jars + control box
    for a in (100, 260):
        jar(L, a)
    L.box((0.26, 0.22, 0.12), at=(0, 0.24, -0.39), mat='IronBlack', bevel=0.012, segs=1, name='control')
    L.box((0.27, 0.025, 0.13), at=(0, 0.36, -0.39), mat='Brass', bevel=0, name='control_lid')
    L.box((0.07, 0.19, 0.012), at=(METER[0], 0.24, -0.452), mat='Brass', bevel=0, name='meter_frame')
    L.box((0.045, 0.165, 0.006), at=(METER[0], 0.24, -0.459), mat='Soot', bevel=0, name='meter_back')
    L.box((0.05, 0.08, 0.012), at=(LEVER[0], LEVER[1], -0.452), mat='Brass', bevel=0, name='leverplate')
    L.box((0.012, 0.05, 0.006), at=(LEVER[0], LEVER[1] + 0.01, -0.459), mat='Soot', bevel=0, name='leverslot')
    L.cyl(0.03, 0.03, at=(0.0, 0.39, -0.39), axis='y', mat='Brass', segs=10, name='lamp_cup')
    L.sphere(0.028, at=(0.0, 0.415, -0.39), mat='Emissive_Window', segs=10, rings=6, name='lamp')
    # ------------------------------------------------------------------ yoke (yaws with the head)
    L.cyl(0.25, 0.05, at=(0, 0.905, 0), axis='y', mat='Brass', segs=24, name='yoke_table')
    for k in range(20):
        a = k / 20 * 360
        x, _, z = at_angle(a, 0.255, 0)
        n = at_angle(a, 1.0, 0)
        t = at_angle(a + 90, 1.0, 0)
        K.obox(L, (x, 0.905, z), (n[0] * 0.014, 0, n[2] * 0.014), (0, 0.022, 0), (t[0] * 0.018, 0, t[2] * 0.018),
               'Brass', name='yoke_tooth')
    prof = [(-0.13, 0.93), (0.13, 0.93), (0.1, HEAD_Y - 0.02), (0.065, HEAD_Y + 0.08), (-0.065, HEAD_Y + 0.08),
            (-0.1, HEAD_Y - 0.02)]
    for sx in (-1, 1):
        L.prism(prof, 0.05, at=(sx * 0.29, 0, 0), plane='zy', mat='PaintPlum', bevel=0.008, segs=1, name='yoke_arm')
        L.cyl(0.066, 0.04, at=(sx * 0.335, HEAD_Y, 0), axis='x', mat='Brass', segs=14, name='yoke_cap')
        L.cyl(0.03, 0.02, at=(sx * 0.36, HEAD_Y, 0), axis='x', mat='IronBlack', segs=8, name='yoke_nut')
        L.box((0.06, 0.05, 0.2), at=(sx * 0.24, 0.955, 0), mat='IronBlack', bevel=0.008, segs=1, name='yoke_foot')
        L.cyl(0.045, 0.056, at=(sx * 0.29, 1.07, 0), axis='x', mat='Soot', segs=12, name='yoke_hole')
        L.torus(0.05, 0.011, at=(sx * 0.317, 1.07, 0), axis='x', mat='Brass', segs=14, ring=3, name='yoke_hole_rim')
        for z in (-0.09, 0.0, 0.09):
            L.sphere(0.011, at=(sx * 0.317, 0.965, z), mat='Brass', segs=5, rings=3, name='yoke_rivet')
    L.box((0.12, 0.08, 0.1), at=(0, 0.97, -0.17), mat='IronBlack', bevel=0.01, segs=1, name='yoke_motor')
    L.cyl(0.04, 0.12, at=(0, 0.97, -0.17), axis='x', mat='Copper', segs=10, name='yoke_coil')
    # ------------------------------------------------------------------ gimbal rings round the crystal
    L.torus(0.14, 0.011, at=(0, CHAMBER_Y, 0), axis='z', mat='Brass', segs=24, ring=4, name='ring_a')
    for sy in (-1, 1):
        L.sphere(0.016, at=(0, CHAMBER_Y + sy * 0.14, 0), mat='Brass', segs=6, rings=3, name='ring_a_pin')
    L.torus(0.108, 0.009, at=(0, CHAMBER_Y, 0), axis='x', mat='Copper', segs=22, ring=4, name='ring_b')
    for sz in (-1, 1):
        L.sphere(0.013, at=(0, CHAMBER_Y, sz * 0.108), mat='Copper', segs=6, rings=3, name='ring_b_pin')
    # ------------------------------------------------------------------ charge meter bar + lever
    L.box((0.028, 0.15, 0.008), at=(METER[0], METER[1] + 0.075, METER[2]), mat='Emissive_Energy', bevel=0,
          name='meter_bar')
    L.box((0.016, 0.14, 0.016), at=(LEVER[0], LEVER[1] + 0.07, LEVER[2]), mat='Steel', bevel=0, name='lever_arm')
    L.sphere(0.024, at=(LEVER[0], LEVER[1] + 0.15, LEVER[2]), mat='Bloom', segs=10, rings=5, name='lever_knob')
    L.cyl(0.012, 0.04, at=LEVER, axis='x', mat='Brass', segs=6, name='lever_pin')

    # ------------------------------------------------------------------ level parts
    with K.prefixed(L, 'lv2_'):
        for a in (140, 220):
            jar(L, a)
    # lv3: copper cooling coil spiralling up the drum + a valve wheel
    coil = []
    for i in range(43):
        v = i / 42
        y = 0.16 + 0.24 * v
        r = 0.372 - 0.045 * v + 0.012
        a = 2 * math.pi * 2.0 * v + 0.9
        coil.append((math.sin(a) * r, y, math.cos(a) * r))
    L.tube(coil, 0.013, mat='Copper', segs=6, name='lv3_coil')
    L.torus(0.05, 0.01, at=(0.27, 0.4, 0.27), axis='y', mat='Bloom', segs=12, ring=4, name='lv3_valve')
    L.cyl(0.012, 0.06, at=(0.27, 0.37, 0.27), axis='y', mat='Brass', segs=6, name='lv3_valve_stem')
    # lv4: Tesla spire at the back with a glowing ball
    L.cyl(0.03, 0.7, at=(0, 0.7, -0.43), axis='y', mat='Brass', segs=8, name='lv4_spire')
    for y in (0.5, 0.65, 0.8, 0.95):
        L.torus(0.04, 0.01, at=(0, y, -0.43), axis='y', mat='Copper', segs=10, ring=3, name='lv4_spire_coil')
    L.torus(0.07, 0.025, at=(0, 1.07, -0.43), axis='y', mat='Copper', segs=14, ring=6, name='lv4_toroid')
    L.sphere(0.035, at=(0, 1.1, -0.43), mat='Emissive_Energy', segs=10, rings=6, name='lv4_ball')
    L.box((0.08, 0.04, 0.06), at=(0, 0.37, -0.43), mat='IronBlack', bevel=0, name='lv4_spire_foot')
    # lv5: gilded plinth trim, rune plate on the control box, three floating shards over the chamber roof
    L.cyl(oct_r * 1.02, 0.012, at=(0, 0.02, 0), axis='y', rot=(0, 22.5, 0), mat='Brass', segs=8, smooth=False,
          name='lv5_trim')
    L.box((0.1, 0.06, 0.008), at=(0, 0.27, -0.452), mat='Emissive_Rune', bevel=0, name='lv5_rune')
    for k in range(3):
        x, _, z = at_angle(30 + k * 120, 0.2, 0)
        L.sphere(0.03, at=(x, 0.93, z), scale=(0.7, 1.6, 0.7), mat='Emissive_Rune', segs=4, rings=2, smooth=False,
                 name='lv5_shard')

    K.finish_building(L, bake=True, bake_size=512, children={
        'yoke_': ('yoke', (0, 0, 0)),
        'ring_a': ('ring_a', (0, CHAMBER_Y, 0)),
        'ring_b': ('ring_b', (0, CHAMBER_Y, 0)),
        'meter_bar': ('meter', METER),
        'lever_': ('lever', LEVER),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
