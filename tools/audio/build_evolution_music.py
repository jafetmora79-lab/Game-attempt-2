"""Darker evolution score (replaces the bright reveal chime and sparkles), timed to the two evolution sequences. PREVIEW: not wired into the game yet.
    python tools/audio/build_evolution_music.py <out dir>
Writes mutate.wav (stage II to III, 12 s) and evolve.wav (the later stages, 8 s). Drums, drone and strings of steel are synthesised; the cracks, flesh and roars are the recordings used by the creature voices."""
import os, sys, subprocess
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_creature_audio import SR, FF, OUT, clip, norm, fade, speed

rng = np.random.default_rng(11)


def tt(d):
    return np.arange(int(SR * d)) / SR


def band(x, lo=None, hi=None, order=3):
    if lo: x = signal.sosfilt(signal.butter(order, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = signal.sosfilt(signal.butter(order, hi, 'lp', fs=SR, output='sos'), x)
    return x


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def saw(f, t, ph=0.0):
    return 2 * ((f * t + ph) % 1) - 1


def drum(d=0.7, f0=95, f1=38, skin=0.5):
    """a big low war drum"""
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 28)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5.5) + skin * band(rng.standard_normal(len(t)), 60, 900) * np.exp(-t * 22)
    return norm(np.tanh(x * 1.8))


def boom(d=2.4):
    t = tt(d); f = 28 + 55 * np.exp(-t * 6)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6) + band(rng.standard_normal(len(t)), None, 500) * np.exp(-t * 4)
    return norm(np.tanh(x * 2.2))


def chug(m, d):
    """palm-muted distorted power chord"""
    t = tt(d); f = hz(m)
    x = saw(f, t) + 0.8 * saw(f * 1.4983, t, 0.3) + 0.7 * saw(f * 0.5, t, 0.6) + 0.4 * saw(f * 2.005, t, 0.1)
    x = np.tanh(x * 4) * np.exp(-t * 7) * np.minimum(1, t * 400)
    return norm(band(x, 55, 2600))


def growl_brass(m, d, swell=0.5):
    """a low, snarling horn section: no major thirds, ever"""
    t = tt(d); f = hz(m); vib = 1 + 0.005 * np.sin(2 * np.pi * 4.3 * t)
    ph = np.cumsum(f * vib) / SR
    x = sum(2 * ((ph * k + o) % 1) - 1 for k, o in ((1, 0), (1.008, 0.4), (0.992, 0.7), (0.5, 0.2)))
    x = np.tanh(x * 1.4)
    env = np.minimum(1, t / max(0.02, swell)) ** 1.5 * np.minimum(1, (d - t) * 4)
    return norm(band(x * env, 50, 1100))


def drone(d):
    t = tt(d)
    x = saw(hz(28), t) + saw(hz(28) * 1.007, t, 0.5) + 0.5 * saw(hz(29), t, 0.2) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.35 * t))
    return norm(band(x, 30, 260)) * np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.8)


def riser(d):
    t = tt(d); n = rng.standard_normal(len(t)); y = np.zeros_like(n); step = int(SR * 0.05)
    for i in range(0, len(n), step):      # the filter opens as it rises
        k = i / len(n); y[i:i + step] = band(n[i:i + step], 80 + 300 * k, 300 + 3200 * k * k, 2)
    return norm(y * (t / d) ** 2.2)


