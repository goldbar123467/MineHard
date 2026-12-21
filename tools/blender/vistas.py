# The five vistas (see vistakit.py). Build:  python-with-bpy tools/blender/vistas.py [mine undertown …] [--preview DIR]
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from vistakit import Vista, TAU, lin  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'assets', 'models'))


def pol(deg, r, y=0.0):
    a = math.radians(deg)
    return Vector((math.sin(a) * r, y, math.cos(a) * r))


def arange(a, b, step):
    n = max(1, round(abs(b - a) / step))
    return [a + (b - a) * i / n for i in range(n + 1)]


# ================================================================================================= the mine
def mine(V):
    """The Old Workings: timber galleries round the cavern, miners' cabins, a waterwheel under a waterfall, crystals."""
    R = V.rng

    def gallery(a0, a1, y, rin, cabins=(), lamps=(), doors=()):
        seg = arange(a0, a1, 5)
        inn = [pol(a, rin) for a in seg]
        out = [pol(a, V.wall_r(a, y) + 0.25) for a in seg]
        V.deck([(p.x, p.z) for p in inn], [(p.x, p.z) for p in out], y)
        for a in seg[::2]:                      # knee braces into the rock
            p, w = pol(a, rin + 0.1, y - 0.15), pol(a, V.wall_r(a, y - 1.7) + 0.2, y - 1.7)
            V.beam(p, w, 0.16, color='dark', cuts=3)
            V.beam(pol(a, rin, y - 0.2), pol(a, V.wall_r(a, y - 0.2) + 0.2, y - 0.2), 0.16, color='dark', cuts=2)
        for a, w, h, wall, roof, sd in cabins:
            wr = min(V.wall_r(a - 4, y + 1), V.wall_r(a + 4, y + 1), V.wall_r(a, y + 1))
            d = 1.15
            back = min(wr + 0.45, rin + 0.55 + d)
            with V.at(pol(a, back, y), a + 180):
                V.house(w, h, d, wall, roof, seed=sd, door=True)
            V.lamp(pol(a, back - d - 0.5, y + 1.2), '#ffa648', 42, 5.5)
        for a in lamps:
            V.beam(pol(a, rin, y), pol(a, rin, y + 2.1), 0.09, color='wood2')
            V.beam(pol(a, rin + 0.05, y + 2.05), pol(a, rin - 0.4, y + 2.15), 0.07, color='wood2')
            p = pol(a, rin - 0.34, y + 2.1)
            V.lantern(p, 1.25, 0.2, power=75, r=7.5)
        for a in doors:                          # a timbered drift into the rock, lit from inside
            r = V.wall_r(a, y + 1) + 0.12
            with V.at(pol(a, r, y), a + 180):
                V.box((0, 1.0, -0.1), (1.35, 2.0, 0.1), '#c8641c', kind='glow')
                V.box((0, 0.75, -0.02), (0.9, 1.5, 0.06), '#ffb650', kind='glow')
                for s in (-1, 1):
                    V.beam((s * 0.72, 0, 0.08), (s * 0.62, 2.05, 0.08), 0.2, color='wood2', cuts=2)
                V.beam((-0.95, 2.1, 0.1), (0.95, 2.1, 0.1), 0.24, color='wood2')
                V.lamp((0, 1.2, 0.7), '#ff9a40', 45, 5)

    lo, hi = 5.2, 8.1
    P, C = 'plaster', 'cream'
    gallery(12, 78, lo, 14.55, cabins=[(28, 2.3, 1.75, P, 'red', 1), (62, 1.9, 1.7, 'wood', 'moss', 2)], lamps=[17, 45, 74], doors=[45])
    gallery(102, 168, lo, 14.55, cabins=[(122, 2.4, 1.8, C, 'blue', 3), (150, 2.0, 1.7, 'wood', 'red', 4)], lamps=[106, 137, 164], doors=[136])
    gallery(192, 256, lo, 14.55, cabins=[(208, 2.2, 1.8, P, 'green', 5), (236, 2.4, 1.75, C, 'red', 6)], lamps=[196, 222, 252], doors=[222])
    gallery(286, 348, lo, 14.55, cabins=[(302, 2.0, 1.7, 'wood', 'blue', 7), (330, 2.3, 1.8, P, 'moss', 8)], lamps=[290, 316, 344], doors=[316])
    for a0, a1, cab, lm, dr in ((120, 158, (133, 1.9, 1.55, P, 'red', 11), [124, 155], [147]), (202, 244, (228, 2.0, 1.55, C, 'blue', 12), [206, 240], [213]),
                                (30, 62, (40, 1.8, 1.5, 'wood', 'red', 13), [58], [50]), (296, 332, (322, 1.9, 1.5, P, 'green', 14), [300], [309])):
        gallery(a0, a1, hi, 13.75, cabins=[cab], lamps=lm, doors=dr)
    for a in (142, 218, 54, 306):                 # ladders between the levels
        V.ladder(pol(a, 14.3, lo), pol(a, 13.6, hi + 0.7))
    # rope bridge across the way to The Deep, the only gap you look straight at
    n = 16
    A, Bp = pol(168, 14.6, lo), pol(192, 14.6, lo)
    prev = None
    for i in range(n + 1):
        t = i / n
        c = A.lerp(Bp, t) - Vector((0, 0.5 * 4 * t * (1 - t), 0))
        V.box((c.x, c.y, c.z), (0.27, 0.06, 1.0), R.choice(['wood', 'pale', 'wood2']), yaw=(t - 0.5) * 16, roll=(0.5 - t) * 22)
        for s in (-0.5, 0.5):
            V.beam((c.x, c.y, c.z + s), (c.x, c.y + 0.85, c.z + s), 0.03, color='rope')
            if prev:
                for h in (0.85, 0.03):
                    V.beam((prev.x, prev.y + h, prev.z + s), (c.x, c.y + h, c.z + s), 0.035, color='rope')
        prev = c
    V.lantern((0, 5.3, -14.0), 1.2, 0.35, power=70, r=7)
    # clutter that says people live here
    for a, y, r in ((20, lo, 15.3), (36, lo, 15.0), (70, lo, 15.2), (112, lo, 15.2), (143, lo, 15.1), (158, lo, 15.2), (200, lo, 15.2), (228, lo, 15.0), (246, lo, 15.2), (296, lo, 15.2), (322, lo, 15.1), (340, lo, 15.3), (128, hi, 14.3), (235, hi, 14.3)):
        for k in range(R.randint(1, 3)):
            p = pol(a + R.uniform(-1.6, 1.6), r + R.uniform(-0.15, 0.15), y)
            with V.at(p, R.uniform(0, 360)):
                if R.random() < 0.55:
                    s = R.uniform(0.36, 0.52)
                    V.box((0, s / 2, 0), (s, s, s), 'pale')
                    for q in (-1, 1):
                        V.box((0, s / 2 + q * s * 0.42, s / 2 + 0.01), (s * 1.03, 0.07, 0.03), 'dark')
                else:
                    V.lathe([(0, 0), (0.2, 0), (0.26, 0.3), (0.2, 0.6), (0, 0.6)], 'wood', 8)
                    V.lathe([(0.235, 0.14), (0.262, 0.17), (0.25, 0.22)], 'iron', 8)
    for a0, a1, y in ((30, 44, lo + 2.0), (128, 137, lo + 1.9), (212, 221, lo + 1.9), (317, 328, lo + 1.9)):   # washing lines
        pts = V.rope(pol(a0, 14.55, y), pol(a1, 14.55, y), 0.12, 0.014)
        for q in pts[2:-2:2]:
            V.box((q.x, q.y - 0.27, q.z), (0.36, 0.5, 0.03), R.choice(['cream', 'red', 'blue', 'gold']), yaw=(a0 + a1) / 2)

    # ---- the falls: water off a rock lip behind Glimmer Pond, over a turning waterwheel's flume
    wr = V.wall_r(-90, 8.6)
    V.rock((-wr - 0.1, 9.0, 0.1), (1.5, 0.55, 1.9), 'stone2')
    for z, s in ((-1.7, 0.9), (1.8, 0.8), (-1.3, 0.6), (1.4, 0.55)):
        V.rock((-wr + 0.1, 9.0 - abs(z) * 0.3, z), (0.8, s, 0.6), 'stone')
    V.ribbon([(-wr + 1.0 - 0.55 * math.exp(-i * 0.5), 9.42 - i * 0.65 if i < 14 else 0.3, 0) for i in range(15)],
             [1.5 + 0.03 * i for i in range(15)], '#9fd8e8', side=(0, 0, 1), cols=4, bulge=0.2)
    V.ribbon([(-wr + 1.12, 9.3 - i * 0.65 if i < 14 else 0.3, -0.75) for i in range(15)], [0.4 + 0.02 * i for i in range(15)], '#c4ecf4', side=(0, 0, 1), cols=2)
    V.lamp((-13.6, 1.6, 0), '#58c8e8', 120, 9)
    V.lamp((-13.4, 7.6, 0), '#7ad8f0', 90, 8)
    for z in (-2.3, 2.4):
        V.rock((-15.4, 0.5, z), (0.9, 0.8, 0.8), 'stone2')
    # wheel: axle pointing at the cave centre, right beside the falls
    a = -76.5
    hub = pol(a, 14.5, 4.6)
    ax = Vector((hub.x, 0, hub.z)).normalized()
    with V.part('waterwheel', hub):
        ry = Vector((0, 1, 0)).cross(ax)
        f = lambda th, r, w: hub + (ry * math.cos(th) + Vector((0, 1, 0)) * math.sin(th)) * r + ax * w
        for w in (-0.42, 0.42):
            for r, q in ((2.0, 0.16), (1.45, 0.1)):
                for i in range(20):
                    V.beam(f(i / 20 * TAU, r, w), f((i + 1) / 20 * TAU, r, w), 0.09, q, 'wood2')
            for i in range(10):
                V.beam(hub + ax * w, f(i / 10 * TAU, 2.0, w), 0.1, color='wood')
        for i in range(20):
            th = i / 20 * TAU
            q = [f(th, 2.05, -0.42), f(th, 2.05, 0.42), f(th + 0.16, 1.5, 0.42), f(th + 0.16, 1.5, -0.42)]
            n = (q[1] - q[0]).cross(q[2] - q[0]).normalized() * 0.04
            V.poly([p + n for p in q] + [p - n for p in q], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (2, 6, 7, 3)], 'pale')
        V.cyl(hub - ax * 0.75, hub + ax * 0.75, 0.16, 'iron', n=8)
    for s in (-1, 1):                              # the wheel's frame
        o = hub + ry * (s * 1.25)
        for w in (-0.72, 0.8):
            V.beam(Vector((o.x, 0.2, o.z)) + ax * w, hub + ax * w + Vector((0, 0.1, 0)), 0.17, color='dark', cuts=5)
    c = pol(-83, 14.75, 7.05)                      # flume from the falls to the top of the wheel
    d0, d1 = Vector((-14.9, 7.35, 0.6)), hub + Vector((0, 2.35, 0))
    V.beam(d0, d1, 0.6, 0.07, 'wood', cuts=3)
    sd = (d1 - d0).cross(Vector((0, 1, 0))).normalized() * 0.3
    for s in (-1, 1):
        V.beam(d0 + sd * s + Vector((0, 0.12, 0)), d1 + sd * s + Vector((0, 0.12, 0)), 0.06, 0.26, 'wood2', cuts=3)
    sidev = sd.normalized()
    V.ribbon([d0.lerp(d1, i / 4) + Vector((0, 0.13, 0)) for i in range(5)] + [d1 + (d1 - d0).normalized() * 0.35 + Vector((0, -0.25, 0)), d1 + (d1 - d0).normalized() * 0.55 + Vector((0, -1.1, 0))], [0.48] * 7, '#a8dcea', side=sidev, cols=2, bulge=0.03)
    V.lantern(hub + Vector((0, 1.2, 0)) - ax * 1.1 + ry * 1.4, 1.1, 0.2, power=60, r=6)

    # ---- crystals: big druses growing out of the upper walls (they take the current rock's mood colour)
    for a, y, s in ((90, 8.2, 1.9), (178, 8.4, 2.3), (170, 9.8, 1.2), (188, 9.6, 1.3), (110, 9.2, 1.4), (250, 9.0, 1.7), (268, 10.2, 1.0), (75, 9.6, 1.2), (350, 8.8, 1.8), (12, 9.4, 1.4), (284, 9.4, 1.2)):
        r = V.wall_r(a, y)
        p = pol(a, r + 0.15, y)
        inward = Vector((-p.x + p.z * 0.5, 5.5, -p.z - p.x * 0.5)).normalized() if y < 9 else Vector((-p.x + p.z * 0.6, -13, -p.z - p.x * 0.6)).normalized()
        V.rock(p, (s * 0.42, s * 0.36, s * 0.42), 'stone2', sub=2)
        V.cluster(p, inward, s * 1.25, '#ffffff', 'accent', n=10)
        V.lamp(p + inward * (s + 0.4), '#ffffff', 26 * s, 4 + s * 1.6, accent=True)
    # ---- ore buckets on a cable high over the cave
    for nm, a0, a1, rr in (('bucket_a', 140, 330, 13.3), ('bucket_b', 218, 48, 13.3)):
        A, Bq = pol(a0, rr, 9.2), pol(a1, rr, 9.2)
        A.y, Bq.y = 9.3, 9.3
        V.tube([A, A.lerp(Bq, 0.5) + Vector((0, -0.25, 0)), Bq], 0.03, 'iron', 4)
        for e in (A, Bq):
            o = Vector((e.x, 0, e.z)).normalized()
            V.beam(e - Vector((0, 1.2, 0)), e + Vector((0, 0.35, 0)), 0.16, color='wood2')
            V.beam(e, Vector((o.x * 16.4, 8.9, o.z * 16.4)), 0.16, color='wood2')
            V.gear(e + Vector((0, 0.02, 0)), 0.24, axis=o.cross(Vector((0, 1, 0))), teeth=8, w=0.08, color='iron', spokes=4)
        m = A.lerp(Bq, 0.5)
        with V.part(nm, (m.x, 9.05, m.z)):
            with V.at((m.x, 9.05, m.z), math.degrees(math.atan2(Bq.x - A.x, Bq.z - A.z))):
                V.cyl((-0.03, 0.02, -0.14), (0.03, 0.02, -0.14), 0.09, 'steel', n=8)
                V.cyl((-0.03, 0.02, 0.14), (0.03, 0.02, 0.14), 0.09, 'steel', n=8)
                V.beam((0, 0, 0), (0, -0.55, 0), 0.05, color='iron')
                for s in (-1, 1):
                    V.beam((s * 0.36, -0.55, 0), (s * 0.36, -1.05, 0), 0.04, color='iron')
                V.beam((-0.36, -0.55, 0), (0.36, -0.55, 0), 0.05, color='iron')
                V.lathe([(0.0, -1.4), (0.24, -1.4), (0.36, -0.95), (0.33, -0.95), (0.0, -1.0)], 'copper', 9)
                for k in range(6):
                    V.rock((R.uniform(-0.18, 0.18), -0.92, R.uniform(-0.18, 0.18)), 0.12, R.choice(['stone', 'gold', 'copper']), sub=1)
    # roots hanging from the ceiling
    for i in range(16):
        a, r = R.uniform(0, 360), R.uniform(9, 14)
        p = pol(a, r)
        y = V.ceil(p.x, p.z) + 0.15
        L = R.uniform(0.9, 2.4)
        V.tube([(p.x + math.sin(k * 1.3 + i) * 0.12 * k, y - L * k / 5, p.z + math.cos(k * 1.7 + i) * 0.1 * k) for k in range(6)], 0.07, 'dark', 4, r1=0.012)


