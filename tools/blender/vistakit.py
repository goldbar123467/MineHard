# vistakit — big background sets ("vistas") for the upper half of every zone, lit in Cycles and baked to vertex colours.
#
# AUTHORING SPACE = three.js space, relative to the zone centre: metres, +Y up, the same x / z the game uses. The cave
# walls are the real ones: vista_shells.npz holds each zone's wall mesh as the game builds it (High tier), so wall() can
# ray-cast against it and the bake gets the right occlusion and bounce. Re-dump it if terrain.js / shell.js change.
#
# A vista is a handful of objects (→ few draw calls):
#   set           everything static, material Baked_Vista   (Cycles light in COLOR_0, drawn unlit)
#   glow          windows / lamps / lava, material Glow_Vista (flat colour in COLOR_0, drawn unlit × HDR)
#   accent        crystals that take the mine's current mood colour, material Glow_Accent
#   flow          falling water / lava ribbons, material Flow (UV: x across, y metres downstream; COLOR_0 = tint)
#   <name>        moving part made inside `with V.part(name, pivot)`; its glow goes to <name>_glow
# Lamps (V.lamp) light the bake AND are exported (root custom property `lamps`): the game adds their light to its own
# cave wall in vertex colours (src/world/vistas.js), so the rock around a lantern really glows.
import json
import math
import os
import random
from contextlib import contextmanager

import bpy  # first: the pip build of Blender registers bmesh / mathutils when it loads
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = math.tau

COL = dict(
    wood='#8a5a34', wood2='#6e4526', dark='#4a2f1c', pale='#a87c4c', iron='#3d3f46', steel='#7d858e', brass='#c8963a',
    copper='#b4643a', stone='#7a6c60', stone2='#5c5048', rock='#5a4d44', rope='#9c8256', plaster='#d9c4a0', cream='#ead9b6',
    red='#a83c2c', green='#4f7a48', blue='#3f6a86', teal='#2f7a78', purple='#6a4a86', gold='#e0a93c', moss='#5d7a3a',
    bone='#cdbb98', bone2='#a8926e', soot='#1c1715', cloth='#c9a067', leaf='#4f8a3e', pink='#c86a7a',
)


def lin(c):
    if not isinstance(c, str):
        return c
    c = COL.get(c, c).lstrip('#')
    v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


def B(p):
    """three.js → Blender"""
    return Vector((p[0], -p[2], p[1]))


class Bucket:
    def __init__(self):
        self.v, self.f, self.c, self.uv = [], [], [], []


