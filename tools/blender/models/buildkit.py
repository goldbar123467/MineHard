# buildkit — shared helpers for the Undertown buildings (building_*.py; not a model itself).
#
# Cozy company-town style: honey timber frames on cream plaster, rounded stone plinths, shingled roofs in one
# accent colour per building, brass trim / pipes / lanterns, flower + mushroom boxes and warm glowing windows.
# FLAT colours only (no textures) so the low quality tier can bake every material into vertex colours.
#
#   mats(L)                          register the flat materials below (call first in build)
#   obox(L, c, ex, ey, ez, mat)      oriented box from a centre + three half-axis vectors
#   quad_uv(L, corners, mat)         one quad with 0..1 UVs (u → corner 1, v → corner 3); the sign face
#   sign_board(L, cx, cy, cz, w, h)  framed blank board; its face is a +Z quad (material SignBoard, 0..1 UVs)
#   gable_roof(L, ...)               shingled gable roof (stepped courses), ridge along X or Z
#   gable_end(L, ...)                triangular gable wall
#   pebble / stone_row / stone_wall  rounded stones (smooth low-poly blobs)
#   window(L, ...)                   glowing window: frame, mullions, sill, optional shutters + flower box
#   round_window(L, ...)             round glowing window (brass ring + spokes)
#   dutch_door(L, ...)               the service door: closed lower leaf with a counter shelf, open glowing top
#   wall_lantern, hanging_lantern, flag, bunting, mushroom, flower_box, pipe, barrel, crate, chimney_stone
import math
import os
import random
from contextlib import contextmanager

import bmesh
from mathutils import Vector

# name: (base colour sRGB hex, metallic, roughness, emission hex or None, emission strength)
MATS = {
    'Timber':          ('#a8743f', 0.0, 0.80, None, 0),
    'TimberDark':      ('#5e3c24', 0.0, 0.82, None, 0),
    'Plaster':         ('#efdcb4', 0.0, 0.90, None, 0),
    'StoneWarm':       ('#a39484', 0.0, 0.92, None, 0),
    'StoneDark':       ('#6e625a', 0.0, 0.94, None, 0),
    'RoofRed':         ('#b9553b', 0.0, 0.75, None, 0),
    'RoofTeal':        ('#3f7a72', 0.0, 0.75, None, 0),
    'RoofSlate':       ('#56637e', 0.0, 0.75, None, 0),
    'RoofMoss':        ('#6f8f3f', 0.0, 0.80, None, 0),
    'RoofPlum':        ('#7e3f69', 0.0, 0.75, None, 0),
    'RoofOchre':       ('#cf8f2f', 0.0, 0.75, None, 0),
    'Leaf':            ('#5f9440', 0.0, 0.85, None, 0),
    'Bloom':           ('#e9604c', 0.0, 0.70, None, 0),
    'SignBoard':       ('#4b3120', 0.0, 0.80, None, 0),
    'Emissive_Window': ('#ffd58c', 0.0, 0.45, '#ffa647', 1.6),
    'Emissive_Water':  ('#4fc9c0', 0.0, 0.08, '#1f9a92', 0.7),
    'Emissive_Crystal': ('#7fe6ff', 0.0, 0.08, '#3fc8f0', 0.85),
}


def mats(L, names=None):
    import bpy
    for name in (names or MATS.keys()):
        if name in bpy.data.materials:
            continue
        col, metal, rough, emit, strength = MATS[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = L.hex_lin(col)
        bsdf.inputs['Metallic'].default_value = metal
        bsdf.inputs['Roughness'].default_value = rough
        if emit:
            bsdf.inputs['Emission Color'].default_value = L.hex_lin(emit)
            bsdf.inputs['Emission Strength'].default_value = strength
        m.diffuse_color = L.hex_lin(col)


V = Vector
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))


# ------------------------------------------------------------------------------------------------- placement
@contextmanager
def prefixed(L, prefix):
    """Parts created inside the block get `prefix` put in front of their names, so parts made by helpers
    (pipe(), its flanges, rivets …) land in a finish_building child group such as 'lv3_'."""
    before = set(o.name for o in L.all_parts())
    yield
    for o in L.all_parts():
        if o.name not in before and not o.name.startswith(prefix):
            o.name = prefix + o.name


@contextmanager
def placed(L, at=(0, 0, 0), yaw=0.0):
    """Parts created inside the block are authored facing +Z around the origin, then turned by `yaw` degrees about
    Y and moved to `at` (yaw 90 → they face +X, -90 → -X, 180 → -Z)."""
    before = set(o.name for o in L.all_parts())
    yield
    M = L.TO_BLENDER @ L._mtx(at, (0, yaw, 0)) @ L.TO_BLENDER.inverted()
    for o in L.all_parts():
        if o.name not in before:
            o.matrix_world = M @ o.matrix_world


