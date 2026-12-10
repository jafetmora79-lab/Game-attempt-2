"""Original trailer track for BRED TO KILL: 150 BPM industrial metal, synthesised here (no samples), hits placed on the trailer's cuts.
usage: python tools/trailer_music.py out.wav"""
import sys, wave
import numpy as np

SR = 44100
BEAT = 0.4                      # 150 BPM
INS_AT, INS = 11.2, 4.8         # the drone refit insert: everything from INS_AT on moves INS seconds later
END = 35.4 + INS
N = int(SR * END)
rng = np.random.default_rng(7)
drums, music = np.zeros((N, 2)), np.zeros((N, 2))


shift = True


def later(t):
    return t + INS if shift and t >= INS_AT - 1e-6 else t


def put(bus, t, x, vol=1.0, pan=0.0):
    i = int(round(later(t) * SR))
    if i >= N:
        return
    x = x[:N - i]
    bus[i:i + len(x), 0] += x * vol * min(1, 1 - pan)
    bus[i:i + len(x), 1] += x * vol * min(1, 1 + pan)


def tt(d):
    return np.arange(int(SR * d)) / SR


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def band(x, lo=0, hi=SR / 2):
    f = np.fft.rfft(x)
    q = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / np.sqrt(1 + (q / max(hi, 1)) ** 6)
    if lo:
        f *= 1 - 1 / np.sqrt(1 + (q / lo) ** 6)
    return np.fft.irfft(f, len(x))


def saw(f, t, ph=0.0):
    return 2 * ((f * t + ph) % 1) - 1


def noise(d):
    return rng.uniform(-1, 1, int(SR * d))


# ---- instruments
def kick():
    t = tt(0.3)
    f = 46 + 120 * np.exp(-t * 38)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 13)
    click = band(noise(0.3), 2500) * np.exp(-t * 300) * 0.5
    return np.tanh(2.2 * x) + click


def snare():
    t = tt(0.25)
    return np.tanh(1.6 * (band(noise(0.25), 900, 8000) * np.exp(-t * 20) * 1.3 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)))


def hat(d=0.06, k=75):
    t = tt(d)
    return band(noise(d), 7500) * np.exp(-t * k)


def crash(d=1.8):
    t = tt(d)
    return band(noise(d), 3200, 14000) * np.exp(-t * 2.6)


def boom():
    t = tt(1.4)
    f = 32 + 60 * np.exp(-t * 6)
    return np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 3.2) + band(noise(1.4), 0, 400) * np.exp(-t * 9) * 0.8


def riser(d):
    t = tt(d)
    p = (t / d) ** 2
    lo, hi = band(noise(d), 300, 2000), band(noise(d), 2500, 11000)
    f = 200 + 900 * p
    return (lo * (1 - p) + hi * p) * p * 0.9 + np.sin(2 * np.pi * np.cumsum(f) / SR) * p * 0.18


def chug(m, d, muted=True):
    """distorted guitar: root, fifth, octave through a hard drive"""
    t = tt(d)
    f = hz(m)
    x = saw(f, t) + saw(f * 1.005, t, 0.3) + 0.8 * saw(f * 1.4983, t) + 0.5 * saw(f * 2.0, t, 0.6)
    x = np.tanh(x * 3.5)
    env = np.exp(-t * (16 if muted else 2.2)) * np.minimum(1, t * 400) * np.minimum(1, (d - t) * 200)
    return band(x * env, 90, 2600 if muted else 3800)


def bass(m, d):
    t = tt(d)
    f = hz(m)
    x = np.tanh(2.5 * (saw(f, t) * 0.7 + np.sin(2 * np.pi * f * t)))
    return band(x, 0, 600) * np.minimum(1, t * 300) * np.minimum(1, (d - t) * 120)


