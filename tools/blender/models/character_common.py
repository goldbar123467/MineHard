# Shared pieces for the articulated characters (monster_crawler|brute|wraith, npc_jeweler|collector|trader).
#
# WHY: bvlib.finish() joins every part into ONE mesh, which would erase the joint names the game animates.
# Character scripts therefore group their parts per joint and call rig.install() as the last line of build(L):
#
#     rig = C.Rig(L, 'monster_brute')
#     with rig.joint('body', pivot=(0, 0.85, 0)):                 # parent = the model's root node
#         L.box(...)                                               # every part made inside the block belongs to it
#     with rig.joint('head', pivot=(0, 1.95, 0.15), parent='body'):
#         ...
#     rig.install()
#
# install() swaps build.py's next L.finish / L.stats / L.export_glb calls (for this model only, restored right
# after the export, so other models in the same Blender process are untouched) for versions that:
#   * apply modifiers, then join each joint's parts into ONE mesh object named exactly like the joint, with its
#     origin AT THE PIVOT (identity rotation, authoring space = glTF space: +Y up, front +Z);
#   * parent them: root empty named after the model (no transform) → joints (translation = pivot − parent pivot);
#   * export that hierarchy (same GLB options as bvlib.export_glb) and report BVSTAT over all of it in model space.
# In three.js: gltf.scene → <model> → body → head / arm_l / ...; getObjectByName('arm_l').position is the shoulder
# (relative to its parent) and rotating it swings the arm about the shoulder. Rest pose = all rotations zero.
import math
import os
import bpy
import bmesh
import numpy as np
from contextlib import contextmanager
from mathutils import Vector, Matrix


