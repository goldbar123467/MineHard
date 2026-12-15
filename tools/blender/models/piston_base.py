# piston_base — Piston Hammer v2: a cozy little steam engine that hammers the rock. Origin = floor centre,
# 1.2 × 1.6 × 1.3, front (+Z) faces the rock; the ram (piston_head, separate GLB) leaves the front gland at
# (0, 1.0, 0.56) and is moved by the game.
#   Body: riveted iron skid with oak decking + hazard chevrons, two cast-iron cradle cheeks with lightening holes,
#   a red steam cylinder with brass bands + bolted flanges and a steam chest on top, a copper vertical boiler at the
#   back (firebox glow, rivet rows, gauge, whistle, chimney) piped to the steam chest.
#   Moving children (the game animates them from ONE master phase, crank-slider exact):
#     `flywheel`  spoked flywheel on the right, axle along X through (0.47, 0.62, -0.12); spins once per stroke
#     `crosshead` the slider on the right guide bar at y 1.0 (moves along Z with the ram)
#     `conrod`    connecting rod, origin at the crank pin end, long axis along +Z (the game aims it at the crosshead)
#   Level parts (shown from that machine level up): `lv2` pressure tank + 2nd gauge · `lv3` brass straps + counter-
#   weight · `lv4` twin exhaust stacks + cylinder cooling fins · `lv5` gilded trim + glowing rune plate.
import math
import buildkit as K

BAKE_NOTE = 'baked through buildkit.finish_building (children share the texture)'
Y = 1.0                  # ram axis height
FW = (0.47, 0.62, -0.12)  # flywheel centre
FR = 0.33                # flywheel radius
CR = 0.12                # crank radius (pin offset)

