# minecart — origin = floor center, 1.0 × 0.9 × 1.4 (long axis = Z, front +Z). Riveted iron tub full of
# ore with glowing crystals, wooden chassis beams, four flanged wheels.
import math
import random
import bmesh


def build(L):
    rng = random.Random(4)
    WR, WY = 0.15, 0.15
    # wheels + axles
    for z in (-0.42, 0.42):
        L.cyl(0.028, 0.86, at=(0, WY, z), axis='x', mat='SteelDark', segs=8, name='axle')
        for x in (-0.4, 0.4):
            L.cyl(WR - 0.012, 0.07, at=(x, WY, z), axis='x', mat='IronBlack', segs=16, bevel=0.012, bsegs=1, name='wheel')
            L.cyl(WR, 0.018, at=(x - 0.04 * (1 if x > 0 else -1), WY, z), axis='x', mat='IronBlack', segs=16,
                  name='flange')
            L.cyl(0.05, 0.03, at=(x + 0.04 * (1 if x > 0 else -1), WY, z), axis='x', mat='Brass', segs=8, r2=0.035,
                  name='hubcap')
            for k in range(4):
                L.box((0.02, WR * 1.6, 0.03), at=(x + 0.02 * (1 if x > 0 else -1), WY, z), rot=(k * 45, 0, 0),
                      mat='SteelDark', bevel=0, name='spoke')
    # chassis beams
    for x in (-0.3, 0.3):
        L.box((0.1, 0.1, 1.28), at=(x, 0.25, 0), mat='WoodDark', bevel=0.015, segs=1, uv=1.5, grain=2, name='beam')
    for z in (-0.42, 0.42):
        L.box((0.72, 0.05, 0.12), at=(0, 0.2, z), mat='IronBlack', bevel=0.01, segs=1, name='axle_box')
    # tub: open-top tapered shell
    B = (0.82, 1.1)   # bottom w, d
    T = (0.98, 1.36)  # top w, d
    Y0, Y1 = 0.3, 0.86
    bm = bmesh.new()
    bot = [bm.verts.new((sx * B[0] / 2, Y0, sz * B[1] / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    top = [bm.verts.new((sx * T[0] / 2, Y1, sz * T[1] / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bm.faces.new(list(reversed(bot)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.035)
    L.uv_box(bm, 1.6)
    L.make_part(bm, 'IronRusty', bevel=0.01, segs=1, recalc=False, name='tub')
    # top rim
    for sz in (-1, 1):
        L.box((T[0] + 0.06, 0.05, 0.06), at=(0, Y1 + 0.02, sz * T[1] / 2), mat='Iron', bevel=0.012, segs=1, name='rim')
    for sx in (-1, 1):
        L.box((0.06, 0.05, T[1] + 0.06), at=(sx * T[0] / 2, Y1 + 0.02, 0), mat='Iron', bevel=0.012, segs=1, name='rim')
    # ribs following the taper
    side_ang = math.degrees(math.atan2((T[0] - B[0]) / 2, Y1 - Y0))
    end_ang = math.degrees(math.atan2((T[1] - B[1]) / 2, Y1 - Y0))
    ym = (Y0 + Y1) / 2
    for sx in (-1, 1):
        xm = sx * ((T[0] + B[0]) / 4 + 0.02)
        for z in (-0.35, 0.0, 0.35):
            L.box((0.03, Y1 - Y0 + 0.02, 0.07), at=(xm, ym, z), rot=(0, 0, -side_ang * sx), mat='Iron', bevel=0.008, segs=1,
                  name='rib')
            for y in (Y0 + 0.08, Y1 - 0.08):
                off = (y - Y0) / (Y1 - Y0) * (T[0] - B[0]) / 2
                L.rivet((sx * (B[0] / 2 + off + 0.04), y, z), (sx, 0, 0), r=0.014, mat='IronBlack')
    for sz in (-1, 1):
        zm = sz * ((T[1] + B[1]) / 4 + 0.02)
        for x in (-0.25, 0.25):
            L.box((0.07, Y1 - Y0 + 0.02, 0.03), at=(x, ym, zm), rot=(end_ang * sz, 0, 0), mat='Iron', bevel=0.008, segs=1,
                  name='rib')
    # bumpers + coupling hook (front and back)
    for sz in (-1, 1):
        L.box((0.5, 0.1, 0.08), at=(0, 0.36, sz * 0.62), mat='WoodDark', bevel=0.015, segs=1, grain=0, name='bumper')
        L.torus(0.035, 0.009, at=(0, 0.36, sz * 0.685), axis='y', mat='IronBlack', segs=10, ring=5, name='coupler')
    # number plate
    L.box((0.22, 0.12, 0.012), at=(0, 0.62, 0.64), rot=(end_ang, 0, 0), mat='Brass', bevel=0.004, segs=1, name='plate')
    # ore load
    for k in range(12):
        x = rng.uniform(-0.32, 0.32)
        z = rng.uniform(-0.48, 0.48)
        L.ico(rng.uniform(0.11, 0.17), at=(x, 0.76 + rng.uniform(-0.02, 0.03), z), scale=(1, 0.75, 1), mat='Rock', sub=1,
              jitter=0.2, seed=40 + k, name='ore')
    for k in range(5):
        x = rng.uniform(-0.25, 0.25)
        z = rng.uniform(-0.4, 0.4)
        L.lathe([(0.0, 0.0), (0.035, 0.0), (0.04, 0.1), (0.0, 0.16)], at=(x, 0.76, z),
                rot=(rng.uniform(-30, 30), rng.uniform(0, 60), rng.uniform(-30, 30)), mat='Emissive_Ore', segs=6,
                smooth=False, name='ore_crystal')
