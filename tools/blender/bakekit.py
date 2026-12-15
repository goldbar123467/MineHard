# bakekit — "render it in Blender, show the render in the game" (see .claude/skills/bedrock-polish).
#
# A model built from flat-colour parts (bvlib / buildkit) gets:
#   1. rich_materials()  real Cycles shaders per material family: wood grain, mottled plaster with grime at the
#                        base, stone with per-stone variation, shingles with worn edges, tarnished brass / iron.
#   2. light_rig()       a cozy lighting rig in model space: warm key from the front-left (the town's lamps are in
#                        front of every building), cool fill from behind, warm sky, a ground plane for bounce + contact
#                        shadows (the ground itself is not baked).
#   3. bake_object()     smart-UV the joined mesh, bake COMBINED lighting (diffuse + glossy, direct + indirect) into
#                        one texture, then give every non-glowing face a single material `Baked_<name>` that only
#                        carries that texture. Glowing materials (Emissive_*) and named children (sign, cage …) keep
#                        their own materials. The game draws `Baked_*` materials unlit (MeshBasicMaterial), so what you
#                        see in the Cycles render is what you get in the game — and it is the cheapest material there is.
#
# Used by buildkit.finish_building(L, bake=…) and propkit / other kits that opt in.
import math
import os
import bpy
from mathutils import Vector

BAKE_DIR = None  # set by the caller if the image should also be saved next to the GLB (debug)


def _lin(c):
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


def _family(name):
    n = name.lower()
    if n.startswith('emissive') or n.startswith('baked_') or n in ('signboard',):
        return None
    if 'timber' in n or 'wood' in n or 'plank' in n or n in ('rope',):
        return 'wood'
    if 'plaster' in n or n in ('paper',):
        return 'plaster'
    if 'stone' in n or 'rock' in n or n in ('soot',):
        return 'stone'
    if n.startswith('roof') or 'shingle' in n:
        return 'roof'
    if n in ('brass', 'copper', 'gold') or 'brass' in n or 'copper' in n:
        return 'brass'
    if 'iron' in n or 'steel' in n or 'metal' in n:
        return 'iron'
    if n in ('leaf', 'moss'):
        return 'leaf'
    return 'paint'


def _nodes(m):
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    return nt, bsdf


def _noise(nt, scale, detail=4.0, rough=0.55, coord='Object', stretch=None):
    tc = nt.nodes.new('ShaderNodeTexCoord')
    src = tc.outputs[coord]
    if stretch:
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        nt.links.new(src, mp.inputs['Vector'])
        src = mp.outputs['Vector']
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = detail
    nz.inputs['Roughness'].default_value = rough
    nt.links.new(src, nz.inputs['Vector'])
    return nz


def _vary(nt, base, fac_socket, lo, hi):
    """base colour × lerp(lo, hi, fac)."""
    rgb = nt.nodes.new('ShaderNodeMixRGB')
    rgb.blend_type = 'MULTIPLY'
    rgb.inputs['Fac'].default_value = 1.0
    rgb.inputs['Color1'].default_value = base
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.3
    mr.inputs['From Max'].default_value = 0.7
    mr.inputs['To Min'].default_value = lo
    mr.inputs['To Max'].default_value = hi
    nt.links.new(fac_socket, mr.inputs['Value'])
    cmb = nt.nodes.new('ShaderNodeCombineColor')
    for k in ('Red', 'Green', 'Blue'):
        nt.links.new(mr.outputs['Result'], cmb.inputs[k])
    nt.links.new(cmb.outputs['Color'], rgb.inputs['Color2'])
    return rgb.outputs['Color']


def _height_grime(nt, color_socket, top=1.1, k=0.72, tint=(0.62, 0.66, 0.48, 1)):
    """Darken (and slightly green) toward the ground: z < top (Blender up = Z)."""
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], sep.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.0
    mr.inputs['From Max'].default_value = top
    mr.inputs['To Min'].default_value = 1.0 - k
    mr.inputs['To Max'].default_value = 0.0
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    nt.links.new(mr.outputs['Result'], mix.inputs['Fac'])
    nt.links.new(color_socket, mix.inputs['Color1'])
    mix.inputs['Color2'].default_value = tint
    return mix.outputs['Color']