MATS_EXTRA = {
    'PaintPiston': ('#b8432f', 0.0, 0.55, None, 0),
    'Steel':       ('#8d949b', 0.6, 0.35, None, 0),
    'Emissive_Coals': ('#ff8a3a', 0.0, 0.5, '#ff6a1a', 2.0),
    'Emissive_Rune':  ('#7ff0e0', 0.0, 0.3, '#3fe0d0', 1.6),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # ------------------------------------------------------------------ skid + deck + hazard chevrons
    L.box((1.16, 0.12, 1.26), at=(0, 0.06, 0), mat='IronBlack', bevel=0.02, segs=1, name='skid')
    for k in range(5):
        L.box((1.02, 0.03, 0.22), at=(0, 0.135, -0.5 + k * 0.25), mat='Timber', bevel=0, name='deck')
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.box((0.14, 0.14, 0.14), at=(sx * 0.53, 0.08, sz * 0.58), mat='Brass', bevel=0, name='corner')
    for k in range(8):   # chevrons on the front edge
        L.box((0.12, 0.1, 0.03), at=(-0.49 + k * 0.14, 0.07, 0.64), rot=(0, 0, 35),
              mat='RoofOchre' if k % 2 == 0 else 'IronBlack', bevel=0, name='chevron')
    # ------------------------------------------------------------------ cradle cheeks (cast iron, lightening holes)
    prof = [(-0.5, 0.15), (0.5, 0.15), (0.42, 0.55), (0.32, Y + 0.24), (-0.3, Y + 0.24), (-0.42, 0.55)]
    for x in (-0.3, 0.3):
        L.prism(prof, 0.06, at=(x, 0, 0), plane='zy', mat='IronBlack', bevel=0.012, segs=1, name='cheek')
        for (z, y, r) in ((-0.18, 0.5, 0.11), (0.18, 0.5, 0.11), (0.0, 0.84, 0.08)):
            L.torus(r, 0.022, at=(x + (0.035 if x > 0 else -0.035), y, z), axis='x', mat='Brass', segs=10, ring=3, name='hole_rim')
            L.cyl(r - 0.01, 0.07, at=(x, y, z), axis='x', mat='Soot', segs=10, name='hole')
        for (z, y) in ((-0.42, 0.22), (0.42, 0.22), (-0.26, Y + 0.18), (0.26, Y + 0.18)):
            L.sphere(0.022, at=(x + (0.034 if x > 0 else -0.034), y, z), mat='Brass', segs=5, rings=3, name='rivet')
    for (y, z) in ((0.28, -0.4), (0.28, 0.36)):
        L.box((0.62, 0.07, 0.07), at=(0, y, z), mat='IronBlack', bevel=0, name='tie_bar')
    # ------------------------------------------------------------------ steam cylinder + steam chest
    L.cyl(0.2, 0.74, at=(0, Y, 0.13), axis='z', mat='PaintPiston', segs=20, name='cylinder')
    for z in (-0.12, 0.13, 0.38):
        L.torus(0.205, 0.018, at=(0, Y, z), axis='z', mat='Brass', segs=16, ring=3, name='band')
    for z in (-0.25, 0.51):
        L.cyl(0.25, 0.06, at=(0, Y, z), axis='z', mat='IronBlack', segs=16, name='flange')
        for k in range(6):
            a = k / 6 * 2 * math.pi
            L.cyl(0.02, 0.08, at=(math.cos(a) * 0.215, Y + math.sin(a) * 0.215, z), axis='z', mat='Brass', segs=5, name='bolt')
    L.cyl(0.075, 0.1, at=(0, Y, 0.57), axis='z', mat='Brass', segs=14, name='gland')
    L.box((0.22, 0.14, 0.46), at=(0, Y + 0.25, 0.13), mat='PaintPiston', bevel=0.02, segs=1, name='steam_chest')
    L.box((0.25, 0.03, 0.49), at=(0, Y + 0.33, 0.13), mat='Brass', bevel=0, name='chest_lid')
    L.cyl(0.016, 0.5, at=(0, Y + 0.25, 0.5), axis='z', mat='Steel', segs=6, name='valve_rod')
    # right guide bar for the crosshead
    for y in (Y - 0.07, Y + 0.07):
        L.box((0.04, 0.03, 0.62), at=(0.47, y, 0.2), mat='Steel', bevel=0, name='guide')
    L.box((0.1, 0.24, 0.05), at=(0.47, Y, -0.13), mat='IronBlack', bevel=0, name='guide_end')
    L.box((0.1, 0.24, 0.05), at=(0.47, Y, 0.53), mat='IronBlack', bevel=0, name='guide_end')
    L.box((0.2, 0.05, 0.05), at=(0.37, Y, 0.53), mat='IronBlack', bevel=0, name='guide_arm')
    # flywheel bearing pedestal (right cheek)
    L.box((0.12, 0.5, 0.18), at=(0.4, 0.4, FW[2]), mat='IronBlack', bevel=0.01, segs=1, name='pedestal')
    L.cyl(0.07, 0.16, at=(0.4, FW[1], FW[2]), axis='x', mat='Brass', segs=12, name='bearing')
    # ------------------------------------------------------------------ copper boiler at the back
    BZ = -0.42
    L.cyl(0.25, 0.86, at=(0.0, 0.6, BZ), axis='y', mat='Copper', segs=22, name='boiler')
    L.sphere(0.25, at=(0.0, 1.03, BZ), mat='Copper', segs=16, rings=8, hemi=True, name='boiler_dome')
    for y in (0.3, 0.62, 0.94):
        L.torus(0.255, 0.016, at=(0.0, y, BZ), axis='y', mat='Brass', segs=16, ring=3, name='boiler_band')
    for y in (0.46, 0.78):
        for k in range(8):
            a = k / 8 * 2 * math.pi
            L.cyl(0.014, 0.02, at=(math.cos(a) * 0.255, y, BZ + math.sin(a) * 0.255), axis='x', rot=(0, -math.degrees(a), 0), mat='Brass', segs=5, name='rivet')
    # firebox door facing back, glowing coals behind a grate
    L.box((0.26, 0.2, 0.04), at=(0.0, 0.32, BZ - 0.25), mat='Emissive_Coals', bevel=0, name='coals')
    for k in range(4):
        L.box((0.02, 0.2, 0.03), at=(-0.09 + k * 0.06, 0.32, BZ - 0.27), mat='IronBlack', bevel=0, name='grate')
    L.box((0.32, 0.03, 0.04), at=(0.0, 0.44, BZ - 0.27), mat='IronBlack', bevel=0, name='grate')
    # chimney + whistle + safety valve
    L.cyl(0.05, 0.42, at=(-0.1, 1.42, BZ), axis='y', mat='IronBlack', segs=10, name='chimney')
    L.cyl(0.08, 0.06, at=(-0.1, 1.64, BZ), axis='y', mat='Brass', segs=12, r2=0.05, name='chimney_cap')
    L.cyl(0.02, 0.18, at=(0.1, 1.33, BZ), axis='y', mat='Brass', segs=8, name='whistle_pipe')
    L.lathe([(0.0, 0.0), (0.04, 0.0), (0.045, 0.1), (0.03, 0.14), (0.0, 0.16)], at=(0.1, 1.42, BZ), mat='Brass', segs=10, name='whistle')
    # gauge on the boiler (+X side)
    L.cyl(0.075, 0.04, at=(0.26, 0.82, BZ), axis='x', mat='Plaster', segs=16, name='gauge_face')
    L.torus(0.075, 0.016, at=(0.28, 0.82, BZ), axis='x', mat='Brass', segs=16, ring=4, name='gauge_ring')
    L.box((0.008, 0.07, 0.012), at=(0.285, 0.84, BZ), rot=(35, 0, 0), mat='Bloom', bevel=0, name='needle')
    # steam pipe boiler → steam chest, with a valve wheel
    K.pipe(L, [(0.0, 1.16, BZ + 0.1), (0.0, Y + 0.36, BZ + 0.1), (0.0, Y + 0.36, -0.06)], r=0.035, mat='Copper', flange_mat='Brass')
    L.torus(0.07, 0.012, at=(0.0, Y + 0.45, BZ + 0.1), axis='y', mat='Bloom', segs=12, ring=4, name='valve_wheel')
    # status lamp
    L.sphere(0.04, at=(-0.27, 1.27, 0.26), mat='Emissive_Window', segs=10, rings=6, name='lamp')
    L.cyl(0.05, 0.03, at=(-0.27, 1.23, 0.26), axis='y', mat='Brass', segs=10, name='lamp_cup')

    # ------------------------------------------------------------------ moving parts (children)
    fx, fy, fz = FW
    # flywheel: rim, outer brass band, 6 spokes, hub, crank pin (at +Z of the axle at rest)
    L.torus(FR, 0.04, at=(fx + 0.03, fy, fz), axis='x', mat='IronBlack', segs=28, ring=6, name='flywheel_rim')
    L.torus(FR + 0.035, 0.014, at=(fx + 0.03, fy, fz), axis='x', mat='Brass', segs=28, ring=4, name='flywheel_band')
    for k in range(6):
        a = k / 6 * 180
        L.box((0.03, FR * 2 - 0.05, 0.04), at=(fx + 0.03, fy, fz), rot=(a, 0, 0), mat='IronBlack', bevel=0, name='flywheel_spoke')
    L.cyl(0.07, 0.1, at=(fx + 0.04, fy, fz), axis='x', mat='Brass', segs=12, name='flywheel_hub')
    L.box((0.04, 0.06, CR + 0.06), at=(fx + 0.08, fy, fz + CR / 2), mat='IronBlack', bevel=0, name='flywheel_crank')
    L.cyl(0.025, 0.08, at=(fx + 0.11, fy, fz + CR), axis='x', mat='Steel', segs=8, name='flywheel_pin')
    # crosshead on the guide (rest position: z 0.05)
    L.box((0.08, 0.13, 0.12), at=(0.47, Y, 0.05), mat='Brass', bevel=0.01, segs=1, name='crosshead_block')
    L.cyl(0.025, 0.12, at=(0.47, Y, 0.05), axis='x', mat='Steel', segs=8, name='crosshead_pin')
    # connecting rod: from the crank pin (origin) along +Z, length 0.5
    L.box((0.035, 0.05, 0.5), at=(fx + 0.13, fy, fz + CR + 0.25), mat='Steel', bevel=0.006, segs=1, name='conrod_bar')
    for dz in (0.0, 0.5):
        L.cyl(0.04, 0.05, at=(fx + 0.13, fy, fz + CR + dz), axis='x', mat='Brass', segs=10, name='conrod_eye')

    # ------------------------------------------------------------------ level parts (children lv2..lv5)
    # lv2: horizontal pressure tank on the left + second gauge
    L.cyl(0.11, 0.5, at=(-0.46, 0.5, -0.05), axis='z', mat='Copper', segs=14, name='lv2_tank')
    for z in (-0.3, 0.2):
        L.sphere(0.11, at=(-0.46, 0.5, z), mat='Copper', segs=14, rings=7, name='lv2_tank_end')
    for z in (-0.15, 0.05):
        L.torus(0.112, 0.012, at=(-0.46, 0.5, z), axis='z', mat='Brass', segs=14, ring=3, name='lv2_band')
    L.cyl(0.05, 0.03, at=(-0.46, 0.66, -0.05), axis='y', mat='Plaster', segs=12, name='lv2_gauge')
    L.torus(0.05, 0.01, at=(-0.46, 0.675, -0.05), axis='y', mat='Brass', segs=12, ring=3, name='lv2_gauge_ring')
    with K.prefixed(L, 'lv2_'):
        K.pipe(L, [(-0.46, 0.61, 0.15), (-0.46, Y + 0.05, 0.15), (-0.2, Y + 0.05, 0.15)], r=0.022, mat='Copper', flange_mat='Brass')
    # lv3: brass straps across the cheeks + a counterweight block on the flywheel side
    for z in (-0.32, 0.32):
        L.box((0.7, 0.05, 0.04), at=(0, 0.72, z), mat='Brass', bevel=0, name='lv3_strap')
        L.box((0.7, 0.05, 0.04), at=(0, 1.12, z * 0.85), mat='Brass', bevel=0, name='lv3_strap')
    L.box((0.12, 0.16, 0.2), at=(0.6, 0.16, FW[2]), mat='IronBlack', bevel=0.015, segs=1, name='lv3_counterweight')
    # lv4: twin exhaust stacks + cooling fins on the cylinder
    for x in (-0.12, 0.12):
        L.cyl(0.035, 0.36, at=(x, Y + 0.52, 0.32), axis='y', mat='IronBlack', segs=10, name='lv4_stack')
        L.cyl(0.05, 0.04, at=(x, Y + 0.72, 0.32), axis='y', mat='Brass', segs=10, name='lv4_stack_cap')
    for z in (0.0, 0.06, 0.2, 0.26):
        L.torus(0.23, 0.012, at=(0, Y, z), axis='z', mat='Steel', segs=20, ring=3, name='lv4_fin')
    # lv5: gilded trim on the cheeks + a glowing rune plate on the boiler
    for x in (-0.33, 0.33):
        L.box((0.012, 0.05, 0.9), at=(x + (0.01 if x > 0 else -0.01), 0.17, 0), mat='Brass', bevel=0, name='lv5_trim')
    L.box((0.16, 0.16, 0.012), at=(0.0, 0.74, BZ + 0.255), mat='Emissive_Rune', bevel=0, name='lv5_rune')
    L.torus(0.1, 0.01, at=(0.0, 0.74, BZ + 0.262), axis='z', mat='Brass', segs=12, ring=3, name='lv5_rune_ring')

    K.finish_building(L, bake=True, bake_size=512, children={
        'flywheel_': ('flywheel', FW),
        'crosshead_': ('crosshead', (0.47, Y, 0.05)),
        'conrod_': ('conrod', (FW[0] + 0.13, FW[1], FW[2] + CR)),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
