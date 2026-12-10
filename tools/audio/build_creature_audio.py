"""Creature voices built from real recordings (assets/source/audio, licences in its manifest.json).
    python tools/audio/build_creature_audio.py
Writes mono MP3 files (plays in every browser, older iPhones included) to assets/audio/creatures/<creature id>/<event>_<n>.mp3 and assets/audio/impacts/. Local processing only (FFmpeg, NumPy, SciPy, SoundFile).
Every layer is a recording: no oscillators or generated tones anywhere. Size comes from playing an animal slower and lower, not from turning it up."""
import json, os, shutil, subprocess, tempfile
import numpy as np, soundfile as sf, imageio_ffmpeg
from scipy import signal

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC, OUT = os.path.join(ROOT, 'assets', 'source', 'audio'), os.path.join(ROOT, 'assets', 'audio')
SR = 44100
FF = imageio_ffmpeg.get_ffmpeg_exe()
MAN = json.load(open(os.path.join(SRC, 'manifest.json'), encoding='utf-8'))
USED = {}      # output file -> source keys that went into it
_cache, _mix_sources = {}, set()


def load(key):
    if key not in _cache:
        raw = subprocess.run([FF, '-v', 'error', '-i', os.path.join(SRC, MAN[key]['file']), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).astype(np.float64)
        _cache[key] = signal.sosfilt(signal.butter(2, 35, 'hp', fs=SR, output='sos'), x)
    return _cache[key]


# ---- effects (SciPy). Pedalboard was tried first and crashes with an access violation on the build machine.
def fx(x, *effects):
    for f in effects: x = f(x)
    return x


def HighpassFilter(hz):
    sos = signal.butter(2, hz, 'hp', fs=SR, output='sos'); return lambda x: signal.sosfilt(sos, x)


def LowpassFilter(hz):
    sos = signal.butter(2, hz, 'lp', fs=SR, output='sos'); return lambda x: signal.sosfilt(sos, x)


def _biquad(kind, hz, gain_db, q=0.707):
    """RBJ audio-EQ-cookbook shelf and peak filters."""
    A = 10 ** (gain_db / 40); w = 2 * np.pi * hz / SR; c, al = np.cos(w), np.sin(w) / (2 * q)
    if kind == 'peak':
        b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    else:
        k = 2 * np.sqrt(A) * al; d = 1 if kind == 'low' else -1
        b = [A * ((A + 1) - d * (A - 1) * c + k), d * 2 * A * ((A - 1) - d * (A + 1) * c), A * ((A + 1) - d * (A - 1) * c - k)]
        a = [(A + 1) + d * (A - 1) * c + k, d * -2 * ((A - 1) + d * (A + 1) * c), (A + 1) + d * (A - 1) * c - k]
    return lambda x: signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x)


def LowShelfFilter(hz, gain_db): return _biquad('low', hz, gain_db)
def HighShelfFilter(hz, gain_db): return _biquad('high', hz, gain_db)
def PeakFilter(hz, gain_db, q): return _biquad('peak', hz, gain_db, q)
def Distortion(drive_db): return lambda x: np.tanh(x * 10 ** (drive_db / 20))


def Compressor(threshold_db, ratio, attack_ms, release_ms):
    ka, kr = np.exp(-1 / (SR * attack_ms / 1000)), np.exp(-1 / (SR * release_ms / 1000))
    def run(x):
        env, e = np.empty(len(x)), 0.0
        for i, v in enumerate(np.abs(x).tolist()):
            e = v + (ka if v > e else kr) * (e - v); env[i] = e
        over = np.maximum(0, 20 * np.log10(env + 1e-9) - threshold_db)
        return x * 10 ** (-over * (1 - 1 / ratio) / 20)
    return run


def Reverb(wet):
    """A short, dark, enclosed-room tail (fixed seed, so every build is identical)."""
    n = int(0.12 * SR); ir = np.random.default_rng(7).standard_normal(n) * np.exp(-np.arange(n) / (0.028 * SR))
    ir[:int(0.012 * SR)] = 0; ir = LowpassFilter(2600)(ir); ir /= np.sqrt(np.sum(ir ** 2))
    return lambda x: x + wet * signal.fftconvolve(x, ir)[:len(x)]


def norm(x, peak=1.0):
    return x * (peak / (np.max(np.abs(x)) + 1e-12))