# ------------------------------------------------------------------------------------------------- primitives
def obox(L, c, ex, ey, ez, mat, name='obox'):
    """Box with centre c and half-axis vectors ex, ey, ez (authoring space, any orientation)."""
    c, ex, ey, ez = V(c), V(ex), V(ey), V(ez)
    vs = [tuple(c + ex * sx + ey * sy + ez * sz) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return L.raw(vs, faces, mat=mat, name=name)


def beam(L, p0, p1, w, d=None, mat='TimberDark', up=None, name='beam'):
    """Square timber from p0 to p1 (w across, d deep); `up` orients the w side (default: world up or +Z)."""
    p0, p1 = V(p0), V(p1)
    ax = (p1 - p0)
    ln = ax.length
    ax.normalize()
    ref = V(up) if up else (Z if abs(ax.dot(Y)) > 0.9 else Y)
    s1 = ax.cross(ref).normalized()
    s2 = s1.cross(ax).normalized()
    return obox(L, (p0 + p1) / 2, ax * (ln / 2), s1 * (w / 2), s2 * ((d or w) / 2), mat, name=name)


def quad_uv(L, corners, mat, name='quad'):
    """One quad (corners in order bottom-left, bottom-right, top-right, top-left) with 0..1 UVs."""
    bm = bmesh.new()
    vs = [bm.verts.new(c) for c in corners]
    f = bm.faces.new(vs)
    uvl = bm.loops.layers.uv.verify()
    for l, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l[uvl].uv = uv
    return L.make_part(bm, mat, (0, 0, 0), (0, 0, 0), 0, 2, False, name=name, recalc=False)


def disc(L, at, r, axis='z', mat='Plaster', segs=8, name='disc'):
    """Flat n-gon (one face, double-sided material) facing along `axis`."""
    pts = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        u, v = math.cos(a) * r, math.sin(a) * r
        pts.append({'x': (0, u, v), 'y': (u, 0, v), 'z': (u, v, 0)}[axis])
    return L.raw(pts, [tuple(range(segs))], mat=mat, at=at, name=name)


def star(L, at, r, depth=0.06, mat='Brass', points=5, inner=0.45, rot=0.0, name='star'):
    """Chunky star facing +Z (extruded along Z)."""
    poly = []
    for i in range(points * 2):
        a = math.pi / 2 + rot * math.pi / 180 + i * math.pi / points
        rr = r if i % 2 == 0 else r * inner
        poly.append((math.cos(a) * rr, math.sin(a) * rr))
    return L.prism(poly, depth, at=at, plane='xy', mat=mat, name=name)


def strip(L, x0, x1, y, z0, z1, mat='TimberDark', name='strip'):
    """Horizontal quad at height y (deck seams, painted lines)."""
    return L.raw([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], mat=mat, name=name)


def pebble(L, at, size, mat='StoneWarm', seed=0, jitter=0.12, sub=1, yaw=None, name='pebble'):
    """Rounded low-poly stone (smooth-shaded icosphere, half sizes `size`)."""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        k = 1.0 + rng.uniform(-jitter, jitter)
        v.co = V((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2] * k))
    L.uv_box(bm, 2.0)
    ry = rng.uniform(-25, 25) if yaw is None else yaw
    return L.make_part(bm, mat, at, (0, ry, 0), 0, 2, True, angle=180, name=name)


def stone_row(L, p0, p1, y, h, out, mat='StoneWarm', seed=0, spacing=0.62, depth=0.16, gaps=(), name='stone'):
    """A course of rounded stones along the wall line p0→p1 ((x, z) pairs) centred at height y, poking `out`
    (unit (x, z) outward normal) from the wall. `gaps` = [(a, b)] spans (in the wall's running coordinate, x or z)
    left free of stones (doors, bays)."""
    rng = random.Random(seed)
    a, b = V((p0[0], 0, p0[1])), V((p1[0], 0, p1[1]))
    along_z = abs(b.x - a.x) < 1e-6
    k = 2 if along_z else 0
    lo, hi = sorted((a[k], b[k]))
    cuts = [lo]
    for (g0, g1) in sorted(gaps):
        cuts += [g0, g1]
    cuts.append(hi)
    o = V((out[0], 0, out[1]))
    i = 0
    for s0, s1 in zip(cuts[0::2], cuts[1::2]):
        ln = s1 - s0
        if ln < spacing * 0.45:
            continue
        n = max(1, round(ln / spacing))
        step = ln / n
        for j in range(n):
            p = a.copy()
            p[k] = s0 + step * (j + 0.5)
            p += o * (depth * 0.25)
            p.y = y + rng.uniform(-0.03, 0.03)
            sw = (step * 0.56) * rng.uniform(0.9, 1.08)
            sz = (sw, h * 0.5 * rng.uniform(0.85, 1.05), depth)
            if along_z:
                sz = (depth, sz[1], sw)
            pebble(L, tuple(p), sz, mat=mat, seed=seed * 31 + i, jitter=0.1, yaw=rng.uniform(-6, 6), name=name)
            i += 1


