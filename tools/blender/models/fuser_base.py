# fuser_base — the Card Fuser station. Origin = floor center, ~2.2 x 2.55 x 2.2, front = +Z.
# A stepped octagonal plinth (stone + blackened iron, brass trim, rivets), three card cradles fanned across the
# front (each with a glowing Emissive_Slot panel the game tints by rarity), copper conduits feeding a turned
# central column at the back whose brass cup holds the (procedural) fusion orb at y≈1.5, z=-0.25. A pressure
# gauge, twin exhaust stacks and a sign gantry (the sign plank itself is procedural, for crisp text).
import math

CZ = -0.25          # column / orb position (z)
ORB_Y = 1.5


def build(L):
    # ---- stepped octagonal plinth
    L.cyl(1.1, 0.12, at=(0, 0.06, 0), axis='y', mat='Stone', segs=8, bevel=0.02, uv_tiles=4, uv_v=1.2, smooth=False, name='step1')
    L.cyl(0.98, 0.16, at=(0, 0.2, 0), axis='y', mat='IronBlack', segs=8, bevel=0.02, smooth=False, name='step2')
    L.torus(0.985, 0.03, at=(0, 0.285, 0), axis='y', mat='Brass', segs=8, ring=6, name='trim')
    L.cyl(0.9, 0.03, at=(0, 0.29, 0), axis='y', mat='Tread', segs=8, uv_v=2.5, smooth=False, name='deck')
    for k in range(12):
        a = (k + 0.5) / 12 * 2 * math.pi
        r = 0.93
        L.rivet((math.sin(a) * r, 0.29, math.cos(a) * r), 'y', r=0.02, mat='Brass')
    # hazard band on the front faces of the lower step
    for k in (-1, 0, 1):
        a = k * math.pi / 4
        L.box((0.62, 0.05, 0.02), at=(math.sin(a) * 1.02, 0.08, math.cos(a) * 1.02), rot=(0, math.degrees(a), 0), mat='Hazard',
              bevel=0.004, segs=1, uv=3, name='hazard')

    # ---- three card cradles fanned across the front
    for k, deg in enumerate((-46, 0, 46)):
        a = math.radians(deg)
        r = 0.6
        x, z = math.sin(a) * r, math.cos(a) * r
        ry = deg
        # foot
        L.box((0.42, 0.14, 0.3), at=(x, 0.37, z), rot=(0, ry, 0), mat='Iron', bevel=0.02, segs=2, name='cradle_foot')
        # tilted back plate with brass frame + glowing slot
        tilt = -24
        cy = 0.66
        back = (x - math.sin(a) * 0.06, cy, z - math.cos(a) * 0.06)
        L.box((0.4, 0.52, 0.05), at=back, rot=(tilt, ry, 0), mat='IronBlack', bevel=0.012, segs=2, name='cradle_plate')
        fwd = (math.sin(a) * 0.03, 0.0, math.cos(a) * 0.03)
        slot = (back[0] + fwd[0], cy + 0.012, back[2] + fwd[2])
        L.box((0.3, 0.42, 0.012), at=slot, rot=(tilt, ry, 0), mat='Emissive_Slot', bevel=0.004, segs=1, name='slot_glow')
        for sx in (-1, 1):
            off = (math.cos(a) * sx * 0.18, 0, -math.sin(a) * sx * 0.18)
            L.box((0.035, 0.5, 0.035), at=(back[0] + off[0] + fwd[0], cy, back[2] + off[2] + fwd[2]), rot=(tilt, ry, 0), mat='Brass',
                  bevel=0.006, segs=1, name='cradle_frame')
        top = (back[0] - math.sin(a) * 0.11, cy + 0.25, back[2] - math.cos(a) * 0.11)
        L.box((0.4, 0.035, 0.05), at=top, rot=(tilt, ry, 0), mat='Brass', bevel=0.006, segs=1, name='cradle_frame')
        # little indicator lamp on top of each cradle
        L.sphere(0.035, at=(top[0], top[1] + 0.045, top[2]), mat='Emissive_Indicator', segs=10, rings=6, name='lamp')
        L.cyl(0.03, 0.03, at=(top[0], top[1] + 0.012, top[2]), axis='y', mat='Brass', segs=10, name='lamp_seat')
        # copper conduit from the cradle foot to the column
        p0 = (x * 0.92, 0.36, z * 0.92)
        p3 = (0.0 + math.sin(a) * 0.2, 0.62, CZ + 0.12)
        mid1 = (x * 0.55, 0.32, z * 0.4)
        mid2 = (math.sin(a) * 0.3, 0.42, CZ + 0.25)
        pts = []
        for i in range(8):
            t = i / 7
            # cubic bezier
            b = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]
            pts.append(tuple(b[0] * p0[j] + b[1] * mid1[j] + b[2] * mid2[j] + b[3] * p3[j] for j in range(3)))
        L.tube(pts, 0.032, mat='Copper', segs=8, name='conduit')
        for t_idx in (2, 5):
            q = pts[t_idx]
            L.sphere(0.045, at=q, scale=(1, 1, 1), mat='Brass', segs=8, rings=5, name='coupler')

    # ---- central column (turned) with bands and the orb cup
    prof = [(0.36, 0.3), (0.34, 0.36), (0.22, 0.42), (0.18, 0.62), (0.2, 0.66), (0.2, 0.7), (0.16, 0.74), (0.15, 1.02),
            (0.19, 1.06), (0.2, 1.1), (0.15, 1.14), (0.17, 1.2), (0.3, 1.28), (0.34, 1.3), (0.3, 1.33), (0.0, 1.33)]
    L.lathe(prof, at=(0, 0, CZ), axis='y', mat='IronBlack', segs=18, name='column')
    for y in (0.68, 1.08):
        L.torus(0.205, 0.022, at=(0, y, CZ), axis='y', mat='Brass', segs=18, ring=5, name='band')
    L.torus(0.335, 0.028, at=(0, 1.3, CZ), axis='y', mat='Brass', segs=20, ring=5, name='cup_rim')
    # four claw prongs holding the orb
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        base = (math.sin(a) * 0.3, 1.3, CZ + math.cos(a) * 0.3)
        pts = [base, (math.sin(a) * 0.36, 1.45, CZ + math.cos(a) * 0.36), (math.sin(a) * 0.3, 1.62, CZ + math.cos(a) * 0.3),
               (math.sin(a) * 0.2, 1.7, CZ + math.cos(a) * 0.2)]
        L.tube(pts, 0.022, mat='Brass', segs=8, radii=[0.03, 0.025, 0.02, 0.012], name='claw')
    # rune plates on the column
    for k in range(3):
        a = math.radians(-40 + k * 40)
        L.box((0.1, 0.16, 0.012), at=(math.sin(a) * 0.162, 0.88, CZ + math.cos(a) * 0.162), rot=(0, math.degrees(a), 0),
              mat='Emissive_Rune', bevel=0.003, segs=1, name='rune')

    # ---- pressure gauge on a short arm
    gx, gy, gz = 0.32, 0.92, CZ + 0.22
    L.cyl(0.02, 0.2, at=(gx - 0.1, gy, gz - 0.02), axis='x', mat='Copper', segs=8, name='gauge_arm')
    L.cyl(0.09, 0.04, at=(gx, gy, gz), axis='z', mat='Brass', segs=20, bevel=0.006, name='gauge_bezel')
    L.cyl(0.075, 0.01, at=(gx, gy, gz + 0.022), axis='z', mat='GaugeFace', segs=20, name='gauge_face')
    L.box((0.008, 0.06, 0.006), at=(gx + 0.012, gy + 0.018, gz + 0.03), rot=(0, 0, -38), mat='PaintRed', bevel=0, segs=1, name='needle')

    # ---- twin exhaust stacks at the back corners
    for sx in (-1, 1):
        x, z = sx * 0.62, -0.62
        L.cyl(0.08, 0.9, at=(x, 0.75, z), axis='y', mat='Iron', segs=12, name='stack')
        L.cyl(0.11, 0.08, at=(x, 1.22, z), axis='y', mat='Brass', segs=12, bevel=0.01, name='stack_cap')
        L.torus(0.085, 0.018, at=(x, 0.52, z), axis='y', mat='Brass', segs=12, ring=6, name='stack_band')

    # ---- sign gantry (the sign plank is procedural; it hangs between these posts at y≈2.25, z≈-0.82)
    for sx in (-1, 1):
        L.box((0.07, 2.3, 0.07), at=(sx * 0.95, 1.4, -0.82), mat='WoodDark', bevel=0.012, segs=1, uv=2, grain=1, name='post')
        L.box((0.12, 0.08, 0.12), at=(sx * 0.95, 2.55, -0.82), mat='Brass', bevel=0.012, segs=1, name='post_cap')
    L.box((2.0, 0.07, 0.07), at=(0, 2.5, -0.82), mat='WoodDark', bevel=0.012, segs=1, uv=2, grain=0, name='crossbar')
    for sx in (-1, 1):
        L.cyl(0.008, 0.16, at=(sx * 0.6, 2.42, -0.82), axis='y', mat='IronBlack', segs=4, name='chain')