def fade(x, a=0.006, r=0.08):
    x = x.copy(); na, nr = min(len(x), int(a * SR)), min(len(x), int(r * SR))
    if na: x[:na] *= np.linspace(0, 1, na)
    if nr: x[-nr:] *= np.linspace(1, 0, nr) ** 1.6
    return x


def cut(key, t0, t1=None):
    _mix_sources.add(key)
    x = load(key); return x[int(t0 * SR): int((t1 if t1 is not None else len(x) / SR) * SR)].copy()


def speed(x, semitones):
    """Varispeed: lower AND slower, the way a bigger animal would sound. No stretching artefacts."""
    if not semitones: return x
    k = 2 ** (semitones / 12.0)
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


def clip(key, t0, t1, st=0, dur=None, a=0.008, r=0.09, onset=False):
    """A normalised, faded piece of a recording. onset=True trims the lead-in so it starts on the bite of the sound."""
    x = speed(cut(key, t0, t1), st)
    if onset:
        env = signal.sosfilt(signal.butter(1, 30, 'lp', fs=SR, output='sos'), np.abs(x))
        i = int(np.argmax(env > env.max() * 0.28)); x = x[max(0, i - int(0.012 * SR)):]
    if dur: x = x[: int(dur * SR)]
    return fade(norm(x), a, r)


def mix(*layers):
    """layers = (audio, gain_db, offset_seconds)"""
    n = max(int(o * SR) + len(x) for x, g, o in layers); y = np.zeros(n)
    for x, g, o in layers:
        i = int(o * SR); y[i:i + len(x)] += x * 10 ** (g / 20)
    return y


def sub(x, cutoff=170):
    """Chest weight: the same recording an octave down, only its lows."""
    y = speed(x, -12)[: len(x)]
    return norm(fx(np.pad(y, (0, max(0, len(x) - len(y)))), LowpassFilter(cutoff), LowpassFilter(cutoff)))


def finish(x, rms_db, drive=0.0, tone=(), room=0.0, body=0.0):
    """Shared mastering: clean the lows, the creature's own EQ, a little parallel grit, compression, level."""
    x = norm(x, 0.7)
    x = fx(x, HighpassFilter(38), *tone)
    if drive: x = x * 0.72 + 0.28 * norm(fx(x, Distortion(drive)), np.max(np.abs(x)))
    if body:    # very low voices vanish on laptop and phone speakers: add the overtones of their own bass in the 300-2400 Hz range
        pk = np.max(np.abs(x)); y = fx(np.tanh(x / pk * 6), HighpassFilter(320), LowpassFilter(2400))
        x = x + body * norm(y, pk) * np.minimum(1, signal.sosfilt(signal.butter(1, 25, 'lp', fs=SR, output='sos'), np.abs(x)) / (0.12 * pk))
    x = fx(x, Compressor(threshold_db=-18, ratio=3.2, attack_ms=6, release_ms=110))
    if room: x = fx(np.pad(x, (0, int(0.12 * SR))), Reverb(room * 3))
    x = fade(x, 0.004, 0.05)
    w = int(0.12 * SR)      # level by the loudest 120 ms, so short barks and long roars sit together
    loud = max(np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w + 1), w // 4))
    x *= 10 ** (rms_db / 20) / (loud + 1e-12)
    ceil = 10 ** (-1.5 / 20)
    return np.tanh(x / ceil) * ceil if np.max(np.abs(x)) > ceil else x


LEVEL = {'attack': -16, 'hurt': -16, 'win': -15, 'death': -16, 'special': -15, 'impact': -15}
MAX = {'attack': 0.45, 'hurt': 0.42, 'win': 1.9, 'death': 1.6, 'special': 1.25}      # seconds: a fight moves fast, nothing may linger