# ================================================================================================= Undertown
def undertown(V):
    """Lantern Terraces: cliff houses stacked up the walls behind the town, bridges, a crystal sky and the mail airship."""
    R = V.rng
    walls = ['plaster', 'cream', 'cloth', 'plaster', 'wood']
    roofs = ['red', 'blue', 'green', 'teal', 'purple', 'copper']

    def terrace(p0, p1, face, y, n, sd, depth=2.3, big=1.0):
        """A shelf of houses along the straight wall from p0 to p1 ((x, z)), facing `face` degrees."""
        fa = math.radians(face)
        fx, fz = math.sin(fa), math.cos(fa)
        seg = 8
        pts = [Vector((p0[0] + (p1[0] - p0[0]) * i / seg, 0, p0[1] + (p1[1] - p0[1]) * i / seg)) for i in range(seg + 1)]
        wallp = []
        for p in pts:
            h = V.wall(p.x + fx * 8, p.z + fz * 8, -fx, -fz, y + 0.8)
            wallp.append(Vector((h.x, 0, h.z)) if h else p)
        # the shelf follows the most inset wall point so no house is swallowed
        base = max((w.x * fx + w.z * fz) for w in wallp)
        line = [Vector((p.x, 0, p.z)) - Vector((fx, 0, fz)) * (p.x * fx + p.z * fz - base) for p in pts]
        front = [q + Vector((fx, 0, fz)) * depth for q in line]
        back = [q - Vector((fx, 0, fz)) * 1.2 for q in line]
        V.deck([(q.x, q.z) for q in front], [(q.x, q.z) for q in back], y, plank=0.62)
        for i in range(0, seg + 1):
            f, b = front[i], back[i]
            V.beam((f.x, y - 0.15, f.z), (b.x, y - 2.6, b.z), 0.24, color='dark', cuts=3)
        along = (line[-1] - line[0])
        for i in range(n):
            t = (i + 0.5) / n + R.uniform(-0.12, 0.12) / n
            q = line[0] + along * t
            w = min(along.length / n * 0.8, R.uniform(2.3, 3.3)) * big
            rows = 2 if R.random() < 0.55 else 1
            with V.at((q.x - fx * 0.7, y, q.z - fz * 0.7), face):
                V.house(w, 1.55 * rows + R.uniform(0, 0.3), depth * 0.62 + 0.7, R.choice(walls), R.choice(roofs), rows, seed=sd + i, door=True, lit=0.85, flowers=0)
            q2 = q + Vector((fx, 0, fz)) * (depth + 0.7)
            V.lamp((q2.x, y + 1.3, q2.z), '#ffac58', 150, 9)
        for i in range(0, seg + 1, 2):
            f = front[i]
            V.beam((f.x, y, f.z), (f.x, y + 1.9, f.z), 0.09, color='wood2')
            V.lantern((f.x, y + 1.95, f.z), 1.4, 0.05, light=i % 4 == 0, power=110, r=7)
        return front

    W, D = 34.0, 26.0
    a = terrace((-30, -D), (-10.5, -D), 0, 7.6, 6, 10)
    b = terrace((10.5, -D), (30, -D), 0, 7.6, 6, 30)
    c = terrace((-8, -D), (8, -D), 0, 9.6, 5, 50, big=0.95)
    l = terrace((-W, -19), (-W, 20), 90, 7.9, 10, 70)
    r = terrace((W, 20), (W, -19), -90, 7.9, 10, 90)
    f1 = terrace((-28, D), (-8, D), 180, 7.4, 5, 110)
    f2 = terrace((8, D), (28, D), 180, 7.4, 5, 130)
    # stairs between the side terraces and the high middle one
    for s, q in ((-1, a[-1]), (1, b[0])):
        e = Vector((s * 8.0, 9.6, q.z - 0.7))
        st = Vector((q.x, 7.6, q.z - 0.7))
        for k in range(9):
            p = st.lerp(e, (k + 0.5) / 9)
            V.box((p.x, p.y, p.z), (0.42, 0.08, 1.1), 'pale')
        for zz in (-0.55, 0.55):
            V.beam(st + Vector((0, -0.1, zz)), e + Vector((0, -0.1, zz)), 0.12, 0.2, 'dark', cuts=3)
            V.beam(st + Vector((0, 0.9, zz)), e + Vector((0, 0.9, zz)), 0.07, color='wood', cuts=3)
    # rope bridges cutting the corners
    for p, q in ((l[0], a[0]), (b[-1], r[-1]), (l[-1], f1[0]), (f2[-1], r[0])):
        p, q = Vector((p.x, 7.85, p.z)), Vector((q.x, 7.6, q.z))
        n = max(6, int((q - p).length / 0.45))
        prev = None
        yaw = math.degrees(math.atan2(q.x - p.x, q.z - p.z))
        sd = Vector((math.cos(math.radians(yaw)), 0, -math.sin(math.radians(yaw)))) * 0.55
        for i in range(n + 1):
            t = i / n
            m = p.lerp(q, t) - Vector((0, 0.7 * 4 * t * (1 - t), 0))
            V.box((m.x, m.y, m.z), (1.1, 0.06, 0.36), R.choice(['wood', 'pale']), yaw=yaw)
            for s in (-1, 1):
                if prev:
                    V.beam(prev + sd * s + Vector((0, 0.9, 0)), m + sd * s + Vector((0, 0.9, 0)), 0.04, color='rope')
                if i % 2 == 0:
                    V.beam(m + sd * s, m + sd * s + Vector((0, 0.9, 0)), 0.035, color='rope')
            prev = m
    # crystal sky: clusters of pale blue / rose crystals in the vault, like constellations
    for i in range(34):
        x, z = R.uniform(-29, 29), R.uniform(-21, 21)
        y = V.ceil(x, z, 6)
        s = R.uniform(0.5, 1.5)
        col = R.choice(['#7fc8ff', '#a8b8ff', '#ffa8d8', '#8af0e0', '#ffd890'])
        V.cluster((x, y + 0.1, z), (R.uniform(-0.3, 0.3), -1, R.uniform(-0.3, 0.3)), s, col, 'glow', n=5)
        if i % 2 == 0:
            V.lamp((x, y - s - 0.7, z), col, 130 * s, 7 + 3 * s)
    # giant hanging lantern-pods over the yard's edges
    for x, z, L in ((-20, 4, 3.0), (20, 4, 3.3), (-12, -9, 2.6), (12, -9, 2.9), (-14, 16, 2.7), (14, 16, 2.4), (0, -14, 2.2)):
        y = V.ceil(x, z, 6)
        V.cyl((x, y + 0.2, z), (x, y - L, z), 0.03, 'iron', n=4)
        with V.at((x, y - L, z)):
            V.lathe([(0.05, 0.1), (0.5, -0.05), (0.62, -0.18), (0.5, -0.2)], 'brass', 10)
            V.lathe([(0.45, -0.2), (0.56, -0.5), (0.46, -0.85), (0.2, -1.0)], '#ff9c40', 10, 'glow')
            for k in range(5):
                th = k / 5 * TAU
                V.tube([(math.sin(th) * q, w, math.cos(th) * q) for q, w in ((0.5, -0.18), (0.61, -0.5), (0.5, -0.87), (0.2, -1.05))], 0.025, 'brass', 4)
            V.lathe([(0.24, -1.0), (0.16, -1.1), (0.02, -1.25)], 'brass', 8)
            V.lamp((0, -1.5, 0), '#ffa850', 260, 10, halo=True)
    # ---- the mail airship (moves in the game): authored at the vault's centre
    H = 10.6
    with V.part('airship', (0, H, 0)):
        with V.at((0, H, 0)):
            n = 14
            gore = ['cream', 'red', 'cream', 'gold', 'cream', 'red', 'cream', 'gold']
            prof = [(0.05, -3.0), (0.62, -2.6), (1.05, -1.8), (1.28, -0.7), (1.3, 0.3), (1.12, 1.4), (0.72, 2.3), (0.3, 2.8), (0.04, 2.95)]
            ng = 16
            for g in range(ng):
                t0, t1 = g / ng * TAU, (g + 1) / ng * TAU
                vs = [(math.sin(t) * rr, 0.9 + math.cos(t) * rr * 0.95, -zz) for rr, zz in prof for t in (t0, t1)]
                V.poly(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], gore[g % 8], jitter=0.03)
            for zz, rr in ((-1.8, 1.07), (0.3, 1.32), (1.6, 1.06)):
                V.tube([(math.sin(k / 16 * TAU) * rr, 0.9 + math.cos(k / 16 * TAU) * rr * 0.95, -zz) for k in range(16)], 0.035, 'brass', 4, closed=True)
            for th in (0, 90, 180, 270):          # tail fins
                s, c2 = math.sin(math.radians(th)), math.cos(math.radians(th))
                V.poly([(s * rr + c2 * o, 0.9 + c2 * rr - s * o, zz) for rr, zz in ((0.5, -1.9), (1.5, -2.6), (1.5, -3.1), (0.25, -2.7)) for o in (-0.03, 0.03)],
                       [(0, 2, 4, 6), (7, 5, 3, 1), (0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6)], 'red')
            V.box((0, -0.95, 0.1), (0.72, 0.5, 2.0), 'wood', cuts=3)     # gondola
            V.box((0, -1.22, 0.1), (0.5, 0.14, 1.7), 'dark')
            V.box((0, -0.68, 0.1), (0.8, 0.06, 2.1), 'pale')
            for s in (-1, 1):
                for zz in (-0.5, 0.05, 0.6):
                    V.box((s * 0.37, -0.92, zz + 0.1), (0.03, 0.24, 0.3), '#ffc060', kind='glow')
                for zz in (-0.75, 0.95):
                    V.beam((s * 0.34, -0.65, zz), (s * 0.75, 0.2, zz), 0.035, color='rope')
            V.box((0, -0.92, 1.12), (0.45, 0.22, 0.03), '#ffc060', kind='glow')
            for k, (x, z) in enumerate(((-0.2, -0.6), (0.15, -0.3), (-0.1, 0.5))):
                V.box((x, -0.55, z), (0.3, 0.22, 0.3), ['pale', 'blue', 'cloth'][k])
            V.lantern((0, -0.62, 1.3), 0.9, 0.08, light=False)
            V.lamp((0, -2.2, 0.6), '#ffb860', 90, 1)
            V.lamp((0, 1.0, 4.4), '#ffb860', 160, 1)
            V.lamp((3.0, -0.4, 0), '#ffb860', 130, 1)
            V.lamp((-3.0, -0.4, 0), '#ffb860', 130, 1)
            ship = V.lamps[-4:]
    for q in ship:
        q['bake'] = 1
    with V.part('propeller', (0, H - 0.95, -1.15)):
        with V.at((0, H - 0.95, -1.15)):
            V.cyl((0, 0, -0.12), (0, 0, 0.18), 0.07, 'brass', n=8)
            for k in range(3):
                th = k / 3 * TAU
                V.beam((0, 0, -0.05), (math.cos(th) * 0.55, math.sin(th) * 0.55, -0.05), 0.16, 0.03, 'pale')