def lead(m, d, bright=3200):
    t = tt(d)
    f = hz(m)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t * 3)
    ph = np.cumsum(f * vib) / SR
    x = sum(2 * ((ph * k + o) % 1) - 1 for k, o in ((1, 0), (1.007, 0.3), (0.993, 0.7))) / 3 + 0.4 * np.sign(np.sin(2 * np.pi * ph))
    env = np.minimum(1, t * 120) * np.minimum(1, (d - t) * 40) * (0.7 + 0.3 * np.exp(-t * 5))
    return band(x * env, 250, bright)


KICK, SNARE, HAT, OPEN = kick(), snare(), hat(), hat(0.18, 22)
kicks = []


def k(t, v=1.0):
    put(drums, t, KICK, v * 0.9)
    kicks.append(later(t))


def hit(t, big=1.0):
    put(drums, t, boom(), 0.75 * big)
    put(drums, t, crash(), 0.32 * big, 0.1)
    k(t, 1.0)


E1, E2 = 28, 40
RIFF = [0, 0, 0, 1, 0, 0, 3, 1]          # semitones over E, one per eighth: phrygian
MELODY = [64, 67, 71, 70, 67, 64, 65, 62]  # chorus hook, one note per beat


def groove(t0, t1, level=1, double=False):
    """one pass of the band between two cuts, counted from the cut"""
    n = int(round((t1 - t0) / (BEAT / 2)))
    for i in range(n):
        t = t0 + i * BEAT / 2
        beat, off = i // 2, i % 2
        step = RIFF[i % 8]
        if not off:
            k(t) if beat % 2 == 0 else put(drums, t, SNARE, 0.7)
            if beat % 2 == 1 and double:
                k(t, 0.7)
        elif beat % 2 == 0 or double:
            k(t, 0.75)
        if double:
            k(t + BEAT / 4, 0.55)
        put(drums, t, OPEN if off else HAT, 0.22 if off else 0.3, 0.25)
        if level > 1:
            put(drums, t + BEAT / 4, HAT, 0.16, -0.25)
        put(music, t, bass(E1 + 12 + step if step else E1 + 12, BEAT / 2 * 0.92), 0.3)
        put(music, t, chug(E2 + step, BEAT / 2 * 0.95), 0.17, -0.55)
        put(music, t, chug(E2 + step + 0.06, BEAT / 2 * 0.95), 0.17, 0.55)


def fill(t_end, beats=2):
    n = beats * 4
    for i in range(n):
        put(drums, t_end - (n - i) * BEAT / 4, SNARE, 0.22 + 0.5 * i / n)


