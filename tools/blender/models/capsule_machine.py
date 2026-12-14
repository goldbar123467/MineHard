# capsule_machine — origin = floor centre, 1.2 × 2.2 × 1.0. A cosy brass-and-teal gachapon for the Hiring Hall: a
# panelled cabinet on a timber plinth, a big glass globe full of two-tone capsules, a brass cap with a star finial.
# THREE NAMED CHILD NODES (separate objects, no rest rotation; origins listed in glTF space):
#   crank — barrel-organ crank on the cabinet's right side near the front; origin ON ITS AXLE at (0.475, 0.74, 0.16),
#           axle along X → spin it about X (rotation.x)
#   globe — glass globe + capsules inside + brass cap/finial; origin at the globe's base centre (0, 1.14, 0)
#   chute — the brass dispenser flap at the bottom front; origin on its hinge (top edge) at (0, 0.43, 0.352);
#           rotation.x < 0 swings it open (outward, toward +Z). The capsule tray below it is part of the body.
import math
import random
import townkit as T

CW, CD = 0.43, 0.33      # cabinet half width / half depth
CY0, CY1 = 0.12, 1.06    # cabinet bottom / top
GY = 1.14                # globe base (collar top)
GR = 0.43                # globe radius
GC = GY + GR - 0.04      # globe centre
CRANK = (0.475, 0.74, 0.16)
HINGE = (0.0, 0.43, 0.352)
CAPS = ['CapRed', 'CapBlue', 'CapGold', 'CapMint', 'CapPurple']


def capsule(L, at, r, top_mat, rot, name):
    """Two-tone capsule (one sphere, top half coloured, bottom half cream)."""
    ob = L.sphere(r, at=at, rot=rot, mat=[top_mat, 'CapsuleBase'], segs=8, rings=6, name=name)
    me = ob.data
    for p in me.polygons:
        p.material_index = 0 if p.center.y > 0 else 1    # mesh data is in authoring space: +Y = capsule top
    return ob


