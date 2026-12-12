#!/usr/bin/env python3
"""GameNightRoom clip audio: an original game soundtrack plus sound effects, timed to the clip.

python3 audio.py <events.json> <out.wav>

events.json comes from render.mjs: the timeline T, the style, the duration and the times the
luggage tag changes country. Everything is synthesized here (no samples, no licensed music),
so it is safe to publish anywhere.
"""
import json, os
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


# ------------------------------------------------------------------ lo-fi (Aman, Dec 4: "more relaxing and lofi", not gamey)
# A slow, swung lo-fi bed: Rhodes-style electric piano on jazzy 7th/9th chords, a warm bass, soft dusty drums,
# vinyl crackle and a little tape wobble. The effects are soft too: plucks, chimes and swells, never brass or crashes.
LBPM = 80
LBEAT = 60 / LBPM
SWING = 0.58  # where the off-beat 8th lands inside the beat


def write_mix(ducks, start):
    duck = np.ones(N)
    for c, d, g in ducks:
        i0, i1 = int(c * SR), int((c + d) * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], np.linspace(g, 1, max(1, i1 - i0)))
    tn = np.arange(N) / SR
    fade = np.clip((tn - start + 0.02) / 0.05, 0, 1) * np.clip((DUR - tn) / 0.35, 0, 1)
    mix = music * (duck * fade)[:, None] * 0.8 + sfx
    ir_t = tt(1.6)
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.45)
    ir = filt(ir, "low", 4200)
    ir /= np.sqrt(np.sum(ir ** 2))
    rev = np.stack([fftconvolve(wet[:, 0], ir)[:N], fftconvolve(wet[:, 1], np.roll(ir, 53))[:N]], axis=1)
    mix += rev * 0.28
    rms = np.sqrt(np.mean(mix ** 2)) + 1e-9
    mix *= 10 ** (-16 / 20) / rms
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix *= 0.80 / (np.max(np.abs(mix)) + 1e-9)
    mix[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))[:, None]
    mix[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
    wavfile.write(OUT, SR, (mix * 32767).astype(np.int16))
    print("audio", OUT, round(DUR, 2), "s (lo-fi)")


def ep(f, d=2.4):
    """Rhodes-style electric piano: a soft FM tine with a slow tremolo."""
    t = tt(d)
    idx = 1.1 * np.exp(-t / 0.22)
    y = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    y = y * np.exp(-t / 1.25) + 0.18 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.35)
    y *= (1 + 0.1 * np.sin(2 * np.pi * 4.2 * t)) * np.minimum(1, t / 0.005) * np.clip((d - t) / 0.35, 0, 1)
    return filt(y, "low", 3400)


def ep_chord(ms, d=2.4, spread=0.012):
    n = int(d * SR) + int(spread * SR * len(ms))
    y = np.zeros(n)
    for i, m in enumerate(ms):  # a gentle roll, low to high
        s = ep(mf(m), d)
        o = int(i * spread * SR)
        y[o:o + len(s)] += s
    return y / len(ms)


def warm_bass(f, d=0.9):
    t = tt(d)
    y = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t)  # harmonics so phone speakers carry it
    y *= np.minimum(1, t / 0.02) * np.exp(-t / 0.7) * np.clip((d - t) / 0.12, 0, 1)
    return filt(np.tanh(1.2 * y), "low", 420)


def soft_kick():
    t = tt(0.42)
    f = 50 + 42 * np.exp(-t / 0.03)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
    y[:64] += filt(rng.standard_normal(64), "low", 2000) * 0.3 * np.linspace(1, 0, 64)  # a soft click so it reads on phones
    return filt(y, "low", 900)


def soft_snare():
    t = tt(0.3)
    y = filt(noise(0.3), "bp", (900, 3800)) * np.exp(-t / 0.075) * 0.7
    y += np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.045) * 0.35
    return filt(y, "low", 4200)


def soft_hat():
    t = tt(0.07)
    return filt(filt(noise(0.07), "high", 6000), "low", 10000) * np.exp(-t / 0.018)


def tok(f=340):
    """A soft wooden tap (pins landing, the reel ticking)."""
    t = tt(0.14)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.025) + filt(noise(0.14), "bp", (700, 1800)) * np.exp(-t / 0.007) * 0.25
    return y * np.minimum(1, t / 0.001)