# 0.0 - 2.8  the hatching: drone, heartbeat, riser into the first cut
t = tt(2.8)
put(music, 0, band(saw(hz(28), t) + saw(hz(28) * 1.006, t) + 0.6 * saw(hz(35), t), 0, 500) * np.minimum(1, t * 2), 0.22)
for b in (0.0, 0.8, 1.6):
    put(drums, b, boom(), 0.4)
    put(drums, b + 0.2, boom()[:SR // 3], 0.22)
put(drums, 0.8, riser(2.0), 0.4)
fill(2.8, 1)

# 2.8 - 11.2  evolution, then the expedition
groove(2.8, 6.8)
groove(6.8, 11.2, 2)
for i in range(11):
    put(music, 6.8 + i * BEAT, lead([76, 79, 77, 76][i % 4], BEAT * 0.5, 2400), 0.07, 0.35 if i % 2 else -0.35)
fill(11.2)

# 11.2 - 15.2  the splice: half time, ticking arpeggio, tension
for i in range(10):
    t0 = 11.2 + i * BEAT
    if i % 4 == 0:
        k(t0)
    if i % 4 == 2:
        put(drums, t0, SNARE, 0.6)
    for j, m in enumerate((64, 71, 65, 71)):
        put(music, t0 + j * BEAT / 4, lead(m + (12 if i >= 6 else 0), BEAT / 4 * 0.7, 2000 + i * 400), 0.09, 0.4 if j % 2 else -0.4)
    put(music, t0, bass(E1 + 12, BEAT * 0.9), 0.24)
put(drums, 13.2, riser(2.0), 0.5)
fill(15.2)

# 15.2 - 21.2  the three lines: the hook
groove(15.2, 21.2, 2)
for i in range(15):
    m = MELODY[i % 8]
    put(music, 15.2 + i * BEAT, lead(m, BEAT * 0.95), 0.17)
    put(music, 15.2 + i * BEAT, lead(m + 12, BEAT * 0.95), 0.07, 0.4)
fill(21.2)

# 21.2 - 28.4  the pit: double kick, everything up
groove(21.2, 24.8, 2, True)
groove(24.8, 28.4, 2, True)
for i in range(18):
    put(music, 21.2 + i * BEAT, lead(MELODY[i % 8] + 12, BEAT * 0.6), 0.1, 0.3 if i % 2 else -0.3)
for c in (22.55, 24.95, 26.65):          # the three combat callouts
    hit(c, 0.6)
put(drums, 27.2, riser(1.2), 0.5)
fill(28.4, 3)

# 28.4 - 35.4  the animated title: the tube warms up, a stab on each word as it slams in, ticks under the typed tagline, a ringing chord
put(drums, 28.4, boom(), 0.55)
put(drums, 28.4, riser(0.32), 0.4)
for s, m in ((28.73, 40), (28.97, 40), (29.2, 43)):
    hit(s, 1.0 if s == 29.2 else 0.75)
    d = 0.22 if s < 29.2 else 6.0
    for off, pan in ((0, -0.5), (0.07, 0.5)):
        put(music, s, chug(m + off, d, False), 0.3, pan)
    put(music, s, bass(m - 12, d), 0.35)
for i in range(12):
    put(drums, 29.43 + i * 0.05, HAT, 0.1, 0.3 if i % 2 else -0.3)
for i, m in enumerate((64, 71, 76)):
    put(music, 29.2 + i * BEAT, lead(m, 6.0 - i * BEAT), 0.09)
hit(30.57, 0.5)                                 # PLAY FREE NOW comes up

for c in (2.8, 6.8, 11.2, 15.2, 21.2, 24.8):   # every cut gets a hit
    hit(c, 0.85)

# the insert, in real time: the drone refit. Full band, a clank as each part bolts on, a crackle of welds, a big hit when it powers up
shift = False
hit(11.2, 0.85)
groove(11.2, 16.0, 2)
for c in (12.27, 12.42, 12.58, 12.73, 12.9, 13.32):
    put(drums, c, boom()[:SR // 5], 0.45)
    put(drums, c, band(noise(0.09), 1800, 6500) * np.exp(-tt(0.09) * 40), 0.5, 0.2)
for i in range(14):
    put(drums, 13.5 + i * 0.03, band(noise(0.03), 3500, 9000) * np.exp(-tt(0.03) * 90), 0.3, 0.5 if i % 2 else -0.5)
for i, m in enumerate((64, 67, 71, 76)):
    put(music, 14.4 + i * 0.2, lead(m, 0.3), 0.13)
hit(15.27, 0.9)
fill(16.0)

# pump the band under each kick, then glue and limit
duck = np.ones(N)
shape = 1 - 0.45 * np.exp(-tt(0.16) * 22)
for t0 in kicks:
    i = int(t0 * SR)
    seg = shape[:N - i]
    duck[i:i + len(seg)] = np.minimum(duck[i:i + len(seg)], seg)
mix = drums + music * duck[:, None]
mix = np.tanh(mix * 0.9 / np.percentile(np.abs(mix), 99.0))
fade = np.minimum(1, (END - np.arange(N) / SR) / 1.8)
mix *= (fade * 0.89)[:, None]

with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('peak %.2f' % np.abs(mix).max(), 'rms by 4s', [round(float(np.sqrt((mix[i:i + 4 * SR] ** 2).mean())), 2) for i in range(0, N, 4 * SR)])
