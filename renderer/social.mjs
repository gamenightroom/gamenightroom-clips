// GameNightRoom social clips beyond the Daily (Dec 4, 2026).
//   guess: a "Guess it" round from one Closest-wins game, in that game's lid colours.
//   spin:  the platform clip; the shelf of game lids spins and lands on one game.
// node social.mjs <post.json> <out.mp4>            (or <outdir> --stills 0,3,7)
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { LIDS } from './lids.mjs';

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
font('yellowtail/400Regular/Yellowtail_400Regular.ttf', 'Yellowtail');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const [postFile, out] = argv;
const post = JSON.parse(fs.readFileSync(postFile, 'utf8'));
const stillsArg = opt('--stills');
// Easy trivia (Aman, Dec 5): Guess it opens on the question with a 3-second clock and the answer lands at ~4 s. --classic keeps the Dec 4 timing.
const FAST = post.kind === 'guess' && !argv.includes('--classic');
const FAST_CD = post.seconds ?? 3, FAST_INTRO = FAST_CD + 0.3, FAST_XF = 0.3;

const FOH = '#142347', CREAM = '#F6E9D7', GOLD = '#F6C453', GOLD_INK = '#412402', RED = '#C8322B', SKY = '#8FC7E8', FACE = '#1B1446';
const SAFE = { l: 70, r: 1010, rBand: 872, bandTop: 900 };
const CTA = { x: 208, y: 1384, w: 664, h: 116 };