# ================================================================================================= The Deep
def arena(V):
    """The Wyrm's Rest: a colossal skeleton coiled round the arena, skull over the far wall, lava falls in the corners."""
    R = V.rng
    bone = lambda: R.choice(['bone', 'bone', 'bone2'])
    # ---- skull: back wall, looking down at the player
    with V.at((0, 4.75, -11.1), 0, 1.6):
        with V.at((0, 0, 0), 0, 1, Matrix.Rotation(math.radians(16), 4, 'X')):
            # one loft from the crest to the snout: broad brow, pinched muzzle, flared nose
            secs = [(-1.6, 0.75, 0.6, 0.85), (-1.1, 1.3, 0.9, 0.85), (-0.3, 1.42, 0.95, 0.72), (0.35, 1.2, 0.74, 0.5), (0.9, 0.78, 0.5, 0.28), (1.7, 0.6, 0.38, 0.1), (2.5, 0.56, 0.36, 0.0), (3.0, 0.5, 0.33, -0.04), (3.3, 0.26, 0.16, -0.1)]
            n = 14
            vs = []
            for z, hw, hh, y in secs:
                for k in range(n):
                    t = k / n * TAU
                    cx, sy = math.cos(t), math.sin(t)
                    vs.append((cx * hw * (1 - 0.3 * max(0, sy)), y + sy * hh * (0.5 if sy < 0 else 1), z))
            V.poly(vs, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(secs) - 1) for k in range(n)] + [tuple(range(n))[::-1], tuple(range((len(secs) - 1) * n, len(secs) * n))], 'bone')
            V.tube([(0, 1.62, -0.9), (0, 1.5, 0.1), (0, 0.86, 0.95), (0, 0.55, 1.8), (0, 0.42, 2.7)], [0.1, 0.17, 0.13, 0.1, 0.05], 'bone2', 6)   # ridge down the muzzle
            for i in range(6):
                V.crystal((0, 1.6 - i * 0.03, -1.4 + i * 0.32), (0, 1, -0.7), 0.75 - i * 0.09, 0.12, 'bone2', None, 5)
            for s in (-1, 1):
                V.rock((s * 0.86, 0.92, 0.62), (0.36, 0.26, 0.34), 'soot')                   # deep slanted sockets
                V.rock((s * 0.9, 0.9, 0.9), (0.17, 0.115, 0.13), '#ff5a14', kind='glow')
                V.tube([(s * 0.36, 1.12, 1.02), (s * 0.85, 1.33, 0.88), (s * 1.3, 1.42, 0.45)], [0.1, 0.19, 0.12], 'bone', 6)      # angry brow
                V.tube([(s * 0.62, 0.42, 1.25), (s * 1.12, 0.5, 0.75), (s * 1.42, 0.62, 0.0), (s * 1.62, 0.85, -0.7), (s * 2.0, 1.3, -1.2)], [0.09, 0.17, 0.2, 0.17, 0.03], 'bone', 6)  # cheekbone → spur
                V.tube([(s * 0.85, 1.35, -0.55), (s * 1.6, 1.6, -0.75), (s * 2.35, 1.5, -0.45), (s * 2.9, 1.05, 0.25), (s * 3.05, 0.5, 1.05), (s * 2.8, 0.15, 1.7)], [0.36, 0.32, 0.26, 0.19, 0.11, 0.02], 'bone2', 8)   # ram-curled horns
                for i in range(5):                                                           # rings on the horn
                    t = 0.12 + i * 0.13
                    c = Vector((s * (0.85 + 2.2 * t), 1.42 + 0.25 * math.sin(t * 3.0), -0.6 - 0.15 * math.sin(t * 5)))
                    V.crystal(c, (s * 0.2, 1, -0.4), 0.42 - i * 0.05, 0.09, 'bone', None, 4)
                V.rock((s * 0.24, 0.22, 3.1), (0.12, 0.08, 0.14), 'soot', sub=1)             # nostrils
                for i in range(9):                                                           # upper fangs
                    z = 0.85 + i * 0.27
                    hw = 0.8 if i == 0 else 0.62 - 0.008 * i
                    V.crystal((s * hw * 0.88, 0.02 - i * 0.012, z), (s * 0.06, -1, 0.12), (0.4, 0.3, 0.36, 0.28, 0.34, 0.3, 0.42, 0.74, 0.5)[i], 0.085, 'cream', None, 5)
        for s in (-1, 1):                                                                    # lower jaw, hanging open
            V.tube([(s * 1.3, 0.35, -1.0), (s * 1.22, -0.45, -0.6), (s * 0.95, -0.85, 0.5), (s * 0.55, -0.98, 1.9), (s * 0.3, -0.98, 2.5), (0, -0.96, 2.66)], [0.24, 0.23, 0.17, 0.14, 0.15, 0.15], 'bone', 7)
            for i in range(7):
                t = i / 6
                V.crystal((s * (0.92 - t * 0.6), -0.88 - 0.06 * t, 0.65 + t * 1.85), (s * 0.05, 1, 0.1), 0.3 + (0.3 if i == 6 else 0) + 0.06 * (i % 2), 0.075, 'cream', None, 5)
    V.lamp((0, 2.4, -8.6), '#ff6a28', 130, 8)
    V.lamp((-2.2, 6.6, -5.4), '#ffd0a0', 210, 8)
    V.lamp((2.6, 5.2, -5.0), '#ffc890', 110, 8)
    for s in (-1, 1):
        V.lamp((s * 8.5, 5.4, -4), '#ffc090', 120, 7)
        V.lamp((s * 8.5, 5.0, 4), '#ffc090', 110, 7)
    # ---- spine: from the skull round both walls (two coils), ribs clawing over the arena
    def coil(s):
        P = []
        for i in range(27):
            t = i / 26
            if t < 0.22:
                u = t / 0.22
                P.append(Vector((s * (2.4 + u * 7.0), 6.7 - 0.2 * math.sin(u * math.pi), -13.0 + 0.4 * u)))
            else:
                u = (t - 0.22) / 0.78
                P.append(Vector((s * (9.4 + 3.6 * min(1, u * 5)), 6.6 - u * 2.6 + 0.35 * math.sin(u * 9), -12.6 + max(0, u * 5 - 0.4) * 0.6 + u * 18)))
        return P
    for s in (-1, 1):
        P = coil(s)
        for i in range(len(P) - 1):
            t = i / len(P)
            r = 0.36 * (1 - t * 0.72)
            a, b = P[i], P[i + 1]
            d = (b - a).normalized()
            V.tube([a, a.lerp(b, 0.25), a.lerp(b, 0.75), b.lerp(a, 0.08)], [r * 0.8, r * 1.12, r * 1.12, r * 0.8], bone(), 8)
            V.crystal(a.lerp(b, 0.5), Vector((0, 1, 0)) - d * 0.5, r * 2.5, r * 0.34, 'bone2', None, 4)
            inward = Vector((-a.x, 0, -a.z)).normalized()
            if 5 < i < 20 and i % 2 == 0:
                L = 3.1 * (1 - abs(i - 12) / 13)
                q = a
                V.tube([q, q + inward * L * 0.42 + Vector((0, 0.42, 0)), q + inward * L * 0.8 + Vector((0, -0.35, 0)), q + inward * L * 0.86 + Vector((0, -1.35, 0)), q + inward * L * 0.6 + Vector((0, -2.1, 0))], [r * 0.5, r * 0.46, r * 0.38, r * 0.28, 0.03], bone(), 6)
    # ---- lava falls in the four corners
    for x, z, w in ((-10.4, -12.3, 1.5), (10.4, -12.3, 1.5), (-12.6, 9.6, 1.0), (12.6, 9.6, 1.0)):
        d = Vector((x, 0, z)).normalized()
        h = V.wall(x * 0.6, z * 0.6, d.x, d.z, 5.6) or Vector((x, 0, z))
        p = Vector((h.x, 0, h.z)) - d * 0.35
        side = Vector((d.z, 0, -d.x))
        V.ribbon([p - d * (0.5 * (1 - math.exp(-i * 0.6))) + Vector((0, 6.0 - i * 0.62, 0)) for i in range(11)], [w * (0.8 + 0.04 * i) for i in range(11)], '#ff6a1c', side=side, cols=4, bulge=0.16)
        V.rock(p + d * 0.2 + Vector((0, 6.1, 0)), (0.9, 0.5, 0.9), 'stone2')
        for q in (-1, 1):
            V.rock(p + side * (w * 0.62 * q) + Vector((0, 5.7, 0)), (0.42, 0.7, 0.42), 'soot')
            V.rock(p + side * (w * 0.85 * q) - d * 0.5 + Vector((0, 0.2, 0)), (0.5, 0.42, 0.5), 'soot')
        V.lamp(p - d * 1.3 + Vector((0, 1.0, 0)), '#ff5a14', 190, 8.5)
        V.lamp(p - d * 1.1 + Vector((0, 4.4, 0)), '#ff6a1c', 150, 7.5)
    # ember crystals in the rock + broken chains
    for i in range(15):
        a = i / 15 * 360 + R.uniform(-8, 8)
        d = pol(a, 1)
        h = V.wall(0, 0, d.x, d.z, R.uniform(3.6, 6.4))
        if not h or abs(h.x) < 4.5 and h.z < 0:
            continue
        s = R.uniform(0.6, 1.25)
        V.cluster(h + d * 0.1, -d + Vector((0, 0.25, 0)), s, R.choice(['#ff3a14', '#ff5a1c', '#e0203a']), 'glow', n=6)
        V.lamp(h - d * (s + 0.3), '#ff3c14', 45 * s, 4.5)


