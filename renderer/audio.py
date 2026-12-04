#!/usr/bin/env python3
"""GameNightRoom clip audio: an original game soundtrack plus sound effects, timed to the clip.

python3 audio.py <events.json> <out.wav>

events.json comes from render.mjs: the timeline T, the style, the duration and the times the
luggage tag changes country. Everything is synthesized here (no samples, no licensed music),
so it is safe to publish anywhere.
"""
import json
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
ev = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
T = ev["T"]
STYLE = ev.get("style", "C")
V4 = ev.get("v") == 4
DUR = float(ev["duration"])
N = int(SR * DUR)
rng = np.random.default_rng(11)

music = np.zeros((N, 2))
sfx = np.zeros((N, 2))
wet = np.zeros((N, 2))  # what gets the reverb


# ------------------------------------------------------------------ helpers
def tt(d):
    return np.arange(int(d * SR)) / SR


def mf(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def filt(x, kind, f, order=2):
    nyq = SR / 2
    if kind == "bp":
        sos = butter(order, [max(20, f[0]) / nyq, min(f[1], nyq * 0.95) / nyq], btype="band", output="sos")
    else:
        sos = butter(order, min(f, nyq * 0.95) / nyq, btype=kind, output="sos")
    return sosfilt(sos, x)


def add(buf, t0, sig, gain=1.0, pan=0.0, send=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or len(sig) == 0:
        return
    if i0 < 0:
        sig = sig[-i0:]
        i0 = 0
    sig = sig[: N - i0]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    st = np.stack([sig * l, sig * r], axis=1) * gain
    buf[i0:i0 + len(sig)] += st
    if send:
        wet[i0:i0 + len(sig)] += st * send


def noise(d):
    return rng.standard_normal(int(d * SR))


def sweep_noise(d, f0, f1, q=0.35, shape=None):
    """Noise through a band that glides from f0 to f1 (overlap-added chunks)."""
    n = int(d * SR)
    out = np.zeros(n)
    hop = 512
    win = np.hanning(hop * 2)
    src = noise(d + 0.1)
    for s in range(0, n, hop):
        p = s / max(1, n - 1)
        fc = f0 * (f1 / f0) ** p
        seg = src[s:s + hop * 2]
        if len(seg) < hop * 2:
            seg = np.pad(seg, (0, hop * 2 - len(seg)))
        seg = filt(seg, "bp", (fc * (1 - q), fc * (1 + q)))
        e = min(n, s + hop * 2)
        out[s:e] += (seg * win)[: e - s]
    if shape is not None:
        out *= shape(np.linspace(0, 1, n))
    return out / (np.max(np.abs(out)) + 1e-9)


# ------------------------------------------------------------------ instruments
def bell(f, d=1.4, tau=0.45):
    t = tt(d)
    parts = [(1, 1.0, 1.0), (2.0, 0.35, 0.6), (2.76, 0.22, 0.45), (5.4, 0.08, 0.25)]
    y = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / (tau * dk)) for k, a, dk in parts)
    y *= np.minimum(1, t / 0.003)
    return y / 1.6


def marimba(f, d=0.45):
    t = tt(d)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.16)
    y += 0.22 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / 0.035)
    y += 0.06 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.012)
    return y * np.minimum(1, t / 0.002)


def bass(f, d=0.45):
    t = tt(d)
    y = np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t)))
    y *= np.minimum(1, t / 0.006) * np.exp(-t / 0.28)
    return filt(y, "low", 500)


def kick():
    t = tt(0.32)
    f = 46 + 70 * np.exp(-t / 0.035)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11)
    y[:90] += noise(90 / SR) * 0.25 * np.linspace(1, 0, 90)
    return y


def clap():
    y = np.zeros(int(0.25 * SR))
    for k in range(3):
        b = filt(noise(0.2), "bp", (900, 3200)) * np.exp(-tt(0.2) / (0.012 if k < 2 else 0.07))
        i = int(k * 0.011 * SR)
        y[i:i + len(b)] += b[: len(y) - i]
    return y * 0.55


