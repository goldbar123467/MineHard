# forge — origin = floor center, 2.6 × 2.8 × 1.6. Brick hearth with glowing coal bed + ash-pit mouth (left),
# copper hood + chimney above it, anvil on a stump (right). Coals use Emissive_Coals.
import math
import random
import bmesh

HX = -0.38   # hearth center x
HW = 1.72    # hearth width
HD = 1.4     # hearth depth
TOP = 0.95   # hearth table height


def build(L):
    rng = random.Random(11)
    x0, x1 = HX - HW / 2, HX + HW / 2
    # plinth
    L.box((HW + 0.1, 0.1, HD + 0.12), at=(HX, 0.05, 0), mat='Rock', bevel=0.02, segs=1, uv=1.5, name='plinth')
    # hearth body built around the ash-pit opening (front)
    OW, OY0, OY1 = 0.78, 0.18, 0.56
    L.box((HW, TOP - 0.1, HD - 0.5), at=(HX, (TOP + 0.1) / 2, -0.25), mat='Stone', bevel=0.02, segs=1, uv=1.4,
          name='back_block')
    pw = (HW - OW) / 2
    for sx in (-1, 1):
        cx = HX + sx * (OW / 2 + pw / 2)
        L.box((pw, TOP - 0.1, 0.5), at=(cx, (TOP + 0.1) / 2, 0.45), mat='Stone', bevel=0.02, segs=1, uv=1.4, name='pillar')
    L.box((OW + 0.02, TOP - OY1, 0.5), at=(HX, (TOP + OY1) / 2, 0.45), mat='Stone', bevel=0.02, segs=1,
          uv=1.4, name='lintel')
    L.box((OW + 0.02, OY0 - 0.1, 0.5), at=(HX, (OY0 + 0.1) / 2, 0.45), mat='Stone', bevel=0.01, segs=1, uv=1.4, name='sill')
    L.box((OW, OY1 - OY0, 0.04), at=(HX, (OY0 + OY1) / 2, 0.22), mat='Soot', bevel=0, name='pit_back')
    # iron frame around the mouth
    fz = 0.705
    L.box((OW + 0.12, 0.06, 0.03), at=(HX, OY1 + 0.03, fz), mat='IronBlack', bevel=0.008, segs=1, name='frame')
    L.box((OW + 0.12, 0.05, 0.03), at=(HX, OY0 - 0.025, fz), mat='IronBlack', bevel=0.008, segs=1, name='frame')
    for sx in (-1, 1):
        L.box((0.06, OY1 - OY0 + 0.1, 0.03), at=(HX + sx * (OW / 2 + 0.03), (OY0 + OY1) / 2, fz), mat='IronBlack',
              bevel=0.008, segs=1, name='frame')
        for y in (OY0 + 0.04, OY1 - 0.04):
            L.rivet((HX + sx * (OW / 2 + 0.03), y, fz + 0.015), 'z', r=0.014, mat='Brass')
    # grate bars across the mouth
    for k in range(5):
        x = HX - OW / 2 + OW * (k + 0.5) / 5
        L.cyl(0.014, OY1 - OY0, at=(x, (OY0 + OY1) / 2, fz - 0.02), axis='y', mat='IronBlack', segs=6, name='bar')
    # glowing embers inside the pit
    for k in range(9):
        L.ico(rng.uniform(0.06, 0.1), at=(HX + rng.uniform(-0.3, 0.3), OY0 + 0.04, rng.uniform(0.3, 0.6)),
              scale=(1, 0.6, 1), mat='Emissive_Coals', sub=1, jitter=0.25, seed=k, name='ember')
    # table top slab + iron edge
    L.box((HW + 0.08, 0.1, HD + 0.08), at=(HX, TOP + 0.05, 0), mat='Rock', bevel=0.025, segs=2, uv=1.2, name='slab')
    for sz in (-1, 1):
        L.box((HW + 0.12, 0.05, 0.04), at=(HX, TOP + 0.075, sz * (HD / 2 + 0.06)), mat='Iron', bevel=0.01, segs=1, name='edge')
    for sx in (-1, 1):
        L.box((0.04, 0.05, HD + 0.12), at=(HX + sx * (HW / 2 + 0.06), TOP + 0.075, 0), mat='Iron', bevel=0.01, segs=1,
              name='edge')
    # fire pot: raised ring + mounded coals
    FZ = 0.05
    L.lathe([(0.36, TOP + 0.1), (0.5, TOP + 0.1), (0.48, TOP + 0.19), (0.4, TOP + 0.2), (0.36, TOP + 0.15)],
            at=(HX, 0, FZ), mat='IronRusty', segs=20, name='firepot')
    L.cyl(0.37, 0.04, at=(HX, TOP + 0.13, FZ), axis='y', mat='Emissive_Coals', segs=20, name='coal_bed')
    for k in range(16):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, 0.3)
        L.ico(rng.uniform(0.06, 0.1), at=(HX + math.cos(a) * r, TOP + 0.16 + (0.3 - r) * 0.18, FZ + math.sin(a) * r),
              scale=(1, 0.7, 1), mat='Emissive_Coals' if k % 4 else 'Soot', sub=1, jitter=0.25, seed=20 + k, name='coal')
    # hood (open frustum shell) + bands
    HY0, HY1 = 1.6, 2.3
    bw0, bd0 = 1.56, 1.24
    bw1, bd1 = 0.46, 0.42
    HZ = -0.06
    bm = bmesh.new()
    lo = [bm.verts.new((HX + sx * bw0 / 2, HY0, HZ + sz * bd0 / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    hi = [bm.verts.new((HX + sx * bw1 / 2, HY1, HZ + sz * bd1 / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4):
        i2 = (i + 1) % 4
        bm.faces.new((lo[i], lo[i2], hi[i2], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.035)
    L.uv_box(bm, 1.5)
    L.make_part(bm, 'Copper', bevel=0.012, segs=1, recalc=False, name='hood')
    # skirt band at the hood bottom
    for sz in (-1, 1):
        L.box((bw0 + 0.06, 0.12, 0.04), at=(HX, HY0 + 0.04, HZ + sz * (bd0 / 2 + 0.005)), mat='IronBlack', bevel=0.01,
              segs=1, name='skirt')
    for sx in (-1, 1):
        L.box((0.04, 0.12, bd0 + 0.06), at=(HX + sx * (bw0 / 2 + 0.005), HY0 + 0.04, HZ), mat='IronBlack', bevel=0.01,
              segs=1, name='skirt')
    for k in range(7):
        x = HX - bw0 / 2 + 0.1 + k * (bw0 - 0.2) / 6
        L.rivet((x, HY0 + 0.04, HZ + bd0 / 2 + 0.025), 'z', r=0.018, mat='Brass')
    # posts holding the hood (back corners) + front chains-ish rods
    for sx in (-1, 1):
        L.box((0.08, HY0 - TOP, 0.08), at=(HX + sx * (bw0 / 2 - 0.06), (HY0 + TOP) / 2 + 0.05, HZ - bd0 / 2 + 0.06),
              mat='IronBlack', bevel=0.012, segs=1, name='post')
        L.cyl(0.015, HY0 - TOP - 0.1, at=(HX + sx * (bw0 / 2 - 0.06), (HY0 + TOP) / 2 + 0.1, HZ + bd0 / 2 - 0.06), axis='y',
              mat='IronBlack', segs=6, name='rod')
    # chimney
    L.cyl(0.17, 0.55, at=(HX, 2.5, HZ), axis='y', mat='IronBlack', segs=16, name='chimney')
    L.cyl(0.185, 0.05, at=(HX, 2.42, HZ), axis='y', mat='Brass', segs=16, bevel=0.008, name='ch_band')
    L.cyl(0.21, 0.06, at=(HX, 2.77, HZ), axis='y', mat='IronBlack', segs=16, bevel=0.012, name='ch_cap')
    L.cyl(0.14, 0.01, at=(HX, 2.80, HZ), axis='y', mat='Soot', segs=16, name='ch_hole')

    # ---- anvil on a stump (right side), horn toward +X
    AX, AZ = 0.92, 0.12
    L.lathe([(0.25, 0.0), (0.24, 0.05), (0.22, 0.38), (0.22, 0.42)], at=(AX, 0, AZ), mat='WoodDark', segs=14,
            grain_axis=True, uv_tiles=2, uv_v=2, name='stump')
    L.cyl(0.215, 0.02, at=(AX, 0.425, AZ), axis='y', mat='Wood', segs=14, name='stump_top')
    L.box((0.34, 0.07, 0.26), at=(AX, 0.47, AZ), mat='IronBlack', bevel=0.02, segs=2, name='anvil_foot')
    L.box((0.22, 0.14, 0.16), at=(AX, 0.575, AZ), mat='IronBlack', bevel=0.02, segs=1, taper=(1.25, 1.1), name='anvil_waist')
    L.box((0.42, 0.13, 0.2), at=(AX - 0.02, 0.705, AZ), mat='IronBlack', bevel=0.02, segs=2, name='anvil_top')
    L.box((0.4, 0.012, 0.185), at=(AX - 0.02, 0.774, AZ), mat='Steel', bevel=0.004, segs=1, name='anvil_face')

    def hsec(x, r, cy):
        return [(x, cy + r * math.sin(a), AZ + r * math.cos(a)) for a in [i / 8 * 2 * math.pi for i in range(8)]]
    L.loft([hsec(AX + 0.19, 0.075, 0.72), hsec(AX + 0.27, 0.055, 0.735), hsec(AX + 0.34, 0.03, 0.745),
            hsec(AX + 0.38, 0.008, 0.75)], mat='IronBlack', name='horn')
    # hammer resting on the anvil
    L.cyl(0.018, 0.34, at=(AX - 0.05, 0.8, AZ + 0.12), axis='x', rot=(0, 25, 0), mat='Wood', segs=8, name='hammer_handle')
    L.box((0.06, 0.07, 0.13), at=(AX - 0.2, 0.815, AZ + 0.05), rot=(0, 25, 0), mat='SteelDark', bevel=0.01, segs=1,
          name='hammer_head')
    # quench bucket
    L.lathe([(0.0, 0.0), (0.13, 0.0), (0.15, 0.28), (0.13, 0.28), (0.12, 0.03), (0.0, 0.03)], at=(0.72, 0, 0.58),
            mat='WoodPlank', segs=14, grain_axis=True, uv_tiles=3, name='bucket')
    L.cyl(0.135, 0.01, at=(0.72, 0.24, 0.58), axis='y', mat='Water', segs=14, name='water')
    for y in (0.06, 0.22):
        L.cyl(0.152 - (0.22 - y) * 0.07, 0.025, at=(0.72, y, 0.58), axis='y', mat='Iron', segs=14, name='hoop')
    # tongs leaning on the hearth
    L.tube([(0.5, 0.02, 0.62), (0.47, 0.6, 0.66), (0.455, 0.9, 0.68)], 0.012, mat='IronBlack', segs=5, name='tong')
    L.tube([(0.53, 0.02, 0.6), (0.48, 0.6, 0.64), (0.47, 0.9, 0.66)], 0.012, mat='IronBlack', segs=5, name='tong')
