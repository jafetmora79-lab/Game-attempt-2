"""Rebuilds every generated asset in the right order: python tools/build_all.py
1. build_sprites.py  - Specimen 007 and Leech sheets
2. extract_forms_ref.py + build_form_frames.py (reference-based bases, stepping/evolution frames) + build_forms.py + build_007.py    - Stages I-V sheets, evolution sheets, data/forms.js, originals for the developer room
3. arena/build_world.py, audit_anims.py, audit_hitboxes.py"""
import subprocess, sys, os
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..')
for step in (['build_sprites.py'], ['extract_forms_ref.py'], ['build_form_frames.py'], ['build_forms.py'], ['build_007.py'], ['arena', 'build_world.py'], ['audit_anims.py'], ['audit_hitboxes.py']):
    print('==', step[-1]); subprocess.check_call([sys.executable, os.path.join(here, *step)], cwd=root)