def score(total, burst, climax, reveal, roar_id):
    x = np.zeros(int(SR * (total + 1.2)))

    def put(t, a, vol):
        i = int(max(0, t) * SR); a = a[:len(x) - i]; x[i:i + len(a)] += a * vol

    put(0, drone(total + 1.2), 0.34)
    # the charge: a heart that speeds up, and the pressure rising
    t, gap = 0.05, 0.62
    while t < burst - 0.25:
        put(t, drum(0.5, 70, 36, 0.15), 0.55); put(t + 0.16, drum(0.4, 62, 34, 0.1), 0.35); t += gap; gap = max(0.3, gap * 0.84)
    put(max(0, burst - 1.6), riser(min(1.6, burst)), 0.34)
    put(burst - 0.62, growl_brass(28, 0.62, 0.6), 0.3)
    # the burst
    put(burst, boom(), 0.85); put(burst, clip('bone2', 0.15, 0.7, st=-5, onset=True), 0.6); put(burst + 0.02, clip('gore_gra1', 0.1, 1.2, st=-4, onset=True), 0.45)
    # the change: drums and steel at a march that tightens, bones breaking in time
    beat = 0.428      # 140 bpm
    n = int((climax - burst) / (beat / 2))
    riff = [28, 28, 28, 29, 28, 28, 31, 29]
    for i in range(1, n):
        t = burst + i * beat / 2
        put(t, chug(riff[i % 8] + 12, beat / 2), 0.28 if i % 2 else 0.38)
        if i % 2 == 0: put(t, drum(), 0.7)
        if i % 4 == 3: put(t, drum(0.35, 190, 90, 0.9), 0.42)
        if i % 3 == 0: put(t, clip('bone1', 2.35 + 0.001 * i, 2.6, st=-3 - i % 4, onset=True), 0.26)
        if i % 5 == 2: put(t, clip('gore_pep1', 0.1, 0.7, st=-5, onset=True), 0.2)
    step = (climax - burst) / 3
    for i, m in enumerate((40, 41, 43)):      # horns climbing by half steps
        put(burst + i * step, growl_brass(m, step + 0.1, step * 0.8), 0.22 + 0.05 * i)
    for i in range(12):                        # roll into the climax
        put(climax - 0.7 + i * 0.058, drum(0.2, 170, 80, 0.8), 0.16 + 0.04 * i)
    # the climax
    put(climax, boom(3.0), 1.0); put(climax, clip('bone3', 0.08, 0.8, st=-7, onset=True), 0.6)
    put(climax, clip('lion', 0.45, 2.25, st=-9, onset=True, r=0.5), 0.42)
    for i in range(int((reveal - climax - 0.25) / (beat / 4))):
        put(climax + i * beat / 4, chug(40 if i % 8 < 6 else 41, beat / 4), 0.2)
    gap_at = reveal - 0.22; x[int(gap_at * SR):int(reveal * SR)] *= np.linspace(1, 0.05, int(reveal * SR) - int(gap_at * SR))      # one held breath
    # the reveal: it stands up. Slow, heavy, wrong, and then it roars
    put(reveal, boom(3.0), 0.9)
    tail = total + 1.2 - reveal
    for m, v in ((28, 0.34), (35, 0.22), (40, 0.24), (41, 0.13)):
        put(reveal, growl_brass(m, tail, 0.05), v)
    t = reveal
    while t < total:
        put(t, drum(1.0, 85, 32, 0.4), 0.75); t += beat * 2
    roar = os.path.join(OUT, 'creatures', roar_id, 'win_1.mp3')
    r = np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', roar, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    put(reveal + 0.35, norm(r), 0.8)
    x = band(x, 28, 9000)
    x = np.tanh(x / np.percentile(np.abs(x), 99.3) * 0.95)
    x = x[:int(total * SR)]
    return fade(x, 0.01, 0.9) * 0.89


if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    # times in seconds, from the game's own timelines (60 ticks a second)
    for name, args in (('mutate', (12.0, 240 / 60, 360 / 60, 420 / 60, 'stage3')), ('evolve', (8.4, 110 / 60, 250 / 60, 370 / 60, 'nm6'))):
        y = score(*args); sf.write(os.path.join(d, name + '.wav'), y, SR, subtype='PCM_16')
        print(name, '%.1fs peak %.2f' % (len(y) / SR, np.abs(y).max()), 'rms/s', [round(float(np.sqrt(np.mean(y[i:i + SR] ** 2))), 2) for i in range(0, len(y), SR)])
