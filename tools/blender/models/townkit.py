# townkit — shared helpers for the round-3 Undertown rails + business props (not a model itself).
#   mats(L)                     register the flat-colour materials below (no textures: the low tier bakes them into
#                               vertex colours); then use them by name like PALETTE materials
#   keep_children(L, specs, empty_root=False)
#                               like propkit.keep_child, for SEVERAL named child nodes: specs = [(prefix, child, pivot)]
#                               — parts whose object name starts with `prefix` are joined into child object `child`,
#                               origin at `pivot` (glTF space), parented to the model's root node. empty_root=True when
#                               every part belongs to a child (the root is then an empty node).
#   rail(L, pts, ...)           sweep the rail profile along a polyline in the XZ plane (rails + curves)
#   tie(L, ...), plate(L, ...)  sleepers, tie plates + spikes
#   lantern(L, ...)             small hanging lantern with Emissive_Glass
#   chunk(L, ...)               faceted ore lump (flat shaded)
import math
import random

import bpy
import bmesh
from mathutils import Vector, Matrix

# name: (base colour, metallic, roughness, emission colour or None, emission strength, alpha or None)
FLAT = {
    'Timber':        ('#a0683a', 0.0, 0.78, None, 0, None),
    'TimberDark':    ('#5f3b22', 0.0, 0.82, None, 0, None),
    'TimberLight':   ('#c99560', 0.0, 0.75, None, 0, None),
    'TimberTie':     ('#6b4a32', 0.0, 0.88, None, 0, None),
    'PaintGreen':    ('#4d7a55', 0.1, 0.6, None, 0, None),
    'PaintTeal':     ('#2f6f72', 0.1, 0.55, None, 0, None),
    'PaintRed':      ('#b4463a', 0.1, 0.55, None, 0, None),     # flat (PALETTE's PaintRed is textured)
    'PaintCream':    ('#eadfc4', 0.0, 0.6, None, 0, None),
    'PaintNavy':     ('#2c3a5c', 0.1, 0.55, None, 0, None),
    'StoneWarm':     ('#9c8f80', 0.0, 0.9, None, 0, None),
    'StoneLight':    ('#c2b5a2', 0.0, 0.88, None, 0, None),
    'StoneDark':     ('#665c53', 0.0, 0.92, None, 0, None),
    'Cork':          ('#b98a5c', 0.0, 0.95, None, 0, None),
    'RailSteel':     ('#c3cad0', 0.85, 0.3, None, 0, None),
    'Leaf':          ('#5f8f45', 0.0, 0.8, None, 0, None),
    'Moss':          ('#7a9a4a', 0.0, 0.95, None, 0, None),
    'FlowerPink':    ('#e98aa0', 0.0, 0.7, None, 0, None),
    'FlowerYellow':  ('#f2c94c', 0.0, 0.7, None, 0, None),
    'Felt':          ('#3e6b52', 0.0, 1.0, None, 0, None),
    'Ink':           ('#1d2230', 0.2, 0.2, None, 0, None),
    'Coin':          ('#f0be48', 0.85, 0.3, None, 0, None),
    'Ore':           ('#cdc3b7', 0.05, 0.85, None, 0, None),    # tinted per ore by the game
    'Capsule_Shell': ('#f4eee6', 0.0, 0.32, None, 0, None),     # tinted by rarity by the game
    'CapsuleBase':   ('#f7f2ea', 0.0, 0.3, None, 0, None),
    'CapRed':        ('#de5a4e', 0.0, 0.35, None, 0, None),
    'CapBlue':       ('#4f7fdc', 0.0, 0.35, None, 0, None),
    'CapGold':       ('#efbf3c', 0.2, 0.35, None, 0, None),
    'CapMint':       ('#5cc9a2', 0.0, 0.35, None, 0, None),
    'CapPurple':     ('#9d68d8', 0.0, 0.35, None, 0, None),
    'GlassClear':    ('#dff1f6', 0.0, 0.05, None, 0, 0.18),
    'WaterTeal':     ('#3f9aa6', 0.0, 0.06, None, 0, 0.78),
    'Emissive_Lamp':     ('#ffe2b0', 0.0, 0.3, '#ffb85a', 2.2, None),
    'Emissive_Signal':   ('#ff7a5a', 0.0, 0.3, '#ff4a2a', 2.0, None),
    'Emissive_Mushroom': ('#a8f0e0', 0.0, 0.4, '#5ef0d0', 1.3, None),
    'Emissive_Fountain': ('#c8f4ff', 0.0, 0.2, '#7fe0ff', 0.9, None),
}


