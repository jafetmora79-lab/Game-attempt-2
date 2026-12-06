"""Run the PixelLab prompt table for the Leech and the Spitter (4-frame text-to-animation from the approved idle frame; needs env PLK). Skips anything already generated.
python tools/anim/pixellab_batch.py [leech|spitter]"""
import sys, os, subprocess
TAIL = " Keep the exact same creature design, colours, number of legs and eyes. No new spikes, horns, fins or limbs."
P = {
 'leech': {
  'idle': "breathing idle: the body gently rises and falls, the legs stay planted",
  'crouch': "lowers its body flat close to the ground, the legs folding under it",
  'jump': "springs up into the air with the legs tucked under, then reaches down to land",
  'attack': "rears back slightly, then lunges forward to the right with the open toothed mouth and snaps",
  'high': "rears its front half up and lunges upward to the right with the open mouth",
  'low': "drops low and lunges forward along the ground to the right with the open mouth",
  'special1': "coils the whole body backward, then launches forward in a huge lunge to the right with the mouth wide open",
  'block': "hunkers down defensively, tucking the mouth in toward the body",
  'lowblock': "presses itself flat against the ground, defensive",
  'hit': "recoils backward to the left in pain, flinching",
  'guardbreak': "is thrown backward off balance with the mouth rearing up",
  'ko': "collapses: the legs fold, the body slumps flat on the ground and goes limp, mouth slack",
  'victory': "rears its front end up and roars with the mouth open, then settles"},
 'spitter': {
  'idle': "breathing idle: the chest rises and falls, the head sways slightly, acid drips from the jaw",
  'crouch': "lowers its body toward the ground bending all four legs",
  'attack': "opens its jaw wide, lunges its head forward to the right and snaps the jaw shut",
  'high': "rears its head back and up with the jaw wide open, then thrusts forward spitting acid to the right",
  'special1': "its body sinks and tenses, the sacs on its back contract, then it fires repeated bursts of acid to the right from its open mouth",
  'block': "lowers its head and braces its front legs defensively",
  'lowblock': "drops low to the ground, bracing",
  'hit': "flinches backward to the left in pain, head thrown back",
  'guardbreak': "is knocked back staggering with the head raised and the jaw open",
  'ko': "the legs buckle and the body collapses to the floor, the jaw hanging slack, motionless",
  'victory': "raises its head and roars with the jaw open"}}
for cr in ([sys.argv[1]] if len(sys.argv) > 1 else list(P)):
    for anim, txt in P[cr].items():
        out = f'assets/source/pixellab/{cr}_{anim}_raw.png'
        if os.path.exists(out): continue
        for attempt in range(2):
            r = subprocess.run([sys.executable, 'tools/anim/pixellab_anim.py', cr, anim, txt + TAIL, '4', '11'], capture_output=True, text=True)
            if os.path.exists(out): break
        print(cr, anim, 'ok' if os.path.exists(out) else 'FAILED ' + (r.stdout + r.stderr)[-200:], flush=True)
