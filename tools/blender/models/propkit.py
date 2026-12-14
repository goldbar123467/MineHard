# propkit — shared helpers for the expansion gear / gem / room-prop models (not a model itself).
#   mats(L)                 register the extra materials below (call first in build); then use them by name
#   brilliant(L, shape,...) faceted brilliant-style gem (crown + pavilion facets), flat shaded
#   step_cut(L, ...)        emerald (step) cut
#   crystal(L, ...)         rough hexagonal crystal with a pointed tip
#   recenter(L)             move every part so the bbox center sits on the origin (center-pivot gems)
#   keep_child(L, prefix, child, pivot)  keep parts named <prefix>* as a separate child node (game animates it)
import math
import random

import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix

# name: (base color, metallic, roughness, texture kind or None, emission color or None, emission strength)
EXTRA = {
    'Cobalt':        ('#3563d4', 0.8, 0.3, 'cobalt', None, 0),
    'CobaltDark':    ('#1c2c63', 0.75, 0.38, None, None, 0),
    'Silver':        ('#d6dde6', 0.9, 0.22, None, None, 0),
    'Blackened':     ('#211d1d', 0.55, 0.5, 'blackened', None, 0),
    'Obsidian':      ('#1d1626', 0.35, 0.22, 'obsidian', None, 0),
    'LeatherRed':    ('#6a1e14', 0.0, 0.7, 'leather_red', None, 0),
    'LeatherBlue':   ('#1e3260', 0.0, 0.7, 'leather_blue', None, 0),
    'LeatherWhite':  ('#ddd0b2', 0.0, 0.7, 'leather_white', None, 0),
    'LeatherViolet': ('#3a1e52', 0.0, 0.7, 'leather_violet', None, 0),
    'Velvet':        ('#6a1028', 0.0, 1.0, 'velvet', None, 0),
    'VelvetBlue':    ('#1d2a66', 0.0, 1.0, 'velvet_blue', None, 0),
    'Glass':         ('#d8eef6', 0.0, 0.04, None, None, 0),
    'Whetstone':     ('#8a8b90', 0.0, 0.85, 'whetstone', None, 0),
    'Felt':          ('#e8dfc8', 0.0, 1.0, None, None, 0),
    'Straw':         ('#c9a55a', 0.0, 0.95, 'straw', None, 0),
    'CanvasBazaar':  ('#6b2a6e', 0.0, 0.9, 'canvas_bazaar', None, 0),
    'ClothSaffron':  ('#d0892a', 0.0, 0.92, 'cloth_saffron', None, 0),
    'ClothTeal':     ('#1f5f66', 0.0, 0.92, 'cloth_teal', None, 0),
    'Emissive_Void':     ('#c79cff', 0.2, 0.3, None, '#9a4dff', 2.2),
    'Emissive_Ruby':     ('#e8183a', 0.0, 0.1, None, '#ff1f40', 1.3),
    'Emissive_Sapphire': ('#2a5cf0', 0.0, 0.1, None, '#2f5bff', 1.4),
    'Emissive_Emerald':  ('#12c46a', 0.0, 0.1, None, '#14c46a', 1.2),
    'Emissive_Amethyst': ('#9a48f0', 0.0, 0.1, None, '#9a4dff', 1.3),
    'Emissive_Amber':    ('#ff9a14', 0.0, 0.1, None, '#ff9a10', 1.2),
    'Emissive_Aqua':     ('#30cfee', 0.0, 0.1, None, '#3fd8ff', 1.2),
    'Emissive_Topaz':    ('#ffc61e', 0.0, 0.1, None, '#ffc020', 1.1),
}
GEM_MATS = ['Emissive_Ruby', 'Emissive_Sapphire', 'Emissive_Emerald', 'Emissive_Amethyst', 'Emissive_Amber',
            'Emissive_Aqua', 'Emissive_Topaz']
ALPHA = {'Glass': 0.16}


def _leather(L, name, a, b, seed):
    n = L.fbm(128, 128, 6, 6, 4, seed)
    f = L.fbm(128, 128, 48, 48, 2, seed + 1)
    return L._image(name, L._lerp_col(a, b, 0.2 + 0.6 * n) * (0.85 + 0.2 * f)[..., None])