# ================================================================================================= Polishing Works
def factory(V):
    """The Great Clockwork: a wall of turning brass, an overhead line shaft, a rose window lit from behind."""
    R = V.rng
    zb = -6.95          # the vault curves in above 4 m: the clockwork stands on its own frame in front of it
    dy = -0.42
    # ---- masonry + iron frame the gears hang on
    for x in (-9.2, -5.4, 5.4, 9.2):
        V.box((x, 4.75, zb - 0.1), (0.42, 2.1, 0.45), 'stone', cuts=5)
        V.box((x, 3.75, zb - 0.1), (0.62, 0.2, 0.65), 'stone2')
        V.beam((x, 3.7, zb), (x, 2.9, zb - 1.2), 0.2, color='iron', cuts=2)
    V.beam((-9.7, 3.68, zb + 0.1), (9.7, 3.68, zb + 0.1), 0.24, 0.2, 'iron', cuts=16)
    for x in range(-9, 10):
        V.cyl((x, 3.68, zb + 0.2), (x, 3.68, zb + 0.26), 0.05, 'brass', n=6)
    # ---- rose window in the middle: brass tracery over glowing glass
    wc = Vector((0, 4.8, zb - 0.02))
    with V.at(wc, 0, 0.7):
        cols = ['#d88418', '#c03010', '#128088', '#d89a20', '#98205c', '#2458b0']
        for i in range(12):
            t0, t1 = i / 12 * TAU, (i + 1) / 12 * TAU
            for r0, r1, k in ((0.32, 0.86, 0), (0.9, 1.42, 3)):
                vs = [(math.sin(t) * rr, math.cos(t) * rr, 0.05) for rr in (r0, r1) for t in (t0, (t0 + t1) / 2, t1)]
                V.poly(vs, [(0, 1, 4, 3), (1, 2, 5, 4)], cols[(i + k) % 6], 'glow')
            V.beam((math.sin(t0) * 0.3, math.cos(t0) * 0.3, 0.09), (math.sin(t0) * 1.5, math.cos(t0) * 1.5, 0.09), 0.05, color='brass')
        V.poly([(math.sin(i / 12 * TAU) * 0.3, math.cos(i / 12 * TAU) * 0.3, 0.06) for i in range(12)], [tuple(range(12))], '#f0c060', 'glow')
        for r, w in ((0.3, 0.05), (0.88, 0.05), (1.46, 0.09), (1.62, 0.14)):
            V.tube([(math.sin(i / 28 * TAU) * r, math.cos(i / 28 * TAU) * r, 0.1) for i in range(28)], w, 'brass' if w < 0.1 else 'stone', 6, closed=True)
    V.lamp((0, 5.35, zb + 1.7), '#ffb860', 200, 8)
    V.lamp((-1.9, 5.0, zb + 1.2), '#e8562a', 40, 5)
    V.lamp((1.9, 5.0, zb + 1.2), '#3cb8c0', 50, 5)
    # ---- the gear train: meshing radii (pitch) → the game turns them with ratio -r0/r1
    gears = [('gear_0', -3.25, 5.3, 1.05, 21, 'brass'), ('gear_1', -4.93, 5.72, 0.68, 14, 'copper'), ('gear_2', -6.4, 4.72, 1.1, 22, 'steel'), ('gear_3', -8.02, 4.28, 0.58, 12, 'brass'),
             ('gear_4', 3.25, 5.3, 1.05, 21, 'brass'), ('gear_5', 4.93, 5.72, 0.68, 14, 'copper'), ('gear_6', 6.4, 4.72, 1.1, 22, 'steel'), ('gear_7', 8.02, 4.28, 0.58, 12, 'brass')]
    for i, (nm, x, y, r, t, c) in enumerate(gears):
        y += dy
        z = zb + 0.42 + (0.03 if i % 2 else 0)
        with V.part(nm, (x, y, z)):
            V.gear((x, y, z), r, (0, 0, 1), t, 0.16, c, spokes=6 if r > 1 else 4, phase=2 if i % 2 else 0)
        V.cyl((x, y, zb - 0.9), (x, y, z), 0.09, 'steel', n=8)
        if i in (0, 2, 4, 6):
            V.lamp((x, y - 0.4, zb + 2.0), '#ffb060', 80, 6)
    # ---- overhead line shafts down both sides, pulleys and hanging lamps
    for s in (-1, 1):
        x = s * 7.4
        nm = 'shaft_l' if s < 0 else 'shaft_r'
        with V.part(nm, (x, 5.55, 0)):
            V.cyl((x, 5.55, -6.4), (x, 5.55, 6.6), 0.07, 'steel', n=8)
            for z, r in ((-5.6, 0.42), (-2.4, 0.3), (0.8, 0.5), (3.9, 0.34)):
                V.gear((x, 5.55, z), r, (0, 0, 1), 10, 0.2, 'wood' if r > 0.4 else 'copper', spokes=4)
        for z in (-6.2, -4.0, -0.8, 2.4, 6.2):
            y = V.ceil(x, z)
            V.beam((x, 5.42, z), (x, y + 0.2, z), 0.11, color='iron', cuts=2)
            V.box((x, 5.53, z), (0.28, 0.3, 0.18), 'iron')
        for z in (-2.4, 2.4):
            V.lantern((s * 6.6, V.ceil(s * 6.6, z) + 0.1, z), 1.5, V.ceil(s * 6.6, z) - 4.7, power=70, r=7)
        # drive belts from the shaft down to the wall benches
        for z, r in ((-5.6, 0.42), (0.8, 0.5)):
            for q in (-r, r):
                V.beam((x + q, 5.55, z), (s * 9.7 + q * 0.4, 2.6, z), 0.12, 0.02, 'dark', cuts=4)
        # side gallery: a riveted catwalk with gem jars on its shelf
        w = min(abs(V.wall(0, z, s, 0, 4.6).x) for z in (-4, 0, 4))
        V.deck([(s * (w - 0.9), z) for z in (-6, -3, 0, 3, 6)], [(s * (w + 0.5), z) for z in (-6, -3, 0, 3, 6)], 4.35, 'wood', plank=0.3)
        for z in (-6, -3, 0, 3, 6):
            V.beam((s * (w - 0.9), 4.2, z), (s * (w + 0.4), 3.2, z), 0.12, color='iron', cuts=2)
        for i in range(17):
            z = -5.7 + i * 0.7
            with V.at((s * (w - 0.15), 4.35, z)):
                h = R.uniform(0.3, 0.55)
                V.lathe([(0.0, 0.0), (0.17, 0.0), (0.18, h), (0.11, h + 0.07)], R.choice(['#ff5a8a', '#4ae0c0', '#5a9aff', '#ffc83c', '#b070ff', '#ff7a3c']), 8, 'glow')
                V.lathe([(0.12, h + 0.05), (0.13, h + 0.14), (0, h + 0.15)], 'brass', 8)
        for z in (-4, 0, 4):
            V.lamp((s * (w - 1.3), 5.2, z), '#ffa858', 55, 6)
    # ---- copper pipes and a steam organ over the exit
    for i in range(11):
        x = (i - 5) * 0.42
        h = 1.25 - abs(i - 5) * 0.12
        V.cyl((x, 4.75, 7.6), (x, 4.75 + h, 7.6), 0.15, 'copper', n=8)
        V.cyl((x, 4.75 + h, 7.6), (x, 4.82 + h, 7.6), 0.19, 'brass', n=8)
    V.box((0, 4.72, 7.6), (5.0, 0.2, 0.5), 'wood2', cuts=6)
    V.lamp((0, 5.2, 6.0), '#ffb060', 70, 6)