def hat(open_=False):
    d = 0.18 if open_ else 0.06
    return filt(noise(d), "high", 7500) * np.exp(-tt(d) / (0.05 if open_ else 0.014)) * 0.5


def pad(freqs, d):
    t = tt(d)
    y = sum(np.sin(2 * np.pi * f * t) + np.sin(2 * np.pi * f * 1.003 * t) * 0.6 + np.sin(2 * np.pi * 3 * f * t) / 9 for f in freqs)
    env = np.minimum(1, t / 0.35) * np.minimum(1, (d - t) / 0.5).clip(0, 1)
    return filt(y * env, "low", 1800) / (len(freqs) * 2)


def brass(freqs, d=1.6):
    t = tt(d)
    y = np.zeros_like(t)
    for f in freqs:
        for det in (0.997, 1.003):
            ph = 2 * np.pi * f * det * t
            y += sum(np.sin(k * ph) / k for k in range(1, 14))
    env = np.minimum(1, t / 0.025) * (0.55 + 0.45 * np.exp(-t / 0.25)) * np.minimum(1, (d - t) / 0.45).clip(0, 1)
    return filt(y * env, "low", 2600) / (len(freqs) * 3)


def tick(f=1900):
    t = tt(0.06)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.010) + filt(noise(0.06), "high", 3000) * np.exp(-t / 0.004) * 0.4)


def thunk():
    t = tt(0.35)
    f = 52 + 150 * np.exp(-t / 0.04)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.10)
    y += filt(noise(0.35), "low", 1600) * np.exp(-t / 0.018) * 0.6
    return y


def pop(f0=500, f1=1100):
    t = tt(0.09)
    f = f0 + (f1 - f0) * (t / 0.09)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03)


def crash(d=2.2):
    t = tt(d)
    return filt(noise(d), "high", 4200) * np.exp(-t / 0.65) * 0.55