def save(rel, x):
    path = os.path.join(OUT, rel + '.mp3'); os.makedirs(os.path.dirname(path), exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        w = os.path.join(td, 'a.wav'); sf.write(w, x, SR, subtype='PCM_16')
        subprocess.run([FF, '-v', 'error', '-y', '-i', w, '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '4', path], check=True)
    USED[rel + '.mp3'] = sorted(_mix_sources); _mix_sources.clear()


def voice(cid, event, n, layers, **kw):
    x = mix(*layers); top = int(MAX[event] * SR)
    if len(x) > top: x = fade(x[:top], 0.002, MAX[event] * 0.4)
    kw.pop('room', None)
    save('creatures/%s/%s_%d' % (cid, event, n), finish(x, LEVEL[event], **kw))


# =================================================================== DEVOURER III: a wet predator. Tiger throat, pig chest, torn flesh
def devourer():
    c = 'stage3'; k = dict(drive=9, tone=(LowShelfFilter(180, 3), PeakFilter(900, -2, 1.0), HighShelfFilter(5200, -4)))
    for n, (seg, st, pig, wet) in enumerate([((3.09, 3.82), -3, (1.33, 1.81), 'gore_pep1'), ((9.17, 9.51), -2, (2.29, 2.56), 'gore_zuc1'), ((24.81, 25.5), -4, (2.77, 3.11), 'gore_pep2')], 1):
        t = clip('tiger', *seg, st=st, dur=0.62, onset=True)
        voice(c, 'attack', n, [(t, 0, 0), (clip('pig2', *pig, st=-5), -9, 0.01), (clip(wet, 0.1, 0.6, st=-3, dur=0.3), -17, 0.06)], **k)
    for n, (seg, st, hiss) in enumerate([((5.67, 6.14), 0, 'catroar2'), ((7.26, 7.59), 1, 'catroar1'), ((37.0, 37.47), -1, 'catroar3')], 1):
        t = clip('tiger', *seg, st=st, dur=0.42, onset=True, r=0.16)
        voice(c, 'hurt', n, [(t, 0, 0), (clip(hiss, 0, 0.5, st=-4, dur=0.32, r=0.2), -10, 0), (clip('pig2', 0.56, 0.7, st=-4), -12, 0.02)], **k)
    roar = clip('lion', 0.45, 2.25, st=-3, onset=True, r=0.25)
    voice(c, 'win', 1, [(roar, 0, 0.12), (clip('tiger', 22.0, 24.2, st=-2, r=0.3), -4, 0.18), (clip('tiger', 1.51, 2.17, st=-4), -5, 0), (sub(roar), -9, 0.12)], room=0.05, **k)
    die = clip('tiger', 14.0 + 2.55, 17.86, st=-6, r=0.5)
    voice(c, 'death', 1, [(die, 0, 0), (clip('lion', 7.6, 8.6, st=-5, r=0.4), -6, 0.55), (clip('gurgle1', 0.0, 1.3, st=-6, r=0.4), -15, 0.7), (clip('punch2', 0.05, 0.6, st=-9), -8, 0.95)], **k)
    # RAVENOUS BITE: drawn breath and snarl, the jaws close, flesh tears
    voice(c, 'special', 1, [(clip('catroar1', 0, 1.0, st=-7, dur=0.34, a=0.22, r=0.04), -9, 0), (clip('tiger', 9.68, 10.0, st=-3, onset=True), -2, 0.06),
                            (clip('bone2', 0.15, 0.6, st=-3, onset=True), 0, 0.34), (clip('punch1', 0.05, 0.5, st=-4, onset=True), -4, 0.34), (clip('bone3', 0.08, 0.6, st=-4, onset=True), -5, 0.40),
                            (clip('gore_gra1', 0.1, 0.9, st=-2), -6, 0.42), (clip('bear_eat', 4.4, 5.4, st=-2, r=0.25), -9, 0.55), (clip('tiger', 15.51, 16.04, st=-4, r=0.25), -6, 0.62)], drive=7, tone=k['tone'])


# =================================================================== JUGGERNAUT VI: enormous. Alligator and bear underneath, lion and elephant slowed far down
def juggernaut():
    c = 'jug6'; k = dict(drive=11, body=0.55, tone=(LowShelfFilter(140, -1), PeakFilter(650, 4, 0.8), HighShelfFilter(3200, -4), LowpassFilter(7000)))
    for n, (lion, gator) in enumerate([((0.45, 1.3), (1.65, 2.5)), ((4.95, 5.8), (8.0, 8.9)), ((7.62, 8.5), (14.2, 15.1))], 1):
        g = clip('lion', *lion, st=-8, dur=0.8, onset=True, r=0.2)
        voice(c, 'attack', n, [(g, 0, 0), (clip('gator', *gator, st=-3, dur=0.8, r=0.2), -5, 0), (sub(g, 150), -7, 0), (clip('pig2', 1.33, 1.81, st=-10), -11, 0)], **k)
    for n, (seg, st, knock) in enumerate([((0.3, 1.19), -7, 'punch1'), ((11.12, 12.16), -6, 'punch3'), ((13.2, 13.68), -9, 'punch2')], 1):
        t = clip('tiger', *seg, st=st, dur=0.62, onset=True, r=0.24)
        voice(c, 'hurt', n, [(t, 0, 0.015), (clip('gator', 18.5, 19.7, st=-5, dur=0.6, r=0.25), -7, 0), (clip(knock, 0.05, 0.6, st=-10, onset=True), -4, 0), (clip('bone1', 2.35, 2.6, st=-9), -13, 0)], **k)
    a = clip('lion', 0.45, 2.25, st=-8, onset=True, r=0.4); b = clip('gator', 7.92, 11.1, st=-4, a=0.08, r=0.5)
    voice(c, 'win', 1, [(b, -4, 0), (a, 0, 0.35), (clip('elephant', 0.1, 1.3, st=-13, r=0.4), -7, 0.45), (clip('lion', 4.9, 6.45, st=-7, r=0.4), -3, 0.85), (clip('bear_roar', 1.0, 4.6, st=-5, a=0.2, r=0.8), -6, 0.2), (sub(a, 120), -6, 0.35)], room=0.07, **k)
    d = clip('gator', 14.2, 17.1, st=-7, r=0.9)
    voice(c, 'death', 1, [(d, 0, 0), (clip('lion', 4.9, 6.45, st=-10, r=0.6), -3, 0.15), (clip('bear_roar', 5.0, 8.0, st=-7, r=1.0), -8, 0.5), (clip('punch1', 0.05, 0.7, st=-14, onset=True, r=0.3), -2, 0.95), (clip('bone1', 25.09, 25.4, st=-12), -10, 0.97)], **k)
    # BONE BREAKER: a heaving bellow, one enormous crack, the ground taking the weight
    voice(c, 'special', 1, [(clip('gator', 1.65, 2.6, st=-5, a=0.3, r=0.06), -4, 0), (clip('lion', 0.45, 1.2, st=-8, a=0.25, r=0.05), -6, 0.02),
                            (clip('bone1', 0.65, 0.95, st=-7, onset=True), 1, 0.5), (clip('bone2', 0.15, 0.7, st=-9, onset=True), -1, 0.5), (clip('bone3', 0.08, 0.8, st=-8, onset=True), -4, 0.54),
                            (clip('punch3', 0.05, 0.8, st=-14, onset=True, r=0.3), 0, 0.5), (sub(clip('punch1', 0.05, 0.8, st=-10, onset=True), 110), -3, 0.5), (clip('pig2', 6.0, 6.2, st=-12), -10, 0.72)], **k)


# =================================================================== NIGHTMARE VI: lean and vicious. Barn owl screech pulled down, reptile hiss, tiger snarl, insect wings
def wings(dur, st=3, rate=26):
    w = clip('bumblebee', 2.0, 2.0 + dur * 1.3, st=st, dur=dur, a=0.04, r=0.12)
    t = np.arange(len(w)) / SR; w = w * (0.25 + 0.75 * (signal.square(2 * np.pi * rate * t, 0.45) > 0))      # chopped into wingbeats (a volume gate on the recording, not a tone)
    return norm(fx(w, HighpassFilter(250), LowpassFilter(3800)))


def nightmare():
    c = 'nm6'; k = dict(drive=10, tone=(LowShelfFilter(200, 2), PeakFilter(3000, -3, 1.2), HighShelfFilter(6500, -5), LowpassFilter(8500)))
    for n, (tig, st, hs) in enumerate([((1.51, 2.17), -1, (1.28, 2.1)), ((9.68, 10.0), -3, (1.05, 1.7)), ((12.8, 13.68), -2, (1.5, 2.1))], 1):
        h = clip('cathiss', *hs, st=-5, dur=0.45, onset=True, r=0.15)
        voice(c, 'attack', n, [(h, -2, 0), (clip('tiger', *tig, st=st, dur=0.45, onset=True, r=0.14), 0, 0.04), (clip('owl2', 0.35 + n * 0.12, 1.4, st=-7, dur=0.38, onset=True, r=0.14), -8, 0.03), (clip('cicada', 1.0 + n, 1.5 + n, st=-9, dur=0.3), -20, 0)], **k)
    for n, (take, st) in enumerate([((3.9, 5.0), -4), ((10.9, 12.0), -6), ((24.4, 25.5), -3)], 1):
        o = clip('owl2', *take, st=st, dur=0.5, onset=True, a=0.01, r=0.22)
        voice(c, 'hurt', n, [(o, -3, 0), (clip('tiger', 7.26, 7.6, st=-2 - n, onset=True, r=0.15), 0, 0), (clip('catroar2', 0, 0.8, st=-6, dur=0.4, r=0.25), -11, 0)], **k)
    sc = clip('owl2', 7.1, 9.05, st=-7, r=0.5)
    voice(c, 'win', 1, [(clip('cathiss', 1.0, 2.1, st=-6, a=0.12), -5, 0), (sc, -2, 0.4), (clip('tiger', 29.36, 30.59, st=-4, r=0.3), -2, 0.45), (clip('elephant', 0.1, 1.3, st=-7, r=0.5), -9, 0.55),
                        (clip('owl1', 4.8, 6.5, st=-12, r=0.6), -8, 0.9), (clip('tiger', 36.2, 37.47, st=-5, r=0.4), -3, 0.95), (wings(2.6), -15, 0.25), (sub(clip('tiger', 15.51, 16.04, st=-5), 140), -9, 0.45)], room=0.08, **k)
    voice(c, 'death', 1, [(clip('owl2', 17.3, 18.9, st=-10, r=0.7), -2, 0), (clip('tiger', 18.71, 20.7, st=-6, r=0.8), -3, 0.1), (wings(1.4, -2, 13), -15, 0.5), (clip('cathiss', 1.1, 2.1, st=-9, a=0.2, r=0.7), -8, 0.7), (clip('punch2', 0.05, 0.6, st=-8), -10, 1.0)], **k)
    # PHANTOM STRIKE: a hiss sucked backwards, silence, then the cut
    suck = fade(norm(clip('cathiss', 1.05, 2.1, st=-4)[::-1])[-int(0.55 * SR):], 0.3, 0.015)
    voice(c, 'special', 1, [(suck, -4, 0), (wings(0.5, 5, 34), -17, 0.05), (clip('catroar1', 0, 0.5, st=5, dur=0.14, r=0.08), -6, 0.62), (clip('bone3', 0.08, 0.6, st=2, onset=True), -3, 0.66),
                            (clip('gore_zuc2', 0.2, 1.0, st=0, onset=True), -3, 0.67), (clip('punch2', 0.05, 0.6, st=-6, onset=True), -5, 0.66), (clip('owl2', 14.0, 15.4, st=-6, dur=0.7, onset=True, r=0.35), -6, 0.72), (clip('tiger', 38.0 + 1.5, 39.9, st=-3, onset=True), -6, 0.74)], **k)


# =================================================================== THE LEECH: no throat to speak of. Wet flesh, low gulps, alligator breath
def leech():
    c = 'leech'; k = dict(drive=5, body=0.4, tone=(LowShelfFilter(220, 0), PeakFilter(1400, -3, 0.9), HighShelfFilter(4200, -9), LowpassFilter(6000)))
    for n, (wet, w0, pig) in enumerate([('gore_pep1', 0.15, (0.06, 0.32)), ('gore_zuc1', 0.2, (3.74, 3.87)), ('gore_gra2', 0.65, (5.02, 5.18))], 1):
        voice(c, 'attack', n, [(clip(wet, w0, w0 + 0.9, st=-6, dur=0.55, onset=True, r=0.18), 0, 0), (clip('pig2', *pig, st=-9), -4, 0.05), (clip('gator', 1.65 + n * 0.4, 2.6 + n * 0.4, st=2, dur=0.5, r=0.2), -9, 0)], **k)
    for n, (pig, st, wet) in enumerate([((6.0, 6.2), -5, 'gore_zuc2'), ((1.95, 2.1), -8, 'gore_pep2'), ((4.59, 4.74), -6, 'gore_gra1')], 1):
        voice(c, 'hurt', n, [(clip('pig2' if n > 1 else 'pig1', *(pig if n > 1 else (2.6, 3.2)), st=st, dur=0.5, r=0.2), 0, 0.02), (clip(wet, 0.2, 0.9, st=-5, dur=0.4, onset=True, r=0.2), -4, 0), (clip('punch3', 0.05, 0.5, st=-7, onset=True), -9, 0)], **k)
    voice(c, 'win', 1, [(clip('gator', 7.92, 11.1, st=-1, a=0.1, r=0.5), 0, 0.15), (clip('gore_gra2', 0.6, 2.6, st=-10, r=0.6), -8, 0), (clip('gurgle1', 0.0, 1.5, st=-8, r=0.5), -12, 0.5),
                        (clip('pig1', 2.6, 3.2, st=-10, r=0.25), -5, 0.55), (clip('pig2', 1.33, 1.81, st=-11, r=0.2), -6, 0.9), (clip('gore_zuc1', 0.2, 1.4, st=-8, r=0.4), -9, 1.2)], **k)
    voice(c, 'death', 1, [(clip('gator', 14.2, 17.1, st=-3, r=1.1), 0, 0), (clip('pig1', 2.6, 3.2, st=-12, r=0.4), -4, 0.05), (clip('dogbreath', 9.2, 11.4, st=-12, a=0.3, r=1.0), -13, 0.6), (clip('gore_pep1', 0.1, 1.2, st=-11, r=0.5), -6, 0.85), (clip('punch1', 0.05, 0.6, st=-11), -9, 0.9)], **k)
    # PARASITIC LUNGE: suction gathering, a heavy wet landing, then it feeds
    suck = fade(norm(clip('gore_gra2', 0.6, 1.45, st=-4)[::-1]), 0.3, 0.02)
    voice(c, 'special', 1, [(suck, -3, 0), (clip('gator', 2.0, 2.6, st=1, a=0.3, r=0.05), -8, 0.1), (clip('punch1', 0.05, 0.7, st=-9, onset=True), 0, 0.62), (clip('gore_gra1', 0.1, 1.2, st=-7, onset=True), -1, 0.63),
                            (clip('pig2', 2.77, 3.11, st=-8), -6, 0.68), (clip('bear_eat', 5.9, 6.9, st=-7, r=0.35), -7, 0.85), (clip('gurgle1', 0.2, 1.1, st=-5, r=0.35), -14, 0.9)], **k)


# =================================================================== what the blow itself sounds like (shared)
def impacts():
    t = (LowShelfFilter(160, 3), HighShelfFilter(7000, -3))
    recipes = {
        'flesh_1': [('punch1', 0, -3, 0), ('gore_pep1', -9, -2, 0.01)], 'flesh_2': [('punch2', 0, -4, 0), ('gore_zuc1', -10, -3, 0.012)],
        'wet_1': [('punch3', -2, -6, 0), ('gore_gra1', -2, -4, 0.008)], 'wet_2': [('punch1', -2, -7, 0), ('gore_zuc2', -3, -5, 0.01)],
        'armor_1': [('punch3', 0, -9, 0), ('bone2', -3, -8, 0.004)], 'armor_2': [('punch2', 0, -10, 0), ('bone1', -4, -9, 0.004)]}
    start = {'bone1': (3.87, 4.1), 'bone2': (0.15, 0.6)}
    for name, layers in recipes.items():
        ls = [(clip(k, *start.get(k, (0.05, 0.8)), st=st, dur=0.34, onset=True, a=0.002, r=0.16), g, o) for k, g, st, o in layers]
        save('impacts/' + name, finish(mix(*ls), LEVEL['impact'], tone=t))


if __name__ == '__main__':
    shutil.rmtree(OUT, ignore_errors=True)
    devourer(); juggernaut(); nightmare(); leech(); impacts()
    man = {'sources': MAN, 'files': USED, 'special_strike_seconds': {'stage3': 0.34, 'jug6': 0.50, 'nm6': 0.66, 'leech': 0.62}}
    json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    used = sorted({k for v in USED.values() for k in v})
    with open(os.path.join(OUT, 'CREDITS.md'), 'w', encoding='utf-8') as f:
        f.write('# Creature audio: source recordings\n\nEvery recording is CC0 or public domain: no attribution is required. Listed for the record. No audio from games or films.\n\n| recording | author | licence | source |\n|---|---|---|---|\n')
        for k in used: f.write('| %s | %s | %s | %s |\n' % (k, MAN[k]['author'].replace('&amp;', '&').replace('\n', ' '), MAN[k]['license'], MAN[k]['source']))
    total = sum(os.path.getsize(os.path.join(OUT, p)) for p in USED)
    print('%d files, %.0f KB total; %d source recordings used' % (len(USED), total / 1024, len(used)))