def chime(f, d=1.4):
    return filt(bell(f, d, 0.38), "low", 5200)


def sparkle(buf, t, n=6, gain=0.035):
    for k in range(n):
        add(buf, t + 0.12 + k * 0.11 + rng.random() * 0.04, chime(mf([84, 86, 88, 91, 93, 96][int(rng.integers(0, 6))]), 0.6), gain, pan=rng.uniform(-0.6, 0.6), send=0.6)


# C major lo-fi turnaround: Fmaj9 – Em7 – Dm9 – Cmaj9 (roots up an octave so phone speakers carry them)
L_PROG = [(53, [57, 60, 64, 67]), (52, [55, 59, 62, 64]), (50, [53, 57, 60, 64]), (48, [52, 55, 59, 62])]
L_MEL = [[None, 76, None, 79], [None, 74, 76, None], [None, 72, None, 74], [79, None, 76, None]]  # sparse, C pentatonic

# Music variety (Aman, Dec 7: TikTok stopped showing 5 near-identical clips a day): every clip gets its own lo-fi bed,
# one of four progressions in one of six keys at one of five tempos, picked from the output file name, so two clips
# rarely share a bed. ev["music"] (an int) forces one.
import hashlib as _hl
_SEED = int(ev["music"]) if ev.get("music") is not None else int(_hl.md5(os.path.basename(OUT).encode()).hexdigest()[:8], 16)
_PROGS = [
    (L_PROG, L_MEL),  # Fmaj9 – Em7 – Dm9 – Cmaj9
    ([(50, [53, 57, 60, 64]), (55, [59, 62, 65, 69]), (48, [52, 55, 59, 62]), (45, [48, 52, 55, 60])],
     [[None, 74, None, 77], [None, 72, 74, None], [None, 76, None, 79], [72, None, 74, None]]),  # Dm9 – G13 – Cmaj9 – Am7
    ([(57, [60, 64, 67, 71]), (53, [57, 60, 64, 67]), (48, [52, 55, 59, 62]), (55, [59, 62, 65, 69])],
     [[None, 76, None, 72], [None, 69, 72, None], [None, 74, None, 76], [79, None, 74, None]]),  # Am9 – Fmaj7 – Cmaj7 – G9
    ([(53, [57, 60, 64, 67]), (55, [59, 62, 65, 69]), (52, [55, 59, 62, 65]), (57, [60, 64, 67, 71])],
     [[None, 72, None, 76], [None, 74, 79, None], [None, 76, None, 74], [72, None, 69, None]]),  # Fmaj7 – G9 – Em7 – Am9
]
_KEY = [-3, -2, -1, 0, 1, 2][(_SEED // 4) % 6]
_p, _m = _PROGS[_SEED % 4]
L_PROG = [(r + _KEY, [n + _KEY for n in ch]) for r, ch in _p]
L_MEL = [[(n + _KEY) if n else None for n in bar] for bar in _m]
LBPM = [74, 78, 80, 84, 88][(_SEED // 24) % 5]
LBEAT = 60 / LBPM
rng = np.random.default_rng(_SEED % (2 ** 32))


def lofi_bed(quiet, calm_after=None):
    """Fill `music` for the whole clip. quiet = [(a, b)] ranges with no drums (the countdowns)."""
    is_q = lambda tb: any(a - 0.05 <= tb < b - 0.05 for a, b in quiet)
    n_bars = int(DUR / (4 * LBEAT)) + 2
    for bar in range(n_bars):
        t0 = bar * 4 * LBEAT
        root, ch = L_PROG[bar % 4]
        add(music, t0, ep_chord(ch, 4 * LBEAT * 0.98), 0.5, pan=-0.05, send=0.4)
        add(music, t0 + 2.5 * LBEAT, ep_chord(ch[1:], 1.4), 0.16, pan=0.1, send=0.4)  # a soft re-strike on the and of 3
        add(music, t0, pad([mf(m) for m in ch[:3]], 4 * LBEAT + 0.4), 0.07, send=0.5)
        for b, m in enumerate(L_MEL[bar % 4]):
            if m:
                add(music, t0 + (b + (0.5 if b % 2 else 0)) * LBEAT, ep(mf(m), 1.2), 0.07, pan=0.25, send=0.55)
        for b in range(4):
            tb = t0 + b * LBEAT
            if tb >= DUR:
                break
            if b in (0, 2):
                add(music, tb, warm_bass(mf(root - 12 if b == 0 else root - 12 + 7), 0.9 if b == 0 else 0.6), 0.26 if b == 0 else 0.16)
            if is_q(tb):
                continue
            if b == 0 or (b == 2 and bar % 2 == 1):
                add(music, tb, soft_kick(), 0.5)
            if b == 1:
                add(music, tb + SWING * LBEAT, soft_kick(), 0.32)  # the lazy and-of-2 kick
            if b in (1, 3):
                add(music, tb + 0.012, soft_snare(), 0.32, pan=0.05, send=0.15)
            for h, off in enumerate((0.0, SWING)):
                add(music, tb + off * LBEAT, soft_hat(), (0.1 if h else 0.14) * (0.8 + 0.4 * rng.random()), pan=0.3)
    # vinyl: a low hiss and sparse crackle
    hiss = filt(noise(DUR + 0.1), "bp", (1200, 7000))[:N] * 0.004
    music[:, 0] += hiss
    music[:, 1] += np.roll(hiss, 331)
    for _ in range(int(DUR * 7)):
        i = int(rng.random() * (N - 40))
        c = filt(rng.standard_normal(40), "high", 2500) * (0.01 + 0.03 * rng.random() ** 3)
        music[i:i + 40, int(rng.random() * 2)] += c
    # tape wobble and a dusty top end
    tn = np.arange(N)
    d = (0.0016 * (1 + np.sin(2 * np.pi * 0.55 * tn / SR)) / 2 + 0.0003 * np.sin(2 * np.pi * 3.3 * tn / SR)) * SR
    for c in range(2):
        music[:, c] = np.interp(tn - d, tn, music[:, c])
        music[:, c] = filt(filt(music[:, c], "low", 8000), "high", 55)
        music[:, c] += 1.2 * filt(music[:, c], "bp", (1800, 6000))  # a little air so phone speakers don't sound muffled


def soft_effects(events):
    """The v6 event list, played softly."""
    ducks = []
    for e in events:
        t, k = e["t"], e["k"]
        if k == "open":
            add(sfx, t, chime(mf(79)), 0.12, send=0.5)
            add(sfx, t + 0.09, chime(mf(84)), 0.08, send=0.5)
        elif k == "thunk":
            add(sfx, t, tok(300), 0.3)
            add(sfx, t + 0.01, ep(mf([72, 76, 79, 84][e.get("n", 0) % 4]), 0.9), 0.16, send=0.45)
        elif k == "tick":
            add(sfx, t, tok(520), 0.1, pan=0.2)
        elif k == "whoosh":
            add(sfx, t, filt(sweep_noise(0.4, 400, 2200, 0.4, lambda p: np.sin(np.pi * p)), "low", 3000), 0.1)
        elif k in ("beep", "beep2"):
            add(sfx, t, ep(mf(76 if k == "beep" else 81), 1.0), 0.22, send=0.45)
            add(sfx, t, tok(420), 0.08, pan=-0.2)
        elif k == "roll":
            add(sfx, t, filt(sweep_noise(e["d"], 300, 2400, 0.45, lambda p: p ** 2), "low", 3200), 0.12)
        elif k in ("reveal", "ding"):
            add(sfx, t, ep_chord([64, 67, 71, 74, 79], 2.6, 0.02), 0.42 if k == "reveal" else 0.34, send=0.5)
            add(sfx, t, tok(260), 0.18)
            sparkle(sfx, t, 6 if k == "reveal" else 4)
            ducks.append((t, 0.9, 0.7))
        elif k == "swish":
            add(sfx, t, filt(sweep_noise(0.3, 800, 3000, 0.35, lambda p: np.sin(np.pi * p)), "low", 3500), 0.08)
            add(sfx, t + 0.22, ep(mf(84), 0.8), 0.1, send=0.5)
        elif k == "pop":
            for i2 in range(3):
                add(sfx, t + i2 * 0.1, ep(mf([79, 83, 86][i2]), 0.7), 0.08, pan=-0.3 + 0.3 * i2, send=0.5)
        elif k == "crown":
            add(sfx, t, chime(mf(88)), 0.12, send=0.55)
            add(sfx, t + 0.14, chime(mf(91)), 0.1, send=0.55)
    return ducks



# ------------------------------------------------------------------ the Christmas jingle (Aman, Dec 11: "like a jingle so it's like a song almost")
# An original bouncy holiday tune: sleigh bells, glockenspiel melody, celesta, oom-pah bass and piano stabs, kick and claps.
# Written here, not a carol, so it is safe to post anywhere. The video's cuts sit on this bar grid.
def sleigh(accent=1.0):
    """One shake of a strap of small bells: a few jittered strikes of inharmonic metal partials plus a hiss."""
    d = 0.22
    t = tt(d)
    y = np.zeros(len(t))
    for k in range(5):
        o = int((k * 0.004 + rng.random() * 0.006) * SR)
        f0 = 2600 + rng.random() * 900
        part = sum(a * np.sin(2 * np.pi * f0 * m * t + rng.random() * 6.28) for m, a in ((1, 1), (1.52, 0.7), (2.1, 0.5), (2.9, 0.35)))
        part *= np.exp(-t / (0.045 + 0.03 * rng.random()))
        y[o:] += part[: len(y) - o]
    y += filt(noise(d), "high", 6500) * np.exp(-t / 0.03) * 1.2
    return filt(y, "high", 2200) * accent / 5


def glock(f, d=0.9):
    t = tt(d)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.42) + 0.32 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.12) + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.05)
    return y * np.minimum(1, t / 0.0015)


def celesta(f, d=0.7):
    t = tt(d)
    y = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.15) + 0.15 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.06)
    return y * np.exp(-t / 0.35) * np.minimum(1, t / 0.002)


