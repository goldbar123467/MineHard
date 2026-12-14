# BEDROCK VAULT — showcase renders of the ore models the way the game tints them (Cycles, CPU).
#   python-with-bpy tools/blender/bpy_run.py render_ore_previews.py [--size 640] [--samples 48]
# Writes tools/blender/previews/ore_showcase.png: a row of ore_chunk + ore_cluster per rarity tint
# (copper / cobalt / void / sun gold), and previews/ore_vein.png: a slab of rock crusted with ore_crystal
# instances placed like rockShape.js places them along a vein.
import bpy
import math
import os
import random
import sys
from mathutils import Vector, Euler, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
size = int(argv[argv.index('--size') + 1]) if '--size' in argv else 640
samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 48

# (rock, vein, glow) per tint — the colours of copper_shale, cobalt_granite, void_granite, gold_lode in data.js
TINTS = [('#6b6660', '#d9822b', '#ff9a3c'), ('#5d6470', '#2f7bff', '#5aa2ff'),
         ('#3a3448', '#a64dff', '#c98bff'), ('#5a4a32', '#ffc531', '#ffe28a')]


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)


def mat_rock(col):
    m = bpy.data.materials.new('rock')
    b = m.node_tree.nodes['Principled BSDF'] if m.use_nodes else None
    if b is None:
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = 0.9
    return m


def mat_crystal(vein, glow, strength):
    m = bpy.data.materials.new('crystal')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(vein)
    b.inputs['Roughness'].default_value = 0.12
    b.inputs['Metallic'].default_value = 0.2
    b.inputs['Emission Color'].default_value = lin(glow)
    b.inputs['Emission Strength'].default_value = strength
    return m