def _noise_tex(L, name, a, b, cells=6, fine=40, seed=1, size=128, amt=0.25):
    n = L.fbm(size, size, cells, cells, 4, seed)
    f = L.fbm(size, size, fine, fine, 2, seed + 1)
    return L._image(name, L._lerp_col(a, b, 0.1 + 0.9 * n) * (1 - amt + amt * 1.2 * f)[..., None])


def _straw(L, name, seed=3, size=128):
    s = L.fbm(size, size, 2, 48, 3, seed)
    n = L.fbm(size, size, 4, 4, 3, seed + 1)
    rgb = L._lerp_col('#6e5426', '#e6c777', np.clip(s * 1.3 - 0.15, 0, 1)) * (0.8 + 0.3 * n)[..., None]
    return L._image(name, rgb)


def _tex(L, kind):
    key = 'pk_' + kind
    if key in L._tex_cache:
        return L._tex_cache[key]
    fn = {
        'cobalt': lambda: L.tex_metal('T_cobalt', base='#2a4fae', light='#6a98f2', rust='#16285e', rust_amt=0.1, seed=41),
        'blackened': lambda: L.tex_metal('T_blackened', base='#1b1818', light='#3a3433', rust='#5a1a08', rust_amt=0.22, seed=42),
        'obsidian': lambda: _noise_tex(L, 'T_obsidian', '#120d18', '#3a2a52', cells=5, fine=24, seed=43),
        'leather_red': lambda: _leather(L, 'T_leather_red', '#30090a', '#8a2a1c', 44),
        'leather_blue': lambda: _leather(L, 'T_leather_blue', '#0c1630', '#2f4c8a', 45),
        'leather_white': lambda: _leather(L, 'T_leather_white', '#9a8a6a', '#f2e8d0', 46),
        'leather_violet': lambda: _leather(L, 'T_leather_violet', '#180a24', '#5a3480', 47),
        'velvet': lambda: _noise_tex(L, 'T_velvet', '#3a0614', '#8a1a3a', cells=8, fine=64, seed=48, amt=0.15),
        'velvet_blue': lambda: _noise_tex(L, 'T_velvet_blue', '#0d1438', '#2c3f8a', cells=8, fine=64, seed=49, amt=0.15),
        'whetstone': lambda: _noise_tex(L, 'T_whetstone', '#55565b', '#a9a9ad', cells=8, fine=64, seed=50, amt=0.3),
        'straw': lambda: _straw(L, 'T_straw'),
        'canvas_bazaar': lambda: L.tex_canvas('T_canvas_bazaar', a='#5e2160', b='#e2a843', seed=51, stripes=3),
        'cloth_saffron': lambda: L.tex_canvas('T_cloth_saffron', a='#c47a22', b='#a8561a', seed=52, stripes=6),
        'cloth_teal': lambda: L.tex_canvas('T_cloth_teal', a='#1d5a62', b='#24707a', seed=53, stripes=8),
    }[kind]
    L._tex_cache[key] = fn()
    return L._tex_cache[key]


