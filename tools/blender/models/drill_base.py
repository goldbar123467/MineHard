# drill_base — Core Drill v2: a cozy little tracked borer. Origin = floor centre, ~1.2 × 1.6 × 1.3, front (+Z)
# faces the rock; the drill bit (drill_bit, separate GLB) spins on a procedural shaft that leaves the gearbox nose
# at (0, 0.95, 0.61).
#   Body: two rubber tracks (lugged bands round road wheels + idlers) under steel fenders, a cornflower-blue engine
#   "loaf" with a cream band, louvres and a rear cooling fan, a cast pedestal carrying the gearbox drum (flanges,
#   brass bolts, bearing + nose), headlamps, a hose, an exhaust stack, a jerry can and a status lamp.
#   Moving children (the game drives them all from ONE spin value, see machineModels.js buildDrill):
#     `gear`      big brass gear on the left (axle along X through (-0.31, 0.95, 0.32), 16 teeth)
#     `pinion`    small steel gear meshing with it (8 teeth, ratio 2, centre (-0.31, 0.71, 0.14))
#     `fan`       rear cooling fan, spins about Z through (0, 0.62, -0.62)
#     `governor`  flyball governor spindle on the gearbox (spins about Y through (0, ·, 0.32))
#     `gova`/`govb` its two arms + balls, origin at the hinge (0, 1.47, 0.32); they swing out with speed
#     `needle`    tachometer needle on the right of the gearbox (turns about X, points +Y at rest)
#     `flap`      exhaust rain cap, hinged at its back edge; pops open on every exhaust puff
#   Level parts: `lv2` spare-bit rack + toolbox · `lv3` coolant tank + copper line to a nozzle at the bit ·
#   `lv4` twin stacks + turbo snail + lamp guards · `lv5` gilded trim + caged rune crystal + rune plate.
import math
import buildkit as K
from mathutils import Vector as V

Y = 0.95                       # tool axis height
GEAR = (-0.31, Y, 0.32)        # big gear centre
PIN = (-0.31, Y - 0.24, 0.14)  # pinion centre (0.3 from the gear, pitch radii 0.2 + 0.1)
FAN = (0.0, 0.62, -0.62)
GOV = (0.0, 1.47, 0.32)        # governor hinge
NEEDLE = (0.307, Y + 0.02, 0.32)
STACK = (0.24, -0.42)          # exhaust stack x, z
FLAP = (STACK[0], 1.556, STACK[1] - 0.055)

MATS_EXTRA = {
    'PaintDrill':    ('#3d6f9e', 0.0, 0.5, None, 0),
    'PaintCream':    ('#e8d5aa', 0.0, 0.6, None, 0),
    'PaintCoolant':  ('#3f9089', 0.0, 0.5, None, 0),
    'PaintMustard':  ('#c9962e', 0.0, 0.55, None, 0),
    'Steel':         ('#8d949b', 0.6, 0.35, None, 0),
    'SteelDark':     ('#5a6068', 0.55, 0.45, None, 0),
    'Rubber':        ('#2b2725', 0.0, 0.92, None, 0),
    'Emissive_Rune': ('#7ff0e0', 0.0, 0.3, '#3fe0d0', 1.6),
}


def gear(L, c, R, n, depth, toward, mat, name):
    """Spur gear in the zy plane (axle along X) centred at c. Tooth 0 points along angle `toward`, measured from
    +Y toward +Z — the same sense as three.js rotation.x, so the game can mesh gears exactly."""
    add, ded = 0.022, 0.02
    pts = []
    for k in range(n):
        b = toward + k * 2 * math.pi / n
        tip, root = math.pi / n * 0.42, math.pi / n * 0.64
        for (a, r) in ((b - root, R - ded), (b - tip, R + add), (b + tip, R + add), (b + root, R - ded)):
            pts.append((math.sin(a) * r, math.cos(a) * r))       # (z, y)
    pts.reverse()
    L.prism(pts, depth, at=c, plane='zy', mat=mat, bevel=0, smooth=False, name=name)