def mats(L):
    for name, (col, metal, rough, emit, strength, alpha) in FLAT.items():
        if name in bpy.data.materials:
            continue
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = L.hex_lin(col)
        bsdf.inputs['Metallic'].default_value = metal
        bsdf.inputs['Roughness'].default_value = rough
        if emit:
            bsdf.inputs['Emission Color'].default_value = L.hex_lin(emit)
            bsdf.inputs['Emission Strength'].default_value = strength
        if alpha is not None:
            bsdf.inputs['Alpha'].default_value = alpha
            m.blend_method = 'BLEND'
            m.shadow_method = 'NONE'
            m.use_backface_culling = False
        m.diffuse_color = L.hex_lin(col)


# ------------------------------------------------------------------------------------------- named children
def _bounds(objs):
    lo = [1e9] * 3
    hi = [-1e9] * 3
    for ob in objs:
        if ob.type != 'MESH':
            continue
        M = ob.matrix_world
        for v in ob.data.vertices:
            w = M @ v.co
            g = (w.x, w.z, -w.y)
            for i in range(3):
                lo[i] = min(lo[i], g[i])
                hi[i] = max(hi[i], g[i])
    return lo, hi


def keep_children(L, specs, empty_root=False):
    """Patch L.finish / L.stats / L.export_glb for this one build so several groups of parts become named child
    nodes (each with its origin at its pivot, no rotation) under the model's root node."""
    o_finish, o_stats, o_export, o_activate = L.finish, L.stats, L.export_glb, L._activate
    st = {'kids': []}

    def apply_mods(objs):
        for k in objs:
            if k.modifiers:
                o_activate(k)
                for md in list(k.modifiers):
                    bpy.ops.object.modifier_apply(modifier=md.name)

    def join(objs, name):
        me = bpy.data.meshes.new(name)
        me.use_auto_smooth = True
        me.auto_smooth_angle = 40 * L.D2R
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        for k in objs:
            k.select_set(True)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = name
        ob.data.name = name
        used = set(p.material_index for p in ob.data.polygons)
        if len(used) < len(ob.data.materials):
            o_activate(ob)
            bpy.ops.object.material_slot_remove_unused()
        return ob

    def finish(name):
        L.finish = o_finish
        coll = bpy.context.scene.collection
        groups = []
        taken = set()
        for prefix, child, pivot in specs:
            kids = [o for o in L.all_parts() if o.name.startswith(prefix) and o.name not in taken]
            assert kids, f'no parts named {prefix}*'
            taken.update(o.name for o in kids)
            groups.append((kids, child, pivot))
        for kids, _, _ in groups:
            for k in kids:
                coll.objects.unlink(k)
        if empty_root:
            assert not L.all_parts(), 'empty_root but parts are left over'
            body = bpy.data.objects.new(name, None)
            coll.objects.link(body)
        else:
            body = o_finish(name)
        for kids, child, pivot in groups:
            for k in kids:
                coll.objects.link(k)
            apply_mods(kids)
            ch = join(kids, child)
            pv = Vector((pivot[0], -pivot[2], pivot[1]))
            ch.data.transform(Matrix.Translation(-pv))
            ch.parent = body
            ch.matrix_parent_inverse = Matrix.Identity(4)
            ch.matrix_basis = Matrix.Translation(pv)
            st['kids'].append(ch)
        bpy.context.view_layer.update()
        return body

    def stats(ob):
        L.stats = o_stats
        objs = [ob] + st['kids']
        meshes = [o for o in objs if o.type == 'MESH']
        lo, hi = _bounds(meshes)
        mats_ = set()
        for o in meshes:
            mats_ |= set(m.name for m in o.data.materials)
        return dict(tris=sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes),
                    verts=sum(len(o.data.vertices) for o in meshes),
                    min=[round(v, 3) for v in lo], max=[round(v, 3) for v in hi], materials=sorted(mats_),
                    children=[k.name for k in st['kids']])

    def export_glb(ob, path):
        L.export_glb = o_export

        def act(o):
            o_activate(o)
            for k in st['kids']:
                k.select_set(True)
        L._activate = act
        try:
            return o_export(ob, path)
        finally:
            L._activate = o_activate

    L.finish, L.stats, L.export_glb = finish, stats, export_glb