# ================================================================================================= Gem Market
def market(V):
    """The Geode: the hall sits inside a giant split amethyst; balconies, awnings and paper lanterns over the stalls."""
    R = V.rng
    gem = ['#9a5cf0', '#b878ff', '#7a48e0', '#d088ff', '#c46af0']
    # ---- amethyst teeth lining the vault: dense at the back, thinning toward the door
    for i in range(210):
        a = R.uniform(0, 360)
        d = pol(a, 1)
        y = R.uniform(4.7, 7.0)
        h = V.wall(0, 0, d.x, d.z, y)
        if not h:
            continue
        back = max(0, -h.z) / 9
        if R.random() > 0.3 + 0.75 * back:
            continue
        if h.z > 6 and abs(h.x) < 3:
            continue
        s = R.uniform(0.45, 1.0) + back * R.uniform(0, 0.8)
        side = Vector((h.z, 0, -h.x)).normalized() * R.uniform(-1.1, 1.1)
        dn = (Vector((0, 1.0, 0)) - h).normalized() * 0.75 + side + Vector((0, -R.uniform(0.1, 0.9), 0))
        dn.normalize()
        V.crystal(h - dn * 0.05, dn, s * 1.25, s * 0.15, R.choice(gem), 'glow' if R.random() < 0.42 else None)
    # the split geode over the middle stall: agate rings round a glowing heart
    with V.at((0, 5.2, -7.5), 0, 0.88):
        for r0, r1, z, c in ((1.75, 2.15, 0.1, 'stone2'), (1.5, 1.78, 0.16, 'cream'), (1.3, 1.53, 0.2, '#7a3a8a'), (1.12, 1.33, 0.22, '#e8d0f0'), (0.95, 1.15, 0.22, '#5a2a90')):
            n = 26
            wob = lambda i: 1 + 0.05 * math.sin(i * 1.7) + 0.04 * math.cos(i * 2.9)
            vs = [(math.sin(i / n * TAU) * r * wob(i % n) * 1.25, math.cos(i / n * TAU) * r * wob(i % n) * 0.78, zz) for r, zz in ((r0, z - 0.12), (r0, z), (r1, z), (r1, z - 0.3)) for i in range(n)]
            V.poly(vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)], c)
        for i in range(46):
            t, r = R.uniform(0, TAU), math.sqrt(R.random()) * 1.05
            x, y = math.sin(t) * r * 1.25, math.cos(t) * r * 0.78
            V.crystal((x, y, -0.15), (-x * 0.35, -y * 0.35, 1), R.uniform(0.35, 0.8), 0.13, R.choice(gem + ['#ffd0ff']), 'glow')
    V.lamp((0, 5.2, -5.4), '#c080ff', 230, 9)
    # ---- balconies of the traders' guild, either side of the geode and along the walls
    def balcony(p, face, w, sd, y=4.2):
        with V.at((p[0], y, p[1]), face):
            V.box((0, -0.08, 0.55), (w + 0.5, 0.14, 1.5), 'wood2', cuts=3)
            for x in (-w / 2, w / 2):
                V.beam((x, -0.15, 1.15), (x, -1.0, -0.1), 0.13, color='dark', cuts=2)
            n = int(w / 0.22)
            for i in range(n + 1):
                x = -w / 2 - 0.15 + (w + 0.3) * i / n
                V.beam((x, 0, 1.24), (x, 0.62, 1.24), 0.045, color='brass')
            V.beam((-w / 2 - 0.2, 0.66, 1.24), (w / 2 + 0.2, 0.66, 1.24), 0.09, color='wood')
            V.box((0, 0.95, -0.15), (w, 1.9, 0.5), 'plaster', cuts=3)
            for x in (-w * 0.27, w * 0.27):
                V.box((x, 0.95, 0.11), (0.62, 1.35, 0.04), '#ffb04a', kind='glow')
                V.box((x, 0.95, 0.14), (0.05, 1.35, 0.04), 'dark')
                V.box((x, 1.15, 0.14), (0.62, 0.05, 0.04), 'dark')
                for s in (-1, 1):
                    V.box((x + s * 0.42, 0.95, 0.14), (0.2, 1.4, 0.05), ['teal', 'purple', 'red', 'green'][sd % 4])
            c = [('red', 'cream'), ('teal', 'cream'), ('purple', 'gold'), ('green', 'cream')][sd % 4]
            k = 8
            for i in range(k):                    # striped awning
                x0, x1 = -w / 2 - 0.1 + (w + 0.2) * i / k, -w / 2 - 0.1 + (w + 0.2) * (i + 1) / k
                V.poly([(x0, 2.05, 0.05), (x1, 2.05, 0.05), (x1, 1.62, 1.05), (x0, 1.62, 1.05), (x0, 1.45, 1.07), (x1, 1.45, 1.07), (x0, 2.0, 0.05), (x1, 2.0, 0.05), (x1, 1.57, 1.03), (x0, 1.57, 1.03)],
                       [(3, 2, 1, 0), (4, 5, 2, 3), (6, 7, 8, 9)], c[i % 2], jitter=0.03)
            for i in range(9):
                V.rock((-w / 2 + w * i / 8, 0.1 + R.uniform(0, 0.08), 1.36), 0.13, R.choice(['leaf', 'leaf', 'pink', 'gold', 'purple']), sub=1)
            V.lamp((0, 1.1, 2.0), '#ffb468', 75, 6)
    balcony((-5.4, -7.95), 0, 2.7, 0)
    balcony((5.4, -7.95), 0, 2.7, 1)
    for s in (-1, 1):
        w = abs(V.wall(0, -2.6, s, 0, 5.0).x)
        balcony((s * (w - 0.75), -2.7), -90 * s, 2.5, 2 if s < 0 else 3)
        w = abs(V.wall(0, 3.2, s, 0, 5.0).x)
        balcony((s * (w - 0.75), 3.2), -90 * s, 2.5, 3 if s < 0 else 0)
    # ---- paper lanterns: colour drifting under the vault
    cols = ['#e8301c', '#f08a14', '#1ca088', '#e8408c', '#f0a824', '#6048e0']
    for i, (x, z, L) in enumerate(((-8, -4.6, 1.5), (-5.2, 0.4, 1.0), (-7.6, 5.0, 1.4), (-2.6, -5.6, 0.9), (2.6, -5.6, 1.1), (5.2, 0.4, 0.9), (8, -4.6, 1.3), (7.6, 5.0, 1.5), (-2.7, 5.6, 1.0), (2.7, 5.6, 1.2), (-9, 0.2, 1.7), (9, 0.2, 1.6))):
        y = V.ceil(x, z)
        r = 0.34 + 0.08 * (i % 3)
        V.cyl((x, y + 0.2, z), (x, y - L, z), 0.012, 'iron', n=3)
        with V.at((x, y - L, z)):
            q = [(0.12, 0), (0.75, -0.25), (1, -0.8), (0.75, -1.35), (0.12, -1.6)]
            V.lathe([(a * r, b * r) for a, b in q], cols[i % 6], 10, 'glow', colors=[tuple(c * k for c in lin(cols[i % 6])) for k in (0.3, 0.75, 0.85, 0.45)])
            for k, (a, b) in enumerate(((0.16, 0.02), (0.16, -1.62))):
                V.cyl((0, b * r - 0.03, 0), (0, b * r + 0.03, 0), a * r, 'brass', n=8)
            for k in range(3):
                V.beam(((k - 1) * 0.03, -1.62 * r, 0), ((k - 1) * 0.05, -1.62 * r - 0.3, 0), 0.02, color='red')
        if i % 2 == 0:
            V.lamp((x, y - L - 1.1, z), cols[i % 6], 45, 5.5)


