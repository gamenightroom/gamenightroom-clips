// GameNightRoom how-to clips (Dec 4, 2026): the real screens in a phone, step captions, taps, and an end card.
//   node explainer.mjs <party|ways|mafia> <out.mp4>          (or <outdir> --stills 0,3,7 [--guides])
// The screens are the approved BUILD boards, rendered by ../howto/shoot.py into assets/screens (402 × 660 at 2×).
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/600SemiBold/Figtree_600SemiBold.ttf', 'Fig600');
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
font('jost/600SemiBold/Jost_600SemiBold.ttf', 'Jost');
font('jost/700Bold/Jost_700Bold.ttf', 'Jost7');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const [kind, out] = argv;
const stillsArg = opt('--stills');
const SCREENS = process.env.SCREENS || path.join(HERE, 'assets/screens');

// ---------------------------------------------------------------- helpers
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const prog = (t, s, d, e = easeOut) => e((t - s) / d);
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function jost(ctx, w, size) { ctx.font = `${size}px ${w === 700 ? 'Jost7' : 'Jost'}`; }
function spaced(ctx, text, x, y, w, size, color, em) {
  jost(ctx, w, size); ctx.fillStyle = color; ctx.textAlign = 'left';
  const ch = [...text], widths = ch.map((c) => ctx.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) + size * em * (ch.length - 1);
  let cx = x - total / 2; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + size * em; });
}
function wrap(ctx, text, maxW) { const words = text.split(' '), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
function splits(words, n) { const o = [], rec = (s, k, acc) => { if (k === 1) { o.push([...acc, words.slice(s).join(' ')]); return; } for (let i = s + 1; i <= words.length - k + 1; i++) rec(i, k - 1, [...acc, words.slice(s, i).join(' ')]); }; if (words.length >= n) rec(0, n, []); return o; }
// the biggest size that fits in maxN lines of maxW; at that size the most even split wins, never a short word alone
function fitText(ctx, text, fam, maxS, minS, maxW, maxN, lhK = 1.08) {
  const words = text.split(' '), orphan = (l) => !l.includes(' ') && l.replace(/[^A-Za-z0-9]/g, '').length <= 4;
  for (let s = maxS; s >= minS; s -= 2) {
    ctx.font = `${s}px ${fam}`;
    for (let n = 1; n <= maxN; n++) {
      let best = null, bs = Infinity;
      for (const lines of splits(words, n)) { const ws = lines.map((l) => ctx.measureText(l).width); if (ws.some((w) => w > maxW)) continue; const sc = Math.max(...ws) - Math.min(...ws) + (n > 1 && lines.some(orphan) ? 5000 : 0); if (sc < bs) { bs = sc; best = lines; } }
      if (best && bs < 5000) return { size: s, lh: Math.round(s * lhK), lines: best };
    }
  }
  ctx.font = `${minS}px ${fam}`; return { size: minS, lh: Math.round(minS * lhK), lines: wrap(ctx, text, maxW) };
}
function drawLines(ctx, fit, fam, color, top, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.font = `${fit.size}px ${fam}`; ctx.fillStyle = color; ctx.textAlign = 'center';
  fit.lines.forEach((l, i) => ctx.fillText(l, W / 2, top + Math.round(fit.size * 0.86) + i * fit.lh)); ctx.restore();
  return top + fit.lines.length * fit.lh;
}
function shadow(ctx, draw, blur = 24, a = 0.35, oy = 8) { ctx.save(); ctx.shadowColor = `rgba(7,14,38,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = oy; draw(); ctx.restore(); }
// the platform's four characters (the approved art): soft shapes, navy capsule eyes and D smiles; yellow winks; teal has closed ^ ^ eyes. No arms.
const NAVY_FACE = '#1B1446';
function capsule(ctx, x, y, w, h, rot = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); rr(ctx, -w / 2, -h / 2, w, h, w / 2); ctx.fill(); ctx.restore(); }
function dSmile(ctx, x, top, hw, depth, rot = 0) { ctx.save(); ctx.translate(x, top); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.ellipse(0, 0, hw, depth, 0, 0, Math.PI); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = hw * 0.18; ctx.strokeStyle = NAVY_FACE; ctx.stroke(); ctx.fill(); ctx.restore(); }
function character(ctx, kind, cx, cy, h, opts = {}) {
  ctx.save();
  if (opts.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(cx, cy + h / 2 + h * 0.04 + (opts.lift || 0), h * 0.4 * (1 - 0.3 * clamp((opts.lift || 0) / -60)), h * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(cx, cy); if (opts.rot) ctx.rotate(opts.rot); if (opts.squash) ctx.scale(1 + opts.squash, 1 - opts.squash);
  ctx.fillStyle = NAVY_FACE;
  if (kind === 'pink') {
    const R = h / 2, g = ctx.createRadialGradient(-0.35 * R, -0.4 * R, 0, 0, 0, R * 1.15); g.addColorStop(0, '#FA7EAB'); g.addColorStop(0.55, '#F05D92'); g.addColorStop(1, '#E0437C');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = NAVY_FACE;
    capsule(ctx, -0.29 * R, -0.2 * R, 0.13 * R, 0.32 * R, 0.05); capsule(ctx, 0.29 * R, -0.2 * R, 0.13 * R, 0.32 * R, 0.05); dSmile(ctx, 0, 0.12 * R, 0.25 * R, 0.33 * R, -0.04);
  } else if (kind === 'yellow') {
    const S = h * 0.92; ctx.rotate(-0.08); const g = ctx.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); g.addColorStop(0, '#FFD86C'); g.addColorStop(1, '#F3AC2E');
    ctx.fillStyle = g; rr(ctx, -S / 2, -S / 2, S, S, S * 0.24); ctx.fill(); ctx.fillStyle = NAVY_FACE; capsule(ctx, -0.17 * S, -0.07 * S, 0.065 * S, 0.17 * S);
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 0.06 * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(0.27 * S, -0.18 * S); ctx.lineTo(0.15 * S, -0.1 * S); ctx.lineTo(0.27 * S, -0.03 * S); ctx.stroke();
    dSmile(ctx, 0.03 * S, 0.05 * S, 0.12 * S, 0.16 * S);
  } else if (kind === 'teal') {
    const Wd = h * 1.12, r = h * 0.13, A = [0, -h / 2], B = [Wd / 2, h / 2], C = [-Wd / 2, h / 2]; const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#66EBC0'); g.addColorStop(1, '#2BC090');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); ctx.arcTo(B[0], B[1], C[0], C[1], r); ctx.arcTo(C[0], C[1], A[0], A[1], r); ctx.arcTo(A[0], A[1], B[0], B[1], r); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 0.045 * Wd; ctx.lineCap = 'round'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 0.16 * Wd, 0.2 * h, 0.075 * Wd, Math.PI + 0.35, 2 * Math.PI - 0.35); ctx.stroke(); }
  } else {
    const S = h * 0.74; ctx.save(); ctx.rotate(Math.PI / 4 - 0.12); const g = ctx.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); g.addColorStop(0, '#78B0F9'); g.addColorStop(1, '#3B77E2');
    ctx.fillStyle = g; rr(ctx, -S / 2, -S / 2, S, S, S * 0.22); ctx.fill(); ctx.restore(); ctx.rotate(-0.12); ctx.fillStyle = NAVY_FACE;
    capsule(ctx, -0.15 * h, -0.1 * h, 0.055 * h, 0.15 * h); capsule(ctx, 0.15 * h, -0.12 * h, 0.055 * h, 0.15 * h); dSmile(ctx, 0.0, 0.06 * h, 0.11 * h, 0.15 * h, -0.06);
  }
  ctx.restore();
}
function crew(ctx, t, cy, h = 150, gap = 175, t0 = 0) { // the four characters in a row, hopping in turn
  ['pink', 'yellow', 'teal', 'blue'].forEach((k, i) => {
    const cx = W / 2 + (i - 1.5) * gap, ph = ((t - t0) * 1.6 - i * 0.22) % 1.6, hop = ph >= 0 && ph < 0.5 ? Math.sin(Math.PI * ph / 0.5) : 0;
    const pop = back(clamp((t - t0 - 0.06 * i) / 0.45));
    if (pop <= 0) return;
    ctx.save(); ctx.translate(cx, cy + h / 2); ctx.scale(pop, pop); ctx.translate(-cx, -(cy + h / 2));
    character(ctx, k, cx, cy - 46 * hop, h, { lift: -46 * hop, squash: hop > 0 ? -0.04 * hop : 0 });
    ctx.restore();
  });
}
function ctaButton(ctx, t, label, fill, ink, cy, pulseAt) {
  const w = 664, h = 116, x = (W - w) / 2, y = cy - h / 2, pulse = 1 + 0.045 * Math.sin(Math.PI * clamp((t - pulseAt) / 0.5));
  ctx.save(); ctx.translate(W / 2, cy); ctx.scale(pulse, pulse); ctx.translate(-W / 2, -cy);
  shadow(ctx, () => { ctx.fillStyle = fill; rr(ctx, x, y, w, h, 32); ctx.fill(); }, 20, 0.25, 6);
  let fs = 44; ctx.font = `${fs}px Fig800`; while (fs > 28 && ctx.measureText(label).width > w - 60) { fs--; ctx.font = `${fs}px Fig800`; }
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(label, W / 2, cy + fs * 0.36); ctx.restore();
}
function wordmark(ctx, ink, y = 292, alpha = 1) { // the logo: the four shapes, then the wordmark, centred
  ctx.save(); ctx.globalAlpha *= alpha; ctx.font = '44px Fig900'; const tw = ctx.measureText('GameNightRoom').width, lw = 150, x0 = W / 2 - (lw + 18 + tw) / 2, cy = y - 16;
  ctx.fillStyle = '#F25C8C'; ctx.beginPath(); ctx.arc(x0 + 16, cy, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F6C453'; rr(ctx, x0 + 38, cy - 14, 28, 28, 8); ctx.fill();
  ctx.fillStyle = '#45C9A3'; ctx.beginPath(); ctx.moveTo(x0 + 89, cy - 14); ctx.lineTo(x0 + 104, cy + 13); ctx.lineTo(x0 + 74, cy + 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4F8FEA'; ctx.beginPath(); ctx.moveTo(x0 + 133, cy - 16); ctx.lineTo(x0 + 148, cy); ctx.lineTo(x0 + 133, cy + 16); ctx.lineTo(x0 + 118, cy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.fillText('GameNightRoom', x0 + lw + 18, y); ctx.restore();
}
const grain = createCanvas(W, H);
{ const g = grain.getContext('2d'), img = g.createImageData(W, H); let s = 7; for (let i = 0; i < img.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); }
function guides(ctx) {
  if (!argv.includes('--guides')) return;
  ctx.save(); ctx.fillStyle = 'rgba(255,0,0,0.28)'; ctx.fillRect(0, 0, W, 230); ctx.fillRect(0, 1620, W, H - 1620); ctx.fillRect(0, 230, 70, 1390); ctx.fillRect(1010, 230, 70, 670); ctx.fillRect(872, 900, W - 872, 720); ctx.restore();
}

// ---------------------------------------------------------------- the phone
// Screen 560 wide (the board's 402 px at 1.393×), a status bar, a thin bezel. Right edge 836, clear of the apps' buttons (x > 872).
const SW = 560, PH = Math.round(SW * 660 / 402), SB = 48, BZ = 16, PW = SW + 2 * BZ, PHH = PH + SB + 2 * BZ, PX = (W - PW) / 2, PY = 600;
const SC = SW / 402;
const bx = (x) => PX + BZ + x * SC, by = (y) => PY + BZ + SB + y * SC;
const shots = {};
async function shot(name) { if (!shots[name]) { const img = await loadImage(fs.readFileSync(path.join(SCREENS, name + '.png'))); const c = createCanvas(4, 4), g = c.getContext('2d'); g.drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4); const d = g.getImageData(1, 1, 1, 1).data; shots[name] = { img, top: `rgb(${d[0]},${d[1]},${d[2]})` }; } return shots[name]; }
function statusBar(ctx, color, x, y) {
  ctx.fillStyle = color; ctx.fillRect(x, y, SW, SB + 2);
  ctx.fillStyle = '#F6E9D7'; ctx.font = '25px Fig700'; ctx.textAlign = 'left'; ctx.fillText('9:41', x + 44, y + 34);
  ctx.fillStyle = '#000'; rr(ctx, x + SW / 2 - 72, y + 9, 144, 34, 17); ctx.fill();
  ctx.fillStyle = '#F6E9D7'; for (let i = 0; i < 4; i++) rr(ctx, x + SW - 128 + i * 9, y + 31 - (i + 1) * 4.5, 6, (i + 1) * 4.5, 1.5), ctx.fill();
  ctx.strokeStyle = '#F6E9D7'; ctx.lineWidth = 2; rr(ctx, x + SW - 80, y + 16, 38, 18, 5); ctx.stroke(); rr(ctx, x + SW - 77, y + 19, 28, 12, 3); ctx.fill(); ctx.fillRect(x + SW - 40, y + 21, 3, 8);
}
// the page area at time t: screens [{t, s: name, tr: 'slide'|'back'|'fade'|'cut'}]
function page(ctx, P, t, x, y) {
  const list = P.screens; let i = 0; while (i + 1 < list.length && list[i + 1].t <= t) i++;
  const cur = list[i], prev = list[i - 1], d = cur.tr === 'fade' ? 0.28 : 0.42, k = prev && cur.tr !== 'cut' ? prog(t, cur.t, d, easeInOut) : 1;
  const sc = shots[cur.s], sp = prev ? shots[prev.s] : null;
  statusBar(ctx, sc.top, x, y);
  const py = y + SB;
  ctx.save(); ctx.beginPath(); ctx.rect(x, py, SW, PH); ctx.clip();
  if (k >= 1 || !sp) ctx.drawImage(sc.img, x, py, SW, PH);
  else if (cur.tr === 'fade') { ctx.drawImage(sp.img, x, py, SW, PH); ctx.globalAlpha = k; ctx.drawImage(sc.img, x, py, SW, PH); ctx.globalAlpha = 1; }
  else { const dir = cur.tr === 'back' ? -1 : 1; ctx.drawImage(sp.img, x - dir * k * SW * 0.3, py, SW, PH); ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`; ctx.fillRect(x, py, SW, PH); shadow(ctx, () => ctx.drawImage(sc.img, x + dir * (1 - k) * SW, py, SW, PH), 30, 0.4, 0); }
  // spotlights: dim the page around one board rect, with a gold ring
  for (const h of P.spots || []) {
    const a = Math.min(prog(t, h.t0, 0.25), 1 - prog(t, h.t1, 0.25)); if (a <= 0) continue;
    const [rx, ry, rw, rh] = [bx(h.r[0]) - PX - BZ + x, py + h.r[1] * SC, h.r[2] * SC, h.r[3] * SC], rad = (h.rad || 20) * SC;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(8,12,10,0.55)'; ctx.beginPath(); ctx.rect(x, py, SW, PH); ctx.moveTo(rx + rad, ry); ctx.arcTo(rx, ry, rx, ry + rh, rad); ctx.arcTo(rx, ry + rh, rx + rw, ry + rh, rad); ctx.arcTo(rx + rw, ry + rh, rx + rw, ry, rad); ctx.arcTo(rx + rw, ry, rx, ry, rad); ctx.closePath(); ctx.fill('evenodd');
    ctx.strokeStyle = '#E9C46A'; ctx.lineWidth = 5; rr(ctx, rx - 4, ry - 4, rw + 8, rh + 8, rad + 4); ctx.stroke(); ctx.restore();
  }
  // joins: a gold burst on a seat
  for (const j of P.pops || []) {
    const p = (t - j.t) / 0.6; if (p < 0 || p > 1) continue;
    const cx = x + j.x * SC, cy = py + j.y * SC;
    ctx.save(); ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#E9C46A'; ctx.lineWidth = 6 * (1 - p) + 1; ctx.beginPath(); ctx.arc(cx, cy, 30 + 50 * easeOut(p), 0, Math.PI * 2); ctx.stroke();
    for (let r = 0; r < 8; r++) { const a2 = r * Math.PI / 4, r0 = 44 + 40 * easeOut(p); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a2) * r0, cy + Math.sin(a2) * r0); ctx.lineTo(cx + Math.cos(a2) * (r0 + 14), cy + Math.sin(a2) * (r0 + 14)); ctx.stroke(); }
    ctx.restore();
  }
  // taps: a press, then a ring
  for (const tp of P.taps || []) {
    const p = t - tp.t; if (p < -0.18 || p > 0.6) continue;
    const cx = x + tp.x * SC, cy = py + tp.y * SC;
    ctx.save();
    if (p < 0.12) { const a = clamp((p + 0.18) / 0.18); ctx.globalAlpha = 0.85 * a; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(cx, cy, 40 - 6 * clamp(p / 0.12 + 1), 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }
    else { const q = (p - 0.12) / 0.48; ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 36 + 46 * easeOut(q), 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
}
function phone(ctx, P, t, dy = 0, alpha = 1) {
  if (alpha <= 0) return;
  const x = PX, y = PY + dy;
  ctx.save(); ctx.globalAlpha = alpha;
  shadow(ctx, () => { ctx.fillStyle = '#0B0B0F'; rr(ctx, x, y, PW, PHH, 84); ctx.fill(); }, 50, 0.38, 22);
  ctx.strokeStyle = '#34343C'; ctx.lineWidth = 3; rr(ctx, x + 1.5, y + 1.5, PW - 3, PHH - 3, 83); ctx.stroke();
  ctx.save(); rr(ctx, x + BZ, y + BZ, SW, PH + SB, 68); ctx.clip(); page(ctx, P, t, x + BZ, y + BZ); ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- the clips
// Times are seconds after the hook (the hook is HOOK s long, then a 0.4 s hand-off). Board coordinates are the 402 × 660 board's.
const HOOK = 2.2, XF = 0.4;
const CREAM = '#F6E9D7', NAVY = '#142347', RED = '#C8322B';
const CLIPS = {
  party: {
    bg: CREAM, ink: NAVY, accent: RED,
    hook: { q: 'Game night in 10 seconds', sub: 'No app. No TV. Free.' },
    steps: [
      { t: 0, eyebrow: 'STEP 1 OF 3', title: 'Tap Everyone’s phones', sub: 'on gamenightroom.com' },
      { t: 2.9, eyebrow: 'STEP 2 OF 3', title: 'Friends join with the code', sub: 'They scan the QR or type it in' },
      { t: 6.9, eyebrow: 'STEP 3 OF 3', title: 'Pick a game. Everyone’s in.', sub: '27 free games, on everyone’s phone' },
    ],
    screens: [{ t: 0, s: 'choose' }, { t: 1.95, s: 'invite1', tr: 'slide' }, { t: 4.2, s: 'invite2', tr: 'cut' }, { t: 5.3, s: 'invite3', tr: 'cut' }, { t: 7.9, s: 'pick', tr: 'slide' }],
    taps: [{ t: 1.55, x: 201, y: 211 }, { t: 7.5, x: 201, y: 610 }, { t: 9.35, x: 201, y: 550 }],
    spots: [{ t0: 3.15, t1: 3.95, r: [50, 150, 302, 62], rad: 12 }],
    pops: [{ t: 4.2, x: 150.75, y: 300 }, { t: 5.3, x: 251.25, y: 300 }],
    sfx: [{ t: 1.55, k: 'thunk', n: 0 }, { t: 1.95, k: 'swish' }, { t: 4.2, k: 'pop' }, { t: 5.3, k: 'pop' }, { t: 7.5, k: 'thunk', n: 1 }, { t: 7.9, k: 'swish' }, { t: 9.35, k: 'thunk', n: 2 }],
    end: { t: 10.3, title: 'Game night, sorted.', sub: 'Start a party. Friends join in seconds.', cta: 'Start a party · link in bio' },
    fin: 14.0,
  },
  ways: {
    bg: CREAM, ink: NAVY, accent: RED,
    hook: { q: '3 ways to play GameNightRoom', sub: 'With friends, on one phone, or solo' },
    steps: [
      { t: 0, eyebrow: 'WAY 1', title: 'Everyone’s phones', sub: 'Start a party. Friends join on their own phones.' },
      { t: 3.5, eyebrow: 'WAY 2', title: 'One phone', sub: 'Pass it around once, then play face to face.' },
      { t: 7.0, eyebrow: 'WAY 3', title: 'Just me', sub: 'Solo games, with a new five every day.' },
    ],
    screens: [{ t: 0, s: 'choose' }, { t: 1.55, s: 'invite3', tr: 'slide' }, { t: 3.5, s: 'choose', tr: 'back' }, { t: 5.05, s: 'onephone', tr: 'slide' }, { t: 7.0, s: 'choose', tr: 'back' }, { t: 8.55, s: 'solo', tr: 'slide' }],
    spots: [{ t0: 0.45, t1: 1.45, r: [17, 160, 368, 102] }, { t0: 3.95, t1: 4.95, r: [17, 274, 368, 102] }, { t0: 7.45, t1: 8.45, r: [17, 388, 368, 102] }],
    taps: [{ t: 1.15, x: 201, y: 211 }, { t: 4.65, x: 201, y: 325 }, { t: 8.15, x: 201, y: 439 }],
    sfx: [{ t: 1.15, k: 'thunk', n: 0 }, { t: 1.55, k: 'swish' }, { t: 3.5, k: 'swish' }, { t: 4.65, k: 'thunk', n: 1 }, { t: 5.05, k: 'swish' }, { t: 7.0, k: 'swish' }, { t: 8.15, k: 'thunk', n: 2 }, { t: 8.55, k: 'swish' }],
    end: { t: 10.5, title: 'However you play, it’s free', sub: '27 games · no app to download', cta: 'Play free · link in bio' },
    fin: 14.2,
  },
  mafia: {
    bg: '#0E4D3A', ink: '#F2E3BE', accent: '#D6AE5A', ctaFill: '#D6AE5A', ctaInk: '#1A1408',
    hook: { q: 'How to play Mafia with one phone', sub: 'No cards needed · 6–12 players' },
    steps: [
      { t: 0, eyebrow: 'STEP 1 · THE DEAL', title: 'Pass the phone once', sub: 'Hold to see your card. Eyes only.' },
      { t: 4.6, eyebrow: 'STEP 2 · THE NIGHT', title: 'The Narrator sees every card', sub: 'and reads the night out loud' },
      { t: 7.6, eyebrow: 'STEP 3 · THE DAY', title: 'Phone down. Talk it out.', sub: 'Accuse, argue, vote someone out' },
      { t: 10.2, eyebrow: 'STEP 4 · THE END', title: 'Tap who won', sub: 'Every card flips face up' },
    ],
    screens: [{ t: 0, s: 'MS_05_pass' }, { t: 1.2, s: 'MS_06_civilian', tr: 'fade' }, { t: 2.0, s: 'MS_07_mafia', tr: 'fade' }, { t: 2.8, s: 'MS_08_doc', tr: 'fade' }, { t: 3.6, s: 'MS_09_sheriff', tr: 'fade' },
      { t: 4.6, s: 'MS_11_narrator', tr: 'slide' }, { t: 7.6, s: 'MS_12_phonedown', tr: 'slide' }, { t: 10.2, s: 'MS_13_whowon', tr: 'slide' }, { t: 11.75, s: 'MS_14_ending', tr: 'fade' }],
    taps: [{ t: 0.85, x: 201, y: 620 }, { t: 9.7, x: 201, y: 620 }, { t: 11.35, x: 201, y: 636 }],
    spots: [{ t0: 5.4, t1: 7.3, r: [52, 288, 296, 128], rad: 8 }],
    sfx: [{ t: 0.85, k: 'thunk', n: 0 }, { t: 1.2, k: 'tick' }, { t: 2.0, k: 'tick' }, { t: 2.8, k: 'tick' }, { t: 3.6, k: 'tick' }, { t: 4.6, k: 'swish' }, { t: 7.6, k: 'swish' }, { t: 9.7, k: 'thunk', n: 1 }, { t: 10.2, k: 'swish' }, { t: 11.35, k: 'thunk', n: 2 }, { t: 11.75, k: 'reveal' }],
    cards: ['MS_07_mafia', 'MS_06_civilian', 'MS_08_doc'],
    end: { t: 13.6, title: 'Mafia night, no cards needed', sub: '6–12 players · one phone · free', cta: 'Play Mafia free · link in bio' },
    fin: 17.4,
  },
};
const C = CLIPS[kind]; if (!C) { console.error('kind: party | ways | mafia'); process.exit(1); }
for (const s of C.screens) await shot(s.s);
for (const s of C.cards || []) await shot(s);

// a card cut from its board (the face-up card sits at x 101.5–300, y 97.5–368 on every Mafia card board)
function card(ctx, name, cx, cy, w, rot) {
  const img = shots[name].img, s = img.width / 402, h = w * 270.5 / 198.5;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  shadow(ctx, () => { ctx.fillStyle = '#000'; rr(ctx, -w / 2, -h / 2, w, h, 16); ctx.fill(); }, 30, 0.45, 10);
  rr(ctx, -w / 2, -h / 2, w, h, 16); ctx.clip(); ctx.drawImage(img, 101.5 * s, 97.5 * s, 198.5 * s, 270.5 * s, -w / 2, -h / 2, w, h); ctx.restore();
}
function cardFan(ctx, t, cy, w, t0 = 0) {
  const fan = [[-1, -0.2], [1, 0.2], [0, 0]];
  C.cards.forEach((n, i) => { const [dx, r] = fan[i], p = back(clamp((t - t0 - 0.1 * i) / 0.5)); if (p <= 0) return; card(ctx, n, W / 2 + dx * 190 * p, cy + (1 - p) * 120 + Math.abs(dx) * 30, w, r * p + Math.sin(t * 2 + i) * 0.01); });
}

// ---------------------------------------------------------------- scenes
function hookScreen(ctx, t, k = 0) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -80 * easeInOut(k));
  const z = 1 + 0.03 * clamp(t / HOOK); ctx.translate(540, 600); ctx.scale(z, z); ctx.translate(-540, -600);
  const q = fitText(ctx, C.hook.q, 'Fig800', 136, 72, 860, 3);
  const top = Math.round(590 - (q.lines.length * q.lh) / 2);
  drawLines(ctx, q, 'Fig800', C.ink, top);
  ctx.restore();
  ctx.save(); ctx.translate(0, -80 * easeInOut(k));
  spaced(ctx, C.hook.sub.toUpperCase(), W / 2, 1000, 700, 32, C.accent, 0.16);
  if (C.cards) cardFan(ctx, t + 1, 1290, 250); else crew(ctx, t + 1, 1250, 160, 180);
  ctx.restore();
}
function caption(ctx, t) {
  let i = 0; while (i + 1 < C.steps.length && C.steps[i + 1].t <= t) i++;
  const s = C.steps[i], a = prog(t, s.t, 0.35), out = i + 1 < C.steps.length ? prog(t, C.steps[i + 1].t - 0.2, 0.2) : (C.end && t >= C.end.t - 0.25 ? prog(t, C.end.t - 0.25, 0.25) : 0);
  const alpha = a * (1 - out), dy = (1 - a) * 24 - out * 16;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(0, dy);
  spaced(ctx, s.eyebrow, W / 2, 300, 700, 30, C.accent, 0.24);
  const ti = fitText(ctx, s.title, 'Fig800', 84, 60, 900, 2);
  let y = drawLines(ctx, ti, 'Fig800', C.ink, 326);
  const su = fitText(ctx, s.sub, 'Fig600', 40, 32, 860, 2, 1.22);
  ctx.globalAlpha = alpha * 0.78; drawLines(ctx, su, 'Fig600', C.ink, y + 10);
  ctx.restore();
}
function endCard(ctx, t) {
  const e = C.end, a = prog(t, e.t - 0.05, 0.45);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  wordmark(ctx, C.ink, 292);
  const ti = fitText(ctx, e.title, 'Fig800', 120, 72, 860, 3);
  const top = Math.round(600 - (ti.lines.length * ti.lh) / 2) + (1 - a) * 30;
  drawLines(ctx, ti, 'Fig800', C.ink, top);
  const su = fitText(ctx, e.sub, 'Fig600', 42, 32, 800, 2, 1.22);
  ctx.globalAlpha = a * 0.78; drawLines(ctx, su, 'Fig600', C.ink, 820); ctx.globalAlpha = a;
  if (C.cards) cardFan(ctx, t, 1130, 190, e.t + 0.2); else crew(ctx, t, 1110, 140, 170, e.t + 0.2);
  ctxButton(ctx, t, e);
  jost(ctx, 600, 32); ctx.fillStyle = C.ink; ctx.globalAlpha = a * 0.8; ctx.textAlign = 'center'; ctx.fillText('gamenightroom.com', W / 2, 1520);
  ctx.restore();
}
function ctxButton(ctx, t, e) { ctaButton(ctx, t, e.cta, C.ctaFill || RED, C.ctaInk || '#FFFFFF', 1400, e.t + 1.2); }
function base(ctx, t) { // t: seconds after the hook (negative during the hand-off)
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const endK = C.end ? prog(t, C.end.t - 0.3, 0.55, easeInOut) : 0;
  if (endK < 1) {
    caption(ctx, Math.max(0, t));
    const rise = prog(t, -0.25, 0.6, easeOut);
    phone(ctx, C, Math.max(0, t), (1 - rise) * 1300 + endK * 1300, 1);
  }
  if (C.end) endCard(ctx, t);
}

// ---------------------------------------------------------------- output
const DUR = HOOK + C.fin;
let _f0 = null, _pi = null;
function frame(ctx, t) {
  if (t >= HOOK) return base(ctx, t - HOOK);
  const k = prog(t, HOOK - XF, XF, easeInOut);
  if (k <= 0) return hookScreen(ctx, t, 0);
  base(ctx, t - HOOK);
  if (!_pi) _pi = createCanvas(W, H);
  const g = _pi.getContext('2d'); g.clearRect(0, 0, W, H); hookScreen(g, t, k);
  ctx.save(); ctx.globalAlpha = clamp(1 - 1.5 * k); ctx.drawImage(_pi, 0, 0); ctx.restore();
}
function draw(ctx, t) {
  frame(ctx, t);
  const lf = prog(t, DUR - 0.5, 0.5, (x) => clamp(x)); // the loop dips through the background, then fades up the hook (frame 0)
  if (lf > 0) {
    if (!_f0) { _f0 = createCanvas(W, H); frame(_f0.getContext('2d'), 0); }
    ctx.save(); ctx.globalAlpha = easeInOut(clamp(lf * 2)); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = easeInOut(clamp(lf * 2 - 1)); ctx.drawImage(_f0, 0, 0); ctx.restore();
  }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.05; ctx.drawImage(grain, 0, 0); ctx.restore();
  guides(ctx);
}
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `${kind}-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done');
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) { draw(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    const b = out.replace(/\.mp4$/, ''), evFile = b + '.events.json', wav = b + '.wav', tmp2 = b + '.mux.mp4';
    const ev = [{ t: 0, k: 'open' }, { t: 0.08, k: 'pop' }, { t: HOOK - 0.32, k: 'whoosh' }, ...C.sfx.map((e) => ({ ...e, t: +(e.t + HOOK).toFixed(3) })), ...(C.end ? [{ t: +(C.end.t + HOOK + 0.15).toFixed(3), k: 'ding' }] : [])];
    fs.writeFileSync(evFile, JSON.stringify({ v: 6, duration: DUR, events: ev, quiet: [], T: {} }));
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, ...(process.env.KEEP_EV ? [] : [evFile])]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames, with sound');
  });
}