def mats(L, names=None):
    """Create the EXTRA materials (or just `names`) so parts can use them by name like PALETTE materials."""
    for name in (names or EXTRA.keys()):
        if name in bpy.data.materials:
            continue
        col, metal, rough, tex, emit, strength = EXTRA[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = L.hex_lin(col)
        bsdf.inputs['Metallic'].default_value = metal
        bsdf.inputs['Roughness'].default_value = rough
        if tex:
            tn = nt.nodes.new('ShaderNodeTexImage')
            tn.image = _tex(L, tex)
            nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
        if emit:
            bsdf.inputs['Emission Color'].default_value = L.hex_lin(emit)
            bsdf.inputs['Emission Strength'].default_value = strength
        if name in ALPHA:
            bsdf.inputs['Alpha'].default_value = ALPHA[name]
            m.blend_method = 'BLEND'
            m.shadow_method = 'NONE'
            m.use_backface_culling = False
        m.diffuse_color = L.hex_lin(col)


# ------------------------------------------------------------------------------------------------- gems
def outline(shape, t):
    """Girdle outline (x, z) for t in [0, 2pi); unit-ish size, scaled by the caller. t=0 is +Z."""
    if shape in ('round', 'oval'):
        return math.sin(t), math.cos(t)
    if shape == 'pear':      # point toward +Z, round end toward -Z
        return math.sin(t) * math.sin(t / 2) / 0.77, math.cos(t)
    if shape == 'marquise':  # points at +Z and -Z
        return math.sin(t) * abs(math.sin(t)) ** 0.55, math.cos(t)
    raise ValueError(shape)


def brilliant(L, shape='round', rx=0.05, rz=0.05, crown=0.028, girdle=0.006, pavilion=0.046, table=0.56,
              at=(0, 0, 0), rot=(0, 0, 0), mat='Emissive_Gem', n=16, name='gem'):
    """Brilliant-style gem, table facing +Y, girdle centered at y = 0 (+ at). 8 star, 8 kite, 16 upper-girdle
    crown facets; 16 lower-girdle + 8 main pavilion facets; flat shaded."""
    h = n // 2
    bm = bmesh.new()
    yg0, yg1 = girdle / 2, -girdle / 2

    def pt(t, s, y):
        x, z = outline(shape, t)
        return bm.verts.new((x * rx * s, y, z * rz * s))
    dt = 2 * math.pi / n
    T = [pt(2 * i * dt, table, yg0 + crown) for i in range(h)]
    M = [pt((2 * i + 1) * dt, 0.82, yg0 + crown * 0.42) for i in range(h)]
    G = [pt(k * dt, 1.0, yg0) for k in range(n)]
    B = [pt(k * dt, 1.0, yg1) for k in range(n)]
    P = [pt((2 * i + 1) * dt, 0.5, yg1 - pavilion * 0.52) for i in range(h)]
    C = bm.verts.new((0, yg1 - pavilion, 0))
    F = bm.faces.new
    F(T)
    for i in range(h):
        i1 = (i + 1) % h
        F((T[i], T[i1], M[i]))                                  # star
        F((T[i], M[(i - 1) % h], G[2 * i], M[i]))               # kite (bezel)
        F((M[i], G[2 * i], G[2 * i + 1]))                       # upper girdle
        F((M[i], G[2 * i + 1], G[(2 * i + 2) % n]))
        F((B[2 * i], B[2 * i + 1], P[i]))                       # lower girdle
        F((B[2 * i + 1], B[(2 * i + 2) % n], P[i]))
        F((B[2 * i], P[(i - 1) % h], C, P[i]))                  # pavilion main
    for k in range(n):
        F((G[k], G[(k + 1) % n], B[(k + 1) % n], B[k]))         # girdle band
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) == 4])
    L.uv_box(bm, 8.0)
    return L.make_part(bm, mat, at, rot, 0, 2, False, name=name)


def _rect_ring(hx, hz, c, y):
    """Octagon = rectangle with chamfered corners, starting at +Z going toward +X."""
    return [(hx - c, y, hz), (hx, y, hz - c), (hx, y, -hz + c), (hx - c, y, -hz),
            (-hx + c, y, -hz), (-hx, y, -hz + c), (-hx, y, hz - c), (-hx + c, y, hz)]


def step_cut(L, hx=0.045, hz=0.06, crown=0.022, girdle=0.006, pavilion=0.042, at=(0, 0, 0), rot=(0, 0, 0),
             mat='Emissive_Gem', name='gem'):
    """Emerald (step) cut: 2 crown steps + table, 3 pavilion steps down to a short keel."""
    c = min(hx, hz) * 0.3
    yg0, yg1 = girdle / 2, -girdle / 2
    rings = [
        (1.0, 1.0, yg1 - pavilion),          # keel (flat, tiny)
        (0.30, 0.62, yg1 - pavilion * 0.78),
        (0.62, 0.80, yg1 - pavilion * 0.45),
        (0.86, 0.93, yg1 - pavilion * 0.16),
        (1.0, 1.0, yg1),
        (1.0, 1.0, yg0),
        (0.88, 0.91, yg0 + crown * 0.5),
        (0.70, 0.77, yg0 + crown),
    ]
    bm = bmesh.new()
    R = []
    for k, (sx, sz, y) in enumerate(rings):
        if k == 0:
            pts = _rect_ring(hx * 0.12, hz * 0.45, hx * 0.05, y)
        else:
            pts = _rect_ring(hx * sx, hz * sz, c * min(sx, sz), y)
        R.append([bm.verts.new(p) for p in pts])
    for a, b in zip(R[:-1], R[1:]):
        for i in range(8):
            i2 = (i + 1) % 8
            bm.faces.new((a[i], a[i2], b[i2], b[i]))
    bm.faces.new(list(reversed(R[0])))
    bm.faces.new(R[-1])
    L.uv_box(bm, 8.0)
    return L.make_part(bm, mat, at, rot, 0, 2, False, name=name)


