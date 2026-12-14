# gem_polisher — origin = floor center, 1.4 x 1.6 x 1.0, operator side = front (+Z). An iron-legged bench with a
# felt-rimmed polishing wheel over a copper water trough, copper splash hood, belt drive from a copper motor, drip
# tank, and a jig pressing a gem (Emissive_Gem, tintable) to the wheel's front.
# The wheel is a SEPARATE CHILD NODE named `wheel` (origin on its axle at (0, 1.22, 0.02), axle along X) so the
# game can spin it: propkit.keep_child() keeps the parts named wheelpart_* out of the joined body mesh.
import math
import random
import propkit as K

AX = (0.0, 1.22, 0.02)   # axle center
WR = 0.27                # wheel radius (felt rim)
TOP = 0.93               # bench top


def hull(points):
    pts = sorted(set(points))
    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def build(L):
    K.mats(L)
    rng = random.Random(8)
    # ---- bench
    for x in (-0.6, 0.6):
        for z in (-0.38, 0.38):
            L.box((0.07, TOP - 0.07, 0.07), at=(x, (TOP - 0.07) / 2, z), mat='IronBlack', bevel=0.01, segs=1, name='leg')
            L.box((0.11, 0.03, 0.11), at=(x, 0.015, z), mat='IronBlack', bevel=0, name='foot')
    L.box((1.24, 0.04, 0.82), at=(0, 0.24, 0), mat='WoodPlank', bevel=0.01, segs=1, uv=1.5, grain=0, name='shelf')
    for z in (-0.4, 0.4):
        L.box((1.22, 0.14, 0.03), at=(0, TOP - 0.14, z), mat='WoodDark', bevel=0.008, segs=1, uv=1.5, grain=0,
              name='apron')
    L.box((1.38, 0.07, 0.94), at=(0, TOP - 0.035, 0), mat='WoodDark', bevel=0.015, segs=1, uv=1.2, grain=0, name='top')
    L.box((0.34, 0.1, 0.012), at=(-0.35, TOP - 0.14, 0.418), mat='Brass', bevel=0.004, segs=1, name='plate')
    for x in (-0.48, -0.22):
        L.rivet((x, TOP - 0.14, 0.424), 'z', r=0.01, mat='IronBlack')
    # under-shelf: water bucket + raw gem box
    L.lathe([(0.0, 0.26), (0.11, 0.26), (0.13, 0.48), (0.11, 0.48), (0.1, 0.29), (0.0, 0.29)], at=(-0.32, 0, 0.05),
            mat='WoodPlank', segs=12, grain_axis=True, uv_tiles=3, name='bucket')
    L.cyl(0.115, 0.01, at=(-0.32, 0.44, 0.05), axis='y', mat='Water', segs=12, name='water')
    for y in (0.3, 0.44):
        L.cyl(0.128 - (0.48 - y) * 0.09, 0.02, at=(-0.32, y, 0.05), axis='y', mat='IronBlack', segs=12, name='hoop')
    L.box((0.34, 0.16, 0.28), at=(0.3, 0.34, 0.02), mat='WoodPlank', bevel=0.01, segs=1, uv=2, grain=0, name='gembox')
    for k in range(6):
        K.crystal(L, (0.3 + rng.uniform(-0.12, 0.12), 0.4, 0.02 + rng.uniform(-0.09, 0.09)), rng.uniform(0.05, 0.09),
                  rng.uniform(0.015, 0.025), rng.uniform(0, 35), rng.uniform(0, 360), mat=K.GEM_MATS[k % 7], seed=k)
    # ---- trough under the wheel
    TX, TZ0, TZ1, TY = 0.1, -0.3, 0.34, 0.11
    tz = (TZ0 + TZ1) / 2
    L.box((2 * TX, 0.02, TZ1 - TZ0), at=(0, TOP + 0.01, tz), mat='Copper', bevel=0.004, segs=1, name='trough')
    for s in (-1, 1):
        L.box((0.015, TY, TZ1 - TZ0), at=(s * (TX - 0.0075), TOP + TY / 2, tz), mat='Copper', bevel=0.004, segs=1, name='trough')
    for z in (TZ0, TZ1):
        L.box((2 * TX, TY, 0.015), at=(0, TOP + TY / 2, z), mat='Copper', bevel=0.004, segs=1, name='trough')
    L.box((2 * TX - 0.03, 0.01, TZ1 - TZ0 - 0.03), at=(0, TOP + 0.075, tz), mat='Water', bevel=0, name='trough_water')
    # ---- bearings + axle + pulley
    for x in (-0.26, 0.26):
        L.box((0.09, AX[1] - TOP - 0.03, 0.16), at=(x, (AX[1] - 0.03 + TOP) / 2, AX[2]), mat='IronBlack', bevel=0.01,
              segs=1, taper=(0.8, 0.7), name='pedestal')
        L.box((0.11, 0.08, 0.13), at=(x, AX[1], AX[2]), mat='IronBlack', bevel=0.015, segs=1, name='bearing')
        L.cyl(0.018, 0.04, at=(x, AX[1] + 0.06, AX[2]), axis='y', mat='Brass', segs=8, name='oil_cup')
    L.cyl(0.022, 0.98, at=(0.17, AX[1], AX[2]), axis='x', mat='Steel', segs=10, name='axle')
    PX = 0.63
    L.cyl(0.085, 0.05, at=(PX, AX[1], AX[2]), axis='x', mat='IronBlack', segs=16, bevel=0.006, bsegs=1, name='pulley')
    # ---- motor at the back right
    MY, MZ = 1.06, -0.28
    L.box((0.26, 0.08, 0.2), at=(0.48, TOP + 0.04, MZ), mat='IronBlack', bevel=0.012, segs=1, name='motor_cradle')
    L.cyl(0.1, 0.22, at=(0.47, MY, MZ), axis='x', mat='Copper', segs=14, bevel=0.01, bsegs=1, name='motor')
    for x in (0.39, 0.43, 0.47, 0.51, 0.55):
        L.cyl(0.108, 0.01, at=(x, MY, MZ), axis='x', mat='IronBlack', segs=14, name='fin')
    for x in (0.355, 0.585):
        L.cyl(0.085, 0.02, at=(x, MY, MZ), axis='x', mat='IronBlack', segs=14, name='motor_cap')
    L.cyl(0.045, 0.045, at=(PX, MY, MZ), axis='x', mat='IronBlack', segs=12, name='motor_pulley')
    L.cyl(0.035, 0.012, at=(0.47, MY + 0.1, MZ + 0.04), axis='y', mat='GaugeFace', segs=10, name='gauge')
    L.torus(0.035, 0.006, at=(0.47, MY + 0.106, MZ + 0.04), mat='Brass', segs=10, ring=4, name='gauge_rim')
    # belt (convex hull around both pulleys, in the YZ plane at x = PX)
    pts = []
    for (cy, cz, r) in ((AX[1], AX[2], 0.092), (MY, MZ, 0.052)):
        for k in range(16):
            a = k / 16 * 2 * math.pi
            pts.append((round(cz + math.cos(a) * r, 5), round(cy + math.sin(a) * r, 5)))
    loop = hull(pts)
    L.tube([(PX, y, z) for z, y in loop], 0.01, mat='Rubber', segs=4, closed_loop=True, name='belt')
    # ---- splash hood over the back and top of the wheel
    L.torus(WR + 0.05, 0.03, at=AX, axis='x', rot=(-20, 0, 0), mat='Copper', segs=14, ring=6, arc=150,
            scale_minor=(0.45, 2.6), name='hood')
    for a in (-20, 130):
        r = WR + 0.05
        L.rivet((0.08, AX[1] + math.sin(math.radians(a)) * r, AX[2] - math.cos(math.radians(a)) * r), 'x', r=0.01, mat='Brass')
    L.box((0.05, AX[1] - 0.06 - TOP, 0.05), at=(-0.2, (AX[1] - 0.06 + TOP) / 2, -0.33), mat='IronBlack', bevel=0.008,
          segs=1, name='hood_stay')
    # ---- drip tank at the back left
    TXc, TZc = -0.45, -0.28
    L.cyl(0.025, 0.42, at=(TXc, TOP + 0.21, TZc), axis='y', mat='IronBlack', segs=8, name='tank_post')
    L.lathe([(0.0, 1.34), (0.1, 1.34), (0.11, 1.38), (0.11, 1.52), (0.09, 1.56), (0.0, 1.56)], at=(TXc, 0, TZc),
            mat='Brass', segs=12, name='tank')
    L.cyl(0.03, 0.04, at=(TXc, 1.58, TZc), axis='y', mat='Copper', segs=8, name='tank_cap')
    for y in (1.39, 1.5):
        L.cyl(0.116, 0.016, at=(TXc, y, TZc), axis='y', mat='Copper', segs=12, name='tank_band')
    L.tube([(TXc + 0.1, 1.47, TZc + 0.03), (-0.22, 1.56, -0.14), (0.0, 1.58, 0.06), (0.0, 1.55, 0.25),
            (0.0, 1.47, 0.3)], 0.012, mat='Copper', segs=6, name='pipe')
    L.cyl(0.016, 0.05, at=(0.0, 1.45, 0.3), axis='y', mat='Brass', segs=8, name='nozzle')
    L.torus(0.03, 0.005, at=(-0.17, 1.6, -0.1), axis='y', mat='PaintRed', segs=8, ring=4, name='valve')
    # ---- jig pressing a gem to the wheel's front face
    L.cyl(0.02, 0.32, at=(0.3, TOP + 0.16, 0.4), axis='y', mat='IronBlack', segs=8, name='jig_post')
    L.cyl(0.035, 0.03, at=(0.3, TOP + 0.015, 0.4), axis='y', mat='IronBlack', segs=10, name='jig_foot')
    L.box((0.32, 0.03, 0.03), at=(0.15, AX[1] + 0.03, 0.4), mat='Brass', bevel=0.006, segs=1, name='jig_arm')
    L.box((0.05, 0.06, 0.05), at=(0.0, AX[1] + 0.02, 0.4), mat='Brass', bevel=0.008, segs=1, name='jig_clamp')
    L.cyl(0.008, 0.1, at=(0.0, AX[1] - 0.005, 0.36), axis='z', mat='WoodDark', segs=6, name='dop')
    K.brilliant(L, 'round', rx=0.022, rz=0.022, crown=0.012, girdle=0.003, pavilion=0.018, at=(0.0, AX[1] - 0.005, 0.305),
                rot=(-90, 0, 0), mat='Emissive_Gem', name='jig_gem')
    L.box((0.06, 0.03, 0.06), at=(0.3, AX[1] + 0.03, 0.4), mat='Brass', bevel=0.006, segs=1, name='jig_knuckle')
    # ---- tray of rough gems + a few finished ones on the bench
    L.box((0.32, 0.03, 0.22), at=(-0.42, TOP + 0.015, 0.24), mat='WoodDark', bevel=0.006, segs=1, name='tray')
    L.box((0.29, 0.012, 0.19), at=(-0.42, TOP + 0.03, 0.24), mat='VelvetBlue', bevel=0, name='tray_felt')
    for k, (x, z) in enumerate(((-0.5, 0.2), (-0.42, 0.28), (-0.34, 0.2), (-0.46, 0.3))):
        K.brilliant(L, 'round', rx=0.022, rz=0.022, crown=0.012, girdle=0.003, pavilion=0.018, at=(x, TOP + 0.054, z),
                    mat=K.GEM_MATS[(k * 2) % 7], n=8, name='gem')

    # ---- the wheel (child node `wheel`): stone core, felt rim, brass hub + bolts, dark spoke grooves
    L.cyl(WR - 0.025, 0.08, at=AX, axis='x', mat='Whetstone', segs=24, name='wheelpart_core')
    L.torus(WR - 0.03, 0.03, at=AX, axis='x', mat='Felt', segs=24, ring=6, scale_minor=(1.0, 1.45), name='wheelpart_felt')
    L.cyl(0.07, 0.11, at=AX, axis='x', mat='Brass', segs=12, bevel=0.008, bsegs=1, name='wheelpart_hub')
    for s in (-1, 1):
        for k in range(6):
            a = k / 6 * 2 * math.pi
            L.cyl(0.011, 0.012, at=(s * 0.058, AX[1] + math.cos(a) * 0.048, AX[2] + math.sin(a) * 0.048), axis='x',
                  mat='IronBlack', segs=6, name='wheelpart_bolt')
        for k in range(4):
            a = k / 4 * 2 * math.pi + math.pi / 4
            r = 0.15
            L.box((0.008, 0.13, 0.028), at=(s * 0.04, AX[1] + math.cos(a) * r, AX[2] + math.sin(a) * r),
                  rot=(-math.degrees(a), 0, 0), mat='IronBlack', bevel=0.002, segs=1, name='wheelpart_groove')
    K.keep_child(L, 'wheelpart', 'wheel', AX)
