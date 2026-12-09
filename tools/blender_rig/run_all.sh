#!/bin/bash
# bash tools/blender_rig/run_all.sh [poses|anims|all] [007|leech]
set -e
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
WHAT="${1:-all}"; [ "$WHAT" = all ] && WHAT="poses anims"
export MONSTER="${2:-007}"
read -r OUT BLEND < <(python -c "import sys,os,importlib; sys.path.insert(0,'tools/blender_rig'); A=importlib.import_module('anatomy_'+os.environ['MONSTER']); print(A.OUT, A.BLEND)" | tr -d '\r')
"$BLENDER" -b --factory-startup --python-exit-code 1 --python tools/blender_rig/build_rig.py | grep "^RIG"
"$BLENDER" -b "$OUT/$BLEND" --python-exit-code 1 --python tools/blender_rig/animate.py -- $WHAT | grep "^RENDERED"
python tools/blender_rig/report.py $WHAT
rm -f "$OUT"/*.blend1
