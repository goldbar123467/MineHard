# BEDROCK VAULT — build GLBs from the model scripts in tools/blender/models/.
#   blender -b --factory-startup -noaudio --python tools/blender/build.py -- [name ...]
# No names = every model in spec.ORDER. Writes assets/models/<name>.glb and prints one "BVSTAT {json}" line each.
import sys
sys.dont_write_bytecode = True
import os
import json
import importlib
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'models'))
import bvlib as L  # noqa: E402
from spec import SPEC, ORDER, tri_budget  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
names = [a for a in argv if not a.startswith('-')] or ORDER
out_dir = L.MODELS_DIR
failed = []
for name in names:
    try:
        L.reset()
        mod = importlib.import_module(name)
        mod.build(L)
        ob = L.finish(name)
        # opt-in bake for props (buildings bake inside buildkit.finish_building): module-level BAKE = True or a dict
        bake = getattr(mod, 'BAKE', None)
        if bake:
            import bakekit
            opts = bake if isinstance(bake, dict) else {}
            bakekit.rich_materials()
            rig = bakekit.light_rig(ob)
            try:
                bakekit.bake_object(ob, name, size=opts.get('size', 512), samples=opts.get('samples', 96),
                                    keep=tuple(opts.get('keep', ('Emissive',))))
            finally:
                bakekit.cleanup_rig(rig)
        st = L.stats(ob)
        path = os.path.join(out_dir, name + '.glb')
        st['bytes'] = L.export_glb(ob, path)
        st['name'] = name
        exp = SPEC[name]['box']
        st['expected'] = exp
        warn = []
        if st['tris'] > tri_budget(name):
            warn.append('over triangle budget')
        from spec import STATIONS
        cap = 720 if name.startswith('building_') else 480 if name.endswith('_base') or name in STATIONS else 300
        if st['bytes'] > cap * 1024:
            warn.append('file > %d KB' % cap)
        for i, ax in enumerate('xyz'):
            span = exp[1][i] - exp[0][i]
            tol = max(0.06, span * 0.08) + SPEC[name].get('slack', {}).get(ax, 0.0)
            if abs(st['min'][i] - exp[0][i]) > tol or abs(st['max'][i] - exp[1][i]) > tol:
                warn.append(f'{ax} extent {st["min"][i]}..{st["max"][i]} vs spec {exp[0][i]}..{exp[1][i]}')
        st['warnings'] = warn
        print('BVSTAT ' + json.dumps(st))
    except Exception:
        traceback.print_exc()
        failed.append(name)
        print('BVFAIL ' + name)
if failed:
    sys.exit(1)