# ----------------------------------------------------------------------------------------------- rig
class Rig:
    def __init__(self, L, name):
        self.L = L
        self.name = name
        self.joints = {}      # joint name -> dict(pivot, parent, parts[ptr])
        self.root = None

    @contextmanager
    def joint(self, jname, pivot=None, parent=None):
        """Parts created inside the block belong to `jname`. Re-entering a joint adds parts (pivot/parent kept)."""
        before = {o.as_pointer() for o in self.L.all_parts()}
        if jname not in self.joints:
            assert pivot is not None, jname
            self.joints[jname] = dict(pivot=Vector(pivot), parent=parent, parts=[])
        yield
        self.joints[jname]['parts'] += [o.as_pointer() for o in self.L.all_parts() if o.as_pointer() not in before]

    # -------------------------------------------------------------------------------- finish / stats / export
    def _finish(self):
        L = self.L
        parts = {o.as_pointer(): o for o in L.all_parts()}
        owned = {p for j in self.joints.values() for p in j['parts']}
        stray = [o.name for p, o in parts.items() if p not in owned]
        assert not stray, f'parts outside any joint: {stray[:8]}'
        for ob in parts.values():
            if ob.modifiers:
                L._activate(ob)
                for md in list(ob.modifiers):
                    bpy.ops.object.modifier_apply(modifier=md.name)
        if os.environ.get('BV_PARTS'):
            agg = {}
            for ob in parts.values():
                key = ob.name.split('.')[0]
                agg[key] = agg.get(key, 0) + sum(len(p.vertices) - 2 for p in ob.data.polygons)
            print('BVPARTS', self.name, sorted(agg.items(), key=lambda kv: -kv[1])[:24])
        root = bpy.data.objects.new(self.name, None)
        root.empty_display_size = 0.2
        bpy.context.scene.collection.objects.link(root)
        self.root = root
        objs = {}
        for jname, j in self.joints.items():
            pb = L.TO_BLENDER @ j['pivot']
            me = bpy.data.meshes.new(jname + '_geo')
            me.use_auto_smooth = True
            me.auto_smooth_angle = 40 * L.D2R
            target = bpy.data.objects.new(jname, me)
            bpy.context.scene.collection.objects.link(target)
            target.location = pb
            bpy.context.view_layer.update()
            for o in bpy.context.view_layer.objects:
                o.select_set(False)
            for p in j['parts']:
                parts[p].select_set(True)
            target.select_set(True)
            bpy.context.view_layer.objects.active = target
            bpy.ops.object.join()
            target = bpy.context.view_layer.objects.active
            target.name = jname
            target.data.name = jname + '_geo'
            used = set(p.material_index for p in target.data.polygons)
            if len(used) < len(target.data.materials):
                L._activate(target)
                bpy.ops.object.material_slot_remove_unused()
            objs[jname] = target
        for jname, j in self.joints.items():
            ob = objs[jname]
            par = objs[j['parent']] if j['parent'] else root
            ppiv = self.joints[j['parent']]['pivot'] if j['parent'] else Vector((0, 0, 0))
            ob.parent = par
            ob.matrix_parent_inverse = Matrix.Identity(4)
            ob.location = L.TO_BLENDER @ (j['pivot'] - ppiv)
            ob.rotation_euler = (0, 0, 0)
        bpy.context.view_layer.update()
        self.objs = objs
        return root

    def _stats(self):
        tris = verts = 0
        lo = np.full(3, 1e9)
        hi = np.full(3, -1e9)
        mats = []
        per = {}
        for jname, ob in self.objs.items():
            me = ob.data
            t = sum(len(p.vertices) - 2 for p in me.polygons)
            per[jname] = t
            tris += t
            verts += len(me.vertices)
            co = np.empty(len(me.vertices) * 3)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            M = np.array(ob.matrix_world)
            w = co @ M[:3, :3].T + M[:3, 3]
            g = np.stack([w[:, 0], w[:, 2], -w[:, 1]], 1)   # Blender → glTF
            lo = np.minimum(lo, g.min(0))
            hi = np.maximum(hi, g.max(0))
            mats += [m.name for m in me.materials if m and m.name not in mats]
        return dict(tris=tris, verts=verts, min=lo.round(3).tolist(), max=hi.round(3).tolist(), materials=mats,
                    joints=per)

    def _export(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        self.root.select_set(True)
        for ob in self.objs.values():
            ob.select_set(True)
        bpy.context.view_layer.objects.active = self.root
        bpy.ops.export_scene.gltf(
            filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
            export_image_format='JPEG', export_jpeg_quality=80, export_image_quality=80,
            export_texcoords=True, export_normals=True, export_tangents=False, export_colors=False,
            export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
            export_extras=False, export_skins=False, export_morph=False)
        return os.path.getsize(path)

    def install(self):
        """Route build.py's L.finish / L.stats / L.export_glb for this model through the rig (one shot)."""
        L = self.L
        orig = dict(finish=L.finish, stats=L.stats, export_glb=L.export_glb)
        rig = self

        def restore():
            for k, v in orig.items():
                setattr(L, k, v)

        def is_root(ob):
            return rig.root is not None and getattr(ob, 'name', None) == rig.name and ob.type == 'EMPTY'

        def finish(name):
            if name != rig.name:
                restore()
                return orig['finish'](name)
            return rig._finish()

        def stats(ob):
            return rig._stats() if is_root(ob) else orig['stats'](ob)

        def export_glb(ob, path):
            if not is_root(ob):
                restore()
                return orig['export_glb'](ob, path)
            try:
                return rig._export(path)
            finally:
                restore()

        L.finish, L.stats, L.export_glb = finish, stats, export_glb


# ----------------------------------------------------------------------------------------------- materials
def _noise_img(L, name, a, b, seed, size=128, cells=6, fine=40, mix=0.85):
    n = L.fbm(size, size, cells, cells, 4, seed)
    f = L.fbm(size, size, fine, fine, 2, seed + 1)
    rgb = L._lerp_col(a, b, n) * (mix + (1 - mix) * 2 * f)[..., None]
    return L._image(name, rgb)


def material(L, name, color, metal=0.0, rough=0.8, tex=None, emit=None, strength=0.0):
    """Like bvlib.mat but for character-only colors. tex = (dark_hex, light_hex, seed) for a soft noise texture.
    Registered by name, so the bvlib helpers accept it as mat='Name'."""
    if name in bpy.data.materials:
        return name
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = L.hex_lin(color)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    if tex:
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = _noise_img(L, 'T_' + name, tex[0], tex[1], tex[2])
        tn.location = (-400, 200)
        nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
    if emit:
        bsdf.inputs['Emission Color'].default_value = L.hex_lin(emit)
        bsdf.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = L.hex_lin(color)
    return name


# ----------------------------------------------------------------------------------------------- shapes
def subsurf(ob, levels=1):
    md = ob.modifiers.new('Sub', 'SUBSURF')
    md.levels = levels
    md.render_levels = levels
    return ob


def blob(L, size, at=(0, 0, 0), rot=(0, 0, 0), mat='Rock', taper=None, levels=2, name='blob', uv=2.0):
    """Rounded chunky block: a (tapered) box cage smoothed by subdivision. ~6·4^levels quads."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper and v.co.y > 0:
            v.co.x *= taper[0]
            v.co.z *= taper[1]
    L.uv_box(bm, uv)
    ob = L.make_part(bm, mat, at, rot, 0, 2, True, name=name)
    return subsurf(ob, levels)


def limb(L, a, b, r0, r1=None, mat='Rock', segs=8, steps=3, name='limb', bulge=0.0):
    """Tapered capsule-ish tube from a to b (authoring space), radius r0 → r1, optional mid bulge."""
    r1 = r0 if r1 is None else r1
    a = Vector(a)
    b = Vector(b)
    pts = []
    radii = []
    for i in range(steps + 1):
        t = i / steps
        pts.append(tuple(a.lerp(b, t)))
        radii.append((r0 + (r1 - r0) * t) * (1 + bulge * math.sin(math.pi * t)))
    return L.tube(pts, r0, mat=mat, segs=segs, radii=radii, name=name)


def ellipsoid(L, r, at, scale=(1, 1, 1), rot=(0, 0, 0), mat='Rock', segs=12, rings=8, name='ell'):
    return L.sphere(r, at=at, rot=rot, scale=scale, mat=mat, segs=segs, rings=rings, name=name)


def mirror_x(p):
    return (-p[0], p[1], p[2])


def ell_loft(L, profile, segs=14, mat='Cloth', at=(0, 0, 0), rot=(0, 0, 0), angle=50, name='loft'):
    """Body of elliptic rings, bottom → top: (rx, y, rz, dz) per ring (rz defaults to rx, dz = z offset)."""
    secs = []
    for p in profile:
        rx, y = p[0], p[1]
        rz = p[2] if len(p) > 2 else rx
        dz = p[3] if len(p) > 3 else 0.0
        secs.append([(rx * math.sin(2 * math.pi * i / segs), y, dz + rz * math.cos(2 * math.pi * i / segs))
                     for i in range(segs)])
    return L.loft(secs, mat=mat, at=at, rot=rot, angle=angle, name=name)


def interp(profile, y, k):
    """Linear interpolation of column k of a (·, y, ·, ·) profile at height y (clamped)."""
    ys = [p[1] for p in profile]
    if y <= ys[0]:
        return profile[0][k]
    for a, b in zip(profile[:-1], profile[1:]):
        if a[1] <= y <= b[1]:
            t = (y - a[1]) / max(b[1] - a[1], 1e-6)
            return a[k] + (b[k] - a[k]) * t
    return profile[-1][k]


def front_panel(L, profile, y0, y1, a0, a1, off=0.012, nu=10, nv=6, mat='Leather', below=None, thick=0.012,
                center=0.0, name='panel'):
    """A cloth/leather sheet hugging the front of an ell_loft body between heights y0 (bottom) and y1 (top).
    a0/a1: half-angle (rad) of the panel at the bottom/top. Below the body's lowest ring it hangs straight.
    center = angle of the panel's middle (0 = front +Z, pi = back: a vest open at the front)."""
    bm = bmesh.new()
    rows = []
    for j in range(nv + 1):
        t = j / nv
        y = y0 + (y1 - y0) * t
        ha = a0 + (a1 - a0) * t
        yy = max(y, below) if below is not None else y
        rx = interp(profile, yy, 0) + off
        rz = (interp(profile, yy, 2) if len(profile[0]) > 2 else interp(profile, yy, 0)) + off
        dz = interp(profile, yy, 3) if len(profile[0]) > 3 else 0.0
        rows.append([bm.verts.new((rx * math.sin(center - ha + 2 * ha * i / nu), y,
                                   dz + rz * math.cos(center - ha + 2 * ha * i / nu))) for i in range(nu + 1)])
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    bm.normal_update()
    for f in bm.faces:            # outward
        c = f.calc_center_median()
        if f.normal.dot(Vector((c.x, 0, c.z))) < 0:
            f.normal_flip()
    if thick:
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    L.uv_box(bm, 2.0)
    return L.make_part(bm, mat, recalc=False, name=name)


def eye(L, at, r=0.03, look=(0, 0, 1), white='EyeWhite', pupil='EyeDark', pr=0.55, name='eye'):
    """Cartoon eye: white ball + dark pupil on its front."""
    L.sphere(r, at=at, mat=white, segs=10, rings=6, name=name)
    d = Vector(look).normalized()
    p = Vector(at) + d * r * 0.78
    L.sphere(r * pr, at=tuple(p), mat=pupil, segs=7, rings=4, name=name + '_pupil')


def mitten(L, at, s, size=0.1, mat='Skin', rot=(0, 0, 0), name='hand'):
    """Chunky cartoon hand: palm blob + thumb toward the body's front-inside. s = +1 left / -1 right."""
    x, y, z = at
    blob(L, (size * 0.8, size * 1.05, size * 0.62), at=at, rot=rot, mat=mat, levels=2, name=name)
    ellipsoid(L, 1.0, at=(x - s * size * 0.32, y + size * 0.05, z + size * 0.3), scale=(size * 0.2, size * 0.32, size * 0.2),
              rot=(30, 0, s * 25), mat=mat, segs=7, rings=4, name=name + '_thumb')


def common_mats(L):
    material(L, 'EyeWhite', '#efe9dc', 0.0, 0.35)
    material(L, 'EyeDark', '#120d0c', 0.0, 0.15)
    material(L, 'Lens', '#9fc6d8', 0.3, 0.05)