def _edge_wear(nt, color_socket, amount=0.18):
    """Lighten convex edges a little (Cycles pointiness) — worn paint, polished corners."""
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.52
    mr.inputs['From Max'].default_value = 0.62
    mr.inputs['To Min'].default_value = 0.0
    mr.inputs['To Max'].default_value = amount
    nt.links.new(geo.outputs['Pointiness'], mr.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'SCREEN'
    nt.links.new(mr.outputs['Result'], mix.inputs['Fac'])
    nt.links.new(color_socket, mix.inputs['Color1'])
    mix.inputs['Color2'].default_value = (1, 0.92, 0.8, 1)
    return mix.outputs['Color']


def rich_materials(materials=None):
    """Upgrade flat materials (by name family) to detailed Cycles shaders. Idempotent per material."""
    for m in (materials or list(bpy.data.materials)):
        if not m or m.get('bv_rich'):
            continue
        fam = _family(m.name)
        if not fam:
            continue
        nt, bsdf = _nodes(m)
        if not bsdf:
            continue
        base = tuple(bsdf.inputs['Base Color'].default_value)
        if bsdf.inputs['Base Color'].is_linked:
            continue  # already textured
        if fam == 'wood':
            grain = _noise(nt, 5.0, 6.0, 0.6, stretch=(1.0, 1.0, 9.0))
            fine = _noise(nt, 38.0, 2.0, 0.5)
            col = _vary(nt, base, grain.outputs['Fac'], 0.7, 1.18)
            col2 = nt.nodes.new('ShaderNodeMixRGB'); col2.blend_type = 'MULTIPLY'; col2.inputs['Fac'].default_value = 0.35
            nt.links.new(col, col2.inputs['Color1'])
            nt.links.new(fine.outputs['Color'], col2.inputs['Color2'])
            out = _edge_wear(nt, col2.outputs['Color'], 0.05)
            out = _height_grime(nt, out, top=0.7, k=0.35)
            bsdf.inputs['Roughness'].default_value = 0.82
        elif fam == 'plaster':
            mott = _noise(nt, 2.2, 5.0, 0.62)
            out = _vary(nt, base, mott.outputs['Fac'], 0.86, 1.06)
            out = _height_grime(nt, out, top=1.6, k=0.4)
            out = _edge_wear(nt, out, 0.05)
            bsdf.inputs['Roughness'].default_value = 0.94
        elif fam == 'stone':
            vor = nt.nodes.new('ShaderNodeTexVoronoi')
            vor.inputs['Scale'].default_value = 2.6
            tc = nt.nodes.new('ShaderNodeTexCoord')
            nt.links.new(tc.outputs['Object'], vor.inputs['Vector'])
            col = _vary(nt, base, vor.outputs['Distance'], 0.78, 1.15)
            nz = _noise(nt, 14.0, 3.0, 0.6)
            mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = 0.25
            nt.links.new(col, mix.inputs['Color1']); nt.links.new(nz.outputs['Color'], mix.inputs['Color2'])
            out = _height_grime(nt, _edge_wear(nt, mix.outputs['Color'], 0.05), top=0.5, k=0.3)
            bsdf.inputs['Roughness'].default_value = 0.92
        elif fam == 'roof':
            shingle = _noise(nt, 7.0, 2.0, 0.4, stretch=(1.0, 3.0, 1.0))
            col = _vary(nt, base, shingle.outputs['Fac'], 0.78, 1.16)
            out = _edge_wear(nt, col, 0.05)
            bsdf.inputs['Roughness'].default_value = 0.8
        elif fam == 'brass':
            tarnish = _noise(nt, 6.0, 4.0, 0.6)
            col = _vary(nt, base, tarnish.outputs['Fac'], 0.72, 1.12)
            out = _edge_wear(nt, col, 0.05)
            bsdf.inputs['Metallic'].default_value = 0.55
            bsdf.inputs['Roughness'].default_value = 0.38
        elif fam == 'iron':
            rust = _noise(nt, 9.0, 4.0, 0.6)
            col = _vary(nt, base, rust.outputs['Fac'], 0.75, 1.3)
            out = _edge_wear(nt, col, 0.05)
            bsdf.inputs['Metallic'].default_value = 0.4
            bsdf.inputs['Roughness'].default_value = 0.55
        elif fam == 'leaf':
            nz = _noise(nt, 12.0, 3.0, 0.6)
            out = _vary(nt, base, nz.outputs['Fac'], 0.7, 1.25)
        else:  # painted surfaces, cloth, misc
            nz = _noise(nt, 4.0, 4.0, 0.55)
            out = _edge_wear(nt, _vary(nt, base, nz.outputs['Fac'], 0.88, 1.08), 0.16)
        nt.links.new(out, bsdf.inputs['Base Color'])
        m['bv_rich'] = 1


def light_rig(target, key=1.55, fill=0.45, sky=(0.11, 0.09, 0.075), sky_strength=0.55, ground=(0.3, 0.25, 0.2)):
    """Cozy rig around `target` (object). The model's front (glTF +Z) faces Blender −Y."""
    sc = bpy.context.scene
    lo, hi = _bbox(target)
    c = (lo + hi) / 2
    size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
    made = []
    # world: warm dim sky (ambient + soft GI)
    w = sc.world or bpy.data.worlds.new('BakeWorld')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (*sky, 1)
    bg.inputs['Strength'].default_value = sky_strength
    # key: warm sun from the front-left, high; fill: cool sun from behind-right; a warm area bounce from the front
    for name, energy, color, rot in (
        ('BakeKey', key, (1.0, 0.82, 0.62), (math.radians(52), 0, math.radians(-28))),
        ('BakeFill', fill, (0.62, 0.72, 0.95), (math.radians(60), 0, math.radians(150))),
    ):
        ld = bpy.data.lights.new(name, 'SUN')
        ld.energy = energy
        ld.color = color
        ld.angle = math.radians(12)
        ob = bpy.data.objects.new(name, ld)
        ob.rotation_euler = rot
        sc.collection.objects.link(ob)
        made.append(ob)
    ad = bpy.data.lights.new('BakeBounce', 'AREA')
    ad.energy = 22.0 * size * size
    ad.size = size * 1.6
    ad.color = (1.0, 0.75, 0.5)
    ob = bpy.data.objects.new('BakeBounce', ad)
    ob.location = (c.x, lo.y - size * 1.2, lo.z + size * 0.35)
    ob.rotation_euler = (math.radians(80), 0, 0)
    sc.collection.objects.link(ob)
    made.append(ob)
    # ground for contact shadows + bounce (not baked)
    me = bpy.data.meshes.new('BakeGround')
    s = size * 4
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    gm = bpy.data.materials.new('BakeGroundMat')
    gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*ground, 1)
    gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95
    me.materials.append(gm)
    g = bpy.data.objects.new('BakeGround', me)
    g.location = (c.x, c.y, lo.z - 0.002)
    sc.collection.objects.link(g)
    made.append(g)
    return made


