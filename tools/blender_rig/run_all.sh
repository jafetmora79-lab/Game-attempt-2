#!/bin/bash
# bash tools/blender_rig/run_all.sh [poses|anims|all]
set -e
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
WHAT="${1:-all}"; [ "$WHAT" = all ] && WHAT="poses anims"
"$BLENDER" -b --factory-startup --python-exit-code 1 --python tools/blender_rig/build_rig.py | grep "^RIG"
"$BLENDER" -b docs/blender_rig_007/specimen007.blend --python-exit-code 1 --python tools/blender_rig/animate.py -- $WHAT | grep "^RENDERED"
python tools/blender_rig/report.py $WHAT
