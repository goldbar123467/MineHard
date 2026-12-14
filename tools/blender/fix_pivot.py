# BEDROCK VAULT — make a third-party model (Meshy.ai, Sketchfab, ...) match docs/MODELS.md:
# import → join → (rotate) → scale to the spec box → move the origin to the spec pivot → (decimate, shrink
# textures) → export assets/models/<name>.glb.
#
#   blender -b --factory-startup -noaudio --python tools/blender/fix_pivot.py -- <in.glb|.gltf|.fbx|.obj> <name> [options]
#
# options (all angles in degrees, all axes in glTF / Three.js space: +Y up, FRONT = +Z):
#   --rot-y 90          turn the model about the up axis first (use it if its front is not facing +Z)
#   --rot-x 90 / --rot-z 90   fix a model lying on its side
#   --fit box|height|width|none   uniform scale: fit inside the spec box (default), match its height/width, or keep
#   --pivot-frac fx,fy,fz          origin as fractions of the bounding box (0 = min, 1 = max) — overrides the spec
#   --tris 4500         decimate to at most this many triangles (spec budget is 5000)
#   --max-tex 512       downscale textures to at most this size (keeps the GLB small)
#   --out path.glb      default assets/models/<name>.glb
#
# Examples:
#   ... fix_pivot.py -- ~/Downloads/meshy_forge.glb forge --rot-y 180 --tris 4800 --max-tex 512
#   ... fix_pivot.py -- lid.glb chest_lid                   (origin → back-bottom edge = the hinge)
#   ... fix_pivot.py -- turret.glb laser_head --pivot-frac 0.5,0.5,0.3
# Then check it: node tools/blender/check_glbs.mjs  and the viewer (tools/model-viewer.html).
import bpy
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bvlib as L  # noqa: E402
from spec import SPEC  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

PIVOT_FRAC = {  # (fx, fy, fz) of the bbox in glTF space
    'floor': (0.5, 0.0, 0.5), 'top': (0.5, 1.0, 0.5), 'back': (0.5, 0.5, 0.0), 'hinge': (0.5, 0.0, 0.0),
    'grip': (0.5, 0.0, 0.5), 'center': (0.5, 0.5, 0.5),
}
NAME_PIVOT = {'laser_head': (0.5, 0.5, 0.29)}  # turret ball center sits ~0.36 m behind a 1.26 m long model


def opt(args, key, default=None, cast=str):
    if key in args:
        i = args.index(key)
        v = args[i + 1]
        del args[i:i + 2]
        return cast(v)
    return default


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    rot = [opt(args, '--rot-x', 0.0, float), opt(args, '--rot-y', 0.0, float), opt(args, '--rot-z', 0.0, float)]
    fit = opt(args, '--fit', 'box')
    pf = opt(args, '--pivot-frac', None)
    tri_budget = opt(args, '--tris', None, int)
    max_tex = opt(args, '--max-tex', None, int)
    out = opt(args, '--out', None)
    if len(args) < 2:
        print(__doc__ if __doc__ else 'usage: fix_pivot.py -- <in> <name> [options]')
        sys.exit(2)
    src, name = os.path.abspath(args[0]), args[1]
    if name not in SPEC:
        sys.exit(f'unknown model name {name!r}; expected one of {", ".join(SPEC)}')
    spec = SPEC[name]
    out = out or os.path.join(L.MODELS_DIR, name + '.glb')

    L.reset()
    ext = os.path.splitext(src)[1].lower()
    if ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=src)
    elif ext == '.fbx':
        bpy.ops.import_scene.fbx(filepath=src)
    elif ext == '.obj':
        bpy.ops.wm.obj_import(filepath=src)
    else:
        sys.exit(f'unsupported file type {ext}')

    # bake every transform into the meshes, drop everything that is not a mesh
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        sys.exit('no meshes in ' + src)
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # rotations given in glTF space → Blender: glTF X = Blender X, glTF Y = Blender Z, glTF Z = Blender −Y
    R = (Matrix.Rotation(math.radians(rot[1]), 4, 'Z') @ Matrix.Rotation(math.radians(rot[0]), 4, 'X')
         @ Matrix.Rotation(math.radians(-rot[2]), 4, 'Y'))
    ob.data.transform(R)

    def gbox():
        st = L.stats(ob)
        return Vector(st['min']), Vector(st['max'])
    lo, hi = gbox()
    size = hi - lo
    want = [spec['box'][1][i] - spec['box'][0][i] for i in range(3)]
    s = 1.0
    if fit == 'box':
        s = min(want[i] / size[i] for i in range(3) if size[i] > 1e-6)
    elif fit == 'height':
        s = want[1] / size[1]
    elif fit == 'width':
        s = want[0] / size[0]
    ob.data.transform(Matrix.Scale(s, 4))
    lo, hi = gbox()

    frac = tuple(float(v) for v in pf.split(',')) if pf else NAME_PIVOT.get(name, PIVOT_FRAC[spec['pivot']])
    pivot_g = Vector([lo[i] + (hi[i] - lo[i]) * frac[i] for i in range(3)])
    pivot_b = Vector((pivot_g.x, -pivot_g.z, pivot_g.y))
    ob.data.transform(Matrix.Translation(-pivot_b))

    if tri_budget:
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        if tris > tri_budget:
            md = ob.modifiers.new('Decimate', 'DECIMATE')
            md.ratio = tri_budget / tris
            bpy.ops.object.modifier_apply(modifier=md.name)
    if max_tex:
        for img in bpy.data.images:
            w, h = img.size
            if max(w, h) > max_tex:
                k = max_tex / max(w, h)
                img.scale(max(1, int(w * k)), max(1, int(h * k)))
    ob.name = name
    ob.data.name = name
    st = L.stats(ob)
    st['bytes'] = L.export_glb(ob, out)
    st['scale'] = round(s, 4)
    st['pivot_frac'] = frac
    print('BVFIX', st)
    print(f'wrote {out}: {st["tris"]} tris, {st["bytes"] / 1024:.0f} KB, bounds {st["min"]} .. {st["max"]} '
          f'(spec {spec["box"][0]} .. {spec["box"][1]})')


main()