def stone_plinth(L, x0, x1, z0, z1, h, sides='fslr', back_mat='StoneDark', seed=0, rows=1, gaps=(), spacing=0.62):
    """Stone foundation: dark backing block + rows of rounded stones on the listed sides
    (f front +Z, b back, l left -X, r right +X). `gaps` = [(xa, xb)] openings in the front row (doors)."""
    fz = 0.0 if gaps else 0.06
    L.box((x1 - x0 + 0.12, h, z1 - z0 + 0.06 + fz), at=((x0 + x1) / 2, h / 2, (z0 + z1) / 2 + (fz - 0.06) / 2),
          mat=back_mat, bevel=0, name='plinth')
    rh = h / rows
    for r in range(rows):
        y = rh * (r + 0.5)
        off = spacing * 0.5 * (r % 2)
        kw = dict(seed=seed + r, spacing=spacing)
        if 'f' in sides:
            stone_row(L, (x0 + off, z1 + 0.06), (x1 - off, z1 + 0.06), y, rh * 1.05, (0, 1), gaps=gaps, **kw)
        if 'b' in sides:
            stone_row(L, (x0 + off, z0 - 0.06), (x1 - off, z0 - 0.06), y, rh * 1.05, (0, -1), **kw)
        if 'l' in sides:
            stone_row(L, (x0 - 0.06, z0 + off), (x0 - 0.06, z1 - off), y, rh * 1.05, (-1, 0), **kw)
        if 'r' in sides:
            stone_row(L, (x1 + 0.06, z0 + off), (x1 + 0.06, z1 - off), y, rh * 1.05, (1, 0), **kw)


# ------------------------------------------------------------------------------------------------- roofs
def gable_roof(L, cx, cz, along, length, span, y_eave, rise, mat, ov=0.4, gable_ov=0.3, t=0.09, courses=5,
               ridge_mat='TimberDark', ridge=True, sides=(1, -1), ridge_w=0.2, name='roof'):
    """Shingled gable roof. The ridge runs along `along` ('x' or 'z') through (cx, cz) at y_eave + rise; the two
    slopes come down to y_eave at ±span/2 across and overhang `ov` further. Courses step like shingles."""
    A = X if along == 'x' else Z
    B = Z if along == 'x' else X
    s = span / 2.0
    ang = math.atan2(rise, s)
    lslope = math.hypot(s, rise) * (1 + ov / s)
    top = V((cx, y_eave + rise, cz))
    half = length / 2 + gable_ov
    for sg in sides:
        d = B * (sg * math.cos(ang)) - Y * math.sin(ang)
        n = Y * math.cos(ang) + B * (sg * math.sin(ang))
        c = lslope / courses
        for i in range(courses):
            s0 = max(0.0, i * c - c * 0.3)
            s1 = (i + 1) * c
            lift1 = t * 0.9           # the butt rests on the course below
            vs = []
            for a in (-half, half):
                for (sl, lf) in ((s0, 0.0), (s1, lift1)):
                    for h in (0.0, t):
                        vs.append(tuple(top + A * a + d * sl + n * (lf + h)))
            # index = ia*4 + is*2 + ih
            faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
            L.raw(vs, faces, mat=mat, name=name)
    if ridge:
        p = top + Y * (t * 0.9)
        beam(L, tuple(p - A * (half + 0.06)), tuple(p + A * (half + 0.06)), ridge_w, ridge_w, mat=ridge_mat,
             up=tuple(B + Y), name='ridge')
    return ang


def roof_y(y_eave, rise, span, dist):
    """Height of a gable roof's outer surface at horizontal distance `dist` from the ridge line."""
    return y_eave + rise - rise * (dist / (span / 2.0))


def gable_end(L, at_axis, c, along, span, y_eave, rise, depth, mat='Plaster', name='gable'):
    """Triangular gable wall. along='x': the wall faces ±X at x = at_axis, spanning z = c ± span/2.
    along='z': it faces ±Z at z = at_axis, spanning x = c ± span/2."""
    s = span / 2.0
    poly = [(c - s, y_eave), (c + s, y_eave), (c, y_eave + rise)]
    if along == 'x':
        return L.prism(poly, depth, at=(at_axis, 0, 0), plane='zy', mat=mat, name=name)
    return L.prism(poly, depth, at=(0, 0, at_axis), plane='xy', mat=mat, name=name)


# ------------------------------------------------------------------------------------------------- walls
def half_timber(L, x0, x1, y0, y1, z, posts, mat='TimberDark', w=0.16, d=0.08, braces=(), rails=()):
    """Timber framing laid on a +Z-facing wall at z: sill + top plate, posts at x in `posts`, mid rails at y in
    `rails`, and diagonal braces [(xa, ya, xb, yb)]."""
    zz = z + d / 2
    L.box((x1 - x0, w, d), at=((x0 + x1) / 2, y0 + w / 2, zz), mat=mat, bevel=0, name='sill')
    L.box((x1 - x0, w, d), at=((x0 + x1) / 2, y1 - w / 2, zz), mat=mat, bevel=0, name='plate')
    for x in posts:
        L.box((w, y1 - y0, d), at=(x, (y0 + y1) / 2, zz), mat=mat, bevel=0, name='post')
    for y in rails:
        L.box((x1 - x0, w * 0.8, d * 0.9), at=((x0 + x1) / 2, y, zz), mat=mat, bevel=0, name='rail')
    for (xa, ya, xb, yb) in braces:
        beam(L, (xa, ya, zz), (xb, yb, zz), w * 0.85, d * 0.9, mat=mat, up=(0, 0, 1), name='brace')


