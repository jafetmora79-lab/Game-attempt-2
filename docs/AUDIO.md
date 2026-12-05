# Audio architecture

**No audio files exist in this project, so there are no third-party licences to track.** Every sound and every ambience layer is synthesized at runtime in `src/audio.js` (oscillators, filtered noise, short envelopes). Credits screen says "synthesized in-engine, no samples".

* Graph: voices -> bus (`sfx` | `amb` | `music`) -> master -> dynamics compressor -> speakers.
* Four user volumes: Master, Music, Ambience, Effects (Settings screen on the title menu, saved in `btk.settings` as `vol`). Old single-volume setting migrates into Master.
* The context is created on the first key press or click (browser autoplay rule). It is suspended while the tab is hidden and the ambience ducks to 30% while the game is paused.
* Ambience scenes: `menu`, `lab`, `hunt`, `pit`, `cine`. `Game.audioTick()` picks the scene from the state every tick; scenes cross-fade. Each scene has seamless loop layers (cross-faded noise buffers, no click at the seam) and randomized one-shots scheduled from `Audio.update()` (drips, creaks, distant creature calls, pressure releases, crowd murmurs, heartbeat in menu and cinematic).
* Voice cap (22) and a 28 ms same-sound debounce prevent pile-ups and clipping.
* Names usable with `B.sound(name)`: old combat set plus `extract feed grow adapt buy upgrade evoReady alarm evoStart evolve msg invite victory defeat power click tank heartbeat drip buzz steam bubbles creak distant clank`. Crowd sounds (`cheer roar gasp groan boo murmur`) go through `Audio.crowd(kind)`; a cinematic sound event named `crowd:<kind>` calls it.
* Adding a sound: add a `case` in `Audio.play`. Adding an ambience: add layers in `makeScene`.
