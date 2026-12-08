# Sound for the skits (skitkit.mjs; first written for dna.mjs): a soap-opera string pad, "dun dun DUN" stings, thunder, rain, a doorbell, swishes and pops,
# plus the voices: babble blips as a placeholder, or the real voice files (plan["voices"]) when given.
#   python3 skit_audio.py plan.json out.wav   (every key but duration is optional)
import json, subprocess, sys, wave
import numpy as np
from scipy.signal import lfilter, butter

SR = 44100
plan = json.load(open(sys.argv[1])); OUT = sys.argv[2]
DUR = plan['duration']; N = int((DUR + 0.6) * SR)
rng = np.random.default_rng(11)
music = np.zeros(N); sfx = np.zeros(N); vox = np.zeros(N)
mf = lambda m: 440 * 2 ** ((m - 69) / 12)

def add(buf, t, sig, g=1.0):
    i0 = int(t * SR)
    if i0 >= len(buf): return
    seg = sig[: len(buf) - i0] * g; buf[i0:i0 + len(seg)] += seg
def lp(x, f, o=2): b, a = butter(o, f / (SR / 2), 'low'); return lfilter(b, a, x)
def hp(x, f, o=2): b, a = butter(o, f / (SR / 2), 'high'); return lfilter(b, a, x)
def bp(x, f0, f1, o=2): b, a = butter(o, [f0 / (SR / 2), f1 / (SR / 2)], 'band'); return lfilter(b, a, x)
def saw(f, n, det=0.0):
    t = np.arange(n) / SR; out = np.zeros(n)
    for d in (-det, 0, det): out += 2 * ((t * f * (1 + d)) % 1) - 1
    return out / 3

# ---- string pad (detuned saws, slow attack), chords per section
CH = {'drama': [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]],   # Am F Dm E
      'tense': [[57, 60, 63], [57, 60, 63], [56, 59, 62], [56, 59, 62]],   # dim, creeping
      'end':   [[60, 64, 67], [65, 69, 72]],
      'western': [[52, 55, 59], [52, 55, 59], [50, 53, 57], [47, 51, 54]],   # Em Em Dm B: spaghetti-western
      'light': [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]]}  # Cmaj7 Am7 Dm7 G7: an office waiting room
for a, b, kind in plan.get('pad', []):
    chords = CH[kind]; L = 2.2 if kind != 'end' else 1.4; t = a; i = 0
    while t < b - 0.05:
        d = min(L, b - t); n = int((d + 0.5) * SR); env = np.minimum(1, np.arange(n) / SR / 0.45) * np.minimum(1, (n - np.arange(n)) / SR / 0.5)
        sig = sum(saw(mf(m), n, 0.004) for m in chords[i % len(chords)]) + 0.5 * saw(mf(chords[i % len(chords)][0] - 12), n, 0.002)
        add(music, t, lp(sig, 1500 if kind != 'tense' else 1100) * env, 0.16); t += L; i += 1
# ---- stings: low brass-ish hits; 0,1,2 = dun dun DUN; 3 = reveal; 4 = little realisation
def brass(m, d):
    n = int(d * SR); t = np.arange(n) / SR; env = np.minimum(1, t / 0.02) * np.exp(-t / (d * 0.55))
    sig = sum(saw(mf(x), n, 0.006) for x in m); return lp(sig, 900 + 1600 * np.exp(-t / 0.15)[0]) * env
STING = {0: ([45, 52], 0.45, 0.5), 1: ([44, 51], 0.45, 0.5), 2: ([41, 48, 53], 1.3, 0.75), 3: ([45, 52, 57, 60], 1.4, 0.7), 4: ([50, 53, 56], 0.9, 0.45)}
for t, k in plan.get('stings', []):
    m, d, g = STING[k]; add(music, t, brass(m, d), g)
    if k in (2, 3):  # timpani-ish boom under the big ones
        n = int(1.2 * SR); tt = np.arange(n) / SR; boom = np.sin(2 * np.pi * (55 + 25 * np.exp(-tt / 0.05)) * tt) * np.exp(-tt / 0.35); add(sfx, t, boom, 0.55)