def side_timber(L, x, z0, z1, y0, y1, sg, posts, mat='TimberDark', w=0.16, d=0.08, braces=(), rails=()):
    """half_timber() for a wall facing sg*X at x (posts / braces given as z values)."""
    xx = x + sg * d / 2
    L.box((d, w, z1 - z0), at=(xx, y0 + w / 2, (z0 + z1) / 2), mat=mat, bevel=0, name='sill')
    L.box((d, w, z1 - z0), at=(xx, y1 - w / 2, (z0 + z1) / 2), mat=mat, bevel=0, name='plate')
    for zp in posts:
        L.box((d, y1 - y0, w), at=(xx, (y0 + y1) / 2, zp), mat=mat, bevel=0, name='post')
    for y in rails:
        L.box((d * 0.9, w * 0.8, z1 - z0), at=(xx, y, (z0 + z1) / 2), mat=mat, bevel=0, name='rail')
    for (za, ya, zb, yb) in braces:
        beam(L, (xx, ya, za), (xx, yb, zb), w * 0.85, d * 0.9, mat=mat, up=(1, 0, 0), name='brace')


# ------------------------------------------------------------------------------------------------- openings
def window(L, x, y, z, w, h, frame='Timber', shutters=None, flowers=True, mull=True, sill=True, seed=0, mush=False,
           shutter_w=None):
    """Warm window (w x h glass) centred at (x, y) on a +Z-facing wall surface at z."""
    t = 0.09
    L.box((w, h, 0.04), at=(x, y, z + 0.015), mat='Emissive_Window', bevel=0, name='glass')
    for sx in (-1, 1):
        L.box((t, h + t, 0.1), at=(x + sx * (w / 2 + t / 2 - 0.02), y, z + 0.05), mat=frame, bevel=0, name='wframe')
    L.box((w + t * 2, t, 0.1), at=(x, y + h / 2 + t / 2 - 0.02, z + 0.05), mat=frame, bevel=0, name='wframe')
    if mull:
        L.box((0.05, h, 0.06), at=(x, y, z + 0.05), mat=frame, bevel=0, name='mullion')
        L.box((w, 0.05, 0.06), at=(x, y + h * 0.08, z + 0.05), mat=frame, bevel=0, name='mullion')
    if sill:
        L.box((w + 0.3, 0.07, 0.2), at=(x, y - h / 2 - 0.02, z + 0.1), mat=frame, bevel=0, name='wsill')
    if shutters:
        sw = shutter_w or w * 0.44
        for sx in (-1, 1):
            cx = x + sx * (w / 2 + t + sw / 2 + 0.01)
            L.box((sw, h + 0.05, 0.05), at=(cx, y, z + 0.03), mat=shutters, bevel=0, name='shutter')
            L.box((sw * 0.7, 0.05, 0.03), at=(cx, y + h * 0.28, z + 0.065), mat='TimberDark', bevel=0, name='shutter_bar')
            L.box((sw * 0.7, 0.05, 0.03), at=(cx, y - h * 0.28, z + 0.065), mat='TimberDark', bevel=0, name='shutter_bar')
    if flowers:
        flower_box(L, x, y - h / 2 - 0.2, z + 0.16, w + 0.2, seed=seed, mush=mush)


def flower_box(L, x, y, z, w, seed=0, mush=False):
    """Planter box (top at y) hung on a wall, full of leafy blobs with red / cream / gold flowers or mushrooms."""
    rng = random.Random(seed)
    L.box((w, 0.24, 0.24), at=(x, y - 0.12, z), mat='TimberDark', bevel=0, name='fbox')
    L.box((w + 0.04, 0.05, 0.27), at=(x, y - 0.03, z), mat='Timber', bevel=0, name='fbox_rim')
    n = max(2, int(w / 0.3))
    for i in range(n):
        px = x - w / 2 + w * (i + 0.5) / n
        pebble(L, (px, y + 0.04, z), (w / n * 0.62, 0.15, 0.14), mat='Leaf', seed=seed * 7 + i, jitter=0.2,
               name='leaves')
    cols = ['Bloom', 'Plaster', 'Bloom', 'Brass']
    for i in range(n + 1):
        px = x - w / 2 + 0.08 + (w - 0.16) * rng.random()
        if mush and i % 2 == 0:
            mushroom(L, px, y + 0.02, z + rng.uniform(-0.04, 0.06), 0.12 + 0.06 * rng.random(), seed=seed + i)
        else:
            L.box((0.1, 0.1, 0.1), at=(px, y + 0.18 + 0.05 * rng.random(), z + rng.uniform(-0.05, 0.08)),
                  rot=(45, 45, 0), mat=cols[(i + seed) % len(cols)], bevel=0, name='flower')


def mushroom(L, x, y, z, s, seed=0, cap='Bloom', dots=True):
    """Toadstool of height ~s standing at (x, y, z): cream stem, domed cap with cream dots."""
    rng = random.Random(seed)
    L.cyl(s * 0.16, s * 0.75, at=(x, y + s * 0.37, z), axis='y', r2=s * 0.12, mat='Plaster', segs=6, name='mush_stem')
    L.lathe([(0.0, 0.0), (s * 0.5, 0.0), (s * 0.48, s * 0.12), (s * 0.34, s * 0.3), (0.0, s * 0.38)],
            at=(x, y + s * 0.68, z), mat=cap, segs=8, angle=60, name='mush_cap')
    if dots and s > 0.25:
        for k in range(3):
            a = rng.uniform(0, 2 * math.pi)
            L.box((s * 0.09, s * 0.04, s * 0.09), at=(x + math.cos(a) * s * 0.3, y + s * 0.68 + s * 0.2,
                                                       z + math.sin(a) * s * 0.3), mat='Plaster', bevel=0, name='mush_dot')


