#!/usr/bin/env bash
# BEDROCK VAULT — regenerate every GLB in assets/models/ from the Blender scripts in tools/blender/models/.
#   tools/blender/build_all.sh                 build all models (parallel, one Blender process per model)
#   tools/blender/build_all.sh forge pad       build only these
#   tools/blender/build_all.sh --previews      also re-render tools/blender/previews/*.png (Cycles, CPU)
#   BLENDER=/path/to/blender tools/blender/build_all.sh
# Then check: node tools/blender/check_glbs.mjs   and   node server.mjs 5187 → /tools/model-viewer.html
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
BLENDER="${BLENDER:-blender}"
PREVIEWS=0
NAMES=()
for a in "$@"; do
  case "$a" in
    --previews) PREVIEWS=1 ;;
    *) NAMES+=("$a") ;;
  esac
done
if [ ${#NAMES[@]} -eq 0 ]; then
  mapfile -t NAMES < <(cd "$HERE" && python3 -c "from spec import ORDER; print('\n'.join(ORDER))")
fi
JOBS="${JOBS:-$(nproc 2>/dev/null || echo 4)}"
LOG="$(mktemp -d)"
printf '%s\n' "${NAMES[@]}" | xargs -P "$JOBS" -I{} sh -c \
  "\"$BLENDER\" -b --factory-startup -noaudio --python \"$HERE/build.py\" -- {} > \"$LOG/{}.log\" 2>&1 || echo 'FAILED: {} (see $LOG/{}.log)'"
python3 - "$LOG" "${NAMES[@]}" <<'PY'
import json, sys, os
log = sys.argv[1]
bad = 0
for n in sys.argv[2:]:
    txt = open(os.path.join(log, n + '.log')).read()
    st = [l for l in txt.splitlines() if l.startswith('BVSTAT ')]
    if not st:
        print(f'{n:16s} FAILED — {os.path.join(log, n + ".log")}'); bad += 1; continue
    d = json.loads(st[-1][7:])
    w = ('  ! ' + '; '.join(d['warnings'])) if d['warnings'] else ''
    print(f"{n:16s} {d['tris']:5d} tris {d['bytes'] / 1024:6.0f} KB  size {d['max'][0]-d['min'][0]:.2f} x {d['max'][1]-d['min'][1]:.2f} x {d['max'][2]-d['min'][2]:.2f} m{w}")
sys.exit(1 if bad else 0)
PY
if [ "$PREVIEWS" = 1 ]; then
  "$BLENDER" -b --factory-startup -noaudio --python "$HERE/render_previews.py" -- "${NAMES[@]}" 2>&1 | grep -E 'BVPREVIEW|Error' || true
  python3 "$HERE/contact_sheet.py" || true
fi