# ------------------------------------------------------------------------------------------------ rails
# One 2 m grid cell, origin = cell centre on the floor. Track centre line, curve radius (1) and the cell-edge cuts
# follow docs/MODELS.md. GAUGE (rail centre line to centre line) is 0.8 m, NOT the doc's 1.0 m: the existing
# minecart.glb has its wheel treads at x = ±0.40, so on 1.0 m rails it would ride between them. Change GAUGE here and
# rebuild the rail_* / cart_dock models to switch (every rail position below derives from it).
# Sleepers 0 → 0.06, tie plates 0.06 → 0.068, rail 0.066 → 0.122 (rail top). A minecart.glb sits on the rails at
# y ≈ 0.11 (its wheel treads are 0.012 above its origin).
GAUGE = 0.8
RX = GAUGE / 2          # rail centre line offset from the track centre line
TIE_TOP = 0.06
RAIL_TOP = 0.122
TIE_LEN = 1.3
TIE_W = 0.18
TIE_STEP = 0.4          # sleeper spacing along the centre line (first one 0.2 from every cell edge)

# rail cross-section (u across the rail, y up), counter-clockwise from the bottom left; True = rail head (bright)
PROFILE = [
    (-0.045, 0.066, False), (0.045, 0.066, False), (0.045, 0.074, False), (0.014, 0.084, False),
    (0.014, 0.098, False), (0.032, 0.103, True), (0.032, RAIL_TOP, True), (-0.032, RAIL_TOP, True),
    (-0.032, 0.103, False), (-0.014, 0.098, False), (-0.014, 0.084, False), (-0.045, 0.074, False),
]


def rail(L, pts, tans=None, caps=(True, True), head='RailSteel', body='IronBlack', name='rail'):
    """Sweep PROFILE along pts = [(x, z), ...] (track coordinates, y from the profile). tans = unit tangents (x, z)
    per point (default: finite differences). The profile's u axis is the horizontal normal of the path, so an end
    cut is exactly perpendicular to the path — a cell-edge end matches any other tile's end."""
    n = len(pts)
    if tans is None:
        tans = []
        for i in range(n):
            a = pts[max(i - 1, 0)]
            b = pts[min(i + 1, n - 1)]
            d = math.hypot(b[0] - a[0], b[1] - a[1])
            tans.append(((b[0] - a[0]) / d, (b[1] - a[1]) / d))
    bm = bmesh.new()
    rings = []
    for (x, z), (tx, tz) in zip(pts, tans):
        nx, nz = tz, -tx
        rings.append([bm.verts.new((x + nx * u, y, z + nz * u)) for (u, y, _) in PROFILE])
    P = len(PROFILE)
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(P):
            if i == 0:
                continue   # bottom face sits on the plates: never seen
            i2 = (i + 1) % P
            f = bm.faces.new((a[i], a[i2], b[i2], b[i]))
            f.material_index = 0 if (PROFILE[i][2] and PROFILE[i2][2]) else 1
    if caps[0]:
        f = bm.faces.new(list(reversed(rings[0])))
        f.material_index = 1
    if caps[-1]:
        f = bm.faces.new(rings[-1])
        f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    L.uv_box(bm, 2.0, offset=(0, 0))
    return L.make_part(bm, [head, body], recalc=False, angle=40, name=name)


