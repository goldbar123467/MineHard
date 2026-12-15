# workshop_bench — the Machine Workshop station in the mine. Origin = floor centre, front (+Z) faces the player.
# A heavy timber tinker's bench (2.0 x 0.85, top at 0.9) with a lower shelf (gear crate, oil drum); a pegboard
# back with the machine "skill tree" blueprint pinned on it — three columns of three set gems (ruby = Power,
# sapphire = Tempo, emerald = Yield) joined by chalk lines up to an amber mastery star — and hanging tools
# (wrenches, hammer, coil of wire, spare gear). On the top: a bench vise, a little piston machine opened up for
# repairs with its gears showing, a magnifier lamp (Emissive_Glass), a tray of cut gems, an oil can, a rag, bolts and a
# rolled blueprint. A sign gantry above (the game hangs its own painted sign at y≈2.5, z≈-0.52).
import math
import random
import buildkit as K
import propkit as P

BAKE_NOTE = 'baked through buildkit.finish_building'
TOP = 0.9
BZ = -0.4          # pegboard face plane (front of the board)
MATS_EXTRA = {
    'Blueprint':   ('#1d5cb0', 0.0, 0.8, None, 0),
    'Chalk':       ('#e8eef2', 0.0, 0.9, None, 0),
    'PaintPiston': ('#b5532e', 0.1, 0.55, None, 0),
    'Steel':       ('#a3aab1', 0.6, 0.32, None, 0),
    'SteelDark':   ('#4f555c', 0.55, 0.45, None, 0),
    'IronBlack':   ('#26282b', 0.6, 0.5, None, 0),
    'Copper':      ('#b8693e', 0.85, 0.35, None, 0),
    'Canvas':      ('#b9a888', 0.0, 0.9, None, 0),
    'Paper':       ('#e9dfc4', 0.0, 0.85, None, 0),
}


def gear(L, at, r, teeth, thick, mat='Brass', axis='z', name='gear'):
    """Spur gear: a disc + square teeth + a hub, facing `axis` ('z' = flat against a board, 'y' = lying down)."""
    x, y, z = at
    if axis == 'z':
        L.cyl(r * 0.86, thick, at=at, axis='z', mat=mat, segs=max(10, teeth), name=name)
        L.cyl(r * 0.3, thick * 1.6, at=at, axis='z', mat='IronBlack', segs=8, name=name)
        for i in range(teeth):
            a = 360.0 * i / teeth
            ar = math.radians(a)
            L.box((r * 0.26, r * 0.24, thick), at=(x + math.cos(ar) * r * 0.93, y + math.sin(ar) * r * 0.93, z),
                  rot=(0, 0, a), mat=mat, bevel=0, name=name)
    else:
        L.cyl(r * 0.86, thick, at=at, axis='y', mat=mat, segs=max(10, teeth), name=name)
        L.cyl(r * 0.3, thick * 1.6, at=at, axis='y', mat='IronBlack', segs=8, name=name)
        for i in range(teeth):
            a = 360.0 * i / teeth
            ar = math.radians(a)
            L.box((r * 0.26, thick, r * 0.24), at=(x + math.cos(ar) * r * 0.93, y, z + math.sin(ar) * r * 0.93),
                  rot=(0, -a, 0), mat=mat, bevel=0, name=name)