def round_window(L, x, y, z, r, ring='Brass', spokes=6, glow=True, depth=0.12, segs=16):
    """Round porthole window facing +Z: glowing disc, brass ring, spokes."""
    if glow:
        L.cyl(r, 0.04, at=(x, y, z + 0.02), axis='z', mat='Emissive_Window', segs=segs, name='rglass')
    L.torus(r + 0.04, 0.07, at=(x, y, z + 0.06), axis='z', mat=ring, segs=segs, ring=4, scale_minor=(1.0, 1.4),
            name='rring')
    for k in range(spokes // 2):
        a = k * math.pi / (spokes // 2)
        L.box((r * 2, 0.05, 0.05), at=(x, y, z + 0.06), rot=(0, 0, math.degrees(a)), mat=ring, bevel=0, name='spoke')
    L.cyl(r * 0.16, 0.08, at=(x, y, z + 0.07), axis='z', mat=ring, segs=8, name='hub')


def dutch_door(L, x, z, w=1.1, h=2.25, frame='TimberDark', leaf='Timber', accent='RoofRed', bell=True, canopy=None,
               leaves=True):
    """The service door at the front centre: a closed lower leaf with a counter shelf on top, the top half open
    (glowing warm interior) with its two little leaves folded back against the wall. Wall surface at z."""
    hh = h * 0.5
    # glowing interior (top half) + dark lower recess
    L.box((w, h - hh, 0.04), at=(x, hh + (h - hh) / 2, z + 0.01), mat='Emissive_Window', bevel=0, name='door_glow')
    # lower leaf with planks + brass kick plate
    L.box((w - 0.04, hh, 0.08), at=(x, hh / 2, z + 0.05), mat=leaf, bevel=0, name='door_low')
    for k in (-1, 1):
        L.box((0.04, hh - 0.12, 0.03), at=(x + k * w * 0.22, hh / 2 + 0.02, z + 0.1), mat=frame, bevel=0, name='door_line')
    L.box((w - 0.18, 0.06, 0.03), at=(x, hh * 0.55, z + 0.1), mat=frame, bevel=0, name='door_line')
    beam(L, (x - w / 2 + 0.1, 0.18, z + 0.1), (x + w / 2 - 0.1, hh - 0.12, z + 0.1), 0.07, 0.03, mat=frame,
         up=(0, 0, 1), name='door_z')
    L.box((w - 0.08, 0.12, 0.02), at=(x, 0.08, z + 0.1), mat='Brass', bevel=0, name='kick')
    # counter shelf
    L.box((w + 0.3, 0.07, 0.42), at=(x, hh + 0.035, z + 0.16), mat='Timber', bevel=0, name='counter')
    L.box((w + 0.3, 0.025, 0.03), at=(x, hh + 0.02, z + 0.38), mat='Brass', bevel=0, name='counter_edge')
    for sx in (-1, 1):
        L.prism([(0.0, 0.0), (0.3, 0.0), (0.0, -0.26)], 0.05, at=(x + sx * (w / 2 - 0.08), hh, z + 0.05), plane='zy',
                mat=frame, name='counter_bracket')
    # frame + lintel
    for sx in (-1, 1):
        L.box((0.16, h + 0.08, 0.16), at=(x + sx * (w / 2 + 0.08), (h + 0.08) / 2, z + 0.08), mat=frame, bevel=0,
              name='door_post')
    L.box((w + 0.5, 0.18, 0.2), at=(x, h + 0.13, z + 0.1), mat=frame, bevel=0, name='lintel')
    # top leaves folded back against the wall (accent colour, little heart-ish diamond cut-out = brass diamond)
    for sx in ((-1, 1) if leaves else ()):
        cx = x + sx * (w / 2 + 0.16 + w * 0.25)
        L.box((w * 0.5, h - hh - 0.06, 0.05), at=(cx, hh + (h - hh) / 2, z + 0.03), mat=accent, bevel=0, name='door_top')
        L.box((0.09, 0.09, 0.02), at=(cx, hh + (h - hh) * 0.6, z + 0.06), rot=(0, 0, 45), mat='Brass', bevel=0,
              name='door_diamond')
    if bell:
        L.lathe([(0.0, 0.0), (0.07, 0.0), (0.06, 0.03), (0.035, 0.09), (0.0, 0.11)], at=(x + w * 0.3, hh + 0.07, z + 0.2),
                mat='Brass', segs=10, name='bell')
        L.box((0.2, 0.02, 0.14), at=(x + w * 0.3, hh + 0.075, z + 0.2), mat='TimberDark', bevel=0, name='bell_pad')
    if canopy:
        cz0 = z + 0.05
        cz1 = z + canopy
        cy = h + 0.32
        gable_roof(L, x, (cz0 + cz1) / 2, 'z', cz1 - cz0, w + 0.7, cy, 0.42, mat=accent, ov=0.15, gable_ov=0.12,
                   courses=2, t=0.06, ridge_w=0.1, name='canopy')
        for sx in (-1, 1):
            beam(L, (x + sx * (w / 2 + 0.1), h - 0.25, z + 0.05), (x + sx * (w / 2 + 0.25), cy - 0.02, cz1 - 0.15), 0.09,
                 mat=frame, name='canopy_brace')


# ------------------------------------------------------------------------------------------------- props
def wall_lantern(L, x, y, z, facing=(0, 1), glass='Emissive_Window'):
    """Brass lantern on an iron bracket sticking out of a wall at (x, y, z) toward `facing` ((x, z) unit)."""
    fx, fz = facing
    L.box((0.12, 0.2, 0.04) if fz else (0.04, 0.2, 0.12), at=(x, y + 0.05, z), mat='IronBlack', bevel=0, name='lbracket')
    ax, az = x + fx * 0.28, z + fz * 0.28
    beam(L, (x, y + 0.12, z), (ax, y + 0.12, az), 0.035, mat='IronBlack', name='larm')
    hanging_lantern(L, ax, y + 0.12, az, glass=glass, chain=0.06)


def hanging_lantern(L, x, y, z, glass='Emissive_Window', chain=0.25, s=1.0):
    """Lantern hanging from (x, y, z)."""
    L.cyl(0.01, chain, at=(x, y - chain / 2, z), axis='y', mat='IronBlack', segs=4, name='lchain')
    y0 = y - chain
    L.lathe([(0.0, 0.0), (0.1 * s, -0.06 * s), (0.1 * s, -0.08 * s), (0.0, -0.08 * s)], at=(x, y0, z), mat='Brass',
            segs=6, name='lcap')
    L.cyl(0.07 * s, 0.2 * s, at=(x, y0 - 0.18 * s, z), axis='y', mat=glass, segs=6, name='lglass')
    for k in range(3):
        a = k / 3 * 2 * math.pi + 0.5
        L.box((0.018, 0.2 * s, 0.018), at=(x + math.cos(a) * 0.075 * s, y0 - 0.18 * s, z + math.sin(a) * 0.075 * s),
              mat='Brass', bevel=0, name='lbar')
    L.cyl(0.085 * s, 0.04 * s, at=(x, y0 - 0.3 * s, z), axis='y', mat='Brass', segs=6, name='lbase')


def flag(L, x, y, z, pole=1.0, mat='Bloom', size=0.45, yaw=0, ball='Brass'):
    """Little pennant on a pole standing at (x, y, z); the flag flies toward +X turned by yaw (degrees, about Y).
    Materials export double-sided, so one sheet is enough."""
    L.cyl(0.025, pole, at=(x, y + pole / 2, z), axis='y', mat='TimberDark', segs=6, name='fpole')
    L.sphere(0.05, at=(x, y + pole + 0.03, z), mat=ball, segs=8, rings=4, name='fball')
    a = math.radians(yaw)
    d = V((math.cos(a), 0, -math.sin(a)))
    side = V((math.sin(a), 0, math.cos(a)))
    yt = y + pole - 0.04
    yb = yt - size * 0.55
    ht, hb = V((x, yt, z)), V((x, yb, z))
    mt = ht + d * size * 0.65 + side * 0.07 - Y * 0.07
    mb = hb + d * size * 0.65 + side * 0.07 + Y * 0.09
    tip = V((x, (yt + yb) / 2 - 0.02, z)) + d * size * 1.35 - side * 0.02
    L.raw([tuple(ht), tuple(mt), tuple(tip), tuple(mb), tuple(hb)], [(0, 1, 3, 4), (1, 2, 3)], mat=mat, name='flag')


def bunting(L, p0, p1, n, sag=0.35, mats_=('Bloom', 'Brass', 'Plaster'), size=0.26, accent=None):
    """String of triangular pennants between p0 and p1 (authoring space), sagging in the middle."""
    p0, p1 = V(p0), V(p1)
    pts = []
    K = 8
    for i in range(K + 1):
        t = i / K
        p = p0.lerp(p1, t)
        p.y -= sag * 4 * t * (1 - t)
        pts.append(tuple(p))
    L.tube(pts, 0.012, mat='Rope', segs=4, caps=False, name='bunting_rope')
    cols = list(mats_) + ([accent] if accent else [])
    for i in range(n):
        t = (i + 0.5) / n
        p = p0.lerp(p1, t)
        p.y -= sag * 4 * t * (1 - t)
        d = (p1 - p0).normalized()
        a = p - d * size * 0.5
        b = p + d * size * 0.5
        tip = p - Y * size * 1.25
        L.raw([tuple(a), tuple(b), tuple(tip)], [(0, 1, 2)], mat=cols[i % len(cols)], name='pennant')


def pipe(L, pts, r=0.07, mat='Brass', flanges=True, flange_mat='Copper'):
    """Pipe through the corner points (straight runs), a fat ring at every joint."""
    L.tube(pts, r, mat=mat, segs=8, name='pipe')
    if flanges:
        for i, p in enumerate(pts):
            q = V(pts[min(i + 1, len(pts) - 1)]) - V(pts[max(i - 1, 0)])
            ax = max(range(3), key=lambda k: abs(q[k]))
            L.cyl(r * 1.45, r * 1.3, at=p, axis='xyz'[ax], mat=flange_mat, segs=8, name='flange')


def barrel(L, x, z, h=0.9, r=0.3, y=0.0, mat='Timber', hoop='IronBlack', lid='TimberDark'):
    L.lathe([(0.0, 0.0), (r * 0.86, 0.0), (r, h * 0.5), (r * 0.86, h), (0.0, h)], at=(x, y, z), mat=mat, segs=10,
            angle=50, name='barrel')
    for k in (0.15, 0.85):
        rr = r * (0.86 + 0.14 * (1 - abs(k - 0.5) * 2)) + 0.012
        L.cyl(rr, 0.05, at=(x, y + h * k, z), axis='y', mat=hoop, segs=10, name='hoop')
    L.cyl(r * 0.82, 0.02, at=(x, y + h + 0.005, z), axis='y', mat=lid, segs=10, name='barrel_lid')


def crate(L, x, z, s=0.7, y=0.0, yaw=0, mat='Timber', trim='TimberDark'):
    L.box((s, s, s), at=(x, y + s / 2, z), rot=(0, yaw, 0), mat=mat, bevel=0, name='crate')
    c, sn = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    for k in (-1, 1):
        # vertical trims on the front/back faces
        L.box((0.07, s + 0.02, s + 0.02), at=(x + c * k * (s / 2 - 0.035), y + s / 2, z - sn * k * (s / 2 - 0.035)),
              rot=(0, yaw, 0), mat=trim, bevel=0, name='crate_trim')


def chimney_stone(L, x, z, y0, y1, w=0.7, d=0.7, seed=0, cap='Brass', pot='Copper'):
    """Rounded-stone chimney stack from y0 to y1 with a brass cap and a copper pot."""
    L.box((w, y1 - y0, d), at=(x, (y0 + y1) / 2, z), mat='StoneDark', bevel=0, name='chimney')
    rng = random.Random(seed)
    yy = y0 + 0.25
    while yy < y1 - 0.3:
        for sx in (-1, 1):
            pebble(L, (x + sx * w * 0.24, yy, z + d / 2), (w * 0.26, 0.15, 0.07), seed=seed + int(yy * 10) + sx,
                   name='chimney_stone')
        yy += 0.33
        pebble(L, (x, yy, z + d / 2), (w * 0.26, 0.15, 0.07), seed=seed + int(yy * 10) + 5, name='chimney_stone')
        yy += 0.33
    L.box((w + 0.14, 0.1, d + 0.14), at=(x, y1 + 0.05, z), mat=cap, bevel=0, name='chimney_cap')
    L.cyl(0.14, 0.36, at=(x, y1 + 0.28, z), axis='y', r2=0.12, mat=pot, segs=8, name='chimney_pot')
    L.cyl(0.16, 0.06, at=(x, y1 + 0.46, z), axis='y', mat=pot, segs=8, name='chimney_lip')
    _ = rng


def sign_board(L, cx, cy, cz, w, h, frame='TimberDark', trim='Brass', bolts=True):
    """Blank framed sign board. Its face is a flat quad facing +Z at z = cz (material SignBoard, UVs 0..1 across the
    face: u → +X, v → +Y) so the game can paint the building name straight onto it. Returns (centre, (w, h))."""
    L.box((w + 0.24, h + 0.24, 0.1), at=(cx, cy, cz - 0.06), mat=frame, bevel=0, name='sign_back')
    for sy in (-1, 1):
        L.box((w + 0.3, 0.06, 0.04), at=(cx, cy + sy * (h / 2 + 0.09), cz + 0.0), mat=trim, bevel=0, name='sign_trim')
    for sx in (-1, 1):
        L.box((0.06, h + 0.24, 0.04), at=(cx + sx * (w / 2 + 0.09), cy, cz + 0.0), mat=trim, bevel=0, name='sign_trim')
    if bolts:
        for sx in (-1, 1):
            for sy in (-1, 1):
                L.cyl(0.04, 0.04, at=(cx + sx * (w / 2 + 0.09), cy + sy * (h / 2 + 0.09), cz + 0.03), axis='z',
                      mat=trim, segs=6, name='sign_bolt')
    quad_uv(L, [(cx - w / 2, cy - h / 2, cz), (cx + w / 2, cy - h / 2, cz), (cx + w / 2, cy + h / 2, cz),
                (cx - w / 2, cy + h / 2, cz)], 'SignBoard', name='sign_face')
    return (cx, cy, cz), (w, h)


def report_sign(name, centre, size):
    print('BVSIGN %s centre=(%.2f, %.2f, %.3f) size=%.2f x %.2f' % (name, centre[0], centre[1], centre[2], size[0], size[1]))



# ------------------------------------------------------------------------------------------------- finishing
def _bounds(objs):
    lo, hi = [1e9] * 3, [-1e9] * 3
    for ob in objs:
        M = ob.matrix_world
        for v in ob.data.vertices:
            w = M @ v.co
            g = (w.x, w.z, -w.y)
            for i in range(3):
                lo[i] = min(lo[i], g[i])
                hi[i] = max(hi[i], g[i])
    return lo, hi


def _bake_sharp(L, o):
    """Apply the part's modifiers and turn its own auto-smooth angle into marked sharp edges, so the joined mesh
    (one auto-smooth angle for everything) keeps every part's shading: smooth stones stay smooth (shared vertices),
    boxes stay crisp."""
    import bpy
    if o.modifiers:
        L._activate(o)
        for md in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
    me = o.data
    ang = me.auto_smooth_angle if me.use_auto_smooth else math.pi
    bm = bmesh.new()
    bm.from_mesh(me)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > ang + 1e-4:
            e.smooth = False
    bm.to_mesh(me)
    bm.free()


def finish_building(L, children=None, bake=True, bake_size=1024, bake_samples=96):
    """Call at the end of build(). Patches bvlib's finish / stats / export_glb for this one build:
      * the sign face (part 'sign_face') becomes a child object `sign` (no transform, material SignBoard, 0..1 UVs),
      * `children` = {prefix: (child_name, pivot)}: parts named <prefix>* become a child object with its origin at
        `pivot` (glTF space), e.g. the lift cage,
      * every other mesh loses its UV map (flat colours need none; it keeps the GLB small).
    The patches remove themselves after use."""
    import bpy
    from mathutils import Matrix
    groups = {'sign_face': ('sign', (0.0, 0.0, 0.0))}
    groups.update(children or {})
    o_finish, o_stats, o_export, o_activate = L.finish, L.stats, L.export_glb, L._activate
    st = {}

    def finish(name):
        L.finish = o_finish
        coll = bpy.context.scene.collection
        for o in L.all_parts():
            _bake_sharp(L, o)
        kids = {p: [o for o in L.all_parts() if o.name.startswith(p)] for p in groups}
        for ks in kids.values():
            for k in ks:
                coll.objects.unlink(k)
        body = o_finish(name)
        body.data.auto_smooth_angle = math.pi
        while body.data.uv_layers:
            body.data.uv_layers.remove(body.data.uv_layers[0])
        made = []
        for p, (child, pivot) in groups.items():
            ks = kids[p]
            if not ks:
                continue
            for k in ks:
                coll.objects.link(k)
                if k.modifiers:
                    o_activate(k)
                    for md in list(k.modifiers):
                        bpy.ops.object.modifier_apply(modifier=md.name)
            me = bpy.data.meshes.new(child)
            me.use_auto_smooth = True
            me.auto_smooth_angle = math.pi
            ch = bpy.data.objects.new(child, me)
            coll.objects.link(ch)
            for o in bpy.context.view_layer.objects:
                o.select_set(False)
            for k in ks:
                k.select_set(True)
            ch.select_set(True)
            bpy.context.view_layer.objects.active = ch
            bpy.ops.object.join()
            ch = bpy.context.view_layer.objects.active
            ch.name = child
            ch.data.name = child
            pv = Vector((pivot[0], -pivot[2], pivot[1]))
            ch.data.transform(Matrix.Translation(-pv))
            ch.parent = body
            ch.matrix_parent_inverse = Matrix.Identity(4)
            ch.matrix_basis = Matrix.Translation(pv)
            bpy.context.view_layer.update()
            if child != 'sign':
                while ch.data.uv_layers:
                    ch.data.uv_layers.remove(ch.data.uv_layers[0])
            used = set(pl.material_index for pl in ch.data.polygons)
            if len(used) < len(ch.data.materials):
                o_activate(ch)
                bpy.ops.object.material_slot_remove_unused()
            made.append(ch)
        st['children'] = made
        # render it in Blender, show the render in the game: rich shaders + cozy rig → one baked texture (bakekit)
        if bake and not os.environ.get('BV_NO_BAKE'):
            import bakekit
            bakekit.rich_materials()
            rig = bakekit.light_rig(body)
            try:
                bakekit.bake_object(body, name, size=bake_size, samples=bake_samples,
                                    extra=[c for c in made if c.name != 'sign'])   # moving parts share the bake
            finally:
                bakekit.cleanup_rig(rig)
        return body

    def stats(ob):
        L.stats = o_stats
        s = o_stats(ob)
        for ch in st['children']:
            s['tris'] += sum(len(pl.vertices) - 2 for pl in ch.data.polygons)
            s['verts'] += len(ch.data.vertices)
            s['materials'] = sorted(set(s['materials']) | set(m.name for m in ch.data.materials))
        lo, hi = _bounds([ob] + st['children'])
        s['min'] = [round(v, 3) for v in lo]
        s['max'] = [round(v, 3) for v in hi]
        s['children'] = [ch.name for ch in st['children']]
        return s

    def export_glb(ob, path):
        L.export_glb = o_export

        def act(o):
            o_activate(o)
            for ch in st['children']:
                ch.select_set(True)
        L._activate = act
        try:
            return o_export(ob, path)
        finally:
            L._activate = o_activate

    L.finish, L.stats, L.export_glb = finish, stats, export_glb