def crystal(L, at, length, radius, tilt=0, yaw=0, mat='Emissive_Gem', seed=0, sides=6, base=-0.02, name='crystal'):
    """Rough hexagonal crystal growing along local +Y from `at` (tilt about X then yaw about Y, degrees)."""
    rng = random.Random(seed)
    tip = length * rng.uniform(0.22, 0.32)
    prof = [(0.0, base), (radius * 0.85, base), (radius, length * 0.12), (radius * 0.93, length - tip), (0.0, length)]
    return L.lathe(prof, at=at, rot=(tilt, yaw, 0), mat=mat, segs=sides, smooth=False, name=name)


# ------------------------------------------------------------------------------------------------- utils
def bounds(L, objs=None):
    """(lo, hi) in glTF space over all mesh parts (modifiers not applied: bevels never grow the bbox)."""
    lo = [1e9] * 3
    hi = [-1e9] * 3
    for ob in (objs or L.all_parts()):
        M = ob.matrix_world
        for v in ob.data.vertices:
            w = M @ v.co
            g = (w.x, w.z, -w.y)
            for i in range(3):
                lo[i] = min(lo[i], g[i])
                hi[i] = max(hi[i], g[i])
    return lo, hi


def recenter(L, axes='xyz'):
    """Shift every part so the bbox center lands on the origin along `axes` (glTF space)."""
    lo, hi = bounds(L)
    d = [((lo[i] + hi[i]) / 2 if 'xyz'[i] in axes else 0.0) for i in range(3)]
    shift = Vector((-d[0], d[2], -d[1]))  # glTF (x, y, z) -> Blender (x, -z, y), negated
    for ob in L.all_parts():
        ob.matrix_world = Matrix.Translation(shift) @ ob.matrix_world


def keep_child(L, prefix, child, pivot):
    """bvlib.finish() joins every part into one mesh. For a model whose part must stay separate (the game animates
    it), patch finish/stats/export_glb for this one build: parts whose object name starts with `prefix` are joined
    into their own object `child`, origin at `pivot` (glTF space), parented to the main object and exported with it
    as a child node. The patches remove themselves after use."""
    o_finish, o_stats, o_export, o_activate = L.finish, L.stats, L.export_glb, L._activate
    st = {}

    def finish(name):
        L.finish = o_finish
        kids = [o for o in L.all_parts() if o.name.startswith(prefix)]
        coll = bpy.context.scene.collection
        for k in kids:
            coll.objects.unlink(k)
        body = o_finish(name)
        for k in kids:
            coll.objects.link(k)
            if k.modifiers:
                o_activate(k)
                for md in list(k.modifiers):
                    bpy.ops.object.modifier_apply(modifier=md.name)
        me = bpy.data.meshes.new(child)
        me.use_auto_smooth = True
        me.auto_smooth_angle = 40 * L.D2R
        ch = bpy.data.objects.new(child, me)
        coll.objects.link(ch)
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        for k in kids:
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
        used = set(p.material_index for p in ch.data.polygons)
        if len(used) < len(ch.data.materials):
            o_activate(ch)
            bpy.ops.object.material_slot_remove_unused()
        st['child'] = ch
        return body

    def stats(ob):
        L.stats = o_stats
        s = o_stats(ob)
        ch = st['child']
        s['tris'] += sum(len(p.vertices) - 2 for p in ch.data.polygons)
        s['verts'] += len(ch.data.vertices)
        lo, hi = bounds(L, [ob, ch])
        s['min'] = [round(v, 3) for v in lo]
        s['max'] = [round(v, 3) for v in hi]
        s['materials'] = sorted(set(s['materials']) | set(m.name for m in ch.data.materials))
        s['children'] = [ch.name]
        return s

    def export_glb(ob, path):
        L.export_glb = o_export

        def act(o):
            o_activate(o)
            st['child'].select_set(True)
        L._activate = act
        try:
            return o_export(ob, path)
        finally:
            L._activate = o_activate

    L.finish, L.stats, L.export_glb = finish, stats, export_glb