def stab(ms, d=0.22):
    """A short bright piano-ish chord on the off-beat."""
    t = tt(d)
    y = np.zeros(len(t))
    for m in ms:
        f = mf(m)
        y += (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) + 0.25 * np.sin(2 * np.pi * 3 * f * t)) * np.exp(-t / 0.09)
    return filt(y * np.minimum(1, t / 0.003) * np.clip((d - t) / 0.04, 0, 1), "low", 5000) / len(ms)


def pluck_bass(f, d=0.4):
    t = tt(d)
    y = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) + 0.2 * np.sin(2 * np.pi * 3 * f * t)
    y *= np.exp(-t / 0.22) * np.minimum(1, t / 0.004) * np.clip((d - t) / 0.05, 0, 1)
    return filt(np.tanh(1.3 * y), "low", 900)


# C major, one bar per entry: (bass root, chord); bar 7 splits Dm | G
J_PROG = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62]),
          (48, [60, 64, 67]), (45, [57, 60, 64]), (50, [57, 62, 65], 43, [55, 59, 62]), (48, [60, 64, 67])]
# melody, 8th-note grid: (start, length in 8ths, midi)
J_MEL = [
    [(0, 1, 76), (1, 1, 79), (2, 2, 81), (4, 1, 79), (5, 1, 76), (6, 2, 72)],
    [(0, 1, 72), (1, 1, 76), (2, 2, 79), (4, 3, 76), (7, 1, 74)],
    [(0, 1, 77), (1, 1, 81), (2, 2, 84), (4, 1, 81), (5, 1, 77), (6, 2, 74)],
    [(0, 2, 79), (2, 1, 77), (3, 1, 74), (4, 4, 71)],
    [(0, 1, 76), (1, 1, 79), (2, 2, 81), (4, 1, 84), (5, 1, 81), (6, 2, 79)],
    [(0, 1, 81), (1, 1, 79), (2, 2, 76), (4, 2, 72), (6, 2, 76)],
    [(0, 2, 77), (2, 2, 74), (4, 2, 79), (6, 2, 83)],
    [(0, 6, 84), (6, 1, 79), (7, 1, 83)],
]