# Imposter hit
if 'imposterHit' in plan: add(music, plan['imposterHit'], brass([40, 47, 52], 1.1), 0.6)
# ---- rain (two spans) and thunder
r = plan.get('rain', [])
for a, b in zip(r[0::2], r[1::2]):
    n = int((b - a) * SR); nz = rng.standard_normal(n); rain = bp(nz, 900, 6000) * 0.5
    fade = np.minimum(1, np.arange(n) / SR / 0.4) * np.minimum(1, (n - np.arange(n)) / SR / 0.4); add(sfx, a, rain * fade, 0.06)
for t in plan.get('thunder', []):
    n = int(2.6 * SR); tt = np.arange(n) / SR; nz = rng.standard_normal(n)
    th = hp(nz, 1500) * np.exp(-tt / 0.07) * 0.6 + lp(nz, 120, 2) * 7 * np.exp(-tt / 0.9) * (1 - np.exp(-tt / 0.05)); add(sfx, t, th, 0.7)
# ---- doorbell: ding… dong
def bell(f, d):
    n = int(d * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.2)) * np.exp(-t / (d * 0.4))
if 'doorbell' in plan: add(sfx, plan['doorbell'], bell(mf(76), 1.4), 0.5); add(sfx, plan['doorbell'] + 0.45, bell(mf(72), 1.8), 0.5)
# ---- swishes, pops, glint, point whoosh, stamp thunk, end chime
def swish(d=0.35):
    n = int(d * SR); t = np.arange(n) / SR; nz = rng.standard_normal(n); env = np.sin(np.pi * t / d) ** 2
    return bp(nz, 700, 5000) * env
for t in plan.get('swish', []): add(sfx, t, swish(), 0.22)
def pop():
    n = int(0.09 * SR); t = np.arange(n) / SR; f = 500 + 900 * t / 0.09; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03)
for t in plan.get('pops', []): add(sfx, t, pop(), 0.25)
n = int(0.6 * SR); tt = np.arange(n) / SR; glint = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.15) for f in (2637, 3520, 5274))
for t in ([plan['glint']] if 'glint' in plan else []) + plan.get('glints', []): add(sfx, t, glint, 0.08)
if 'point' in plan: add(sfx, plan['point'] - 0.08, swish(0.3), 0.4)
n = int(0.25 * SR); tt = np.arange(n) / SR; thunk = (lp(rng.standard_normal(n), 400) * 3 + np.sin(2 * np.pi * 90 * tt)) * np.exp(-tt / 0.06)
for t in ([plan['stamp']] if 'stamp' in plan else []) + plan.get('thunks', []): add(sfx, t, thunk, 0.6)
n = int(1.6 * SR); tt = np.arange(n) / SR; chime = sum(np.sin(2 * np.pi * mf(m) * tt) * np.exp(-tt / 0.5) for m in (72, 76, 79, 84))
if 'end' in plan: add(sfx, plan['end'], chime, 0.08)
# ---- western: gunshot bang, tumbleweed wind, a whistled motif; game-show buzz and ding; a sad trombone
def bang():
    n = int(1.4 * SR); t = np.arange(n) / SR; nz = rng.standard_normal(n)
    return hp(nz, 800) * np.exp(-t / 0.025) * 1.2 + lp(nz, 300) * 6 * np.exp(-t / 0.35) + np.sin(2 * np.pi * 60 * t) * np.exp(-t / 0.12)
for t in plan.get('bang', []): add(sfx, t, bang(), 0.55)
for a, b in plan.get('wind', []):
    n = int((b - a) * SR); t = np.arange(n) / SR; nz = rng.standard_normal(n); sweep = 0.5 - 0.5 * np.cos(2 * np.pi * t / max(0.1, b - a))
    add(sfx, a, bp(nz, 300, 2400) * sweep, 0.16)
def whistle(notes, step=0.32):
    out = np.zeros(int((len(notes) * step + 0.6) * SR))
    for i, m in enumerate(notes):
        if m is None: continue
        n = int(step * 1.6 * SR); t = np.arange(n) / SR; f = mf(m) * (1 + 0.006 * np.sin(2 * np.pi * 5.5 * t))
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.04) * np.exp(-t / (step * 1.2)) + 0.02 * rng.standard_normal(n)
        i0 = int(i * step * SR); out[i0:i0 + n] += tone[: len(out) - i0]
    return out