class Vista:
    def __init__(self, zone, seed=5):
        self.zone = zone
        self.rng = random.Random(seed)
        d = np.load(os.path.join(HERE, 'vista_shells.npz'))
        self.sv = [Vector(p) for p in (d[zone + '_v'].astype(float) / 100).tolist()]
        self.sf = d[zone + '_f'].tolist()
        self.bvh = BVHTree.FromPolygons(self.sv, self.sf)
        self.buckets = {}
        self.pivots = {}
        self.lamps = []
        self.cur = 'set'
        self.origin = Vector((0, 0, 0))
        self.xf = Matrix.Identity(4)

    # ------------------------------------------------------------------------------------------------ walls
    def wall(self, x, z, dx, dz, y):
        """First cave-wall hit from (x, y, z) along (dx, dz) → Vector or None."""
        hit = self.bvh.ray_cast(Vector((x, y, z)), Vector((dx, 0, dz)).normalized())
        return hit[0]

    def wall_r(self, deg, y):
        """Wall radius at an angle (degrees from +z toward +x, the game's convention) and height."""
        a = math.radians(deg)
        h = self.wall(0, 0, math.sin(a), math.cos(a), y)
        return math.hypot(h.x, h.z) if h else 16.0

    def ceil(self, x, z, y=3.0):
        h = self.bvh.ray_cast(Vector((x, y, z)), Vector((0, 1, 0)))
        return h[0].y if h[0] else 12.0

    # ------------------------------------------------------------------------------------------------ buckets
    @contextmanager
    def part(self, name, pivot):
        """Everything created inside becomes its own object with its origin at `pivot` (for the game to animate).
        Author in zone space as usual."""
        prev = self.cur
        self.cur = name
        self.pivots[name] = Vector(pivot)
        yield
        self.cur = prev

    @contextmanager
    def at(self, pos, yaw=0.0, scale=1.0, m=None):
        """Local frame: +z faces `yaw` (degrees about y)."""
        prev = self.xf
        self.xf = prev @ Matrix.Translation(Vector(pos)) @ Matrix.Rotation(math.radians(yaw), 4, 'Y') @ (m or Matrix.Identity(4)) @ Matrix.Scale(scale, 4)
        yield
        self.xf = prev

    def P(self, p):
        return self.xf @ Vector(p)

    def _bucket(self, kind):
        """kind: None (lit) | 'glow' | 'accent' | 'flow'"""
        n = self.cur if kind is None else (kind if self.cur == 'set' else f'{self.cur}_{kind}')
        return self.buckets.setdefault(n, Bucket())

    def poly(self, verts, faces, color, kind=None, jitter=0.10, uv=None, colors=None):
        """Raw polygons in the current frame. Colour gets a little per-call variation so nothing looks stamped."""
        b = self._bucket(kind)
        o = len(b.v)
        b.v.extend(self.P(v) for v in verts)
        c = lin(color)
        if jitter and kind is None:
            k = 1 + self.rng.uniform(-jitter, jitter) * 1.6
            c = tuple(min(1, x * k) for x in c)
        flip = self.xf.determinant() < 0
        for i, f in enumerate(faces):
            f = list(f)
            b.f.append([o + j for j in (reversed(f) if flip else f)])
            fc = lin(colors[i]) if colors else c
            b.c.append([fc] * len(f))
            b.uv.append([uv[j] for j in f] if uv else None)

    # ------------------------------------------------------------------------------------------------ primitives
    def box(self, c, s, color, yaw=0.0, kind=None, pitch=0.0, roll=0.0, taper=1.0, cuts=1):
        """Box centred at c, size s. cuts > 1 subdivides the longest axis so baked light can vary along it."""
        m = Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.radians(yaw), 4, 'Y') @ Matrix.Rotation(math.radians(pitch), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Z')
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        ax = max(range(3), key=lambda i: s[i])
        vs, fs = [], []
        h = [hx, hy, hz]
        u, w = [(1, 2), (2, 0), (0, 1)][ax]
        for i in range(cuts + 1):
            t = -1 + 2 * i / cuts
            for su, sw in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = [0, 0, 0]
                p[ax] = t * h[ax]
                p[u] = su * h[u]
                p[w] = sw * h[w]
                if taper != 1 and p[1] > 0:
                    p[0] *= taper
                    p[2] *= taper
                vs.append(m @ Vector(p))
        for i in range(cuts):
            a = i * 4
            for k in range(4):
                k2 = (k + 1) % 4
                fs.append((a + k, a + k2, a + 4 + k2, a + 4 + k))
        fs.append((3, 2, 1, 0))
        e = cuts * 4
        fs.append((e, e + 1, e + 2, e + 3))
        self.poly(vs, fs, color, kind)

    def beam(self, p0, p1, w=0.14, d=None, color='wood2', kind=None, cuts=1):
        """Square timber between two points."""
        p0, p1 = Vector(p0), Vector(p1)
        z = p1 - p0
        L = z.length
        if L < 1e-4:
            return
        z.normalize()
        up = Vector((0, 1, 0)) if abs(z.y) < 0.95 else Vector((1, 0, 0))
        x = up.cross(z).normalized()
        y = z.cross(x)
        w, d = w / 2, (d or w) / 2
        vs, fs = [], []
        for i in range(cuts + 1):
            c = p0 + z * (L * i / cuts)
            vs += [c + x * (sx * w) + y * (sy * d) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(cuts):
            a = i * 4
            fs += [(a + k, a + (k + 1) % 4, a + 4 + (k + 1) % 4, a + 4 + k) for k in range(4)]
        e = cuts * 4
        fs += [(3, 2, 1, 0), (e, e + 1, e + 2, e + 3)]
        self.poly(vs, fs, color, kind)

    def tube(self, pts, r, color, n=6, kind=None, r1=None, caps=True, closed=False):
        """Round tube through points; r may be a list, or taper to r1."""
        pts = [Vector(p) for p in pts]
        N = len(pts)
        rad = r if isinstance(r, (list, tuple)) else [r + ((r1 if r1 is not None else r) - r) * i / max(1, N - 1) for i in range(N)]
        vs, fs = [], []
        prev = None
        for i, p in enumerate(pts):
            t = (pts[(i + 1) % N] - pts[i - 1]) if closed else (pts[min(N - 1, i + 1)] - pts[max(0, i - 1)])
            t.normalize()
            x = prev - t * prev.dot(t) if prev else (Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))).cross(t)
            x.normalize()
            prev = x
            y = t.cross(x)
            vs += [p + (x * math.cos(k / n * TAU) + y * math.sin(k / n * TAU)) * rad[i] for k in range(n)]
        for i in range(N if closed else N - 1):
            a, b = i * n, ((i + 1) % N) * n
            fs += [(a + k, a + (k + 1) % n, b + (k + 1) % n, b + k) for k in range(n)]
        if caps and not closed:
            fs += [tuple(reversed(range(n))), tuple(range((N - 1) * n, N * n))]
        self.poly(vs, fs, color, kind)

    def cyl(self, p0, p1, r0, color, r1=None, n=10, kind=None):
        self.tube([p0, p1], [r0, r0 if r1 is None else r1], color, n, kind)

    def lathe(self, prof, color, n=12, kind=None, colors=None):
        """Revolve [(r, y)] about the local y axis."""
        vs = [(r * math.sin(k / n * TAU), y, r * math.cos(k / n * TAU)) for r, y in prof for k in range(n)]
        fs, cs = [], []
        for i in range(len(prof) - 1):
            for k in range(n):
                k2 = (k + 1) % n
                fs.append((i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k))
                cs.append(colors[i] if colors else color)
        self.poly(vs, fs, color, kind, colors=cs if colors else None)

    def crystal(self, base, d, L, r, color, kind=None, n=6):
        """Pointed prism growing from `base` along d."""
        d = Vector(d).normalized()
        base = Vector(base)
        x = (Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).cross(d).normalized()
        y = d.cross(x)
        ph = self.rng.random() * TAU
        ring = lambda t, k: [base + d * (L * t) + (x * math.cos(ph + i / n * TAU) + y * math.sin(ph + i / n * TAU)) * r * k for i in range(n)]
        vs = ring(-0.1, 0.8) + ring(0.42, 1.0) + ring(0.78, 0.86) + [base + d * L]
        fs = []
        for j in range(2):
            fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
        fs += [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
        # facets differ in brightness: reads as cut crystal even unlit
        c = lin(color)
        cs = []
        for j, f in enumerate(fs):
            i = j % n
            k = (0.34, 0.62, 1.0)[min(2, j // n)] * (0.55 + 0.75 * abs(math.sin(i * 2.4 + ph)))
            cs.append(tuple(min(1, q * k) for q in c))
        self.poly(vs, fs, color, kind, colors=cs)

    def cluster(self, base, d, size, color, kind='glow', n=7, spread=0.95):
        d = Vector(d).normalized()
        for i in range(n):
            j = Vector([self.rng.uniform(-1, 1) for _ in range(3)])
            j -= d * j.dot(d)
            k = 1 if i == 0 else self.rng.uniform(0.35, 0.8)
            self.crystal(Vector(base) + j * size * (0 if i == 0 else 0.3), d + j * (0 if i == 0 else spread), size * k, size * 0.115 * (0.6 + 0.5 * k), color, kind)

    def rock(self, c, s, color='rock', seed=None, sub=2, kind=None):
        """Lumpy boulder / ledge."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        rr = random.Random(self.rng.random() if seed is None else seed)
        ph = [rr.uniform(0, 9) for _ in range(6)]
        s = (s, s, s) if isinstance(s, (int, float)) else s
        vs = []
        for v in bm.verts:
            p = v.co
            k = 1 + 0.16 * math.sin(p.x * 3 + ph[0]) * math.cos(p.y * 2.6 + ph[1]) + 0.1 * math.sin(p.z * 5 + ph[2]) + 0.07 * math.sin(p.x * 8 + p.y * 7 + ph[3])
            vs.append((c[0] + p.x * s[0] * k, c[1] + p.y * s[1] * k, c[2] + p.z * s[2] * k))
        self.poly(vs, [[v.index for v in f.verts] for f in bm.faces], color, kind)
        bm.free()

    # ------------------------------------------------------------------------------------------------ set pieces
    def lamp(self, p, color='#ffb060', power=60, r=7.0, accent=False, halo=False):
        """A light: in the Cycles bake, and on the game's cave wall (r = reach in metres)."""
        w = self.P(p)
        self.lamps.append(dict(p=[round(q, 2) for q in w], c=[round(q, 3) for q in lin(color)], w=power, r=r, a=1 if accent else 0, h=1 if halo else 0))

    def lantern(self, p, s=1.0, chain=0.35, color='#ffb050', light=True, power=45, r=6.0):
        """Caged lantern hanging from p."""
        x, y, z = p
        if chain:
            self.cyl((x, y, z), (x, y - chain, z), 0.012, 'iron', n=3)
        y -= chain
        self.box((x, y - 0.04 * s, z), (0.24 * s, 0.05 * s, 0.24 * s), 'brass', taper=0.4)
        self.box((x, y - 0.2 * s, z), (0.15 * s, 0.24 * s, 0.15 * s), color, kind='glow')
        for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            self.beam((x + sx * 0.09 * s, y - 0.06 * s, z + sz * 0.09 * s), (x + sx * 0.09 * s, y - 0.34 * s, z + sz * 0.09 * s), 0.018 * s, color='brass')
        self.box((x, y - 0.35 * s, z), (0.22 * s, 0.04 * s, 0.22 * s), 'brass')
        if light:
            self.lamp((x, y - 0.22 * s, z), color, power, r, halo=True)

    def rope(self, a, b, sag=0.4, r=0.02, color='rope', n=10):
        a, b = Vector(a), Vector(b)
        pts = [a.lerp(b, i / n) - Vector((0, sag * 4 * (i / n) * (1 - i / n), 0)) for i in range(n + 1)]
        self.tube(pts, r, color, 3)
        return pts

    def ladder(self, p0, p1, w=0.42):
        p0, p1 = Vector(p0), Vector(p1)
        d = (p1 - p0)
        side = Vector((d.z, 0, -d.x)) if abs(d.x) + abs(d.z) > 0.05 else self.xf.inverted().to_3x3() @ Vector((1, 0, 0))
        side = side.normalized() * w / 2
        self.beam(p0 - side, p1 - side, 0.06, color='wood')
        self.beam(p0 + side, p1 + side, 0.06, color='wood')
        n = int(d.length / 0.3)
        for i in range(1, n):
            c = p0 + d * (i / n)
            self.beam(c - side, c + side, 0.035, color='pale')

    def house(self, w, h, d, wall='plaster', roof='red', rows=1, seed=0, door=False, chimney=True, lit=1.0, flowers=0.6):
        """Tiny half-timbered cliff house in the current frame: back at z = 0, front face at z = d, floor at y = 0."""
        rr = random.Random(seed)
        self.box((0, h / 2, d / 2), (w, h, d), wall, cuts=2)
        t = 0.09
        for x in (-w / 2, w / 2) + ((0,) if w > 2.2 else ()):
            self.beam((x, 0, d + 0.02), (x, h, d + 0.02), t, color='dark')
        for x in (-w / 2, w / 2):
            self.beam((x, 0, 0.1), (x, h, 0.1), t, color='dark')
        for y in [0.04] + [h * (i + 1) / rows for i in range(rows)]:
            self.beam((-w / 2 - 0.05, y, d + 0.03), (w / 2 + 0.05, y, d + 0.03), t * 1.1, color='dark')
            for s in (-1, 1):
                self.beam((s * w / 2, y, 0), (s * w / 2, y, d + 0.03), t, color='dark')
        rh = h / rows
        nx = max(1, round(w / 1.15))
        for j in range(rows):
            for i in range(nx):
                x = (i + 0.5) / nx * w - w / 2
                cy = rh * j + rh * 0.55
                ww, wh = min(0.5, w / nx * 0.5), min(0.62, rh * 0.42)
                if door and j == 0 and i == nx // 2:
                    self.box((x, 0.5, d + 0.03), (0.52, 1.0, 0.06), 'teal')
                    self.box((x, 1.08, d + 0.05), (0.66, 0.1, 0.1), 'dark')
                    continue
                on = rr.random() < lit
                self.box((x, cy, d + 0.03), (ww, wh, 0.04), rr.choice(['#ffb648', '#ffa23a', '#ffc870']) if on else '#2a2a34', kind='glow' if on else None)
                self.box((x, cy, d + 0.06), (0.035, wh, 0.03), 'dark')
                self.box((x, cy, d + 0.06), (ww, 0.035, 0.03), 'dark')
                self.box((x, cy - wh / 2 - 0.05, d + 0.1), (ww + 0.16, 0.06, 0.16), 'wood')
                sh = rr.choice(['green', 'blue', 'red', 'teal'])
                for s in (-1, 1):
                    self.box((x + s * (ww / 2 + 0.09), cy, d + 0.05), (0.15, wh, 0.04), sh)
                if rr.random() < flowers:
                    for k in range(4):
                        self.rock((x + (k - 1.5) * ww / 3.6, cy - wh / 2 + 0.03, d + 0.13), 0.065, rr.choice(['leaf', 'pink', 'red', 'gold', 'leaf']), sub=1)
        # gable roof, ridge along z, shingled in courses
        rise, ov, n = w * 0.42, 0.22, 4
        for s in (-1, 1):
            for i in range(n):
                t0, t1 = i / n, (i + 1) / n + 0.05
                x0, y0 = s * (w / 2 + ov) * (1 - t0), h - 0.12 + (rise + 0.12) * t0
                x1, y1 = s * (w / 2 + ov) * (1 - min(1, t1)), h - 0.12 + (rise + 0.12) * min(1, t1)
                lift = 0.07
                q = [(x0, y0 + lift, -0.05), (x0, y0 + lift, d + 0.32), (x1, y1, d + 0.32), (x1, y1, -0.05), (x0, y0 - 0.03, -0.05), (x0, y0 - 0.03, d + 0.32)]
                f = [(0, 1, 2, 3), (4, 5, 1, 0), (5, 2, 1), (4, 3, 2, 5)]
                self.poly(q, f if s < 0 else [tuple(reversed(k)) for k in f], roof, jitter=0.16)
        self.poly([(-w / 2, h, d), (w / 2, h, d), (0, h + rise, d)], [(0, 1, 2)], wall)
        for s in (-1, 1):
            self.beam((s * (w / 2 + ov), h - 0.12, d + 0.3), (0, h + rise + 0.02, d + 0.3), 0.1, color='wood')
        self.box((0, h + rise * 0.4, d + 0.02), (0.24, 0.24, 0.04), '#ffb648', kind='glow')
        if chimney:
            x = w * 0.27
            self.box((x, h + rise * 0.75, d * 0.45), (0.3, rise * 1.1, 0.3), 'stone')
            self.box((x, h + rise * 1.32, d * 0.45), (0.38, 0.08, 0.38), 'stone2')

    def deck(self, pts_in, pts_out, y, color='wood', rail=True, rail_side='in', plank=0.26):
        """Plank walkway between two polylines ((x, z) lists of equal length) at height y, with a railing."""
        n = len(pts_in)
        for i in range(n - 1):
            a0, a1, b0, b1 = Vector(pts_in[i]), Vector(pts_in[i + 1]), Vector(pts_out[i]), Vector(pts_out[i + 1])
            L = max((a1 - a0).length, (b1 - b0).length)
            k = max(1, int(L / plank))
            for j in range(k):
                t0, t1 = (j + 0.04) / k, (j + 0.96) / k
                o = self.rng.uniform(-0.05, 0.05)
                e = (a0.lerp(a1, t0) - b0.lerp(b1, t0)).normalized() * o
                q = [a0.lerp(a1, t0) + e, a0.lerp(a1, t1) + e, b0.lerp(b1, t1), b0.lerp(b1, t0)]
                vs = [(p.x, y, p.y) for p in q] + [(p.x, y - 0.06, p.y) for p in q]
                self.poly(vs, [(0, 1, 2, 3), (7, 6, 5, 4), (1, 0, 4, 5), (2, 1, 5, 6), (0, 3, 7, 4)], self.rng.choice([color, 'wood2', 'pale', color]), jitter=0.16)
        side = pts_in if rail_side == 'in' else pts_out
        for i in range(n - 1):
            a, b = side[i], side[i + 1]
            self.beam((a[0], y - 0.13, a[1]), (b[0], y - 0.13, b[1]), 0.14, 0.18, 'dark', cuts=2)
            if rail:
                for h, w in ((0.92, 0.09), (0.5, 0.055)):
                    self.beam((a[0], y + h, a[1]), (b[0], y + h, b[1]), w, color='wood', cuts=2)
        if rail:
            for p in side:
                self.beam((p[0], y - 0.2, p[1]), (p[0], y + 1.0, p[1]), 0.1, color='wood2')

    def gear(self, c, r, axis=(0, 0, 1), teeth=16, w=0.18, color='brass', spokes=5, hub=0.18, phase=0.0):
        """Spoked gear centred at c with its axle along `axis`."""
        a = Vector(axis).normalized()
        x = (Vector((0, 1, 0)) if abs(a.y) < 0.9 else Vector((1, 0, 0))).cross(a).normalized()
        m = Matrix((x, a.cross(x), a)).transposed().to_4x4()
        with self.at(c, 0, 1, m):
            n = teeth * 4
            t = r * TAU / teeth * 0.32
            outer = []
            for i in range(n):
                q = i % 4
                outer.append(r + (t if q in (1, 2) else -t * 0.4))
            ri = r * 0.8
            vs = []
            for z in (-w / 2, w / 2):
                for rr in (outer, [ri] * n):
                    vs += [(math.cos((i + phase) / n * TAU) * rr[i], math.sin((i + phase) / n * TAU) * rr[i], z) for i in range(n)]
            fs = []
            for i in range(n):
                j = (i + 1) % n
                fs += [(2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (n + i, n + j, j, i), (i, j, 2 * n + j, 2 * n + i), (3 * n + i, 3 * n + j, n + j, n + i)]
            self.poly(vs, fs, color)
            self.cyl((0, 0, -w * 0.9), (0, 0, w * 0.9), hub * r + 0.05, 'steel', n=10)
            for i in range(spokes):
                th = i / spokes * TAU
                self.beam((0, 0, 0), (math.cos(th) * ri * 1.04, math.sin(th) * ri * 1.04, 0), r * 0.13, w * 0.6, color)

    def ribbon(self, pts, widths, color, side=None, kind='flow', cols=3, bulge=0.12):
        """Falling sheet through pts (top → bottom); UV y = metres downstream."""
        pts = [Vector(p) for p in pts]
        vs, uv, fs = [], [], []
        run = 0
        for i, p in enumerate(pts):
            if i:
                run += (p - pts[i - 1]).length
            s = Vector(side).normalized()
            t = (pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
            nrm = s.cross(t).normalized()
            for k in range(cols + 1):
                u = k / cols
                vs.append(p + s * ((u - 0.5) * widths[i]) + nrm * (bulge * math.sin(u * math.pi)))
                uv.append((u, run))
        for i in range(len(pts) - 1):
            for k in range(cols):
                a = i * (cols + 1) + k
                fs.append((a, a + 1, a + cols + 2, a + cols + 1))
        self.poly(vs, fs, color, kind, uv=uv)

    # ------------------------------------------------------------------------------------------------ build + bake
    def finish(self, path, samples=128, ambient=('#5a6a92', 0.35), exposure=1.0, lamp_gain=1.0, extra_lights=(), preview=None):
        bpy.ops.wm.read_homefile(use_empty=True)
        sc = bpy.context.scene
        sc.render.engine = 'CYCLES'
        sc.cycles.device = 'CPU'
        sc.cycles.samples = samples
        sc.cycles.max_bounces = 5
        sc.cycles.sample_clamp_indirect = 4
        w = bpy.data.worlds.new('W')
        sc.world = w
        w.use_nodes = True
        bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
        bg.inputs[0].default_value = (*lin(ambient[0]), 1)
        bg.inputs[1].default_value = ambient[1]

        def vmat(name, attr, strength=None):
            m = bpy.data.materials.new(name)
            m.use_nodes = True
            nt = m.node_tree
            bs = nt.nodes['Principled BSDF']
            at = nt.nodes.new('ShaderNodeVertexColor')
            at.layer_name = attr
            if strength is None:
                # mottled albedo so big flat faces aren't dead flat
                nz = nt.nodes.new('ShaderNodeTexNoise')
                nz.inputs['Scale'].default_value = 1.7
                nz.inputs['Detail'].default_value = 5
                mr = nt.nodes.new('ShaderNodeMapRange')
                mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.3, 0.7
                mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.72, 1.2
                geo = nt.nodes.new('ShaderNodeNewGeometry')
                nt.links.new(geo.outputs['Position'], nz.inputs['Vector'])
                nt.links.new(nz.outputs[0], mr.inputs['Value'])
                mx = nt.nodes.new('ShaderNodeVectorMath')
                mx.operation = 'SCALE'
                nt.links.new(at.outputs['Color'], mx.inputs[0])
                nt.links.new(mr.outputs['Result'], mx.inputs['Scale'])
                nt.links.new(mx.outputs[0], bs.inputs['Base Color'])
                bs.inputs['Roughness'].default_value = 0.85
            else:
                bs.inputs['Base Color'].default_value = (0, 0, 0, 1)
                nt.links.new(at.outputs['Color'], bs.inputs['Emission Color'])
                bs.inputs['Emission Strength'].default_value = strength
            return m

        lit = vmat('Baked_Vista', 'Alb')
        glows = {'glow': vmat('Glow_Vista', 'Col', 2.0), 'accent': vmat('Glow_Accent', 'Col', 1.2), 'flow': vmat('Flow', 'Col', 0.4)}
        objs = {}
        root = bpy.data.objects.new('vista_' + self.zone, None)
        sc.collection.objects.link(root)
        for name, b in self.buckets.items():
            me = bpy.data.meshes.new(name)
            piv = self.pivots.get(name.rsplit('_', 1)[0] if name.rsplit('_', 1)[-1] in glows else name, Vector((0, 0, 0)))
            me.from_pydata([B(v - piv) for v in b.v], [], b.f)
            kind = name.rsplit('_', 1)[-1]
            kind = kind if kind in glows else None
            at = me.color_attributes.new('Col' if kind else 'Alb', 'FLOAT_COLOR', 'CORNER')
            flat = [q for fc in b.c for c in fc for q in (*c, 1.0)]
            at.data.foreach_set('color', flat)
            if any(b.uv):
                uvl = me.uv_layers.new(name='UVMap')
                uvl.data.foreach_set('uv', [q for u, f in zip(b.uv, b.f) for p in (u or [(0, 0)] * len(f)) for q in (p[0], 1 - p[1])])
            me.materials.append(glows[kind] if kind else lit)
            if not kind:            # every closed part must face outward or Cycles bakes its inside
                bm = bmesh.new()
                bm.from_mesh(me)
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                bm.to_mesh(me)
                bm.free()
            me.validate(clean_customdata=False)
            ob = bpy.data.objects.new(name, me)
            ob.location = B(piv)
            ob.parent = root
            sc.collection.objects.link(ob)
            objs[name] = (ob, kind)

        # the cave itself: occluder + bounce, never exported
        sm = bpy.data.meshes.new('shell')
        sm.from_pydata([B(v) for v in self.sv], [], self.sf)
        rm = bpy.data.materials.new('Shell')
        rm.use_nodes = True
        rm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.12, 0.09, 1)
        sm.materials.append(rm)
        shell = bpy.data.objects.new('shell', sm)
        sc.collection.objects.link(shell)
        shell.visible_diffuse = True
        # the ambient sky has to reach inside the closed cave: the shell only blocks lamp light, not the world
        lights = []
        for i, l in enumerate(self.lamps + list(extra_lights)):
            ld = bpy.data.lights.new(f'lamp{i}', 'POINT')
            ld.energy = l['w'] * lamp_gain
            ld.color = l['c']
            ld.shadow_soft_size = l.get('s', 0.12)
            lo = bpy.data.objects.new(f'lamp{i}', ld)
            lo.location = B(l['p'])
            sc.collection.objects.link(lo)
            lights.append(lo)
        # soft cool fill from the cave centre (replaces the sky, which the shell blocks)
        for y, e in ((3.0, 1.0), (7.0, 0.6)):
            ld = bpy.data.lights.new('fill', 'POINT')
            ld.energy = ambient[1] * 2200 * e * (2.2 if self.zone == 'undertown' else 1.0) ** 2
            ld.color = lin(ambient[0])
            ld.shadow_soft_size = 3.0
            lo = bpy.data.objects.new('fill', ld)
            lo.location = B((0, y, 0))
            sc.collection.objects.link(lo)

        # Bake every lit object into COLOR_0. A vertex bake samples exactly AT the corners, and here most corners are
        # tucked under a post or a beam (→ black house fronts). So the light is sampled on a "probe" copy whose faces are
        # split and shrunk toward their centres (invisible to every ray), then copied back corner by corner.
        sc.render.bake.target = 'VERTEX_COLORS'
        for name, (ob, kind) in objs.items():
            if kind:
                continue
            me = ob.data
            nl = len(me.loops)
            vi = np.empty(nl, np.int32)
            me.loops.foreach_get('vertex_index', vi)
            co = np.empty(len(me.vertices) * 3, np.float32)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)[vi]
            faces = []
            for p in me.polygons:
                q = slice(p.loop_start, p.loop_start + p.loop_total)
                d = co[q].mean(0) - co[q]
                L = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
                co[q] += d * np.minimum(0.34, 0.24 / L) + np.array(p.normal) * 0.006
                faces.append(list(range(q.start, q.stop)))
            pm = bpy.data.meshes.new(name + '_probe')
            pm.from_pydata(co.tolist(), [], faces)
            alb = np.empty(nl * 4, np.float32)
            me.color_attributes['Alb'].data.foreach_get('color', alb)
            pa = pm.color_attributes.new('Alb', 'FLOAT_COLOR', 'CORNER')
            pa.data.foreach_set('color', alb)
            pc = pm.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            pm.color_attributes.active_color = pc
            pm.color_attributes.render_color_index = pm.color_attributes.find('Col')
            pm.materials.append(lit)
            po = bpy.data.objects.new(name + '_probe', pm)
            po.matrix_world = ob.matrix_world.copy()
            po.location = ob.location
            for v in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
                setattr(po, 'visible_' + v, False)
            sc.collection.objects.link(po)
            bpy.ops.object.select_all(action='DESELECT')
            po.select_set(True)
            bpy.context.view_layer.objects.active = po
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}, target='VERTEX_COLORS')
            got = np.empty(nl * 4, np.float32)
            pm.color_attributes['Col'].data.foreach_get('color', got)
            col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            col.data.foreach_set('color', got)
            bpy.data.objects.remove(po)
        for name, (ob, kind) in objs.items():
            me = ob.data
            if kind:
                continue
            n = len(me.loops)
            a = np.empty(n * 4, np.float32)
            me.color_attributes['Col'].data.foreach_get('color', a)
            a = a.reshape(-1, 4)[:, :3]
            alb = np.empty(n * 4, np.float32)
            me.color_attributes['Alb'].data.foreach_get('color', alb)
            alb = alb.reshape(-1, 4)[:, :3]
            # corners tucked inside another part bake black: never darker than a whisper of the albedo; soft-clip the top
            a = np.maximum(a * exposure, alb * 0.035)
            a = np.where(a > 0.6, 0.6 + 0.4 * (1 - np.exp(-(a - 0.6) / 0.4)), a)
            me.color_attributes.remove(me.color_attributes['Alb'])
            # merge equal corners into points so the exporter can share vertices
            out = np.ones((n, 4), np.float32)
            out[:, :3] = np.round(np.clip(a, 0, 1), 3)
            me.color_attributes['Col'].data.foreach_set('color', out.ravel())
        for name, (ob, kind) in objs.items():
            me = ob.data
            # export byte colours
            src = me.color_attributes['Col']
            n = len(me.loops)
            a = np.empty(n * 4, np.float32)
            src.data.foreach_get('color', a)
            me.color_attributes.remove(src)
            dst = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
            dst.data.foreach_set('color', a)
            me.color_attributes.active_color = me.color_attributes['Col']
            me.color_attributes.render_color_index = 0
        if preview:
            self._preview(sc, objs, preview)
        # exporter needs the colour plugged in as a plain material
        for m in (lit, *glows.values()):
            nt = m.node_tree
            for nd in list(nt.nodes):
                if nd.type not in ('BSDF_PRINCIPLED', 'OUTPUT_MATERIAL'):
                    nt.nodes.remove(nd)
            bs = nt.nodes['Principled BSDF']
            bs.inputs['Emission Strength'].default_value = 0
            bs.inputs['Base Color'].default_value = (1, 1, 1, 1)
        root['lamps'] = json.dumps([l for l in self.lamps if not l.get('bake')], separators=(',', ':'))
        bpy.ops.object.select_all(action='DESELECT')
        root.select_set(True)
        for ob, _ in objs.values():
            ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_normals=False,
                                  export_extras=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
        tris = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, (o, _) in objs.items()}
        print('BVVISTA ' + json.dumps(dict(zone=self.zone, tris=sum(tris.values()), parts=tris, lamps=len(self.lamps), kb=os.path.getsize(path) // 1024)))

    def _preview(self, sc, objs, cams):
        """Unlit render of exactly what the game will draw (+ the shell for context)."""
        sc.view_settings.view_transform = 'Standard'
        for name, (ob, kind) in objs.items():
            m = bpy.data.materials.new('pv')
            m.use_nodes = True
            nt = m.node_tree
            bs = nt.nodes['Principled BSDF']
            at = nt.nodes.new('ShaderNodeVertexColor')
            at.layer_name = 'Col'
            bs.inputs['Base Color'].default_value = (0, 0, 0, 1)
            bs.inputs['Specular IOR Level'].default_value = 0
            nt.links.new(at.outputs['Color'], bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value = 1.6 if kind else 1.25
            ob['_m'] = 1
            ob.data.materials[0], ob['_old'] = m, 0
            self._pv = getattr(self, '_pv', []) + [(ob, kind)]
        sc.cycles.samples = 24
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720
        for i, (path, eye, tgt, fov) in enumerate(cams):
            cd = bpy.data.cameras.new('c')
            cd.angle = math.radians(fov)
            co = bpy.data.objects.new('c', cd)
            co.location = B(eye)
            co.rotation_euler = (B(tgt) - B(eye)).to_track_quat('-Z', 'Y').to_euler()
            sc.collection.objects.link(co)
            sc.camera = co
            sc.render.filepath = path
            bpy.ops.render.render(write_still=True)
        old = {None: bpy.data.materials['Baked_Vista'], 'glow': bpy.data.materials['Glow_Vista'], 'accent': bpy.data.materials['Glow_Accent'], 'flow': bpy.data.materials['Flow']}
        for ob, (o, kind) in ((v[0], v) for v in objs.values()):
            ob.data.materials[0] = old[kind]
            for k in ('_m', '_old'):
                if k in ob:
                    del ob[k]
