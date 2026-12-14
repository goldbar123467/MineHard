# BEDROCK VAULT — preview renders of the exported GLBs (Cycles, CPU, few samples).
#   blender -b --factory-startup -noaudio --python tools/blender/render_previews.py -- [name ...] [--size 320]
# Imports assets/models/<name>.glb (so it checks the real exported file), puts it on a 1 m grid floor, marks the
# pivot (red dot at the origin) and the FRONT (orange arrow on the floor pointing to glTF +Z = Blender −Y),
# and renders a 3/4 front view to tools/blender/previews/<name>.png.
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from spec import ORDER  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
size = 320
if '--size' in argv:
    size = int(argv[argv.index('--size') + 1])
    del argv[argv.index('--size'):argv.index('--size') + 2]
samples = 32
if '--samples' in argv:
    samples = int(argv[argv.index('--samples') + 1])
    del argv[argv.index('--samples'):argv.index('--samples') + 2]
names = [a for a in argv if not a.startswith('-')] or ORDER


def emission_mat(name, col, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = col
    em.inputs['Strength'].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def grid_mat():
    m = bpy.data.materials.new('grid')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.9
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    lines = []
    for ax in ('X', 'Y'):
        fr = nt.nodes.new('ShaderNodeMath')
        fr.operation = 'FRACT'
        nt.links.new(sep.outputs[ax], fr.inputs[0])
        sub = nt.nodes.new('ShaderNodeMath')
        sub.operation = 'SUBTRACT'
        nt.links.new(fr.outputs[0], sub.inputs[0])
        sub.inputs[1].default_value = 0.5
        ab = nt.nodes.new('ShaderNodeMath')
        ab.operation = 'ABSOLUTE'
        nt.links.new(sub.outputs[0], ab.inputs[0])
        gt = nt.nodes.new('ShaderNodeMath')
        gt.operation = 'GREATER_THAN'
        nt.links.new(ab.outputs[0], gt.inputs[0])
        gt.inputs[1].default_value = 0.493
        lines.append(gt)
    mx = nt.nodes.new('ShaderNodeMath')
    mx.operation = 'MAXIMUM'
    nt.links.new(lines[0].outputs[0], mx.inputs[0])
    nt.links.new(lines[1].outputs[0], mx.inputs[1])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(mx.outputs[0], mix.inputs['Factor'])
    mix.inputs['A'].default_value = (0.022, 0.021, 0.02, 1)
    mix.inputs['B'].default_value = (0.11, 0.10, 0.09, 1)
    nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    return m


def arrow_mesh(y0, length, width):
    bm = bmesh.new()
    hw = width / 2
    pts = [(-hw * 0.4, 0), (hw * 0.4, 0), (hw * 0.4, -length * 0.6), (hw, -length * 0.6), (0, -length),
           (-hw, -length * 0.6), (-hw * 0.4, -length * 0.6)]
    vs = [bm.verts.new((x, y0 + y, 0.002)) for x, y in pts]
    bm.faces.new(vs)
    me = bpy.data.meshes.new('arrow')
    bm.to_mesh(me)
    return me


def render(name):
    bpy.ops.wm.read_homefile(use_empty=True)
    path = os.path.join(ROOT, 'assets', 'models', name + '.glb')
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    scene = bpy.context.scene
    arrow_len = max(0.25, (hi - lo).length * 0.2)
    arrow_y0 = lo.y - 0.06
    flo = Vector((lo.x, arrow_y0 - arrow_len, min(lo.z, 0.0)))
    fhi = Vector((hi.x, hi.y, max(hi.z, 0.0)))
    center = (flo + fhi) / 2
    radius = max((fhi - flo).length / 2, 0.15)

    floor_z = min(0.0, lo.z)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, floor_z - 0.001))
    bpy.context.object.data.materials.append(grid_mat())
    # pivot marker + front arrow
    bpy.ops.mesh.primitive_uv_sphere_add(radius=max(0.012, radius * 0.025), location=(0, 0, 0))
    bpy.context.object.data.materials.append(emission_mat('pivot', (1, 0.05, 0.05, 1), 4))
    ar = bpy.data.objects.new('arrow', arrow_mesh(arrow_y0, arrow_len, arrow_len * 0.5))
    ar.location.z = floor_z
    scene.collection.objects.link(ar)
    ar.data.materials.append(emission_mat('front', (1.0, 0.45, 0.08, 1), 1.5))

    # camera: front-right-above (front = Blender −Y)
    cam_d = Vector((0.85, -1.45, 0.75)).normalized()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens = 50
    fov = cam.data.angle
    dist = radius / math.sin(fov / 2) * 1.08
    cam.location = center + cam_d * dist
    cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam

    def light(kind, loc, energy, color, size_=1.0):
        ld = bpy.data.lights.new(kind, kind)
        ld.energy = energy
        ld.color = color
        if kind == 'AREA':
            ld.size = size_
        lo_ = bpy.data.objects.new(kind, ld)
        lo_.location = loc
        lo_.rotation_euler = (center - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(lo_)
    s = radius
    light('AREA', center + Vector((2.2, -2.0, 2.6)) * s, 260 * s * s, (1.0, 0.78, 0.55), 2.0 * s)
    light('AREA', center + Vector((-2.6, -1.2, 1.0)) * s, 90 * s * s, (0.55, 0.65, 1.0), 2.5 * s)
    light('AREA', center + Vector((-0.5, 2.5, 2.0)) * s, 160 * s * s, (1.0, 0.9, 0.8), 1.5 * s)

    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.03, 0.032, 0.04, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    scene.world = world

    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.max_bounces = 4
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        scene.cycles.use_denoising = False
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 100
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    out = os.path.join(HERE, 'previews', name + '.png')
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('BVPREVIEW', out)


for n in names:
    render(n)