def wrench(L, at, length, rot_z, mat='Steel', name='wrench'):
    """Open-ended spanner hanging flat on the board (in the XY plane at z = at.z)."""
    x, y, z = at
    a = math.radians(rot_z)
    dx, dy = -math.sin(a), math.cos(a)   # along the handle (rot_z = 0 → handle points up)
    L.box((0.03, length, 0.01), at=(x, y, z), rot=(0, 0, rot_z), mat=mat, bevel=0.004, segs=1, name=name)
    for s, rr in ((1, 0.035), (-1, 0.028)):
        cx, cy = x + dx * s * length / 2, y + dy * s * length / 2
        L.torus(rr, 0.011, at=(cx, cy, z), axis='z', mat=mat, segs=8, ring=4, arc=270,
                rot=(0, 0, rot_z + (90 if s > 0 else -90) - 135), name=name)


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    P.mats(L, ['Emissive_Ruby', 'Emissive_Sapphire', 'Emissive_Emerald', 'Emissive_Amber', 'Emissive_Topaz',
               'Emissive_Amethyst', 'Emissive_Aqua', 'Velvet', 'Glass'])
    rng = random.Random(11)

    # ------------------------------------------------------------------ bench frame
    for x in (-0.92, 0.92):
        for z in (-0.32, 0.32):
            L.box((0.1, TOP - 0.08, 0.1), at=(x, (TOP - 0.08) / 2, z), mat='TimberDark', bevel=0.014, segs=1, name='leg')
        L.box((0.07, 0.07, 0.6), at=(x, 0.2, 0), mat='TimberDark', bevel=0.01, segs=1, name='stretcher')
    L.box((1.78, 0.04, 0.66), at=(0, 0.24, 0), mat='Timber', bevel=0.008, segs=1, name='shelf')
    L.box((2.04, 0.09, 0.86), at=(0, TOP - 0.045, 0), mat='Timber', bevel=0.02, segs=2, name='top')
    L.box((2.06, 0.03, 0.025), at=(0, TOP - 0.03, 0.435), mat='Steel', bevel=0.004, segs=1, name='edge')
    for x in (-0.95, -0.32, 0.32, 0.95):
        L.rivet((x, TOP - 0.03, 0.449), 'z', r=0.01, h=0.006, mat='Brass')
    # apron with a drawer each side
    L.box((1.8, 0.14, 0.03), at=(0, TOP - 0.16, 0.33), mat='TimberDark', bevel=0.006, segs=1, name='apron')
    for x in (-0.5, 0.5):
        L.box((0.56, 0.1, 0.025), at=(x, TOP - 0.16, 0.35), mat='Timber', bevel=0.006, segs=1, name='drawer')
        L.box((0.12, 0.018, 0.02), at=(x, TOP - 0.16, 0.37), mat='Brass', bevel=0.004, segs=1, name='pull')

    # ------------------------------------------------------------------ lower shelf: crate of gears + oil drum
    K.crate(L, -0.5, -0.02, s=0.42, y=0.26, yaw=8, mat='Timber', trim='TimberDark')
    L.box((0.4, 0.02, 0.4), at=(-0.5, 0.69, -0.02), rot=(0, 8, 0), mat='TimberDark', bevel=0, name='crate_lid')
    L.cyl(0.17, 0.42, at=(0.45, 0.47, -0.04), axis='y', mat='PaintPiston', segs=14, name='drum')
    for y in (0.32, 0.62):
        L.cyl(0.176, 0.025, at=(0.45, y, -0.04), axis='y', mat='IronBlack', segs=14, name='drum_hoop')
    L.cyl(0.03, 0.03, at=(0.52, 0.69, 0.0), axis='y', mat='Brass', segs=8, name='drum_cap')

    # ------------------------------------------------------------------ pegboard back + gantry posts
    for sx in (-1, 1):
        L.box((0.09, 2.78, 0.09), at=(sx * 1.0, 1.39, BZ - 0.08), mat='TimberDark', bevel=0.012, segs=1, name='post')
        L.box((0.13, 0.08, 0.13), at=(sx * 1.0, 2.8, BZ - 0.08), mat='Brass', bevel=0.012, segs=1, name='post_cap')
    L.box((1.92, 1.36, 0.04), at=(0, 1.66, BZ - 0.04), mat='Timber', bevel=0.006, segs=1, name='board')
    for y in (0.98, 2.34):
        L.box((1.98, 0.06, 0.06), at=(0, y, BZ - 0.03), mat='TimberDark', bevel=0.01, segs=1, name='board_rail')
    # gantry crossbar for the painted sign
    L.box((2.14, 0.08, 0.08), at=(0, 2.74, BZ - 0.08), mat='TimberDark', bevel=0.012, segs=1, name='crossbar')
    for sx in (-1, 1):
        L.cyl(0.008, 0.14, at=(sx * 0.62, 2.66, BZ - 0.08), axis='y', mat='IronBlack', segs=4, name='chain')

    # ------------------------------------------------------------------ the skill-tree blueprint
    BX, BY, BW, BH = -0.44, 1.62, 0.84, 1.08
    L.box((BW, BH, 0.006), at=(BX, BY, BZ - 0.014), mat='Blueprint', bevel=0, name='blueprint')
    L.box((BW - 0.05, 0.004, 0.002), at=(BX, BY + BH / 2 - 0.05, BZ - 0.01), mat='Chalk', bevel=0, name='bp_line')
    for sx in (-1, 1):
        for sy in (-1, 1):
            L.cyl(0.014, 0.01, at=(BX + sx * (BW / 2 - 0.03), BY + sy * (BH / 2 - 0.03), BZ - 0.006), axis='z', mat='Brass',
                  segs=6, name='pin')
    gems = ('Emissive_Ruby', 'Emissive_Sapphire', 'Emissive_Emerald')
    cols = (BX - 0.26, BX, BX + 0.26)
    rows = (BY - 0.36, BY - 0.12, BY + 0.12)
    star_y = BY + 0.36
    for c, gx in enumerate(cols):
        # chalk trunk up the column and a branch to the mastery star
        L.box((0.008, rows[2] - rows[0], 0.002), at=(gx, (rows[0] + rows[2]) / 2, BZ - 0.009), mat='Chalk', bevel=0,
              name='bp_line')
        dx, dy = BX - gx, star_y - rows[2]
        ln = math.hypot(dx, dy)
        L.box((0.008, ln, 0.002), at=((gx + BX) / 2, (rows[2] + star_y) / 2, BZ - 0.009),
              rot=(0, 0, math.degrees(math.atan2(-dx, dy))), mat='Chalk', bevel=0, name='bp_line')
        for r, gy in enumerate(rows):
            L.cyl(0.044, 0.006, at=(gx, gy, BZ - 0.009), axis='z', mat='Brass', segs=10, name='bp_ring')
            P.brilliant(L, 'round', rx=0.03, rz=0.03, crown=0.012, girdle=0.003, pavilion=0.006, at=(gx, gy, BZ - 0.002),
                        rot=(90, 0, 0), mat=gems[c], n=6, name='bp_gem')
    K.star(L, (BX, star_y, BZ - 0.008), 0.07, depth=0.014, mat='Emissive_Amber', points=5, inner=0.48, name='bp_star')
    L.torus(0.085, 0.008, at=(BX, star_y, BZ - 0.006), axis='z', mat='Brass', segs=16, ring=4, name='bp_ring')

    # ------------------------------------------------------------------ hanging tools (right half of the board)
    wrench(L, (0.26, 1.72, BZ - 0.005), 0.34, 8, mat='Steel')
    wrench(L, (0.38, 1.7, BZ - 0.005), 0.27, -6, mat='SteelDark')
    L.cyl(0.014, 0.36, at=(0.56, 1.66, BZ - 0.016), axis='y', mat='Timber', segs=8, name='hammer_handle')
    L.box((0.15, 0.05, 0.05), at=(0.56, 1.86, BZ - 0.03), mat='IronBlack', bevel=0.008, segs=1, name='hammer_head')
    L.torus(0.09, 0.016, at=(0.76, 1.95, BZ - 0.02), axis='z', mat='Copper', segs=12, ring=4, name='wire_coil')
    L.torus(0.075, 0.016, at=(0.77, 1.93, BZ - 0.035), axis='z', mat='Copper', segs=12, ring=4, name='wire_coil')
    gear(L, (0.74, 1.42, BZ - 0.016), 0.13, 12, 0.024, mat='Brass', axis='z', name='wall_gear')
    gear(L, (0.52, 1.24, BZ - 0.016), 0.08, 8, 0.02, mat='Steel', axis='z', name='wall_gear')
    for x, y in ((0.26, 1.93), (0.38, 1.88), (0.56, 1.98), (0.76, 2.07), (0.74, 1.58)):
        L.cyl(0.006, 0.05, at=(x, y, BZ + 0.0), axis='z', mat='IronBlack', segs=4, name='peg')
    # a shelf on top of the board with jars of spare gems
    L.box((0.8, 0.03, 0.14), at=(0.5, 2.2, BZ + 0.05), mat='TimberDark', bevel=0.006, segs=1, name='top_shelf')
    for k, x in enumerate((0.2, 0.36, 0.52, 0.68, 0.82)):
        h = 0.12 + 0.02 * (k % 2)
        L.cyl(0.045, h, at=(x, 2.215 + h / 2, BZ + 0.05), axis='y', mat='Glass', segs=8, name='jar')
        L.cyl(0.048, 0.02, at=(x, 2.215 + h + 0.01, BZ + 0.05), axis='y', mat='Brass', segs=8, name='jar_lid')
        P.brilliant(L, 'round', rx=0.022, rz=0.022, crown=0.01, girdle=0.003, pavilion=0.014,
                    at=(x, 2.245, BZ + 0.05), mat=P.GEM_MATS[(k * 2) % 7], n=8, name='jar_gem')

    # ------------------------------------------------------------------ on the bench top
    Y = TOP
    # bench vise at the right front corner
    VX, VZ = 0.78, 0.3
    L.box((0.22, 0.05, 0.16), at=(VX, Y + 0.025, VZ - 0.03), mat='IronBlack', bevel=0.01, segs=1, name='vise_base')
    L.box((0.2, 0.12, 0.07), at=(VX, Y + 0.11, VZ - 0.08), mat='PaintPiston', bevel=0.012, segs=1, name='vise_body')
    L.box((0.2, 0.12, 0.07), at=(VX, Y + 0.11, VZ + 0.04), mat='PaintPiston', bevel=0.012, segs=1, name='vise_jaw')
    for z in (VZ - 0.04, VZ + 0.0):
        L.box((0.18, 0.04, 0.012), at=(VX, Y + 0.17, z), mat='Steel', bevel=0.002, segs=1, name='vise_plate')
    L.cyl(0.012, 0.2, at=(VX, Y + 0.09, VZ + 0.14), axis='z', mat='Steel', segs=8, name='vise_screw')
    L.cyl(0.008, 0.22, at=(VX, Y + 0.09, VZ + 0.24), axis='x', mat='Steel', segs=6, name='vise_bar')
    for sx in (-1, 1):
        L.cyl(0.016, 0.03, at=(VX + sx * 0.11, Y + 0.09, VZ + 0.24), axis='x', mat='Steel', segs=6, name='vise_knob')
    gear(L, (VX, Y + 0.24, VZ - 0.02), 0.07, 10, 0.016, mat='Brass', axis='z', name='vise_gear')

    # a little piston machine opened up for repairs (centre)
    MX, MZ = 0.02, -0.06
    L.box((0.5, 0.05, 0.34), at=(MX, Y + 0.025, MZ), mat='IronBlack', bevel=0.01, segs=1, name='mini_skid')
    L.box((0.26, 0.2, 0.22), at=(MX - 0.08, Y + 0.15, MZ), mat='PaintPiston', bevel=0.02, segs=1, name='mini_body')
    L.cyl(0.055, 0.2, at=(MX + 0.12, Y + 0.17, MZ), axis='x', mat='Steel', segs=12, name='mini_cyl')
    L.cyl(0.02, 0.14, at=(MX + 0.27, Y + 0.17, MZ), axis='x', mat='Steel', segs=8, name='mini_rod')
    L.box((0.06, 0.1, 0.1), at=(MX + 0.35, Y + 0.17, MZ), mat='IronBlack', bevel=0.01, segs=1, name='mini_hammer')
    L.cyl(0.03, 0.12, at=(MX - 0.08, Y + 0.31, MZ), axis='y', mat='Brass', segs=8, name='mini_stack')
    L.cyl(0.026, 0.01, at=(MX - 0.08, Y + 0.18, MZ + 0.112), axis='z', mat='Glass', segs=10, name='mini_gauge')
    # its side panel is off: gears showing, the panel leans against it
    gear(L, (MX - 0.12, Y + 0.14, MZ + 0.115), 0.06, 8, 0.012, mat='Brass', axis='z', name='mini_gear')
    gear(L, (MX - 0.03, Y + 0.12, MZ + 0.115), 0.04, 6, 0.012, mat='Steel', axis='z', name='mini_gear')
    L.box((0.24, 0.18, 0.012), at=(MX + 0.0, Y + 0.09, MZ + 0.26), rot=(-14, 6, 0), mat='PaintPiston', bevel=0.006,
          segs=1, name='mini_panel')
    for x in (-0.09, 0.09):
        L.rivet((MX + x, Y + 0.15, MZ + 0.27), 'z', r=0.007, h=0.004, mat='Brass')
    # magnifier lamp (left back)
    LX, LZ = -0.72, -0.24
    L.cyl(0.09, 0.03, at=(LX, Y + 0.015, LZ), axis='y', mat='IronBlack', segs=14, name='lamp_base')
    j1 = (LX + 0.02, Y + 0.42, LZ + 0.08)
    j2 = (LX + 0.26, Y + 0.56, LZ + 0.24)
    L.tube([(LX, Y + 0.03, LZ), j1], 0.012, mat='Brass', segs=6, name='lamp_arm')
    L.tube([j1, j2], 0.011, mat='Brass', segs=6, name='lamp_arm')
    for p in (j1, j2):
        L.sphere(0.022, at=p, mat='IronBlack', segs=6, rings=4, name='lamp_joint')
    HX, HY, HZ = j2[0] + 0.03, j2[1] - 0.06, j2[2] + 0.04
    L.torus(0.085, 0.016, at=(HX, HY, HZ), axis='y', rot=(18, 0, -10), mat='Brass', segs=18, ring=5, name='lamp_ring')
    L.cyl(0.074, 0.006, at=(HX, HY - 0.004, HZ), axis='y', rot=(18, 0, -10), mat='Emissive_Glass', segs=18, name='lamp_lens')
    # gem tray under the lamp
    TX, TZ = -0.5, 0.12
    L.box((0.34, 0.03, 0.22), at=(TX, Y + 0.015, TZ), mat='TimberDark', bevel=0.006, segs=1, name='tray')
    L.box((0.31, 0.006, 0.19), at=(TX, Y + 0.032, TZ), mat='Velvet', bevel=0, name='tray_velvet')
    for k in range(4):
        gx = TX - 0.11 + (k % 3) * 0.11
        gz = TZ - 0.045 + (k // 3) * 0.09
        P.brilliant(L, ['round', 'oval', 'pear'][k % 3], rx=0.022, rz=0.022 + 0.006 * (k % 2), crown=0.01, girdle=0.003,
                    pavilion=0.012, at=(gx, Y + 0.05, gz), rot=(0, rng.uniform(-40, 40), 0), mat=P.GEM_MATS[k % 7], n=8,
                    name='tray_gem')
    # oil can
    L.lathe([(0.0, 0.0), (0.06, 0.0), (0.065, 0.02), (0.06, 0.07), (0.03, 0.1), (0.012, 0.13), (0.0, 0.13)],
            at=(0.4, Y, -0.24), mat='Copper', segs=12, name='oil_can')
    L.tube([(0.4, Y + 0.12, -0.24), (0.47, Y + 0.17, -0.2), (0.55, Y + 0.2, -0.16)], 0.006, mat='Copper', segs=5,
           name='oil_spout')
    L.torus(0.035, 0.007, at=(0.35, Y + 0.08, -0.24), axis='z', mat='Copper', segs=10, ring=3, arc=200, name='oil_handle')
    # rag draped over the edge
    def rag(u, v):
        x = 0.18 + (u - 0.5) * 0.22
        z = 0.3 + v * 0.16
        y = Y + 0.005 + 0.01 * math.sin(u * 7) - (0.13 * (v - 0.8) / 0.2 if v > 0.8 else 0)
        return (x, y, z if v <= 0.8 else 0.43 + 0.004)
    L.surface(rag, 6, 6, mat='Canvas', name='rag')
    # bolts + nuts scattered
    for k in range(4):
        x = rng.uniform(-0.3, 0.6)
        z = rng.uniform(0.1, 0.36)
        if abs(x - 0.18) < 0.13 and z > 0.28:
            continue
        L.cyl(0.014, 0.012, at=(x, Y + 0.006, z), axis='y', mat='Steel', segs=6, name='nut')
    # rolled blueprint + a pencil
    L.cyl(0.03, 0.42, at=(-0.2, Y + 0.03, -0.3), axis='x', rot=(0, 12, 0), mat='Blueprint', segs=10, name='bp_roll')
    L.cyl(0.006, 0.16, at=(-0.18, Y + 0.006, 0.3), axis='x', rot=(0, -30, 0), mat='PaintYellow', segs=6, name='pencil')

    # ------------------------------------------------------------------ a hanging work lantern on the left post
    K.hanging_lantern(L, -0.86, 2.62, BZ + 0.12, glass='Emissive_Window', chain=0.12, s=0.7)

    K.finish_building(L, bake=True, bake_size=512)