def load(name):
    """Import the exported GLB once, return its mesh data split per material kind (rock / crystal)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', name + '.glb'))
    objs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    for o in objs:
        bpy.context.scene.collection.objects.unlink(o) if o.name in bpy.context.scene.collection.objects else None
        for c in o.users_collection:
            c.objects.unlink(o)
    return objs[0].data


def place(me, loc, rot, scale, mats):
    ob = bpy.data.objects.new('o', me.copy())
    for i, slot_mat in enumerate(me.materials):  # (materials.clear() would reset the face material indices)
        ob.data.materials[i] = mats['crystal'] if slot_mat.name.startswith('Emissive') else mats['rock']
    # glTF import gives Y-up already converted to Blender Z-up
    ob.location = loc
    ob.rotation_euler = rot
    ob.scale = (scale, scale, scale) if not isinstance(scale, tuple) else scale
    bpy.context.scene.collection.objects.link(ob)
    return ob


def setup(cam_loc, look_at, lens=50):
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens = lens
    cam.location = cam_loc
    cam.rotation_euler = (Vector(look_at) - Vector(cam_loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    for loc, e, col, sz in (((3, -4, 5), 900, (1, 0.8, 0.6), 4), ((-5, -2, 2), 300, (0.5, 0.6, 1), 5),
                            ((0, 5, 4), 500, (1, 0.9, 0.8), 3)):
        ld = bpy.data.lights.new('l', 'AREA')
        ld.energy, ld.color, ld.size = e, col, sz
        lo = bpy.data.objects.new('l', ld)
        lo.location = loc
        lo.rotation_euler = (Vector(look_at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(lo)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    fl = bpy.context.object
    fm = bpy.data.materials.new('floor')
    fm.use_nodes = True
    fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.02, 0.018, 0.016, 1)
    fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95
    fl.data.materials.append(fm)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.012, 0.016, 1)
    sc.world = w
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.max_bounces = 4
    try:
        sc.cycles.use_denoising = True
    except Exception:
        pass
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 0.5)
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('BVPREVIEW', path)


# ---------------------------------------------------------------- showcase: chunk + cluster per tint
bpy.ops.wm.read_homefile(use_empty=True)
chunk = load('ore_chunk')
cluster = load('ore_cluster')
for i, (rock, vein, glow) in enumerate(TINTS):
    x = (i - 1.5) * 1.55
    mats = {'rock': mat_rock(rock), 'crystal': mat_crystal(vein, glow, 0.9 + i * 0.25)}
    place(cluster, (x - 0.3, 0.25, 0.5 * 0.95), (0, 0, 0.4 + i), 0.95, mats)
    place(chunk, (x + 0.42, -0.45, 0.4 * 0.62), (0.3, 0.2, -0.6 + i * 0.7), 0.62, mats)
setup((0, -7.2, 3.1), (0, 0, 0.45), lens=55)
render(os.path.join(HERE, 'previews', 'ore_showcase.png'))

# ---------------------------------------------------------------- vein crust on a rock slab
def old_crystal():
    """The procedural crystalGeometry(6, 0.42) from rockShape.js (the look before ore_crystal.glb), Z-up."""
    import bmesh
    tip = 0.42
    bm = bmesh.new()
    rings = []
    for (r, y) in ((0.84, 0.0), (1.0, 0.78), (0.16, 1.0 + tip)):
        rings.append([bm.verts.new((r * math.cos(i * math.pi / 3), r * math.sin(i * math.pi / 3), y / (1 + tip))) for i in range(6)])
    for a_, b_ in zip(rings[:-1], rings[1:]):
        for i in range(6):
            bm.faces.new((a_[i], a_[(i + 1) % 6], b_[(i + 1) % 6], b_[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    me = bpy.data.meshes.new('old')
    bm.to_mesh(me)
    me.materials.append(bpy.data.materials.new('Emissive_old'))
    return me


def vein_scene(crystal, out):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.6, location=(0, 0.9, 0.25))
    slab = bpy.context.object
    slab.scale = (1.6, 0.9, 0.75)
    rng = random.Random(3)
    for v in slab.data.vertices:
        v.co *= 1 + rng.uniform(-0.06, 0.06)
    rock, vein, glow = TINTS[1]
    slab.data.materials.append(mat_rock(rock))
    mats = {'rock': mat_rock(rock), 'crystal': mat_crystal(vein, glow, 0.9)}
    # a seam running diagonally across the slab's front face (−Y in Blender); 2-4 crystals per site leaning along it,
    # placed on the real surface by ray casts (like rockShape.js picks vein vertices)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    inv = slab.matrix_world.inverted()
    for s_ in range(15):
        t = s_ / 14
        sx, sz = -1.9 + 3.8 * t, 0.35 + 0.55 * t + 0.18 * math.sin(t * 9)
        hit, loc, nrm, _ = slab.ray_cast(inv @ Vector((sx, -5, sz)), (inv.to_3x3() @ Vector((0, 1, 0))).normalized())
        if not hit:
            continue
        loc = slab.matrix_world @ loc
        nrm = (slab.matrix_world.inverted().transposed().to_3x3() @ nrm).normalized()
        along = Vector((0.98, 0, 0.2)).normalized()
        for k in range(rng.randint(2, 4)):
            sc_ = (0.75 if k == 0 else 0.4) + rng.uniform(0, 0.45)
            d = (nrm * 0.9 + along * rng.uniform(-1.1, 1.1) + Vector((0, 0, rng.uniform(-0.25, 0.25)))).normalized()
            q = Vector((0, 0, 1)).rotation_difference(d)
            rot = (q.to_matrix().to_4x4() @ Matrix.Rotation(rng.uniform(0, 6.28), 4, 'Z')).to_euler()
            p = loc + along * rng.uniform(-0.15, 0.15) - d * 0.05
            place(crystal, p, rot, (0.065 * 1.5 * sc_, 0.065 * 1.5 * sc_, 0.24 * 1.5 * sc_), mats)

    setup((0.4, -4.4, 1.5), (0.2, 0, 0.6), lens=60)
    render(out)


bpy.ops.wm.read_homefile(use_empty=True)
vein_scene(load('ore_crystal'), os.path.join(HERE, 'previews', 'ore_vein.png'))
if '--before' in argv:
    bpy.ops.wm.read_homefile(use_empty=True)
    vein_scene(old_crystal(), os.path.join(HERE, 'previews', 'ore_vein_before.png'))