# ------------------------------------------------------------------ style Q ("Guess the rarest", v5)
def write_mix(ducks, start):
    duck = np.ones(N)
    for c, d, g in ducks:
        i0, i1 = int(c * SR), int((c + d) * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], np.linspace(g, 1, max(1, i1 - i0)))
    tn = np.arange(N) / SR
    fade = np.clip((tn - start + 0.02) / 0.05, 0, 1) * np.clip((DUR - tn) / 0.35, 0, 1)
    mix = music * (duck * fade)[:, None] * 0.75 + sfx
    ir_t = tt(1.3)
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.32)
    ir = filt(ir, "low", 5000)
    ir /= np.sqrt(np.sum(ir ** 2))
    rev = np.stack([fftconvolve(wet[:, 0], ir)[:N], fftconvolve(wet[:, 1], np.roll(ir, 37))[:N]], axis=1)
    mix += rev * 0.22
    rms = np.sqrt(np.mean(mix ** 2)) + 1e-9
    mix *= 10 ** (-15 / 20) / rms
    mix = np.tanh(mix * 1.15) / np.tanh(1.15)
    mix *= 0.80 / (np.max(np.abs(mix)) + 1e-9)
    mix[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))[:, None]
    mix[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
    wavfile.write(OUT, SR, (mix * 32767).astype(np.int16))
    print("audio", OUT, round(DUR, 2), "s")


if ev.get("v") == 5:
    BPM = 116
    BEAT = 60 / BPM
    PROG = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]
    WIN = [(41, [57, 60, 65]), (43, [59, 62, 67]), (48, [60, 64, 67]), (48, [60, 64, 67])]
    arp = [0, 1, 2, 1, 2, 3, 2, 1]
    cd0, roll, rv = T["cd0"], T["roll"], T["rev"]
    nb = int(DUR / BEAT) + 1
    for i in range(nb):
        tb = i * BEAT
        b = i % 4
        bar = i // 4
        sec = "A" if tb < cd0 - 0.05 else ("C" if tb < rv - 0.05 else "W")
        root, ch = (WIN if sec == "W" else PROG)[bar % 4]
        tones = [mf(m + 12) for m in ch] + [mf(ch[0] + 24)]
        if sec != "C":
            if b in (0, 2):
                add(music, tb, kick(), 0.62)
            if b in (1, 3):
                add(music, tb, clap(), 0.5, pan=0.1, send=0.25)
            if b in (0, 2):
                add(music, tb, bass(mf(root)), 0.45)
            if b == 3:
                add(music, tb + BEAT / 2, bass(mf(root + 12), 0.2), 0.3)
            for h in range(2):
                k = arp[(b * 2 + h) % 8]
                add(music, tb + h * BEAT / 2, marimba(tones[k] * 2), 0.21, pan=-0.25 if h else 0.2, send=0.35)
        for h in range(2):
            add(music, tb + h * BEAT / 2, hat(open_=(h == 1 and b == 3)), 0.22 if sec != "C" else 0.12, pan=0.3)
        if b == 0:
            add(music, tb, pad([mf(m) for m in ch], 4 * BEAT + 0.3), 0.24 if sec != "W" else 0.32, send=0.5)
    # frame 1: a bright hit so the clip opens with sound
    add(sfx, 0.0, bell(mf(84), 1.0, 0.35), 0.22, send=0.5)
    add(sfx, 0.0, sweep_noise(0.3, 2500, 900, 0.4, lambda p: 1 - p), 0.12)
    if ev.get("box"):  # the game's box pops in under the question
        add(sfx, 0.08, pop(420, 840), 0.18, send=0.3)
    if ev.get("intro"):  # the prompt screen hands off to the map
        add(sfx, ev["intro"] - 0.32, sweep_noise(0.35, 500, 2600, 0.4, lambda p: np.sin(np.pi * p)), 0.25)
    # the common picks drop in: whistle, thunk, a rising note each
    notes = [72, 76, 79]
    for j, (d0, l0) in enumerate(ev.get("pins", [])):
        fall = l0 - d0
        tf = tt(fall)
        whistle = np.sin(2 * np.pi * np.cumsum(1300 - 800 * (tf / fall) ** 1.3) / SR) * np.minimum(1, tf / 0.05) * 0.5
        add(sfx, d0, whistle, 0.1, send=0.2)
        add(sfx, l0, thunk(), 0.6)
        add(sfx, l0 + 0.02, marimba(mf(notes[j % 3] + 12), 0.5), 0.3, send=0.35)
        add(sfx, l0 + 0.1, tick(1700), 0.25, pan=0.15)
    # the countdown: a whoosh in, then 3-2-1 beeps over a ticking clock
    add(sfx, cd0 - 0.25, sweep_noise(0.35, 500, 2600, 0.4, lambda p: np.sin(np.pi * p)), 0.25)
    for k in range(3):
        add(sfx, cd0 + k, bell(mf(81 if k < 2 else 86), 0.6, 0.18), 0.3, send=0.35)
        for q in range(4):
            add(sfx, cd0 + k + q * 0.25, tick(2600 if q else 3200), 0.12 if q else 0.18, pan=-0.3)
    # a drum roll into the reveal
    tr = roll
    while tr < rv - 0.02:
        pr = (tr - roll) / max(0.01, rv - roll)
        add(sfx, tr, clap(), 0.12 + 0.3 * pr, pan=0.05, send=0.2)
        tr += 0.085 - 0.04 * pr
    add(sfx, roll, sweep_noise(rv - roll, 300, 5000, 0.4, lambda p: p ** 2), 0.3)
    # the reveal: the pin, the Legendary chord, sparkles, brass, crash
    add(sfx, rv, thunk(), 0.8)
    for m, g in ((84, 0.24), (88, 0.21), (91, 0.21), (96, 0.17)):
        add(sfx, rv, bell(mf(m), 2.0, 0.6), g, send=0.6)
    for k2 in range(10):
        add(sfx, rv + 0.1 + k2 * 0.07 + rng.random() * 0.03, bell(mf(96 + int(rng.integers(0, 12))), 0.4, 0.08), 0.06, pan=rng.uniform(-0.7, 0.7), send=0.5)
    add(sfx, rv, brass([mf(60), mf(64), mf(67), mf(72)], 1.5), 0.4, send=0.35)
    add(sfx, rv, crash(1.6), 0.28, send=0.3)
    # the result card
    add(sfx, T["card"], sweep_noise(0.25, 1200, 4200, 0.35, lambda p: np.sin(np.pi * p)), 0.2)
    add(sfx, T["card"] + 0.22, pop(420, 840), 0.18, send=0.3)
    write_mix(((rv, 0.9, 0.55),), 0.0)
    sys.exit(0)

