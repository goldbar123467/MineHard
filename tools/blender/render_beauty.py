# BEDROCK VAULT — beauty renders: each GLB on a cozy cave stage, lit like the game (warm lanterns, cool rim), AgX.
#   blender -b --factory-startup -noaudio --python tools/blender/render_beauty.py -- <name...> [--size 1100] [--samples 96] [--back]
# Output: tools/blender/beauty/<name>.png. Baked materials (Baked_*) render UNLIT — exactly what the game shows.
# Tinted-in-game materials get a representative tint (gems amethyst, ore copper, capsule epic violet, crew accent).
import math
import os
import sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(HERE, 'beauty')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
size, samples = 1100, 192
if '--size' in argv:
    size = int(argv[argv.index('--size') + 1]); del argv[argv.index('--size'):argv.index('--size') + 2]
if '--samples' in argv:
    samples = int(argv[argv.index('--samples') + 1]); del argv[argv.index('--samples'):argv.index('--samples') + 2]
ONLY = argv[argv.index('--only') + 1] if '--only' in argv else None   # render one joint of an articulated model
if ONLY: del argv[argv.index('--only'):argv.index('--only') + 2]
SPREAD = '--spread' in argv     # lay an articulated model's joints out side by side (e.g. pickaxe_charms)
BACK = '--back' in argv          # view from the back-left instead (writes <name>_back.png)
names = [a for a in argv if not a.startswith('-')]
TINT = {'Emissive_Gem': (0.62, 0.32, 1.0), 'Ore': (0.85, 0.45, 0.2), 'Capsule_Shell': (0.72, 0.36, 1.0), 'Crew_Accent': (0.25, 0.6, 1.0)}


def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


def stage_mat():
    m = bpy.data.materials.new('stage')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.95
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vor = nt.nodes.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 1.6
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5.0; nz.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], vor.inputs['Vector']); nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*lin('#2a2019'), 1)
    ramp.color_ramp.elements[1].color = (*lin('#4a3a2c'), 1)
    mix = nt.nodes.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'
    nt.links.new(vor.outputs['Distance'], mix.inputs[0]); mix.inputs[1].default_value = 0.7
    nt.links.new(nz.outputs['Fac'], mix.inputs[2])
    nt.links.new(mix.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35
    nt.links.new(nz.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def unlit(m):
    """Baked_* material → emission of its texture (the game draws it unlit)."""
    nt = m.node_tree
    tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE'), None)
    if not tex:
        return
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 1.0
    nt.links.new(tex.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs[0], out.inputs['Surface'])


def render(name):
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', name + '.glb'))
    sc = bpy.context.scene
    objs = [o for o in sc.objects if o.type == 'MESH']
    for o in objs:
        for slot in o.material_slots:
            m = slot.material
            if not m:
                continue
            if m.name.startswith('Baked_'):
                unlit(m)
            for k, c in TINT.items():
                if m.name.startswith(k) and m.use_nodes:
                    b = m.node_tree.nodes.get('Principled BSDF')
                    if b:
                        b.inputs['Base Color'].default_value = (*c, 1)
                        if 'Emission Color' in b.inputs and k.startswith('Emissive'):
                            b.inputs['Emission Color'].default_value = (*c, 1)
    if ONLY:
        roots = [o for o in sc.objects if o.parent is None]
        for r in roots:
            for c in list(r.children):
                if c.type == 'MESH' and c.name.split('.')[0] != ONLY:
                    bpy.data.objects.remove(c, do_unlink=True)
        objs = [o for o in sc.objects if o.type == 'MESH']
    if SPREAD:
        roots = [o for o in sc.objects if o.parent is None]
        kids = [c for r in roots for c in r.children if c.type == 'MESH']
        gap = max((max(k.dimensions) for k in kids), default=0.04) * 1.1
        for i, k in enumerate(kids):
            k.location.x += (i - (len(kids) - 1) / 2) * gap
    bpy.context.view_layer.update()
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    center = (lo + hi) / 2
    radius = max((hi - lo).length / 2, 0.12)
    floor_z = min(0.0, lo.z)
    # stage: a floor that curves up into a back wall (cyclorama) in warm cave stone
    R = radius * 14
    bpy.ops.mesh.primitive_plane_add(size=R * 2, location=(center.x, center.y + R * 0.4, floor_z - 0.002))
    fl = bpy.context.object
    fl.data.materials.append(stage_mat())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=24); bpy.ops.object.mode_set(mode='OBJECT')
    for v in fl.data.vertices:   # curve the back half up
        y = v.co.y
        if y > 0:
            v.co.z = (y / R) ** 2 * R * 0.9
    bpy.ops.object.shade_smooth()
    # camera: three-quarter hero view from the front-right, slightly low for a grand read
    cam_d = Vector((-0.78, 1.5, 0.62) if BACK else (0.78, -1.5, 0.62)).normalized()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens = 55
    dist = radius / math.sin(cam.data.angle / 2) * 1.02
    cam.location = center + cam_d * dist
    cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = dist
    cam.data.dof.aperture_fstop = 8.0
    sc.collection.objects.link(cam)
    sc.camera = cam

    def light(kind, loc, energy, color, size_=1.0, aim=None):
        ld = bpy.data.lights.new(kind + str(len(sc.objects)), kind)
        ld.energy = energy
        ld.color = color
        if kind == 'AREA':
            ld.size = size_
        if kind == 'POINT':
            ld.shadow_soft_size = size_
        ob = bpy.data.objects.new(ld.name, ld)
        ob.location = loc
        if aim is not None:
            ob.rotation_euler = (aim - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(ob)
    r = radius
    light('AREA', center + Vector((-1.6, -2.2, 2.0)) * r * 1.6, 900 * r * r, lin('#ffcf9a'), r * 2.4, center)   # warm key
    light('AREA', center + Vector((2.0, 2.0, 1.2)) * r * 1.6, 700 * r * r, lin('#8fb2ff'), r * 1.6, center)     # cool rim
    light('POINT', center + Vector((1.4, -1.0, 0.25)) * r, 180 * r * r, lin('#ffb060'), r * 0.3)                # lantern
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (*lin('#1a1410'), 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False  # this Blender build has no OpenImageDenoise
    # 'Standard' so baked (unlit) textures show exactly as stored — what the game draws (toneMapped: false)
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 0.75)
    sc.render.film_transparent = False
    os.makedirs(OUT, exist_ok=True)
    sc.render.filepath = os.path.join(OUT, name + (f'_{ONLY}' if ONLY else '') + ('_back' if BACK else '') + '.png')
    bpy.ops.render.render(write_still=True)
    print('BVBEAUTY', sc.render.filepath)


for n in names:
    render(n)
