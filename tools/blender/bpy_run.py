# BEDROCK VAULT — run a tools/blender script with the `bpy` Python module instead of the blender binary.
#   /path/to/python-with-bpy tools/blender/bpy_run.py build.py ore_crystal ore_chunk
#   /path/to/python-with-bpy tools/blender/bpy_run.py render_previews.py ore_crystal --size 320
# The scripts read their arguments after '--' (blender -b --python x.py -- args), so this fakes that argv.
import os
import runpy
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
script = sys.argv[1]
sys.argv = ['blender', '--'] + sys.argv[2:]
import bpy  # noqa: E402,F401  (fail early if this Python has no bpy)
runpy.run_path(script if os.path.isabs(script) else os.path.join(HERE, script), run_name='__main__')