# ------------------------------------------------------------------ social clips (v6): a list of timed effects
if ev.get("v") == 6:
    BPM = 116
    BEAT = 60 / BPM
    PROG = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]
    arp = [0, 1, 2, 1, 2, 3, 2, 1]
    quiet = ev.get("quiet", [])
    is_q = lambda tb: any(a - 0.05 <= tb < b - 0.05 for a, b in quiet)
    for i in range(int(DUR / BEAT) + 1):
        tb = i * BEAT
        b = i % 4
        root, ch = PROG[(i // 4) % 4]
        tones = [mf(m + 12) for m in ch] + [mf(ch[0] + 24)]
        if not is_q(tb):
            if b in (0, 2):
                add(music, tb, kick(), 0.62)
                add(music, tb, bass(mf(root)), 0.45)
            if b in (1, 3):
                add(music, tb, clap(), 0.5, pan=0.1, send=0.25)
            if b == 3:
                add(music, tb + BEAT / 2, bass(mf(root + 12), 0.2), 0.3)
            for h in range(2):
                add(music, tb + h * BEAT / 2, marimba(tones[arp[(b * 2 + h) % 8]] * 2), 0.21, pan=-0.25 if h else 0.2, send=0.35)
        for h in range(2):
            add(music, tb + h * BEAT / 2, hat(open_=(h == 1 and b == 3)), 0.12 if is_q(tb) else 0.22, pan=0.3)
        if b == 0:
            add(music, tb, pad([mf(m) for m in ch], 4 * BEAT + 0.3), 0.26, send=0.5)
    notes = [72, 76, 79, 84]
    ducks = []
    for e in ev["events"]:
        t, k = e["t"], e["k"]
        if k == "open":
            add(sfx, t, bell(mf(84), 1.0, 0.35), 0.22, send=0.5)
            add(sfx, t, sweep_noise(0.3, 2500, 900, 0.4, lambda p: 1 - p), 0.12)
        elif k == "thunk":
            add(sfx, t - 0.4, np.sin(2 * np.pi * np.cumsum(1300 - 800 * (tt(0.4) / 0.4) ** 1.3) / SR) * 0.5, 0.1, send=0.2)
            add(sfx, t, thunk(), 0.6)
            add(sfx, t + 0.02, marimba(mf(notes[e.get("n", 0) % 4] + 12), 0.5), 0.3, send=0.35)
        elif k == "tick":
            add(sfx, t, tick(2300), 0.22, pan=0.2)
        elif k == "whoosh":
            add(sfx, t, sweep_noise(0.35, 500, 2600, 0.4, lambda p: np.sin(np.pi * p)), 0.25)
        elif k in ("beep", "beep2"):
            add(sfx, t, bell(mf(81 if k == "beep" else 86), 0.6, 0.18), 0.3, send=0.35)
            for q in range(4):
                add(sfx, t + q * 0.25, tick(2600 if q else 3200), 0.12 if q else 0.18, pan=-0.3)
        elif k == "roll":
            d = e["d"]
            tr = t
            while tr < t + d - 0.02:
                pr = (tr - t) / max(0.01, d)
                add(sfx, tr, clap(), 0.12 + 0.3 * pr, pan=0.05, send=0.2)
                tr += 0.085 - 0.04 * pr
            add(sfx, t, sweep_noise(d, 300, 5000, 0.4, lambda p: p ** 2), 0.3)
        elif k in ("reveal", "ding"):
            if k == "reveal":
                add(sfx, t, thunk(), 0.8)
                add(sfx, t, brass([mf(60), mf(64), mf(67), mf(72)], 1.5), 0.4, send=0.35)
                add(sfx, t, crash(1.6), 0.28, send=0.3)
            for m, g in ((84, 0.24), (88, 0.21), (91, 0.21), (96, 0.17)):
                add(sfx, t, bell(mf(m), 2.0, 0.6), g, send=0.6)
            for k2 in range(10):
                add(sfx, t + 0.1 + k2 * 0.07 + rng.random() * 0.03, bell(mf(96 + int(rng.integers(0, 12))), 0.4, 0.08), 0.06, pan=rng.uniform(-0.7, 0.7), send=0.5)
            if k == "ding":
                add(sfx, t, crash(1.2), 0.18, send=0.3)
            ducks.append((t, 0.9, 0.55))
        elif k == "swish":
            add(sfx, t, sweep_noise(0.25, 1200, 4200, 0.35, lambda p: np.sin(np.pi * p)), 0.2)
            add(sfx, t + 0.22, pop(420, 840), 0.18, send=0.3)
        elif k == "pop":
            for i2 in range(3):
                add(sfx, t + i2 * 0.09, pop(500 + 60 * i2, 1000 + 80 * i2), 0.14, pan=-0.3 + 0.3 * i2, send=0.3)
        elif k == "crown":
            add(sfx, t, bell(mf(91), 1.2, 0.4), 0.22, send=0.5)
            add(sfx, t + 0.12, bell(mf(96), 1.2, 0.4), 0.18, send=0.5)
    write_mix(tuple(ducks), 0.0)
    sys.exit(0)

# ------------------------------------------------------------------ the soundtrack
BPM = 116
BEAT = 60 / BPM
start = T["ui"] + 0.15 if STYLE == "C" else 0.25
# C – Am – F – G, then F – G – C for the win
PROG = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]
WIN = [(41, [57, 60, 65]), (43, [59, 62, 67]), (48, [60, 64, 67]), (48, [60, 64, 67])]
arp = [0, 1, 2, 1, 2, 3, 2, 1]
LEAD = {48: [76, 79, 81, 79], 45: [76, 74, 72, 74], 41: [81, 84, 81, 79], 43: [79, 74, 76, 0]}  # one bar per chord root  # chord tones, 8th notes (3 = octave of the root)
bar = 0
t0 = start
while t0 < DUR:
    winning = t0 >= (T["climb1"] if V4 else T["take"]) - 0.05
    ending = t0 >= T["end"] - 0.05
    root, ch = (WIN if winning else PROG)[bar % 4]
    tones = [mf(m + 12) for m in ch] + [mf(ch[0] + 24)]
    for b in range(4):
        tb = t0 + b * BEAT
        if tb >= DUR:
            break
        # drums (lighter in the ending)
        if b in (0, 2):
            add(music, tb, kick(), 0.6 if not ending else 0.35)
        if b in (1, 3) and not ending:
            add(music, tb, clap(), 0.5, pan=0.1, send=0.25)
        for h in range(2):
            add(music, tb + h * BEAT / 2, hat(open_=(h == 1 and b == 3)), 0.22 if not ending else 0.13, pan=0.3)
        # bass on 1 and 3, a push on the "and" of 4
        if b in (0, 2):
            add(music, tb, bass(mf(root)), 0.45)
        if b == 3:
            add(music, tb + BEAT / 2, bass(mf(root + 12), 0.2), 0.3)
        # marimba arpeggio
        for h in range(2):
            k = arp[(b * 2 + h) % 8]
            add(music, tb + h * BEAT / 2, marimba(tones[k] * 2), 0.21, pan=-0.25 if h else 0.2, send=0.35)
    add(music, t0, pad([mf(m) for m in ch], 4 * BEAT + 0.3), 0.22 if not winning else 0.32, send=0.5)
    lead_on = ((T["land"] - 0.3 <= t0 < (T["lock"] if V4 else T["reveal"] - 1.0)) or (winning and not ending))
    if lead_on:
        for b, m in enumerate(LEAD[(WIN if winning else PROG)[bar % 4][0]]):
            if m:
                add(music, t0 + b * BEAT, bell(mf(m), 0.7, 0.18), 0.11, pan=0.05, send=0.45)
    t0 += 4 * BEAT
    bar += 1

# ------------------------------------------------------------------ sound effects
if STYLE == "C":
    # cabin hum under the window, the seatbelt chime, the shade, the dive through the clouds
    hum_d = 1.9
    hum = filt(np.cumsum(noise(hum_d)) / 60, "low", 220)
    hum = hum / (np.max(np.abs(hum)) + 1e-9) * np.minimum(1, tt(hum_d) / 0.1) * np.clip((hum_d - tt(hum_d)) / 0.6, 0, 1)
    add(sfx, 0, hum, 0.35)
    add(sfx, 0.12, bell(mf(84), 1.6, 0.5), 0.32, pan=-0.1, send=0.6)  # bing
    add(sfx, 0.5, bell(mf(79), 1.8, 0.55), 0.30, pan=0.1, send=0.6)   # bong
    add(sfx, 0.42, sweep_noise(0.5, 700, 2600, 0.3, lambda p: np.sin(np.pi * p) ** 1.5), 0.18, pan=0.2)
    add(sfx, 0.92, sweep_noise(0.95, 260, 2200, 0.45, lambda p: (p ** 1.6) * np.clip((1 - p) / 0.15, 0, 1)), 0.55, send=0.2)
# the pin falls (a soft whistle) and lands (thunk + pop)
fall = T["land"] - T["drop"]
tf = tt(fall)
whistle = np.sin(2 * np.pi * np.cumsum(1300 - 800 * (tf / fall) ** 1.3 + 12 * np.sin(2 * np.pi * 7 * tf)) / SR)
whistle *= np.minimum(1, tf / 0.05) * 0.5
add(sfx, T["drop"], whistle, 0.12, send=0.2)
add(sfx, T["land"], thunk(), 0.75)
add(sfx, T["land"] + 0.02, pop(380, 760), 0.25, send=0.3)
# the luggage tag ticks each time it changes country
for h in ev.get("hovers", []):
    add(sfx, h, tick(1700), 0.35, pan=0.15)
# the clock: soft ticks while pinning, faster at the end
tk = T["land"] + 0.4
while tk < T["lock"] - 0.05:
    left = T["lock"] - tk
    add(sfx, tk, tick(2600 if left > 1.2 else 3100), 0.10 if left > 1.2 else 0.16, pan=-0.3)
    tk += 0.5 if left > 1.2 else 0.25
# lock in: a clack and a two-note confirm
add(sfx, T["lock"], filt(noise(0.08), "low", 2500) * np.exp(-tt(0.08) / 0.015), 0.6)
add(sfx, T["lock"] + 0.03, marimba(mf(79) * 1, 0.4), 0.35, send=0.3)
add(sfx, T["lock"] + 0.13, marimba(mf(84) * 1, 0.6), 0.4, send=0.3)
if V4:
    # a wrong try: the lock click and a soft two-note buzz
    if T.get("try") is not None:
        add(sfx, T["try"], filt(noise(0.06), "low", 2500) * np.exp(-tt(0.06) / 0.012), 0.5)
        for k, f in enumerate((233, 196)):
            tb = tt(0.13)
            buzz = np.sign(np.sin(2 * np.pi * f * tb)) * 0.5 + np.sin(2 * np.pi * f * tb)
            add(sfx, T["try"] + 0.05 + k * 0.14, filt(buzz, "low", 1400) * np.minimum(1, tb / 0.01) * np.exp(-tb / 0.09), 0.22)
    # boarded: a bright ding after the lock confirm
    add(sfx, T["lock"] + 0.25, bell(mf(91), 1.2, 0.4), 0.2, send=0.5)
    # the map gives way to the sky
    add(sfx, T["lock"] + 0.25, sweep_noise(0.55, 350, 2400, 0.4, lambda p: np.sin(np.pi * p)), 0.32, send=0.2)
    # the climb: an engine swell rising with the count, and the counter ticking
    cd = T["climb1"] - T["climb0"]
    tc_ = tt(cd + 0.4)
    eng = np.sin(2 * np.pi * np.cumsum(110 + 260 * np.clip(tc_ / cd, 0, 1) ** 1.4) / SR)
    eng += 0.5 * np.sin(2 * np.pi * np.cumsum(2 * (110 + 260 * np.clip(tc_ / cd, 0, 1) ** 1.4)) / SR)
    eng = filt(eng, "low", 1800) * np.minimum(1, tc_ / 0.3) * np.clip((cd + 0.4 - tc_) / 0.4, 0, 1)
    add(sfx, T["climb0"], eng, 0.12, send=0.25)
    add(sfx, T["climb0"], sweep_noise(cd + 0.3, 300, 3500, 0.4, lambda p: np.minimum(1, p * 3) * (1 - p * 0.3)), 0.2)
    k = 0.0
    while k < cd:
        rate = 0.11 - 0.06 * (k / cd)
        add(sfx, T["climb0"] + k, tick(2200 + 900 * (k / cd)), 0.07, pan=0.2)
        k += rate
    if T.get("cross") is not None:
        for m, g in ((91, 0.14), (96, 0.12)):
            add(sfx, T["cross"], bell(mf(m), 1.4, 0.4), g, send=0.6)
    # Legendary lands: the chord, sparkles and a small fanfare
    ti = T["climb1"]
    for m, g in ((84, 0.24), (88, 0.21), (91, 0.21), (96, 0.17)):
        add(sfx, ti, bell(mf(m), 2.0, 0.6), g, send=0.6)
    for k2 in range(10):
        add(sfx, ti + 0.1 + k2 * 0.07 + rng.random() * 0.03, bell(mf(96 + int(rng.integers(0, 12))), 0.4, 0.08), 0.06, pan=rng.uniform(-0.7, 0.7), send=0.5)
    add(sfx, ti, brass([mf(60), mf(64), mf(67), mf(72)], 1.5), 0.38, send=0.35)
    add(sfx, ti, crash(1.6), 0.25, send=0.3)
    # the result card slides up
    add(sfx, T["card"], sweep_noise(0.25, 1200, 4200, 0.35, lambda p: np.sin(np.pi * p)), 0.2)
    add(sfx, T["card"] + 0.22, pop(420, 840), 0.18, send=0.3)
    # the end card
    add(sfx, T["end"] - 0.3, sweep_noise(0.45, 400, 2500, 0.4, lambda p: np.sin(np.pi * p)), 0.3)
    for i in range(5):
        add(sfx, T["end"] + 0.25 + i * 0.08, pop(500 + 60 * i, 1000 + 80 * i), 0.14, pan=-0.5 + 0.25 * i, send=0.3)
    add(sfx, T["end"] + 0.5, sweep_noise(1.3, 600, 2000, 0.35, lambda p: np.sin(np.pi * p)), 0.12, pan=0.3)
    add(sfx, T["end"] + 0.95, bell(mf(84), 1.6, 0.5), 0.18, send=0.6)
if not V4:
  # zoom out
  add(sfx, T["zoomOut"], sweep_noise(0.6, 1800, 300, 0.4, lambda p: np.sin(np.pi * p)), 0.3, send=0.2)
  # the tiers light up: a card swish and a rising chime each, then the Legendary chord and sparkles
  chimes = [84, 86, 88, 91]
  for i in range(5):
      ti = T["reveal"] + i * T["step"]
      add(sfx, ti, sweep_noise(0.18, 1500, 5000, 0.35, lambda p: np.sin(np.pi * p)), 0.22, pan=-0.4 + 0.2 * i)
      if i < 4:
          add(sfx, ti, bell(mf(chimes[i]), 1.2, 0.35), 0.24, pan=-0.3 + 0.15 * i, send=0.5)
      else:
          for m, g in ((84, 0.25), (88, 0.22), (91, 0.22), (96, 0.18)):
              add(sfx, ti, bell(mf(m), 2.0, 0.6), g, send=0.6)
          for k in range(10):
              add(sfx, ti + 0.1 + k * 0.07 + rng.random() * 0.03, bell(mf(96 + int(rng.integers(0, 12))), 0.4, 0.08), 0.06, pan=rng.uniform(-0.7, 0.7), send=0.5)
  # the gold wipe: a riser into the fanfare, a crash and confetti
  rd = T["take"] - T["wipe"] + 0.15
  tr = tt(rd)
  riser = np.sin(2 * np.pi * np.cumsum(220 * (6 ** (tr / rd))) / SR) * (tr / rd) ** 2
  add(sfx, T["wipe"] - 0.15, riser, 0.12, send=0.3)
  add(sfx, T["wipe"] - 0.15, sweep_noise(rd, 400, 6000, 0.4, lambda p: p ** 2), 0.35)
  add(sfx, T["take"], brass([mf(60), mf(64), mf(67), mf(72)], 1.8), 0.55, send=0.35)
  add(sfx, T["take"], crash(), 0.5, send=0.3)
  add(sfx, T["take"], kick(), 0.8)
  for k in range(40):
      add(sfx, T["take"] + rng.random() * 1.4, filt(noise(0.012), "high", 3000) * np.exp(-tt(0.012) / 0.003), 0.08, pan=rng.uniform(-0.9, 0.9))
  # the ending: a whoosh in, the cards pop in, a final chord
  add(sfx, T["end"] - 0.3, sweep_noise(0.45, 400, 2500, 0.4, lambda p: np.sin(np.pi * p)), 0.3)
  for i in range(5):
      add(sfx, T["end"] + 0.25 + i * 0.09, pop(500 + 60 * i, 1000 + 80 * i), 0.14, pan=-0.5 + 0.25 * i, send=0.3)
  add(sfx, T["end"] + 0.95, bell(mf(84), 1.6, 0.5), 0.18, send=0.6)

# ------------------------------------------------------------------ mix
# duck the music under the big moments
duck = np.ones(N)
for c, d, g in (((T["land"], 0.25, 0.6), (T["climb1"], 0.9, 0.55), (T["lock"] + 0.25, 0.5, 0.75)) if V4 else ((T["land"], 0.25, 0.6), (T["take"], 0.9, 0.55), (T["reveal"] + 4 * T["step"], 0.6, 0.7))):
    i0, i1 = int(c * SR), int((c + d) * SR)
    duck[i0:i1] = np.minimum(duck[i0:i1], np.linspace(g, 1, max(1, i1 - i0)))
# fade the music in and out
fade = np.clip((np.arange(N) / SR - start + 0.05) / 0.15, 0, 1) * np.clip((DUR - np.arange(N) / SR) / 1.1, 0, 1)
mix = music * (duck * fade)[:, None] * 0.75 + sfx
# a small room
ir_t = tt(1.3)
ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.32)
ir = filt(ir, "low", 5000)
ir /= np.sqrt(np.sum(ir ** 2))
rev = np.stack([fftconvolve(wet[:, 0], ir)[:N], fftconvolve(wet[:, 1], np.roll(ir, 37))[:N]], axis=1)
mix += rev * 0.22
# level: loud enough for phones, gentle limiter, peak at -1 dBFS
rms = np.sqrt(np.mean(mix ** 2)) + 1e-9
mix *= 10 ** (-15 / 20) / rms
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
mix *= 0.80 / (np.max(np.abs(mix)) + 1e-9)
mix[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))[:, None]
mix[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
wavfile.write(OUT, SR, (mix * 32767).astype(np.int16))
print("audio", OUT, round(DUR, 2), "s")
