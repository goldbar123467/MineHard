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
from spec import SPEC, ORDER, TRI_BUDGET  # noqa: E402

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
        st = L.stats(ob)
        path = os.path.join(out_dir, name + '.glb')
        st['bytes'] = L.export_glb(ob, path)
        st['name'] = name
        exp = SPEC[name]['box']
        st['expected'] = exp
        warn = []
        if st['tris'] > TRI_BUDGET:
            warn.append('over triangle budget')
        if st['bytes'] > 300 * 1024:
            warn.append('file > 300 KB')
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