def track(L, cx, w=0.2, zr=0.42, yc=0.16, R=0.115, t=0.03, nseg=8):
    """Rubber track: a closed stadium band (zy plane) of thickness t and width w, with lugs every ~0.1 m."""
    pts = []
    for (cz, a0, a1) in ((zr, -90, 90), (-zr, 90, 270)):
        for k in range(nseg + 1):
            pts.append((cz, math.radians(a0 + (a1 - a0) * k / nseg)))
    verts, faces = [], []
    x0, x1 = cx - w / 2, cx + w / 2
    for (cz, a) in pts:
        nz, ny = math.cos(a), math.sin(a)
        for rr in (R + t / 2, R - t / 2):
            verts += [(x0, yc + ny * rr, cz + nz * rr), (x1, yc + ny * rr, cz + nz * rr)]
    N = len(pts)
    for i in range(N):
        j = (i + 1) % N
        o0, o1, i0, i1 = 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3
        p0, p1, q0, q1 = 4 * j, 4 * j + 1, 4 * j + 2, 4 * j + 3
        faces += [(o0, o1, p1, p0), (i0, q0, q1, i1), (o0, p0, q0, i0), (o1, i1, q1, p1)]
    L.raw(verts, faces, mat='Rubber', smooth=True, name='track')
    # lugs: walk the mid-line
    mid = [(V((0, yc + math.sin(a) * R, cz + math.cos(a) * R)), V((0, math.sin(a), math.cos(a)))) for (cz, a) in pts]
    segs = [(mid[i], mid[(i + 1) % N]) for i in range(N)]
    total = sum((b[0] - a[0]).length for a, b in segs)
    n_lugs = int(total / 0.115)
    sp = total / n_lugs
    s_next, acc = sp * 0.5, 0.0
    for (pa, na), (pb, nb) in segs:
        ln = (pb - pa).length
        while s_next <= acc + ln and ln > 1e-6:
            f = (s_next - acc) / ln
            p = pa.lerp(pb, f)
            nrm = na.lerp(nb, f).normalized()
            tan = (pb - pa).normalized()
            c = p + nrm * (t / 2 + 0.011)
            K.obox(L, (cx, c.y, c.z), (w / 2 * 0.94, 0, 0), nrm * 0.011, tan * 0.022, 'Rubber', name='lug')
            s_next += sp
        acc += ln


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # ------------------------------------------------------------------ undercarriage: tracks, wheels, frame
    for sx in (-1, 1):
        cx = sx * 0.45
        track(L, cx)
        for z in (-0.27, 0.0, 0.27):
            L.cyl(0.07, 0.15, at=(cx, 0.13, z), axis='x', mat='IronBlack', segs=12, name='road_wheel')
            L.cyl(0.028, 0.17, at=(cx, 0.13, z), axis='x', mat='Brass', segs=6, name='wheel_hub')
        for z in (-0.42, 0.42):
            L.cyl(0.088, 0.15, at=(cx, 0.16, z), axis='x', mat='IronBlack', segs=14, name='idler')
            L.cyl(0.038, 0.17, at=(cx, 0.16, z), axis='x', mat='Brass', segs=6, name='idler_hub')
        L.box((0.05, 0.06, 0.86), at=(cx, 0.19, 0), mat='SteelDark', bevel=0, name='track_frame')
    L.box((0.6, 0.14, 0.96), at=(0, 0.21, 0), mat='IronBlack', bevel=0.012, segs=1, name='frame')
    # fender deck + rivets
    L.box((1.16, 0.04, 1.14), at=(0, 0.32, 0), mat='SteelDark', bevel=0.012, segs=1, name='deck')
    for sx in (-1, 1):
        for k in range(4):
            L.sphere(0.014, at=(sx * 0.555, 0.342, -0.48 + k * 0.32), mat='Brass', segs=5, rings=3, name='rivet')
    # front bumper with hazard chevrons
    L.box((0.6, 0.12, 0.07), at=(0, 0.25, 0.53), mat='IronBlack', bevel=0.01, segs=1, name='bumper')
    # hazard stripes: slanted parallelograms cut exactly to the bumper face (every other one is the bumper itself)
    y0, y1, sl, w = 0.2, 0.3, 0.05, 0.06
    x = -0.28
    while x + w + sl <= 0.285:
        L.prism([(x, y0), (x + w, y0), (x + w + sl, y1), (x + sl, y1)], 0.012, at=(0, 0, 0.568), plane='xy',
                mat='PaintMustard', bevel=0, smooth=False, name='hazard')
        x += 2 * w
    # ------------------------------------------------------------------ engine loaf (hood) at the back
    prof = [(-0.37, 0.34), (0.37, 0.34), (0.37, 0.78)]
    for k in range(1, 12):
        a = math.pi * k / 12
        prof.append((0.37 * math.cos(a), 0.78 + 0.2 * math.sin(a)))
    prof.append((-0.37, 0.78))
    L.prism(prof, 0.56, at=(0, 0, -0.28), plane='xy', mat='PaintDrill', bevel=0.02, segs=1, name='hood')
    L.box((0.765, 0.05, 0.575), at=(0, 0.43, -0.28), mat='PaintCream', bevel=0.006, segs=1, name='hood_band')
    for sx in (-1, 1):   # louvres
        L.box((0.012, 0.2, 0.28), at=(sx * 0.372, 0.63, -0.3), mat='Soot', bevel=0, name='louvre_back')
        for k in range(4):
            L.box((0.03, 0.022, 0.3), at=(sx * 0.38, 0.55 + k * 0.05, -0.3), rot=(0, 0, sx * -20),
                  mat='Steel', bevel=0, name='louvre')
    # hood seam + filler cap + lifting eyes
    L.box((0.02, 0.02, 0.58), at=(0, 0.985, -0.28), mat='SteelDark', bevel=0, name='seam')
    L.cyl(0.045, 0.04, at=(0.14, 0.975, -0.5), axis='y', mat='Brass', segs=12, name='filler')
    for z in (-0.5, -0.06):
        L.torus(0.035, 0.01, at=(0, 1.02, z), axis='z', mat='IronBlack', segs=8, ring=3, name='eye')
    # rear: radiator plate, fan shroud + backing, grille (fan blades are the `fan` child)
    fx, fy, fz = FAN
    L.box((0.62, 0.5, 0.03), at=(0, 0.6, -0.57), mat='IronBlack', bevel=0.008, segs=1, name='rad_plate')
    L.cyl(0.2, 0.02, at=(fx, fy, -0.59), axis='z', mat='Soot', segs=20, name='rad_back')
    L.torus(0.205, 0.022, at=(fx, fy, -0.6), axis='z', mat='Brass', segs=20, ring=4, name='shroud')
    for dy in (-0.1, 0.0, 0.1):
        w = 2 * math.sqrt(max(0.0, 0.2 ** 2 - dy ** 2))
        L.box((w, 0.012, 0.012), at=(fx, fy + dy, -0.645), mat='SteelDark', bevel=0, name='grille')
    L.box((0.012, 0.4, 0.012), at=(fx, fy, -0.645), mat='SteelDark', bevel=0, name='grille')
    for (x, y) in ((-0.27, 0.4), (0.27, 0.4), (-0.27, 0.8), (0.27, 0.8)):
        L.sphere(0.016, at=(x, y, -0.59), mat='Brass', segs=6, rings=3, name='rivet')
    # exhaust stack (rain cap = `flap` child)
    sx_, sz_ = STACK
    L.cyl(0.045, 0.66, at=(sx_, 1.22, sz_), axis='y', mat='IronBlack', segs=12, r2=0.05, name='stack')
    L.cyl(0.058, 0.05, at=(sx_, 1.16, sz_), axis='y', mat='Brass', segs=12, name='stack_band')
    L.cyl(0.056, 0.03, at=(sx_, 1.535, sz_), axis='y', mat='Brass', segs=12, name='stack_lip')
    L.box((0.03, 0.03, 0.03), at=(sx_, 1.545, sz_ - 0.058), mat='IronBlack', bevel=0, name='hinge_block')
    # status lamp on the hood
    L.cyl(0.04, 0.03, at=(-0.22, 0.94, -0.12), axis='y', mat='Brass', segs=10, name='lamp_cup')
    L.sphere(0.035, at=(-0.22, 0.975, -0.12), mat='Emissive_Window', segs=10, rings=6, name='lamp')
    L.torus(0.037, 0.006, at=(-0.22, 0.975, -0.12), axis='x', mat='Brass', segs=10, ring=3, name='lamp_cage')
    L.torus(0.037, 0.006, at=(-0.22, 0.975, -0.12), axis='z', mat='Brass', segs=10, ring=3, name='lamp_cage')
    # jerry can on the left fender
    L.box((0.13, 0.24, 0.2), at=(-0.47, 0.46, -0.38), mat='Bloom', bevel=0.015, segs=1, name='jerry')
    L.box((0.135, 0.02, 0.205), at=(-0.47, 0.46, -0.38), mat='IronBlack', bevel=0, name='jerry_rib')
    L.cyl(0.022, 0.03, at=(-0.47, 0.59, -0.33), axis='y', mat='Brass', segs=8, name='jerry_cap')
    L.box((0.02, 0.03, 0.1), at=(-0.47, 0.6, -0.42), mat='IronBlack', bevel=0, name='jerry_handle')
    # ------------------------------------------------------------------ pedestal + gearbox drum + nose
    ped = [(-0.28, 0.34), (0.28, 0.34), (0.2, 0.74), (-0.2, 0.74)]
    L.prism(ped, 0.36, at=(0, 0, 0.3), plane='xy', mat='PaintDrill', bevel=0.015, segs=1, name='pedestal')
    L.box((0.42, 0.04, 0.38), at=(0, 0.72, 0.3), mat='PaintCream', bevel=0.005, segs=1, name='pedestal_band')
    L.cyl(0.08, 0.16, at=(0, 0.62, 0.06), axis='z', mat='IronBlack', segs=12, name='drive_tube')
    L.cyl(0.1, 0.03, at=(0, 0.62, 0.0), axis='z', mat='Brass', segs=12, name='drive_flange')
    L.cyl(0.24, 0.3, at=(0, Y, 0.32), axis='z', mat='PaintDrill', segs=24, name='drum')
    for z in (0.17, 0.47):
        L.torus(0.247, 0.026, at=(0, Y, z), axis='z', mat='IronBlack', segs=24, ring=4, name='drum_flange')
        for k in range(8):
            a = (k + 0.5) / 8 * 2 * math.pi
            L.cyl(0.015, 0.064, at=(math.cos(a) * 0.247, Y + math.sin(a) * 0.247, z), axis='z', mat='Brass', segs=5,
                  name='bolt')
    L.torus(0.17, 0.008, at=(0, Y, 0.472), axis='z', mat='PaintCream', segs=20, ring=3, name='drum_ring')
    L.cyl(0.12, 0.08, at=(0, Y, 0.53), axis='z', mat='Brass', segs=18, name='bearing')
    L.cyl(0.095, 0.06, at=(0, Y, 0.6), axis='z', mat='IronBlack', segs=16, r2=0.075, name='nose')
    # axle stubs + bearing block for the gear train (left side)
    gx, gy, gz = GEAR
    px, py, pz = PIN
    L.cyl(0.03, 0.1, at=(-0.27, gy, gz), axis='x', mat='Steel', segs=8, name='axle')
    L.box((0.1, 0.12, 0.12), at=(-0.235, py, pz + 0.02), mat='IronBlack', bevel=0.01, segs=1, name='bearing_block')
    L.cyl(0.025, 0.08, at=(-0.29, py, pz), axis='x', mat='Steel', segs=8, name='axle')
    # brass maker's plate between the headlamps
    L.box((0.17, 0.08, 0.012), at=(0, 0.46, 0.486), mat='Brass', bevel=0, name='plate')
    L.box((0.13, 0.04, 0.006), at=(0, 0.46, 0.493), mat='Soot', bevel=0, name='plate_inset')
    for (x, y) in ((-0.075, 0.43), (0.075, 0.43), (-0.075, 0.49), (0.075, 0.49)):
        L.sphere(0.007, at=(x, y, 0.493), mat='Brass', segs=5, rings=3, name='rivet')
    # headlamps on the pedestal front
    for sx in (-1, 1):
        L.cyl(0.05, 0.06, at=(sx * 0.15, 0.6, 0.5), axis='z', mat='Brass', segs=12, name='headlamp')
        L.cyl(0.04, 0.01, at=(sx * 0.15, 0.6, 0.53), axis='z', mat='Emissive_Window', segs=12, name='headlamp_lens')
        L.box((0.11, 0.015, 0.05), at=(sx * 0.15, 0.655, 0.52), rot=(-15, 0, 0), mat='IronBlack', bevel=0, name='visor')
    # tachometer on the right of the drum (needle = child)
    nx, ny, nz = NEEDLE
    L.box((0.05, 0.08, 0.08), at=(0.26, ny, nz), mat='IronBlack', bevel=0, name='gauge_mount')
    L.cyl(0.072, 0.025, at=(0.29, ny, nz), axis='x', mat='Brass', segs=18, name='gauge_body')
    L.cyl(0.062, 0.004, at=(0.303, ny, nz), axis='x', mat='Plaster', segs=18, name='gauge_face')
    for k in range(7):
        a = math.radians(-120 + 40 * k)
        d = V((0, math.cos(a), math.sin(a)))
        t = V((0, -math.sin(a), math.cos(a)))
        c = V((0.305, ny, nz)) + d * 0.048
        K.obox(L, c, (0.002, 0, 0), d * 0.009, t * 0.003, 'Bloom' if k <= 1 else 'IronBlack', name='tick')   # red zone at the back = clockwise as seen from +X
    # hose from the hood to the drum
    L.tube([(0.2, 0.9, -0.02), (0.24, 1.0, 0.05), (0.2, 1.1, 0.16), (0.15, 1.14, 0.22)], 0.028, mat='Rubber',
           segs=8, name='hose')
    L.cyl(0.036, 0.03, at=(0.2, 0.9, -0.02), axis='z', mat='Brass', segs=8, name='hose_clamp')
    # governor base on the drum
    L.cyl(0.055, 0.06, at=(0, 1.215, GOV[2]), axis='y', mat='IronBlack', segs=12, name='gov_base')

    # ------------------------------------------------------------------ moving children
    gear(L, GEAR, 0.2, 16, 0.04, math.atan2(pz - gz, py - gy), 'Brass', 'gear_body')
    L.cyl(0.05, 0.06, at=(gx - 0.01, gy, gz), axis='x', mat='IronBlack', segs=12, name='gear_hub')
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        L.cyl(0.035, 0.046, at=(gx, gy + math.cos(a) * 0.115, gz + math.sin(a) * 0.115), axis='x', mat='Soot',
              segs=8, name='gear_hole')
    to_big = math.atan2(gz - pz, gy - py)
    gear(L, PIN, 0.1, 8, 0.045, to_big + math.pi / 8, 'Steel', 'pinion_body')
    L.cyl(0.035, 0.055, at=(px - 0.01, py, pz), axis='x', mat='Brass', segs=10, name='pinion_hub')
    # fan: 5 pitched blades + hub
    for k in range(5):
        a = k / 5 * 2 * math.pi
        rad = V((math.cos(a), math.sin(a), 0))
        tan = V((-math.sin(a), math.cos(a), 0))
        p = math.radians(28)
        K.obox(L, V(FAN) + rad * 0.1, rad * 0.075, tan * (0.04 * math.cos(p)) + V((0, 0, 0.04 * math.sin(p))),
               (tan * -math.sin(p) + V((0, 0, math.cos(p)))) * 0.005, 'Steel', name='fan_blade')
    L.cyl(0.04, 0.05, at=(fx, fy, fz), axis='z', mat='Brass', segs=12, name='fan_hub')
    # governor: spindle + sleeve + top cap + vane (spins about Y); arms + balls hinge at GOV
    gx_, gy_, gz_ = GOV
    L.cyl(0.013, 0.3, at=(gx_, 1.36, gz_), axis='y', mat='Steel', segs=8, name='governor_spindle')
    L.cyl(0.026, 0.04, at=(gx_, 1.29, gz_), axis='y', mat='Brass', segs=10, name='governor_sleeve')
    L.sphere(0.026, at=(gx_, 1.5, gz_), mat='Brass', segs=10, rings=5, name='governor_cap')
    L.box((0.07, 0.012, 0.012), at=(gx_, 1.527, gz_), mat='Bloom', bevel=0, name='governor_vane')
    for (pre, sx) in (('gova_', 1), ('govb_', -1)):
        ball = V((gx_ + sx * 0.16 * math.sin(math.radians(30)), gy_ - 0.16 * math.cos(math.radians(30)), gz_))
        K.beam(L, GOV, ball, 0.014, mat='Steel', name=pre + 'arm')
        L.sphere(0.036, at=tuple(ball), mat='Brass', segs=10, rings=5, name=pre + 'ball')
    # tachometer needle (points +Y at rest; the game turns it about X)
    K.obox(L, (nx, ny + 0.022, nz), (0.002, 0, 0), (0, 0.026, 0), (0, 0, 0.0035), 'Bloom', name='needle_bar')
    L.cyl(0.009, 0.008, at=(nx, ny, nz), axis='x', mat='Brass', segs=8, name='needle_hub')
    # exhaust rain cap, hinge at its back edge
    L.cyl(0.058, 0.012, at=(sx_, 1.562, sz_), axis='y', mat='IronBlack', segs=14, name='flap_disc')
    L.cyl(0.008, 0.05, at=(sx_, FLAP[1], FLAP[2]), axis='x', mat='Brass', segs=6, name='flap_pin')

    # ------------------------------------------------------------------ level parts
    # lv2: spare-bit rack on the right fender + toolbox on the left front fender
    for z in (-0.12, 0.22):
        L.box((0.12, 0.08, 0.03), at=(0.47, 0.38, z), mat='IronBlack', bevel=0, name='lv2_bracket')
    L.lathe([(0.07, -0.2), (0.07, -0.12), (0.05, 0.05), (0.0, 0.2)], at=(0.47, 0.43, 0.05), axis='z', mat='Steel',
            segs=12, name='lv2_spare')
    def spare_r(z):   # lathe radius at local height z (profile above), + the flute's own radius
        return (0.07 - 0.02 * (z + 0.12) / 0.17 if z < 0.05 else 0.05 * (0.2 - z) / 0.15) + 0.006
    hel = []
    for i in range(19):
        v = i / 18
        zl = -0.1 + 0.27 * v
        hel.append((0.47 + math.cos(v * 12.5) * spare_r(zl), 0.43 + math.sin(v * 12.5) * spare_r(zl), 0.05 + zl))
    L.tube(hel, 0.012, mat='SteelDark', segs=5, name='lv2_spare_flute')
    L.box((0.14, 0.12, 0.24), at=(-0.46, 0.41, 0.33), mat='PaintMustard', bevel=0.012, segs=1, name='lv2_toolbox')
    L.box((0.145, 0.02, 0.245), at=(-0.46, 0.45, 0.33), mat='IronBlack', bevel=0, name='lv2_toolbox_lid')
    L.box((0.02, 0.03, 0.1), at=(-0.46, 0.485, 0.33), mat='Brass', bevel=0, name='lv2_toolbox_handle')
    # lv3: coolant tank across the hood + copper line to a nozzle beside the bit
    L.cyl(0.08, 0.4, at=(0, 1.07, -0.36), axis='x', mat='PaintCoolant', segs=12, name='lv3_tank')
    for sx in (-1, 1):
        L.sphere(0.08, at=(sx * 0.2, 1.07, -0.36), mat='PaintCoolant', segs=12, rings=6, name='lv3_tank_end')
        L.torus(0.082, 0.01, at=(sx * 0.12, 1.07, -0.36), axis='x', mat='Brass', segs=12, ring=3, name='lv3_strap')
        L.box((0.04, 0.08, 0.12), at=(sx * 0.12, 0.99, -0.36), mat='IronBlack', bevel=0, name='lv3_cradle')
    L.cyl(0.03, 0.04, at=(0, 1.16, -0.36), axis='y', mat='Brass', segs=10, name='lv3_cap')
    L.tube([(0.26, 1.07, -0.36), (0.3, 1.1, -0.2), (0.24, 1.2, 0.05), (0.19, 1.22, 0.3), (0.17, 1.2, 0.47),
            (0.12, 1.1, 0.58), (0.105, 1.05, 0.62)], 0.016, mat='Copper', segs=6, name='lv3_line')
    L.cyl(0.024, 0.06, at=(0.105, 1.05, 0.64), axis='z', mat='Brass', segs=8, r2=0.012, name='lv3_nozzle')
    # lv4: second stack (left) + turbo snail on the right of the hood + lamp guards
    L.cyl(0.045, 0.66, at=(-sx_, 1.22, sz_), axis='y', mat='IronBlack', segs=12, r2=0.05, name='lv4_stack')
    L.cyl(0.058, 0.05, at=(-sx_, 1.16, sz_), axis='y', mat='Brass', segs=12, name='lv4_stack_band')
    L.cyl(0.062, 0.05, at=(-sx_, 1.565, sz_), axis='y', mat='Brass', segs=12, r2=0.045, name='lv4_stack_cap')
    L.torus(0.07, 0.045, at=(0.47, 0.5, -0.42), axis='x', mat='Steel', segs=14, ring=6, name='lv4_turbo')
    L.cyl(0.045, 0.1, at=(0.42, 0.5, -0.42), axis='x', mat='SteelDark', segs=12, name='lv4_turbo_hub')
    L.cyl(0.03, 0.02, at=(0.5, 0.5, -0.42), axis='x', mat='Brass', segs=10, name='lv4_turbo_nut')
    L.tube([(0.47, 0.6, -0.42), (0.47, 0.84, -0.42), (0.4, 0.95, -0.42), (0.28, 1.02, -0.42)], 0.028, mat='Copper',
           segs=8, name='lv4_turbo_pipe')
    for sx in (-1, 1):
        for dy in (-0.03, 0.03):
            L.box((0.1, 0.01, 0.01), at=(sx * 0.15, 0.6 + dy, 0.545), mat='Steel', bevel=0, name='lv4_guard')
    # lv5: gilded hood trim, caged rune crystal, rune plate above the fan
    for sx in (-1, 1):
        L.box((0.012, 0.03, 0.58), at=(sx * 0.378, 0.36, -0.28), mat='Brass', bevel=0, name='lv5_trim')
        L.box((0.012, 0.44, 0.03), at=(sx * 0.378, 0.56, 0.0), mat='Brass', bevel=0, name='lv5_trim')
    CX, CZ = 0.12, -0.16
    L.ico(0.06, at=(CX, 1.07, CZ), scale=(0.7, 1.5, 0.7), mat='Emissive_Rune', sub=0, jitter=0.08, seed=3,
          name='lv5_crystal')
    L.cyl(0.06, 0.03, at=(CX, 0.98, CZ), axis='y', mat='Brass', segs=10, name='lv5_cage_base')
    L.torus(0.06, 0.008, at=(CX, 1.17, CZ), axis='y', mat='Brass', segs=10, ring=3, name='lv5_cage_ring')
    for k in range(4):
        a = k / 4 * 2 * math.pi + 0.4
        L.cyl(0.006, 0.18, at=(CX + math.cos(a) * 0.06, 1.08, CZ + math.sin(a) * 0.06), axis='y', mat='Brass',
              segs=4, name='lv5_cage_bar')
    L.box((0.18, 0.09, 0.008), at=(0, 0.9, -0.564), mat='Brass', bevel=0, name='lv5_rune_frame')
    L.box((0.16, 0.07, 0.008), at=(0, 0.9, -0.57), mat='Emissive_Rune', bevel=0, name='lv5_rune')

    K.finish_building(L, bake=True, bake_size=512, children={
        'gear_': ('gear', GEAR),
        'pinion_': ('pinion', PIN),
        'fan_': ('fan', FAN),
        'governor_': ('governor', (GOV[0], 1.36, GOV[2])),
        'gova_': ('gova', GOV), 'govb_': ('govb', GOV),
        'needle_': ('needle', NEEDLE),
        'flap_': ('flap', FLAP),
        'lv2_': ('lv2', (0, 0, 0)), 'lv3_': ('lv3', (0, 0, 0)), 'lv4_': ('lv4', (0, 0, 0)), 'lv5_': ('lv5', (0, 0, 0)),
    })