def _bbox(ob):
    pts = [ob.matrix_world @ Vector(v) for v in ob.bound_box]
    for ch in ob.children_recursive:
        pts += [ch.matrix_world @ Vector(v) for v in ch.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def bake_object(ob, name, size=1024, samples=96, margin=6, keep=('Emissive',), save_png=None, extra=()):
    """Bake the full lighting of `ob` (and the `extra` objects — e.g. a machine's moving child parts) into ONE shared
    texture and replace their non-glowing materials with one material Baked_<name>."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.render.bake.margin = margin
    sc.render.bake.use_clear = True
    objs = [ob] + [o for o in extra if o and o.type == 'MESH' and len(o.data.polygons)]
    is_keep = lambda m: (not m) or any(m.name.startswith(k) for k in keep)
    # 1) textured materials keep sampling their ORIGINAL UV map; then a fresh shared bake UV (smart project + pack)
    for o in objs:
        orig_uv = o.data.uv_layers[0].name if len(o.data.uv_layers) else None
        if orig_uv:
            for slot in o.material_slots:
                m = slot.material
                if not m or not m.use_nodes:
                    continue
                for n in list(m.node_tree.nodes):
                    if n.type == 'TEX_IMAGE' and not n.inputs['Vector'].is_linked:
                        uvn = m.node_tree.nodes.new('ShaderNodeUVMap')
                        uvn.uv_map = orig_uv
                        m.node_tree.links.new(uvn.outputs['UV'], n.inputs['Vector'])
        uv = o.data.uv_layers.new(name='BakeUV')
        o.data.uv_layers.active = uv
        uv.active_render = True
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')            # multi-object edit: one UV space for all of them
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=False)
    try:
        bpy.ops.uv.pack_islands(rotate=True, margin=0.0035)
    except TypeError:
        bpy.ops.uv.pack_islands(margin=0.0035)
    bpy.ops.object.mode_set(mode='OBJECT')
    # 2) the target image: an active image node in every material that gets baked, a dummy for glowing ones
    img = bpy.data.images.new(f'Baked_{name}', size, size, alpha=False, float_buffer=True)
    dummy = bpy.data.images.new('BakeDummy', 8, 8)
    mats = set()
    for o in objs:
        for slot in o.material_slots:
            if slot.material:
                mats.add(slot.material)
    if not any(not is_keep(m) for m in mats):
        return None
    for m in mats:
        m.use_nodes = True
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = dummy if is_keep(m) else img
        node.select = True
        m.node_tree.nodes.active = node
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION', 'EMIT'},
                        use_clear=True, margin=margin)
    # 3) to an 8-bit sRGB image the exporter can write as JPEG
    out = bpy.data.images.new(f'Baked_{name}_srgb', size, size, alpha=False)
    out.colorspace_settings.name = 'sRGB'
    import numpy as np
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    rgb = np.clip(px.reshape(-1, 4)[:, :3], 0.0, 1.0)
    rgb = np.where(rgb > 0.0031308, 1.055 * np.power(rgb, 1 / 2.4) - 0.055, 12.92 * rgb)   # linear → sRGB
    luma = (rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[:, None]
    rgb = np.clip(luma + (rgb - luma) * 1.12, 0.0, 1.0)                                       # a little more colour
    px = np.concatenate([rgb, np.ones((rgb.shape[0], 1), dtype=np.float32)], axis=1).astype(np.float32).ravel()
    out.pixels.foreach_set(px)
    out.pack()
    if save_png:
        out.filepath_raw = save_png
        out.file_format = 'PNG'
        out.save()
    # 4) one Baked material shared by every baked slot of every object (unlit in game)
    bm = bpy.data.materials.new(f'Baked_{name}')
    bm.use_nodes = True
    nt = bm.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = out
    nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    for o in objs:
        for slot in o.material_slots:
            if not is_keep(slot.material):
                slot.material = bm
        # many slots now hold the same Baked material: send every face to the FIRST slot with its material, so the
        # duplicates fall empty and get removed — the exporter writes one primitive (= one draw call) per slot
        first, remap = {}, []
        for i, slot in enumerate(o.material_slots):
            key = slot.material.name if slot.material else None
            first.setdefault(key, i)
            remap.append(first[key])
        if len(set(remap)) < len(remap):
            idx = [0] * len(o.data.polygons)
            o.data.polygons.foreach_get('material_index', idx)
            o.data.polygons.foreach_set('material_index', [remap[k] for k in idx])
            o.data.update()
        bpy.context.view_layer.objects.active = o
        for x in bpy.context.view_layer.objects:
            x.select_set(x == o)
        bpy.ops.object.material_slot_remove_unused()
        while len(o.data.uv_layers) > 1:    # keep only the bake UV map (glTF TEXCOORD_0)
            for l in o.data.uv_layers:
                if l.name != 'BakeUV':
                    o.data.uv_layers.remove(l)
                    break
    return out


def cleanup_rig(objs):
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