// ---------------------------------------------------------------- helpers
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const prog = (t, s, d, e = easeOut) => e((t - s) / d);
const lerp = (a, b, p) => a + (b - a) * p;
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function jost(ctx, w, size) { ctx.font = `${size}px ${w === 700 ? 'Jost7' : 'Jost'}`; }
function spaced(ctx, text, x, y, w, size, color, em, align = 'center') {
  jost(ctx, w, size); ctx.fillStyle = color; ctx.textAlign = 'left';
  const ch = [...text], widths = ch.map((c) => ctx.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) + size * em * (ch.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + size * em; });
  return total;
}
const measureSp = (ctx, text, w, size, em) => { jost(ctx, w, size); const ch = [...text]; return ch.reduce((a, c) => a + ctx.measureText(c).width, 0) + size * em * (ch.length - 1); };
function wrap(ctx, text, maxW) { const words = text.split(' '), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
function balanced(ctx, text, maxW, n) { let lo = 200, hi = maxW, best = wrap(ctx, text, maxW); if (best.length !== n) return best; while (hi - lo > 4) { const mid = (lo + hi) / 2, l = wrap(ctx, text, mid); if (l.length <= n) { hi = mid; best = l; } else lo = mid; } return best; }
function fitLines(ctx, text, fam, maxSize, minSize, maxW, maxLines) { // the biggest size that fits, with the lines balanced
  for (let s = maxSize; s >= minSize; s -= 2) { ctx.font = `${s}px ${fam}`; const l = wrap(ctx, text, maxW); if (l.length <= maxLines) return { size: s, lines: balanced(ctx, text, maxW, l.length) }; }
  ctx.font = `${minSize}px ${fam}`; return { size: minSize, lines: wrap(ctx, text, maxW).slice(0, maxLines) };
}
function pill(ctx, text, cx, y, fill, ink, size = 28) {
  const w = measureSp(ctx, text, 700, size, 0.14) + 60, h = size * 2.1;
  ctx.fillStyle = fill; rr(ctx, cx - w / 2, y, w, h, h / 2); ctx.fill();
  spaced(ctx, text, cx, y + h / 2 + size * 0.36, 700, size, ink, 0.14);
}
function shadow(ctx, draw, blur = 24, a = 0.35) { ctx.save(); ctx.shadowColor = `rgba(7,14,38,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = 8; draw(); ctx.restore(); }
function sparkle(ctx, x, y, s, ink) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(1.2, -3, 3, -1.2, 10, 0); ctx.bezierCurveTo(3, 1.2, 1.2, 3, 0, 10);
  ctx.bezierCurveTo(-1.2, 3, -3, 1.2, -10, 0); ctx.bezierCurveTo(-3, -1.2, -1.2, -3, 0, -10); ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
}
// the platform's four characters, drawn from the approved art (cover art v2 / logo sheet):
// soft pillowy shapes with gentle shading; navy capsule eyes and open D smiles; yellow winks "<"; teal has closed ^ ^ eyes and no mouth. No arms.
const NAVY_FACE = '#1B1446';
function capsule(ctx, x, y, w, h, rot = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); rr(ctx, -w / 2, -h / 2, w, h, w / 2); ctx.fill(); ctx.restore(); }
function dSmile(ctx, x, top, hw, depth, rot = 0) {
  ctx.save(); ctx.translate(x, top); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.ellipse(0, 0, hw, depth, 0, 0, Math.PI); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = hw * 0.18; ctx.strokeStyle = NAVY_FACE; ctx.stroke(); ctx.fill(); ctx.restore();
}
function character(ctx, kind, cx, cy, h, opts = {}) {
  ctx.save();
  if (opts.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(cx, cy + h / 2 + h * 0.04, h * 0.4, h * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(cx, cy); if (opts.rot) ctx.rotate(opts.rot);
  if (opts.squash) ctx.scale(1 + opts.squash, 1 - opts.squash);
  ctx.fillStyle = NAVY_FACE;
  if (kind === 'pink') {
    const R = h / 2, g = ctx.createRadialGradient(-0.35 * R, -0.4 * R, 0, 0, 0, R * 1.15);
    g.addColorStop(0, '#FA7EAB'); g.addColorStop(0.55, '#F05D92'); g.addColorStop(1, '#E0437C');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = NAVY_FACE;
    capsule(ctx, -0.29 * R, -0.2 * R, 0.13 * R, 0.32 * R, 0.05); capsule(ctx, 0.29 * R, -0.2 * R, 0.13 * R, 0.32 * R, 0.05);
    dSmile(ctx, 0, 0.12 * R, 0.25 * R, 0.33 * R, -0.04);
  } else if (kind === 'yellow') {
    const S = h * 0.92; ctx.rotate(-0.08);
    const g = ctx.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); g.addColorStop(0, '#FFD86C'); g.addColorStop(1, '#F3AC2E');
    ctx.fillStyle = g; rr(ctx, -S / 2, -S / 2, S, S, S * 0.24); ctx.fill();
    ctx.fillStyle = NAVY_FACE; capsule(ctx, -0.17 * S, -0.07 * S, 0.065 * S, 0.17 * S);
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 0.06 * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0.27 * S, -0.18 * S); ctx.lineTo(0.15 * S, -0.1 * S); ctx.lineTo(0.27 * S, -0.03 * S); ctx.stroke();
    dSmile(ctx, 0.03 * S, 0.05 * S, 0.12 * S, 0.16 * S);
  } else if (kind === 'teal') {
    const Wd = h * 1.12, r = h * 0.13, A = [0, -h / 2], B = [Wd / 2, h / 2], C = [-Wd / 2, h / 2];
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#66EBC0'); g.addColorStop(1, '#2BC090');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
    ctx.arcTo(B[0], B[1], C[0], C[1], r); ctx.arcTo(C[0], C[1], A[0], A[1], r); ctx.arcTo(A[0], A[1], B[0], B[1], r); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 0.045 * Wd; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 0.16 * Wd, 0.2 * h, 0.075 * Wd, Math.PI + 0.35, 2 * Math.PI - 0.35); ctx.stroke(); }
  } else {
    const S = h * 0.74; ctx.save(); ctx.rotate(Math.PI / 4 - 0.12);
    const g = ctx.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); g.addColorStop(0, '#78B0F9'); g.addColorStop(1, '#3B77E2');
    ctx.fillStyle = g; rr(ctx, -S / 2, -S / 2, S, S, S * 0.22); ctx.fill(); ctx.restore();
    ctx.rotate(-0.12); ctx.fillStyle = NAVY_FACE;
    capsule(ctx, -0.15 * h, -0.1 * h, 0.055 * h, 0.15 * h); capsule(ctx, 0.15 * h, -0.12 * h, 0.055 * h, 0.15 * h);
    dSmile(ctx, 0.0, 0.06 * h, 0.11 * h, 0.15 * h, -0.06);
  }
  ctx.restore();
}
function crown(ctx, cx, y, s) {
  ctx.save(); ctx.translate(cx, y); ctx.scale(s, s); ctx.fillStyle = GOLD; ctx.strokeStyle = GOLD_INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-22, 10); ctx.lineTo(-24, -12); ctx.lineTo(-11, -1); ctx.lineTo(0, -17); ctx.lineTo(11, -1); ctx.lineTo(24, -12); ctx.lineTo(22, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
// the platform's shared header: back, the wordmark centred, menu
function header(ctx, ink, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = ink; ctx.strokeStyle = ink;
  ctx.font = '44px Fig900'; ctx.textAlign = 'center'; ctx.fillText('GameNightRoom', W / 2, 292);
  ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath(); ctx.moveTo(130, 277); ctx.lineTo(102, 277); ctx.moveTo(116, 263); ctx.lineTo(102, 277); ctx.lineTo(116, 291); ctx.stroke();
  for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.arc(960 + dx, 277, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function cta(ctx, t, label, fill, ink, url, urlColor, pulseAt) {
  const { x, y, w, h } = CTA;
  const pulse = 1 + 0.045 * Math.sin(Math.PI * clamp((t - pulseAt) / 0.5));
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 32); ctx.fill();
  let fs = 44; ctx.font = `${fs}px Fig800`; while (fs > 28 && ctx.measureText(label).width > w - 60) { fs--; ctx.font = `${fs}px Fig800`; }
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + fs * 0.36);
  ctx.restore();
  jost(ctx, 600, 32); ctx.fillStyle = urlColor; ctx.textAlign = 'center'; ctx.fillText(url, x + w / 2, 1566);
}
const grain = createCanvas(W, H);
{ const g = grain.getContext('2d'), img = g.createImageData(W, H); let s = 7; for (let i = 0; i < img.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s % 255); img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); }
function guides(ctx) {
  if (!argv.includes('--guides')) return;
  ctx.save(); ctx.fillStyle = 'rgba(255,0,0,0.28)';
  ctx.fillRect(0, 0, W, 230); ctx.fillRect(0, 1620, W, H - 1620); ctx.fillRect(0, 230, SAFE.l, 1390); ctx.fillRect(SAFE.r, 230, W - SAFE.r, 670);
  ctx.fillRect(SAFE.rBand, 900, W - SAFE.rBand, 720); ctx.restore();
}
const lidImg = {};
for (const k of Object.keys(LIDS)) { const p = path.join(HERE, 'assets/lids', `${k}.png`); if (fs.existsSync(p)) lidImg[k] = await loadImage(fs.readFileSync(p)); }
function lidCard(ctx, key, cx, cy, w, alpha = 1, rot = 0) {
  const img = lidImg[key]; if (!img || alpha <= 0) return;
  const h = w * 110 / 166;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.rotate(rot);
  shadow(ctx, () => { ctx.fillStyle = '#000'; rr(ctx, -w / 2, -h / 2, w, h, w * 0.04); ctx.fill(); }, 30, 0.4);
  ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, w * 0.04); ctx.clip(); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  ctx.restore();
}


// ================================================================ OPENING: THE PROMPT, WITH THE GAME'S CARD BOX BELOW IT
// Aman (Dec 4): open on the question, big, in the top half; under it "Now playing" and the game's card box. Nothing else.
// Both are there from the first frame (the thumbnail, offset 100 ms). Then a 0.4 s hand-off into the game.
const INTRO = 2.2, XF = 0.4, PROMPT_C = 590;
// Fit the prompt as big as it goes, centred near y 860. A line that reaches below y 900 must stay inside x 208–872 (the apps' buttons sit on the right).
function fitPrompt(ctx, text, C = 860, maxH = Infinity) { // 3 lines at most, unless 4 lines make the text at least 10% bigger without leaving a short word alone
  const r3 = fitPromptN(ctx, text, C, 3, maxH), r4 = fitPromptN(ctx, text, C, 4, maxH);
  const r = r4 && !r4.orphan && (!r3 || r4.size >= r3.size * 1.1) ? r4 : r3;
  if (r) return r;
  ctx.font = '72px Fig800'; return { size: 72, lh: 78, top: 700, lines: wrap(ctx, text, 664) };
}
function promptSplits(words, n) { // every way to cut the words into n lines
  const out = [], rec = (start, k, acc) => {
    if (k === 1) { out.push([...acc, words.slice(start).join(' ')]); return; }
    for (let i = start + 1; i <= words.length - k + 1; i++) rec(i, k - 1, [...acc, words.slice(start, i).join(' ')]);
  };
  if (words.length >= n) rec(0, n, []);
  return out;
}
function fitPromptN(ctx, text, C, maxN, maxH = Infinity) { // the biggest size that fits in maxN lines; at that size the most even split wins
  const words = text.split(' '), isOrphan = (l) => !l.includes(' ') && l.replace(/[^A-Za-z0-9]/g, '').length <= 4;
  for (let s = 136; s >= 72; s -= 2) {
    ctx.font = `${s}px Fig800`;
    const lh = Math.round(s * 1.08);
    for (let n = 1; n <= maxN; n++) {
      if (n * lh > maxH) continue;
      const top = Math.round(C - (n * lh) / 2);
      const widths = Array.from({ length: n }, (_, i) => (top + (i + 1) * lh > 900 ? 664 : 860));
      let best = null, bestScore = Infinity;
      for (const lines of promptSplits(words, n)) {
        const ws = lines.map((l) => ctx.measureText(l).width);
        if (ws.some((w, i) => w > widths[i])) continue;
        const score = Math.max(...ws) - Math.min(...ws) + (n > 1 && lines.some(isOrphan) ? 5000 : 0);
        if (score < bestScore) { bestScore = score; best = lines; }
      }
      if (best) return { size: s, lh, top, lines: best, orphan: bestScore >= 5000 };
    }
  }
  return null;
}
function drawPrompt(ctx, text, ink, t, intro, C = 860, maxH = Infinity) {
  const P = fitPrompt(ctx, text, C, maxH), z = 1 + 0.03 * clamp(t / intro); // a slow push-in keeps the still frame alive
  ctx.save(); ctx.translate(540, C); ctx.scale(z, z); ctx.translate(-540, -C);
  ctx.font = `${P.size}px Fig800`; ctx.fillStyle = ink; ctx.textAlign = 'center';
  P.lines.forEach((l, i) => ctx.fillText(l, W / 2, P.top + Math.round(P.size * 0.86) + i * P.lh));
  ctx.restore();
}
function boxLayer(ctx, t, o) { // "Now playing" over the game's card box, under the question
  const pop = prog(t + 0.15, 0, 0.5, back), fl = Math.sin(t * 3) * 3;
  spaced(ctx, o.boxLabel || 'NOW PLAYING', W / 2, 1000, 700, 30, o.ink, 0.3);
  lidCard(ctx, o.lid, 540, 1210 + fl, 500 * (0.92 + 0.08 * pop), 1, 0);
}
function clock(ctx, t, n0, cx, cy, r, ink) { // counts n0 … 1, one beat a second, draining red; then TIME!
  const k = clamp(t / n0), n = Math.max(0, n0 - Math.floor(t));
  shadow(ctx, () => { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); });
  ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  if (k < 1) { ctx.strokeStyle = RED; ctx.lineWidth = r * 0.11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r - r * 0.16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke(); ctx.lineCap = 'butt'; }
  const pp = 1 + 0.18 * (1 - easeOut((t % 1) / 0.25));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(pp, pp); ctx.textAlign = 'center';
  if (n > 0) { jost(ctx, 700, 160); ctx.fillStyle = NAVY_FACE; ctx.fillText(String(n), 0, 56); }
  else { ctx.font = '80px Fig900'; ctx.fillStyle = RED; ctx.fillText('TIME!', 0, 28); }
  ctx.restore();
}
function fastPromptScreen(ctx, t, o, k = 0) { // the question, the game's name and a 3-second clock; nothing else
  ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -60 * easeInOut(k));
  pill(ctx, `GUESS IT · ${FAST_CD} SECONDS`, W / 2, 256, o.ink, o.bg, 30);
  drawPrompt(ctx, o.q, o.ink, t, FAST_INTRO, 640, 560);
  clock(ctx, t, FAST_CD, 540, 1150, 160, o.ink);
  ctx.font = '50px Fig800'; ctx.fillStyle = o.ink; ctx.textAlign = 'center';
  ctx.fillText(t < FAST_CD ? (post.nudge || 'Say your guess out loud') : 'Got a number? Let’s see…', 540, 1420);
  ctx.restore();
}
function promptScreen(ctx, t, o, k = 0) {
  if (FAST) return fastPromptScreen(ctx, t, o, k);
  ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -80 * easeInOut(k));
  drawPrompt(ctx, o.q, o.ink, t, INTRO, PROMPT_C);
  boxLayer(ctx, t, o);
  ctx.restore();
}

// ================================================================ GUESS
// Layout (1080 × 1920; the apps cover y < 230, y > 1620 and x > 872 from y 900):
//   header 292 · eyebrow 372 · question 448–560 · stage 600–990 · players + track 1040–1300 · CTA 1384–1500 · URL 1566
function makeGuess() {
  const lid = LIDS[post.game];
  const BG = post.bg || lid.box, INK = post.ink || lid.ink;
  const T = FAST ? { g: [0, 0.1, 0.2], fall: 0.3, cd0: -9, cd1: -9, roll: 0.45, rev: 0.7, fin: 3.7, loop: 0.35 }
    : { g: [0.55, 1.2, 1.85], fall: 0.4, cd0: 2.9, cd1: 5.9, roll: 5.9, rev: 6.6, fin: 10.2, loop: 0.35 };
  T.card = T.rev + (FAST ? 0.25 : 0.35); T.win = T.rev + (FAST ? 0.8 : 0.9);
  const TRACK = { x0: 238, x1: 842, y: 1240 };
  const STAGE = { cy: 832, w: 600 };
  const vx = (v) => lerp(TRACK.x0, TRACK.x1, clamp((v - post.min) / (post.max - post.min)));
  const fmt = (v) => (post.fmt ? post.fmt.replace('{v}', (post.dp ? v.toFixed(post.dp) : Math.round(v).toLocaleString('en-US'))) : String(v));
  const kinds = ['pink', 'yellow', 'teal'];
  const guesses = post.guesses.map((v, i) => ({ v, kind: kinds[i], land: T.g[i] + T.fall, drop: T.g[i], lift: 0 }));
  guesses.forEach((g, i) => { for (let j = 0; j < i; j++) if (Math.abs(vx(guesses[j].v) - vx(g.v)) < 160 && guesses[j].lift === g.lift) g.lift += 62; });
  const best = guesses.reduce((a, b) => (Math.abs(b.v - post.answer) < Math.abs(a.v - post.answer) ? b : a));
  const events = FAST ? [{ t: 0, k: 'open' }, ...guesses.map((g, i) => ({ t: g.land, k: 'thunk', n: i })), { t: T.roll, k: 'roll', d: T.rev - T.roll }, { t: T.rev, k: 'reveal' },
    { t: T.card, k: 'swish' }, { t: T.win, k: 'crown' }]
    : [{ t: 0, k: 'open' }, ...guesses.map((g, i) => ({ t: g.land, k: 'thunk', n: i })), { t: T.cd0 - 0.25, k: 'whoosh' },
    { t: T.cd0, k: 'beep' }, { t: T.cd0 + 1, k: 'beep' }, { t: T.cd0 + 2, k: 'beep2' }, { t: T.roll, k: 'roll', d: T.rev - T.roll }, { t: T.rev, k: 'reveal' },
    { t: T.card, k: 'swish' }, { t: T.win, k: 'crown' }];
  const CH = 92; // character height
  function top(ctx) {
    header(ctx, INK);
    spaced(ctx, `GUESS IT · ${lid.name.toUpperCase()}`, W / 2, 398, 600, 26, INK, 0.24);
    const { size, lines } = fitLines(ctx, post.q, 'Fig800', 74, 52, 880, 2);
    ctx.font = `${size}px Fig800`; ctx.fillStyle = INK; ctx.textAlign = 'center';
    const lh = Math.round(size * 1.12), first = lines.length === 1 ? 500 : 476;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, first + i * lh));
  }
  function track(ctx, t) {
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(TRACK.x0, TRACK.y); ctx.lineTo(TRACK.x1, TRACK.y); ctx.stroke();
    for (let i = 0; i <= 10; i++) { const x = lerp(TRACK.x0, TRACK.x1, i / 10); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, TRACK.y + 12); ctx.lineTo(x, TRACK.y + (i % 5 ? 22 : 30)); ctx.stroke(); }
    ctx.globalAlpha = 0.85; jost(ctx, 600, 28); ctx.fillStyle = INK;
    ctx.textAlign = 'left'; ctx.fillText(fmt(post.min), TRACK.x0 - 8, TRACK.y + 68); ctx.textAlign = 'right'; ctx.fillText(fmt(post.max), TRACK.x1 + 8, TRACK.y + 68);
    ctx.restore();
    if (t >= T.rev - 0.05) { // the answer lands on the track
      const p = prog(t, T.rev - 0.05, 0.25, back), x = vx(post.answer);
      ctx.save(); ctx.fillStyle = GOLD; ctx.strokeStyle = GOLD_INK; ctx.lineWidth = 4;
      const tp = TRACK.y - 140 * p; rr(ctx, x - 7, tp, 14, TRACK.y + 16 - tp, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    for (const g of guesses) {
      if (t < g.drop) continue;
      const f = clamp((t - g.drop) / T.fall), cy0 = TRACK.y - CH / 2 - 8, cy = lerp(FAST ? cy0 - 150 : -100, cy0, f * f), x = vx(g.v);
      const dim = t >= T.win && g !== best ? 0.6 : 1;
      const sq = t > g.land && t < g.land + 0.25 ? 0.16 * (1 - Math.abs((t - g.land) / 0.125 - 1)) : 0;
      const hop = g === best && t >= T.win ? -Math.abs(Math.sin((t - T.win) * 7)) * 14 * Math.max(0, 1 - (t - T.win) / 1.6) : 0;
      ctx.save(); ctx.globalAlpha = dim * (FAST ? clamp(f * 2.5) : 1); character(ctx, g.kind, x, cy + hop, CH, { squash: sq, shadow: f >= 1 }); ctx.restore();
      if (t > g.land + 0.05) { // the guess chip
        const a = prog(t, g.land + 0.05, 0.2) * dim; ctx.save(); ctx.globalAlpha = a;
        const label = fmt(g.v); jost(ctx, 700, 32); const w = ctx.measureText(label).width + 36, cyc = cy0 - CH / 2 - 42 - g.lift;
        const win = g === best && t >= T.win;
        ctx.fillStyle = win ? GOLD : INK; rr(ctx, x - w / 2, cyc - 26, w, 52, 26); ctx.fill();
        ctx.fillStyle = win ? GOLD_INK : BG; ctx.textAlign = 'center'; ctx.fillText(label, x, cyc + 11); ctx.restore();
      }
    }
    if (t >= T.win) { const p = prog(t, T.win, 0.35, back), x = vx(best.v); crown(ctx, x, TRACK.y - 8 - CH - 42 - best.lift - 62 - 50 * (1 - p), 1.3 * p); }
  }
  function countdown(ctx, t) {
    if (t < T.cd0 - 0.2 || t > T.cd1 + 0.35) return;
    const a = prog(t, T.cd0 - 0.2, 0.25) * (1 - prog(t, T.cd1, 0.3)); if (a <= 0) return;
    const cx = 540, cy = STAGE.cy + 10, r = 126;
    ctx.save(); ctx.globalAlpha = a;
    pill(ctx, 'PAUSE · WHAT’S YOUR GUESS?', cx, cy - r - 96, GOLD, GOLD_INK, 28);
    const k = clamp((t - T.cd0) / (T.cd1 - T.cd0)), n = Math.max(1, 3 - Math.floor(t - T.cd0));
    shadow(ctx, () => { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); });
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r - 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke(); ctx.lineCap = 'butt';
    const beat = (t - T.cd0) % 1, pp = t < T.cd0 ? 1 : 1 + 0.18 * (1 - easeOut(beat / 0.25));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pp, pp); jost(ctx, 700, 150); ctx.fillStyle = NAVY_FACE; ctx.textAlign = 'center'; ctx.fillText(String(n), 0, 53); ctx.restore();
    ctx.font = '44px Fig800'; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText('Comment your guess', cx, cy + r + 66);
    ctx.restore();
  }
  function answerCard(ctx, t) {
    if (t < T.card) return;
    const s = easeOut((t - T.card) / 0.35), cx = 540, cy = lerp(STAGE.cy + 160, STAGE.cy, s);
    ctx.save(); ctx.globalAlpha = s;
    const w = 664, h = 320; // x 208–872, clear of the apps' buttons
    shadow(ctx, () => { ctx.fillStyle = '#FFFFFF'; rr(ctx, cx - w / 2, cy - h / 2, w, h, 32); ctx.fill(); }, 30, 0.3);
    ctx.save(); rr(ctx, cx - w / 2, cy - h / 2, w, h, 32); ctx.clip(); ctx.fillStyle = GOLD; ctx.fillRect(cx - w / 2, cy - h / 2, w, 66); ctx.restore();
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 4; rr(ctx, cx - w / 2, cy - h / 2, w, h, 32); ctx.stroke();
    spaced(ctx, 'THE ANSWER', cx, cy - h / 2 + 44, 700, 26, GOLD_INK, 0.22);
    const cu = easeOut((t - T.card) / 0.6), v = post.countFrom != null ? lerp(post.countFrom, post.answer, cu) : post.answer * cu;
    const shown = fmt(t - T.card > 0.6 ? post.answer : v); let as = 140; jost(ctx, 700, as); // long answers ("1 in 15,300") shrink to fit the card
    { const fw = (() => { jost(ctx, 700, 140); return ctx.measureText(fmt(post.answer)).width; })(); as = Math.max(72, Math.min(140, Math.floor(140 * (w - 70) / fw))); }
    jost(ctx, 700, as); ctx.fillStyle = NAVY_FACE; ctx.textAlign = 'center'; ctx.fillText(shown, cx, cy + 62 - (140 - as) * 0.18);
    ctx.font = '29px Fig700'; ctx.fillStyle = NAVY_FACE;
    const fl = wrap(ctx, post.fact, w - 70); balanced(ctx, post.fact, w - 70, fl.length).slice(0, 2).forEach((l, i) => ctx.fillText(l, cx, cy + 108 + i * 35));
    ctx.restore();
  }
  function base(ctx, t) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    top(ctx);
    lidCard(ctx, post.game, 540, STAGE.cy, STAGE.w, FAST ? 1 - prog(t, T.card - 0.2, 0.25) : 1 - prog(t, T.cd0 - 0.25, 0.3), 0);
    countdown(ctx, t);
    answerCard(ctx, t);
    track(ctx, t);
    cta(ctx, t, post.cta || `Play ${lid.name} free · link in bio`, INK, BG, 'gamenightroom.com', INK, T.win + 0.6);
  }
  const intro = { lid: post.game, bg: BG, ink: INK, q: post.q, eyebrow: `GUESS IT · ${lid.name.toUpperCase()}`, sub: post.introSub || 'Guess before the reveal', crew: kinds,
    cta: (ctx) => cta(ctx, 0, post.cta || `Play ${lid.name} free · link in bio`, INK, BG, 'gamenightroom.com', INK, 99) };
  return { T, events, base, quiet: FAST ? [[-FAST_INTRO, T.rev]] : [[T.cd0, T.rev]], intro };
}

// ================================================================ SPIN
// Layout: header 292 · hook 420/500 · sub 588 · reel 640–960 · characters 1030–1110 · line 1180/1232 · tag 1300 · CTA 1384–1500 · URL 1566
function makeSpin() {
  const keys = post.reel || Object.keys(LIDS);
  const target = post.game;
  const T = { spin0: 0.5, land: 4.4, info: 5.0, fin: 9.6, loop: 0.35 };
  const CW = 470, GAP = 44, STEP = CW + GAP, LOOPS = 3, CY = 818, GROW = 0.1;
  const ti = keys.indexOf(target);
  const finalPos = (LOOPS * keys.length + ti) * STEP;
  const posAt = (t) => { if (t < T.spin0) return 0; const k = clamp((t - T.spin0) / (T.land - T.spin0)); return finalPos * (1 - Math.pow(1 - k, 3.2)); };
  const events = [{ t: 0, k: 'open' }];
  { let last = -1; for (let t = T.spin0; t < T.land; t += 1 / FPS) { const idx = Math.floor((posAt(t) + STEP / 2) / STEP); if (idx !== last) { events.push({ t: +t.toFixed(3), k: 'tick' }); last = idx; } } }
  events.push({ t: T.land, k: 'ding' }, { t: T.info, k: 'swish' }, { t: T.info + 0.6, k: 'pop' });
  const crew = ['pink', 'yellow', 'teal', 'blue'];
  function base(ctx, t) {
    ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
    header(ctx, CREAM);
    const hookLines = post.hookLines || ['Can’t pick a game', 'for tonight?'];
    ctx.font = '74px Fig800'; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
    hookLines.forEach((l, i) => ctx.fillText(l, W / 2, 414 + i * 82));
    const landed = prog(t, T.land, 0.35, back);
    ctx.font = '58px Yellowtail'; ctx.fillStyle = GOLD; ctx.textAlign = 'center';
    ctx.fillText(t < T.land ? (post.sub || 'Let the shelf pick…') : 'Tonight you’re playing', W / 2, 580);
    // the reel
    const pos = posAt(t);
    for (let j = -3; j <= 3; j++) {
      const idx = Math.floor(pos / STEP) + j, x = 540 + idx * STEP - pos;
      if (x < -CW || x > W + CW) continue;
      const key = keys[((idx % keys.length) + keys.length) % keys.length];
      const d = Math.abs(x - 540) / STEP, isT = t >= T.land && Math.abs(x - 540) < 2;
      const sc = (1 - 0.16 * Math.min(1, d)) * (isT ? 1 + GROW * landed : 1);
      const al = t >= T.land && !isT ? 1 - 0.8 * prog(t, T.land, 0.3) : 1;
      lidCard(ctx, key, x, CY, CW * sc, al, 0);
    }
    ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 8;
    const fw = CW * (t >= T.land ? 1 + GROW * landed : 1) + 32, fh = fw * 110 / 166 + 4;
    rr(ctx, 540 - fw / 2, CY - fh / 2, fw, fh, 24); ctx.stroke(); ctx.restore();
    if (t >= T.land) {
      [[-310, -120, 1.6], [312, -140, 1.3], [-300, 130, 1.1], [0, -196, 1.0]].forEach(([dx, dy, s], i) => {
        const p = prog(t, T.land + 0.05 + i * 0.06, 0.35, back); if (p <= 0) return;
        sparkle(ctx, 540 + dx, CY + dy, s * p * (0.8 + 0.2 * Math.sin((t - T.land) * 6 + i)) * 2, GOLD_INK);
      });
    }
    // the crew watches the shelf, and hops when it lands
    crew.forEach((k, i) => {
      const x = 540 + (i - 1.5) * 118, h = 78;
      const hop = t >= T.land ? -Math.abs(Math.sin((t - T.land) * 6 + i * 0.7)) * 22 * Math.max(0, 1 - (t - T.land) / 1.8) : -Math.abs(Math.sin(t * 3 + i)) * 3;
      character(ctx, k, x, 1082 + hop, h);
    });
    // what the game is
    if (t >= T.info) {
      const a = prog(t, T.info, 0.3), dy = (1 - a) * 30;
      ctx.save(); ctx.globalAlpha = a;
      const { size: s2, lines: l2 } = fitLines(ctx, post.line, 'Fig700', 42, 32, 660, 2); // below y 900 text stays inside x 208–872
      ctx.font = `${s2}px Fig700`; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
      const base0 = l2.length === 1 ? 1206 : 1182;
      l2.forEach((l, i) => ctx.fillText(l, 540, base0 + dy + i * Math.round(s2 * 1.2)));
      ctx.restore();
      const p2 = prog(t, T.info + 0.35, 0.3); ctx.save(); ctx.globalAlpha = p2;
      ctx.font = '30px Fig700'; ctx.fillStyle = SKY; ctx.textAlign = 'center';
      ctx.fillText(post.tagline || 'Free · everyone plays on their own phone', 540, 1302);
      ctx.restore();
    }
    cta(ctx, t, post.cta || 'Play tonight · link in bio', RED, '#FFFFFF', 'gamenightroom.com', SKY, T.info + 1.2);
  }
  return { T, events, base, quiet: [] };
}

// ================================================================ output
const M = post.kind === 'guess' ? makeGuess() : makeSpin();
const ID = M.intro ? (FAST ? FAST_INTRO : INTRO) : 0, DUR = M.T.fin + ID; const XFX = FAST ? FAST_XF : XF; // the game runs ID seconds late, after the prompt screen
let _f0 = null, _pi = null;
function frame(ctx, t) {
  if (t >= ID) return M.base(ctx, t - ID);
  const k = prog(t, ID - XFX, XFX, easeInOut);
  if (k <= 0) return promptScreen(ctx, t, M.intro, 0);
  M.base(ctx, 0);
  if (!_pi) _pi = createCanvas(W, H);
  const g = _pi.getContext('2d'); g.clearRect(0, 0, W, H); promptScreen(g, t, M.intro, k);
  ctx.save(); ctx.globalAlpha = clamp(1 - 1.5 * k); ctx.drawImage(_pi, 0, 0); ctx.restore();
}
function draw(ctx, t) {
  frame(ctx, t);
  const lf = prog(t, DUR - M.T.loop, M.T.loop, easeInOut);
  if (lf > 0) { if (!_f0) { _f0 = createCanvas(W, H); frame(_f0.getContext('2d'), 0); } ctx.save(); ctx.globalAlpha = lf; ctx.drawImage(_f0, 0, 0); ctx.restore(); }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.05; ctx.drawImage(grain, 0, 0); ctx.restore();
  guides(ctx);
}
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `${post.kind}-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done');
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) { draw(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    const base = out.replace(/\.mp4$/, ''), evFile = base + '.events.json', wav = base + '.wav', tmp2 = base + '.mux.mp4';
    fs.writeFileSync(evFile, JSON.stringify({ v: 6, duration: DUR, events: [...M.events.map((e) => (e.k === 'open' ? e : { ...e, t: +(e.t + ID).toFixed(3) })), ...(FAST ? [...Array.from({ length: FAST_CD }, (_, i) => ({ t: i, k: i === FAST_CD - 1 ? 'beep2' : 'beep' })), { t: FAST_CD, k: 'ding' }, { t: ID - 0.25, k: 'whoosh' }] : ID ? [{ t: 0.08, k: 'pop' }, { t: ID - 0.32, k: 'whoosh' }] : [])], quiet: M.quiet.map(([a, b]) => [a + ID, b + ID]), T: {} }));
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, ...(process.env.KEEP_EV ? [] : [evFile])]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames, with sound');
  });
}