def arc(cx, cz, r, a0, a1, n):
    """Points + tangents on a circle (x = cx + r cos a, z = cz + r sin a) from angle a0 to a1 (radians)."""
    pts, tans = [], []
    s = 1.0 if a1 > a0 else -1.0
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
        tans.append((-math.sin(a) * s, math.cos(a) * s))
    return pts, tans


def tie(L, x, z, yaw=0.0, length=TIE_LEN, width=TIE_W, mat='TimberTie', height=TIE_TOP, chamfer=0.014, name='tie'):
    """Sleeper centred at (x, z), long axis along X rotated by yaw degrees about Y. A chamfered prism (top edges
    along the sleeper bevelled, no bottom face): 18 triangles."""
    w, h, c = width / 2, height, chamfer
    prof = [(-w, 0.0), (w, 0.0), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]   # (z, y)
    bm = bmesh.new()
    a = [bm.verts.new((-length / 2, yy, zz)) for zz, yy in prof]
    b = [bm.verts.new((length / 2, yy, zz)) for zz, yy in prof]
    for i in range(1, 6):
        i2 = (i + 1) % 6
        bm.faces.new((a[i], a[i2], b[i2], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    L.uv_box(bm, 2.0)
    return L.make_part(bm, mat, at=(x, 0.0, z), rot=(0, yaw, 0), recalc=False, angle=30, name=name)


def _slab(L, size, at, yaw, mat, name):
    """Box without its bottom face (sits on something): 10 triangles."""
    sx, sy, sz = size[0] / 2, size[1], size[2] / 2
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((-sx, 0, -sz), (sx, 0, -sz), (sx, 0, sz), (-sx, 0, sz),
                                   (-sx, sy, -sz), (sx, sy, -sz), (sx, sy, sz), (-sx, sy, sz))]
    for f in ((4, 7, 6, 5), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    L.uv_box(bm, 2.0)
    return L.make_part(bm, mat, at=at, rot=(0, yaw, 0), recalc=False, smooth=False, name=name)


def plate(L, x, z, yaw=0.0, mat='IronBlack', spikes=True):
    """Tie plate under a rail at (x, z) (yaw = the sleeper's yaw) + two spike heads beside the rail foot."""
    c, s = math.cos(yaw * L.D2R), math.sin(yaw * L.D2R)
    _slab(L, (0.16, 0.008, 0.12), (x, TIE_TOP, z), yaw, mat, 'plate')
    if spikes:
        for u in (-0.064, 0.064):
            # sleeper long axis = local X → world (cos yaw, -sin yaw) in (x, z)
            _slab(L, (0.024, 0.022, 0.034), (x + u * c, TIE_TOP + 0.006, z - u * s), yaw, mat, 'spike')


def sleeper_with_plates(L, x, z, yaw=0.0, rails=(-0.5, 0.5), length=TIE_LEN, spikes=True, mat='TimberTie'):
    """A sleeper plus plates under rails at offsets `rails` along its long axis."""
    tie(L, x, z, yaw, length=length, mat=mat)
    c, s = math.cos(yaw * L.D2R), math.sin(yaw * L.D2R)
    for u in rails:
        plate(L, x + u * c, z - u * s, yaw, spikes=spikes)


# ------------------------------------------------------------------------------------------------ props
def lantern(L, at, s=1.0, glass='Emissive_Lamp', metal='IronBlack', trim='Brass', name='lamp'):
    """Small hanging lantern, hook at `at` (top), hanging down. ~0.16 × 0.24 × 0.16 at s = 1."""
    x, y, z = at
    L.torus(0.02 * s, 0.006 * s, at=(x, y - 0.02 * s, z), axis='z', mat=metal, segs=8, ring=4, name=name + '_hook')
    L.lathe([(0.0, -0.075 * s), (0.08 * s, -0.075 * s), (0.065 * s, -0.05 * s), (0.02 * s, -0.036 * s), (0.0, -0.036 * s)],
            at=(x, y, z), mat=trim, segs=8, name=name + '_cap')
    L.cyl(0.052 * s, 0.13 * s, at=(x, y - 0.145 * s, z), axis='y', mat=glass, segs=8, name=name + '_glass')
    for k in range(4):
        a = (k + 0.5) / 4 * 2 * math.pi
        L.box((0.012 * s, 0.13 * s, 0.012 * s), at=(x + math.cos(a) * 0.054 * s, y - 0.145 * s, z + math.sin(a) * 0.054 * s),
              rot=(0, -math.degrees(a), 0), mat=metal, bevel=0, name=name + '_bar')
    L.lathe([(0.0, -0.235 * s), (0.072 * s, -0.235 * s), (0.074 * s, -0.215 * s), (0.062 * s, -0.205 * s), (0.0, -0.205 * s)],
            at=(x, y, z), mat=trim, segs=8, name=name + '_base')


def chunk(L, at, r, seed, mat='Ore', squash=0.8, sub=1, name='chunk'):
    """Faceted ore lump (flat shaded icosphere with jittered verts)."""
    rng = random.Random(seed)
    return L.ico(r, at=at, rot=(rng.uniform(0, 360), rng.uniform(0, 360), rng.uniform(0, 360)),
                 scale=(rng.uniform(0.85, 1.15), squash, rng.uniform(0.85, 1.15)), mat=mat, sub=sub, jitter=0.22,
                 seed=seed, name=name)


def heap_height(u, v, peak, edge):
    """Heap surface height at normalised (u, v) in [-1, 1]² (see heap_surface)."""
    q = 0.5 * max(abs(u), abs(v)) + 0.5 * min(1.0, math.hypot(u, v))
    return peak + (edge - peak) * q ** 1.7


def heap_surface(L, hx, hz, base, peak, edge, nx=10, nz=12, seed=0, mat='Ore', taper=(0.0, 0.0), rough=0.03,
                 name='heap'):
    """Closed lumpy heap: a dome heightfield over [-hx, hx] × [-hz, hz] (height `edge` at the border rising to
    `peak`), skirt walls down to `base`. taper = (dx, dz) shrink of the half-size at the base (tub walls)."""
    rng = random.Random(seed)
    bm = bmesh.new()
    top = []
    for j in range(nz + 1):
        row = []
        for i in range(nx + 1):
            u = -1 + 2 * i / nx
            v = -1 + 2 * j / nz
            q = 0.5 * max(abs(u), abs(v)) + 0.5 * min(1.0, math.hypot(u, v))
            h = peak + (edge - peak) * q ** 1.7
            border = i in (0, nx) or j in (0, nz)
            if not border:
                h += rng.uniform(-rough, rough)
            row.append(bm.verts.new((u * hx, h, v * hz)))
        top.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((top[j][i], top[j + 1][i], top[j + 1][i + 1], top[j][i + 1]))
    # skirt: border loop of the top grid → bottom loop
    loop = [top[0][i] for i in range(nx + 1)] + [top[j][nx] for j in range(1, nz + 1)] + \
           [top[nz][i] for i in range(nx - 1, -1, -1)] + [top[j][0] for j in range(nz - 1, 0, -1)]
    bot = []
    for v in loop:
        x, _, z = v.co
        sx = (hx - taper[0]) / hx
        sz = (hz - taper[1]) / hz
        bot.append(bm.verts.new((x * sx, base, z * sz)))
    n = len(loop)
    for i in range(n):
        i2 = (i + 1) % n
        bm.faces.new((loop[i], loop[i2], bot[i2], bot[i]))
    bm.faces.new(bot)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    L.uv_box(bm, 2.0)
    return L.make_part(bm, mat, recalc=False, smooth=False, name=name)
