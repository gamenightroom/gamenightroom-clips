# Babble voices + rain + thunder for family.mjs, mixed over a music bed from audio.py.
#   python3 babble.py plan.json music.wav out.wav
# plan: { duration, blips: [{who, t, d, p}], thunder: [t...], rain: [t0, t1], pops: [t...] }
# Each blip is a short sung syllable: a pitched pulse train through two vowel formants, so it reads as a "voice"
# without words (the words are in the bubbles). Mom mid, Jake high, Grandma low and a little raspy.
import json, sys, wave
import numpy as np
SR = 44100
plan = json.load(open(sys.argv[1])); MUS = sys.argv[2]; OUT = sys.argv[3]
N = int((plan['duration'] + 0.5) * SR); mix = np.zeros(N)
rng = np.random.default_rng(7)
VOWELS = [(730, 1090), (530, 1840), (270, 2290), (570, 840), (440, 1020), (660, 1720)]  # a, e, i, o, u, æ
def bandpass(x, f, q):
    # two-pole resonator
    w = 2 * np.pi * f / SR; r = np.exp(-w / (2 * q)); a1, a2 = -2 * r * np.cos(w), r * r; y = np.zeros_like(x)
    for i in range(2, len(x)): y[i] = x[i] - a1 * y[i - 1] - a2 * y[i - 2]
    return y * (1 - r)
VOICE = {'mom': dict(gain=0.55, rasp=0.02, glide=-0.06), 'jake': dict(gain=0.5, rasp=0.0, glide=0.12), 'grandma': dict(gain=0.6, rasp=0.12, glide=-0.1)}
for k, b in enumerate(plan['blips']):
    v = VOICE[b['who']]; n = int(b['d'] * SR); t = np.arange(n) / SR
    f0 = b['p'] * (1 + v['glide'] * t / b['d']) * (1 + 0.015 * np.sin(2 * np.pi * 6 * t))
    ph = np.cumsum(2 * np.pi * f0 / SR); src = np.sign(np.sin(ph)) * 0.5 + np.sin(ph) * 0.5  # buzzy glottal-ish source
    src += v['rasp'] * rng.standard_normal(n)
    f1, f2 = VOWELS[(k * 5) % len(VOWELS)]
    y = bandpass(src, f1, 6) * 1.0 + bandpass(src, f2, 9) * 0.6
    env = np.minimum(1, t / 0.008) * np.minimum(1, (b['d'] - t) / 0.03)
    y = y * env; y /= (np.abs(y).max() + 1e-9)
    i0 = int(b['t'] * SR); seg = y[: max(0, min(n, N - i0))] * v['gain']; mix[i0:i0 + len(seg)] += seg
# rain: filtered noise between rain[0] and rain[1]
r0, r1 = plan['rain']; a, bnd = int(r0 * SR), int(r1 * SR)
noise = rng.standard_normal(bnd - a); rain = np.convolve(noise, np.ones(6) / 6, mode='same') - np.convolve(noise, np.ones(60) / 60, mode='same')
fade = np.minimum(1, np.arange(len(rain)) / SR / 0.5) * np.minimum(1, (len(rain) - np.arange(len(rain))) / SR / 0.8)
mix[a:bnd] += rain * fade * 0.09
# thunder: a crack then a long low rumble
for tt in plan['thunder']:
    n = int(2.6 * SR); t = np.arange(n) / SR; nz = rng.standard_normal(n)
    crack = np.convolve(nz, np.ones(3) / 3, mode='same') * np.exp(-t / 0.08) * 0.5
    rumble = np.convolve(nz, np.ones(220) / 220, mode='same') * 9 * np.exp(-t / 0.9) * (1 - np.exp(-t / 0.05))
    th = crack + rumble; i0 = int(tt * SR); seg = th[: max(0, min(n, N - i0))]; mix[i0:i0 + len(seg)] += seg * 0.8
# music bed
with wave.open(MUS) as w:
    ch, sw = w.getnchannels(), w.getsampwidth(); raw = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    if ch == 2: raw = raw.reshape(-1, 2).mean(1)
m = np.zeros(N); m[: min(N, len(raw))] = raw[:N] * 0.45
out = mix + m
out = out / max(1e-9, np.abs(out).max()) * 0.89
with wave.open(OUT, 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
print('voice', OUT, round(len(out) / SR, 2), 's,', len(plan['blips']), 'blips')