def jingle_bed(bpm, key, end_t, cuts):
    beat = 60 / bpm
    bar_d = 4 * beat
    e8 = beat / 2
    n_bars = int(np.ceil(end_t / bar_d))
    for bar in range(n_bars):
        t0 = bar * bar_d
        pr = J_PROG[bar % 8]
        halves = [(pr[0], pr[1])] * 2 if len(pr) == 2 else [(pr[0], pr[1]), (pr[2], pr[3])]
        # quiet first bar so the hook lands: bells and glock only, the band comes in on bar 2
        band = bar > 0
        for b in range(4):
            tb = t0 + b * beat
            if tb >= end_t - 0.02:
                break
            root, ch = halves[b // 2]
            ch = [m + key for m in ch]
            root += key
            if band:
                add(music, tb, pluck_bass(mf(root - 12 + (0 if b % 2 == 0 else 7)), 0.42), 0.5)
                add(music, tb + e8, stab([m + 12 for m in ch], 0.2), 0.16, pan=0.2, send=0.2)
                if b % 2 == 0:
                    add(music, tb, kick(), 0.42)
                else:
                    add(music, tb, clap(), 0.3, pan=-0.05, send=0.25)
            for h in range(2):  # sleigh bells on every 8th, accented on the beat
                add(music, tb + h * e8 + 0.004 * rng.random(), sleigh(1.0 if h == 0 else 0.55), 0.55, pan=0.35, send=0.2)
        for st, ln, m in J_MEL[bar % 8]:
            tm = t0 + st * e8
            if tm >= end_t - 0.02:
                continue
            add(music, tm, glock(mf(m + key), 0.9), 0.24 if band else 0.3, pan=-0.15, send=0.45)
            if band:
                add(music, tm, celesta(mf(m + key - 12), 0.6), 0.08, pan=0.1, send=0.3)
        if band:
            add(music, t0, pad([mf(m + key) for m in J_PROG[bar % 8][1]], bar_d + 0.3), 0.05, send=0.5)
    # a small fill into every cut: two glock notes on the last 8ths before it, and a sleigh-bell swell
    for c in cuts[1:]:
        if c <= 0.3 or c >= end_t - 0.05:
            continue
        add(music, c - 0.3, filt(sweep_noise(0.32, 3000, 9000, 0.3, lambda p: p ** 2), "high", 2500), 0.06, pan=0.3)
        add(music, c, glock(mf(91 + key), 0.8), 0.1, send=0.5)
    # the button: a full chord hit on the end card's downbeat, ringing out
    I = [m + key for m in [60, 64, 67, 72]]
    add(music, end_t, brass([mf(m) for m in I], 1.6), 0.35, send=0.35)
    add(music, end_t, kick(), 0.6)
    add(music, end_t, crash(2.6), 0.22, send=0.3)
    add(music, end_t, pluck_bass(mf(36 + key), 1.2), 0.6)
    for k, m in enumerate([72, 76, 79, 84, 88]):
        add(music, end_t + k * 0.06, glock(mf(m + key), 2.0), 0.18, pan=-0.4 + 0.2 * k, send=0.6)
    for k in range(10):  # bells shaking down after the hit
        add(music, end_t + 0.5 + k * 0.12, sleigh(0.9 - k * 0.08), 0.5, pan=0.35, send=0.3)
    # a soft tail chord under the end card so it isn't silent
    add(music, end_t + 0.1, pad([mf(m) for m in I[:3]], DUR - end_t), 0.06, send=0.6)


if ev.get("v") == 7:
    jingle_bed(float(ev["bpm"]), int(ev.get("key", 0)), float(ev["endT"]), ev.get("cuts", []))
    evs = [e for e in ev["events"] if e["k"] not in ("whoosh", "ding")]  # the jingle's own button replaces them
    write_mix(tuple(soft_effects(evs)), 0.0)
    sys.exit(0)

if ev.get("v") == 5:  # style Q, the Daily
    cd0, rv = T["cd0"], T["rev"]
    lofi_bed([(cd0, rv)])
    evs = [{"t": 0.0, "k": "open"}]
    if ev.get("box"):
        evs.append({"t": 0.08, "k": "pop"})
    if ev.get("intro"):
        evs.append({"t": ev["intro"] - 0.32, "k": "whoosh"})
    evs += [{"t": l0, "k": "thunk", "n": j} for j, (d0, l0) in enumerate(ev.get("pins", []))]
    evs += [{"t": cd0 - 0.25, "k": "whoosh"}, {"t": cd0, "k": "beep"}, {"t": cd0 + 1, "k": "beep"}, {"t": cd0 + 2, "k": "beep2"},
            {"t": T["roll"], "k": "roll", "d": rv - T["roll"]}, {"t": rv, "k": "reveal"}, {"t": T["card"], "k": "swish"}]
    write_mix(tuple(soft_effects(evs)), 0.0)
    sys.exit(0)

if ev.get("v") == 6:  # Guess it and the shelf spin
    lofi_bed(ev.get("quiet", []))
    write_mix(tuple(soft_effects(ev["events"])), 0.0)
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
