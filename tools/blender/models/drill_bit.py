# drill_bit — Core Drill bit v2. Origin = back of the bit (where it meets the shaft); +Z toward the rock, length 0.9,
# radius 0.28. Spins about its own Z axis, so everything is built round that axis.
#   hex chuck (iron) with three steel jaws and a brass collar · a twist-drill body whose two flutes spiral as dark
#   grooves between bright lands with brass margins, so the spin reads like a barber pole · carbide tip + inserts in
#   Emissive_Heat (kept out of the bake; the game drives its glow with the bit's heat).
import math
import bmesh
import buildkit as K

BAKE = {'size': 512}   # baked lighting (bakekit) — drawn unlit in game; Emissive_Heat stays a live material

MATS_EXTRA = {
    'Steel':        ('#b9c0c6', 0.6, 0.3, None, 0),
    'SteelDark':    ('#3f454c', 0.55, 0.45, None, 0),
    'Emissive_Heat': ('#4a423c', 0.5, 0.4, '#ff5a1a', 1.0),
}
Z0, Z1 = 0.15, 0.78         # fluted body between these heights
TURNS = 1.6                  # twist of the flutes over the body


def envelope(v):
    """Body radius at 0..1 along its length: full 0.25 at the shoulder, easing to 0.07 at the tip."""
    return 0.07 + 0.18 * (1 - v) ** 0.85


def section(t):
    """Cross-section radius factor and material for t = position across one land+flute (0..1, two per turn).
    Land (t < 0.42) with a brass margin at its leading edge, then a deep rounded flute."""
    if t < 0.42:
        return 1.0, (2 if t < 0.07 else 0)          # 2 = Brass margin, 0 = bright Steel land
    g = 1 - 0.44 * math.sin(math.pi * (t - 0.42) / 0.58)
    return g, 1                                      # 1 = dark flute


def twist_body(L, NU=36, NV=30, name='body'):
    """Twist-drill body built in helix-aligned coordinates: every column follows the flute spiral, so the
    material bands (margin / land / flute) run along the helix without stair-steps."""
    bm = bmesh.new()
    cols = [(i / NU) for i in range(NU)]
    rows = []
    for j in range(NV + 1):
        v = j / NV
        z = Z0 + (Z1 - Z0) * v
        rb = envelope(v)
        row = []
        for u in cols:
            g, _ = section((u * 2) % 1.0)
            a = 2 * math.pi * (u + TURNS * v)
            row.append(bm.verts.new((math.cos(a) * rb * g, math.sin(a) * rb * g, z)))
        rows.append(row)
    for j in range(NV):
        for i in range(NU):
            i2 = (i + 1) % NU
            f = bm.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
            f.material_index = section(((i + 0.5) / NU * 2) % 1.0)[1]
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    L.uv_box(bm, 2.0)
    L.make_part(bm, ['Steel', 'SteelDark', 'Brass'], smooth=True, angle=50, name=name)


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # chuck: hexagonal body, brass collar, three jaws gripping the core
    L.cyl(0.13, 0.1, at=(0, 0, 0.05), axis='z', mat='IronBlack', segs=6, smooth=False, name='chuck')
    L.cyl(0.115, 0.012, at=(0, 0, 0.004), axis='z', mat='Brass', segs=18, name='chuck_back')
    L.torus(0.128, 0.012, at=(0, 0, 0.102), axis='z', mat='Brass', segs=18, ring=4, name='collar')
    for k in range(3):
        a = k / 3 * 2 * math.pi + math.pi / 6
        d = (math.cos(a), math.sin(a), 0)
        t = (-math.sin(a), math.cos(a), 0)
        K.obox(L, (d[0] * 0.135, d[1] * 0.135, 0.13), (d[0] * 0.025, d[1] * 0.025, 0), (t[0] * 0.022, t[1] * 0.022, 0),
               (0, 0, 0.035), 'Steel', name='jaw')
    for k in range(6):          # bolt heads on the hex faces
        a = (k + 0.5) / 6 * 2 * math.pi
        L.rivet((math.cos(a) * 0.113, math.sin(a) * 0.113, 0.05), (math.cos(a), math.sin(a), 0), r=0.014, mat='Brass')
    # shoulder from the chuck out to the body, then the fluted body
    L.lathe([(0.115, 0.1), (0.2, 0.125), (0.245, 0.15)], axis='z', mat='SteelDark', segs=18, name='shoulder')
    twist_body(L)
    # carbide tip + two cutter inserts (glow with heat)
    L.lathe([(0.066, 0.765), (0.058, 0.8), (0.0, 0.9)], axis='z', mat='Emissive_Heat', segs=3, smooth=False,
            name='tip')
    for sgn in (1, -1):        # cutter inserts where the two flights end
        a = math.pi * (0.5 - 0.5 * sgn) + 2 * math.pi * TURNS + 0.35
        d = (math.cos(a), math.sin(a), 0)
        K.obox(L, (d[0] * 0.06, d[1] * 0.06, 0.785), (d[0] * 0.022, d[1] * 0.022, 0.0), (-d[1] * 0.008, d[0] * 0.008, 0),
               (0, 0, 0.022), 'Emissive_Heat', name='insert')