for t in plan.get('whistle', []): add(music, t, whistle([76, 81, 76, 81, 76, None, 72, 74, 69]), 0.18)
def buzz():
    n = int(0.45 * SR); t = np.arange(n) / SR; return (saw(110, n, 0.01) + 0.5 * saw(116, n, 0.0)) * np.minimum(1, t / 0.01) * np.minimum(1, (0.45 - t) / 0.05)
for t in plan.get('buzz', []): add(sfx, t, lp(buzz(), 1800), 0.4)
def ding():
    n = int(0.8 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 1320 * t) + 0.4 * np.sin(2 * np.pi * 2640 * t)) * np.exp(-t / 0.22)
for t in plan.get('ding', []): add(sfx, t, ding(), 0.16)
def trombone():
    out = np.zeros(int(2.4 * SR))
    for i, (m, d) in enumerate([(58, 0.45), (57, 0.45), (56, 0.45), (55, 1.0)]):
        n = int(d * SR); t = np.arange(n) / SR; f = mf(m) * (1 + (0.02 * np.sin(2 * np.pi * 6 * t) if i == 3 else 0))
        tone = lp(saw(1, n) * 0 + np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5, 1400) * np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.06)
        i0 = int(sum(x[1] for x in [(58, 0.45), (57, 0.45), (56, 0.45), (55, 1.0)][:i]) * SR); out[i0:i0 + n] += tone
    return out
for t in plan.get('trombone', []): add(music, t, trombone(), 0.28)

# ---- voices
VOICE = {'mom': dict(gain=0.55, rasp=0.02, glide=-0.06), 'jake': dict(gain=0.5, rasp=0.0, glide=0.12), 'grandma': dict(gain=0.6, rasp=0.12, glide=-0.1),
         'dad': dict(gain=0.55, rasp=0.03, glide=0.08), 'mailman': dict(gain=0.6, rasp=0.04, glide=-0.04), 'therapist': dict(gain=0.55, rasp=0.01, glide=-0.02),
         'announcer': dict(gain=0.6, rasp=0.08, glide=-0.12)}
VOWELS = [(730, 1090), (530, 1840), (270, 2290), (570, 840), (440, 1020), (660, 1720)]
def reson(x, f, q):
    w = 2 * np.pi * f / SR; rr = np.exp(-w / (2 * q)); return lfilter([1 - rr], [1, -2 * rr * np.cos(w), rr * rr], x)
for k, b in enumerate(plan.get('blips', [])):
    v = VOICE.get(b['who'], VOICE['mom']); n = int(b['d'] * SR); t = np.arange(n) / SR
    f0 = b['p'] * (1 + v['glide'] * t / b['d']) * (1 + 0.015 * np.sin(2 * np.pi * 6 * t))
    ph = np.cumsum(2 * np.pi * f0 / SR); src = np.sign(np.sin(ph)) * 0.5 + np.sin(ph) * 0.5 + v['rasp'] * rng.standard_normal(n)
    f1, f2 = VOWELS[(k * 5) % len(VOWELS)]; y = reson(src, f1, 6) + 0.6 * reson(src, f2, 9)
    env = np.minimum(1, t / 0.008) * np.minimum(1, (b['d'] - t) / 0.03); y = y * env; y /= (np.abs(y).max() + 1e-9)
    add(vox, b['t'], y, v['gain'])
for v in plan.get('voices', []):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v['file'], '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    y = np.frombuffer(raw, dtype=np.int16).astype(float) / 32768; add(vox, v['t'], y / (np.abs(y).max() + 1e-9), 0.8)

# ---- mix: duck music under voices
act = np.convolve((np.abs(vox) > 0.02).astype(float), np.ones(int(0.15 * SR)) / int(0.15 * SR), mode='same')
duck = 1 - 0.45 * np.clip(act * 3, 0, 1)
mix = music * duck + sfx + vox
mix = mix / max(1e-9, np.abs(mix).max()) * 0.89
with wave.open(OUT, 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('audio', OUT, round(len(mix) / SR, 2), 's,', len(plan.get('blips', [])), 'blips,', len(plan.get('voices', [])), 'voice files')