SCENES = dict(mine=(mine, dict(ambient=('#6478b0', 0.42), exposure=1.25)), undertown=(undertown, dict(ambient=('#7a80a8', 0.3), exposure=1.2)),
              arena=(arena, dict(ambient=('#9a7a74', 0.4), exposure=1.2)), factory=(factory, dict(ambient=('#a08068', 0.25), exposure=1.15)),
              market=(market, dict(ambient=('#8a70b0', 0.25), exposure=1.15)))
CAMS = dict(mine=[((0, 1.7, 11.5), (0, 5, -4), 80), ((11, 1.7, 3), (-12, 4.6, 0), 80)], undertown=[((0, 1.7, 21), (0, 7, -10), 78), ((14, 1.7, 0), (-30, 8, 4), 78)],
            arena=[((0, 1.7, 11), (0, 3.6, -8), 78)], factory=[((0, 1.7, 6.5), (0, 3.4, -6), 78)], market=[((0, 1.7, 6.5), (0, 3.4, -6), 78)])

if __name__ == '__main__':
    args = sys.argv[1:]
    pv = None
    if '--preview' in args:
        i = args.index('--preview')
        pv = args[i + 1]
        del args[i:i + 2]
    samples = 160
    if '--samples' in args:
        i = args.index('--samples')
        samples = int(args[i + 1])
        del args[i:i + 2]
    for z in args or SCENES:
        fn, opt = SCENES[z]
        V = Vista(z)
        fn(V)
        cams = [(os.path.join(pv, f'{z}_{i}.png'), *c) for i, c in enumerate(CAMS[z])] if pv else None
        V.finish(os.path.join(OUT, f'vista_{z}.glb'), samples=samples, preview=cams, **opt)