def build(L):
    T.mats(L)
    rng = random.Random(21)
    # ---- plinth + feet
    L.box((1.04, 0.1, 0.84), at=(0, 0.07, 0), mat='TimberDark', bevel=0.025, segs=2, name='plinth')
    for x in (-0.44, 0.44):
        for z in (-0.33, 0.33):
            L.cyl(0.055, 0.05, at=(x, 0.025, z), r2=0.04, axis='y', mat='Brass', segs=8, name='foot')
    # ---- cabinet: teal body, cream front panel, brass trim
    L.box((2 * CW, CY1 - CY0, 2 * CD), at=(0, (CY0 + CY1) / 2, 0), mat='PaintTeal', bevel=0.03, segs=2, name='cabinet')
    L.box((2 * CW - 0.12, CY1 - CY0 - 0.14, 0.02), at=(0, (CY0 + CY1) / 2 + 0.01, CD + 0.005), mat='PaintCream',
          bevel=0.01, segs=1, name='front_panel')
    for y in (CY0 + 0.02, CY1 - 0.02):
        L.box((2 * CW + 0.03, 0.04, 2 * CD + 0.03), at=(0, y, 0), mat='Brass', bevel=0.012, segs=1, name='trim')
    for x in (-CW, CW):
        L.box((0.04, CY1 - CY0 - 0.04, 0.04), at=(x, (CY0 + CY1) / 2, CD), mat='Brass', bevel=0.01, segs=1, name='corner')
    for x in (-CW - 0.005, CW + 0.005):    # side panels
        L.box((0.012, 0.6, 0.46), at=(x, 0.6, 0), mat='PaintCream', bevel=0.004, segs=1, name='side_panel')
    # top deck (timber) + brass collar holding the globe
    L.box((2 * CW + 0.06, 0.05, 2 * CD + 0.06), at=(0, CY1 + 0.025, 0), mat='Timber', bevel=0.015, segs=1, name='deck')
    L.lathe([(0.0, CY1 + 0.05), (0.3, CY1 + 0.05), (0.31, CY1 + 0.07), (0.27, GY - 0.02), (0.29, GY), (0.0, GY)],
            mat='Brass', segs=24, name='collar')
    # ---- front: star emblem, three little lamps, coin slot, chute hood + opening + tray
    star = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        rr = 0.075 if k % 2 == 0 else 0.032
        star.append((math.cos(a) * rr, math.sin(a) * rr))
    L.prism(star, 0.02, at=(0, 0.88, CD + 0.02), mat='Brass', name='star')
    for k, x in enumerate((-0.25, 0.25)):
        L.cyl(0.03, 0.025, at=(x, 0.88, CD + 0.02), axis='z', mat='Brass', segs=10, name='bulb_rim')
        L.sphere(0.022, at=(x, 0.88, CD + 0.03), mat='Emissive_Lamp', segs=8, rings=4, name='bulb')
    L.box((0.16, 0.12, 0.02), at=(0.24, 0.66, CD + 0.02), mat='Brass', bevel=0.008, segs=1, name='coin_plate')
    L.box((0.016, 0.07, 0.01), at=(0.24, 0.66, CD + 0.032), mat='PaintBlack', bevel=0, name='coin_slot')
    L.box((0.12, 0.08, 0.02), at=(-0.24, 0.66, CD + 0.02), mat='Brass', bevel=0.008, segs=1, name='price_plate')
    # dispenser: dark opening, brass hood above it, tray below
    L.box((0.26, 0.2, 0.03), at=(0, 0.33, CD + 0.006), mat='PaintBlack', bevel=0.006, segs=1, name='opening')
    L.torus(0.15, 0.02, at=(0, 0.33, CD + 0.02), axis='z', mat='Brass', segs=10, ring=5, arc=180, name='hood')
    L.box((0.34, 0.03, 0.16), at=(0, 0.215, CD + 0.07), mat='Brass', bevel=0.01, segs=1, name='tray')
    L.box((0.34, 0.06, 0.02), at=(0, 0.245, CD + 0.145), mat='Brass', bevel=0.008, segs=1, name='tray_lip')
    for x in (-0.16, 0.16):
        L.box((0.02, 0.06, 0.16), at=(x, 0.245, CD + 0.07), mat='Brass', bevel=0.006, segs=1, name='tray_side')
    # gearbox boss on the right side for the crank
    L.cyl(0.11, 0.04, at=(CW + 0.02, CRANK[1], CRANK[2]), axis='x', mat='Brass', segs=16, name='boss')
    L.cyl(0.075, 0.03, at=(CW + 0.05, CRANK[1], CRANK[2]), axis='x', mat='IronBlack', segs=12, name='boss_cap')
    # ---- crank (child): hub rosette, arm, wooden knob — spins about X
    cx, cy, cz = CRANK
    L.cyl(0.06, 0.04, at=(cx, cy, cz), axis='x', mat='Brass', segs=12, name='crankpart_hub')
    for k in range(6):
        a = k / 6 * 2 * math.pi
        L.cyl(0.014, 0.02, at=(cx + 0.025, cy + math.cos(a) * 0.045, cz + math.sin(a) * 0.045), axis='x', mat='IronBlack',
              segs=6, name='crankpart_stud')
    L.box((0.035, 0.24, 0.05), at=(cx + 0.02, cy + 0.11, cz), mat='IronBlack', bevel=0.012, segs=1, name='crankpart_arm')
    L.cyl(0.02, 0.07, at=(cx + 0.055, cy + 0.21, cz), axis='x', mat='Brass', segs=8, name='crankpart_pin')
    L.lathe([(0.0, 0.0), (0.03, 0.0), (0.04, 0.03), (0.036, 0.08), (0.025, 0.1), (0.0, 0.1)],
            at=(cx + 0.075, cy + 0.21, cz), axis='x', mat='PaintRed', segs=10, name='crankpart_knob')
    # ---- chute flap (child): hangs from its hinge at the top of the opening
    hx, hy, hz = HINGE
    L.box((0.24, 0.17, 0.02), at=(hx, hy - 0.09, hz + 0.004), rot=(-6, 0, 0), mat='Brass', bevel=0.008, segs=1,
          name='chutepart_flap')
    L.cyl(0.012, 0.24, at=(hx, hy, hz), axis='x', mat='IronBlack', segs=8, name='chutepart_hinge')
    L.box((0.08, 0.02, 0.03), at=(hx, hy - 0.15, hz + 0.03), mat='IronBlack', bevel=0.006, segs=1, name='chutepart_pull')
    # ---- globe (child): glass, capsules, cap + finial
    L.sphere(GR, at=(0, GC, 0), mat='GlassClear', segs=22, rings=12, name='globepart_glass')
    placed = []
    tries = 0
    while len(placed) < 22 and tries < 4000:
        tries += 1
        r = rng.uniform(0.072, 0.082)
        x, z = rng.uniform(-GR, GR), rng.uniform(-GR, GR)
        y = rng.uniform(GC - GR + r, GC + 0.12)
        if math.dist((x, y, z), (0, GC, 0)) > GR - r - 0.02:
            continue
        if any(math.dist((x, y, z), p) < r + pr - 0.004 for p, pr in placed):
            continue
        placed.append(((x, y, z), r))
    # settle: sort by height so the pile looks gravity-fed (lowest first)
    for k, ((x, y, z), r) in enumerate(sorted(placed, key=lambda q: q[0][1])):
        capsule(L, (x, y, z), r, CAPS[k % len(CAPS)], (rng.uniform(-40, 40), rng.uniform(0, 360), rng.uniform(-40, 40)),
                'globepart_cap')
    L.lathe([(0.0, GC + GR - 0.06), (0.2, GC + GR - 0.06), (0.19, GC + GR - 0.01), (0.15, GC + GR + 0.05),
             (0.07, GC + GR + 0.08), (0.0, GC + GR + 0.08)], mat='Brass', segs=20, name='globepart_lid')
    L.cyl(0.045, 0.05, at=(0, GC + GR + 0.1, 0), axis='y', mat='TimberDark', segs=10, name='globepart_knob')
    star3 = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        rr = 0.07 if k % 2 == 0 else 0.03
        star3.append((math.cos(a) * rr, math.sin(a) * rr))
    L.prism(star3, 0.03, at=(0, 2.13 - 0.0, 0), mat='CapGold', name='globepart_star')
    T.keep_children(L, [('crankpart', 'crank', CRANK), ('globepart', 'globe', (0.0, GY, 0.0)),
                        ('chutepart', 'chute', HINGE)])
