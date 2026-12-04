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
function fitLines(ctx, text, fam, maxSize, minSize, maxW, maxLines) {
  for (let s = maxSize; s >= minSize; s -= 2) { ctx.font = `${s}px ${fam}`; const l = wrap(ctx, text, maxW); if (l.length <= maxLines) return { size: s, lines: l }; }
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
// the four player characters (the logo's shapes with faces)
const AV = { pink: '#F25C8C', yellow: '#F6C453', teal: '#45C9A3', blue: '#4F8FEA' };
function avatar(ctx, kind, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.fillStyle = AV[kind];
  ctx.beginPath();
  if (kind === 'pink') ctx.arc(0, 0, 30, 0, Math.PI * 2);
  else if (kind === 'yellow') { rr(ctx, -28, -28, 56, 56, 9); }
  else if (kind === 'teal') { ctx.moveTo(0, -32); ctx.lineTo(32, 26); ctx.lineTo(-32, 26); ctx.closePath(); }
  else { ctx.moveTo(0, -34); ctx.lineTo(32, 0); ctx.lineTo(0, 34); ctx.lineTo(-32, 0); ctx.closePath(); }
  ctx.fill();
  const ey = kind === 'teal' ? 2 : -5;
  ctx.fillStyle = FACE; rr(ctx, -10, ey - 6, 5, 11, 2.5); ctx.fill(); rr(ctx, 5, ey - 6, 5, 11, 2.5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-11, ey + 10); ctx.lineTo(11, ey + 10); ctx.quadraticCurveTo(11, ey + 22, 0, ey + 22); ctx.quadraticCurveTo(-11, ey + 22, -11, ey + 10); ctx.fill();
  ctx.restore();
}
function crown(ctx, cx, y, s) {
  ctx.save(); ctx.translate(cx, y); ctx.scale(s, s); ctx.fillStyle = GOLD; ctx.strokeStyle = GOLD_INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-22, 10); ctx.lineTo(-24, -12); ctx.lineTo(-11, -1); ctx.lineTo(0, -17); ctx.lineTo(11, -1); ctx.lineTo(24, -12); ctx.lineTo(22, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function lockup(ctx, cx, y) { // the four shapes + GAMENIGHTROOM
  const s = 0.55;
  ['pink', 'yellow', 'teal', 'blue'].forEach((k, i) => avatar(ctx, k, cx - 300 + i * 44, y - 10, s));
  spaced(ctx, 'GAMENIGHTROOM', cx - 300 + 4 * 44 - 10, y, 700, 34, CREAM, 0.16, 'left');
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

// ================================================================ GUESS
function makeGuess() {
  const lid = LIDS[post.game];
  const BG = post.bg || lid.box, INK = post.ink || lid.ink;
  const T = { g: [0.55, 1.2, 1.85], fall: 0.4, cd0: 2.9, cd1: 5.9, roll: 5.9, rev: 6.6, fin: 10.2, loop: 0.35 };
  T.card = T.rev + 0.35; T.win = T.rev + 0.9;
  const TRACK = { x0: 238, x1: 842, y: 1236 };
  const vx = (v) => lerp(TRACK.x0, TRACK.x1, clamp((v - post.min) / (post.max - post.min)));
  const fmt = (v) => (post.fmt ? post.fmt.replace('{v}', (post.dp ? v.toFixed(post.dp) : Math.round(v).toLocaleString('en-US'))) : String(v));
  const kinds = ['pink', 'yellow', 'teal'];
  const guesses = post.guesses.map((v, i) => ({ v, kind: kinds[i], land: T.g[i] + T.fall, drop: T.g[i], lift: 0 }));
  guesses.forEach((g, i) => { for (let j = 0; j < i; j++) if (Math.abs(vx(guesses[j].v) - vx(g.v)) < 165 && guesses[j].lift === g.lift) g.lift += 64; }); // chips that would touch stack up
  const best = guesses.reduce((a, b) => (Math.abs(b.v - post.answer) < Math.abs(a.v - post.answer) ? b : a));
  const events = [{ t: 0, k: 'open' }, ...guesses.map((g, i) => ({ t: g.land, k: 'thunk', n: i })), { t: T.cd0 - 0.25, k: 'whoosh' },
    { t: T.cd0, k: 'beep' }, { t: T.cd0 + 1, k: 'beep' }, { t: T.cd0 + 2, k: 'beep2' }, { t: T.roll, k: 'roll', d: T.rev - T.roll }, { t: T.rev, k: 'reveal' },
    { t: T.card, k: 'swish' }, { t: T.win, k: 'crown' }];
  function header(ctx, t) {
    spaced(ctx, `GUESS IT · ${lid.name.toUpperCase()}`, W / 2, 282, 600, 26, INK, 0.22);
    const { size, lines } = fitLines(ctx, post.q, 'Fig800', 84, 54, 930, 2);
    ctx.font = `${size}px Fig800`; ctx.fillStyle = INK; ctx.textAlign = 'center';
    const lh = size * 1.08, top = lines.length === 1 ? 400 : 362;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * lh));
  }
  function track(ctx, t) {
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(TRACK.x0, TRACK.y); ctx.lineTo(TRACK.x1, TRACK.y); ctx.stroke();
    for (let i = 0; i <= 10; i++) { const x = lerp(TRACK.x0, TRACK.x1, i / 10); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, TRACK.y + 10); ctx.lineTo(x, TRACK.y + (i % 5 ? 22 : 32)); ctx.stroke(); }
    ctx.globalAlpha = 0.85; jost(ctx, 600, 30); ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.textAlign = 'left'; ctx.fillText(fmt(post.min), TRACK.x0 - 10, TRACK.y + 72); ctx.textAlign = 'right'; ctx.fillText(fmt(post.max), TRACK.x1 + 10, TRACK.y + 72);
    ctx.restore();
    // the answer lands on the track
    if (t >= T.rev - 0.05) {
      const p = prog(t, T.rev - 0.05, 0.25, back), x = vx(post.answer);
      ctx.save(); ctx.fillStyle = GOLD; ctx.strokeStyle = GOLD_INK; ctx.lineWidth = 4;
      const top = TRACK.y - 150 * p;
      rr(ctx, x - 7, top, 14, TRACK.y + 18 - top, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // the guesses
    for (const g of guesses) {
      if (t < g.drop) continue;
      const f = clamp((t - g.drop) / T.fall), y0 = TRACK.y - 52, y = lerp(-80, y0, f * f), x = vx(g.v);
      const dim = t >= T.win && g !== best ? 0.45 : 1;
      ctx.save(); ctx.globalAlpha = dim;
      const sq = t > g.land && t < g.land + 0.25 ? 1 - Math.abs((t - g.land) / 0.125 - 1) : 0;
      ctx.translate(x, y); ctx.scale(1 + 0.18 * sq, 1 - 0.18 * sq); avatar(ctx, g.kind, 0, 0, 1.15); ctx.restore();
      if (t > g.land + 0.05) { // the guess chip
        const a = prog(t, g.land + 0.05, 0.2) * dim; ctx.save(); ctx.globalAlpha = a;
        const label = fmt(g.v); jost(ctx, 700, 34); const w = ctx.measureText(label).width + 36;
        ctx.fillStyle = INK; rr(ctx, x - w / 2, y0 - 118 - g.lift, w, 54, 27); ctx.fill();
        ctx.fillStyle = BG; ctx.textAlign = 'center'; ctx.fillText(label, x, y0 - 79 - g.lift); ctx.restore();
      }
    }
    if (t >= T.win) {
      const p = prog(t, T.win, 0.35, back), x = vx(best.v);
      crown(ctx, x, TRACK.y - 52 - 152 - best.lift - 70 * (1 - p), 1.4 * p);
    }
  }
  function countdown(ctx, t) {
    if (t < T.cd0 - 0.2 || t > T.cd1 + 0.35) return;
    const a = prog(t, T.cd0 - 0.2, 0.25) * (1 - prog(t, T.cd1, 0.3)); if (a <= 0) return;
    const cx = 540, cy = 760, r = 150;
    ctx.save(); ctx.globalAlpha = a;
    pill(ctx, 'PAUSE · WHAT’S YOUR GUESS?', cx, cy - r - 112, GOLD, GOLD_INK, 30);
    const k = clamp((t - T.cd0) / (T.cd1 - T.cd0)), n = Math.max(1, 3 - Math.floor(t - T.cd0));
    shadow(ctx, () => { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); });
    ctx.strokeStyle = FACE; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r - 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke(); ctx.lineCap = 'butt';
    const beat = (t - T.cd0) % 1, pp = t < T.cd0 ? 1 : 1 + 0.18 * (1 - easeOut(beat / 0.25));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pp, pp); jost(ctx, 700, 170); ctx.fillStyle = FACE; ctx.textAlign = 'center'; ctx.fillText(String(n), 0, 60); ctx.restore();
    shadow(ctx, () => { ctx.font = '50px Fig800'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText('Comment your guess', cx, cy + r + 80); }, 18, 0.5);
    ctx.restore();
  }
  function answerCard(ctx, t) {
    if (t < T.card) return;
    const s = easeOut((t - T.card) / 0.35), cx = 540, cy = lerp(1060, 750, s);
    ctx.save(); ctx.globalAlpha = s;
    const w = 760, h = 330;
    shadow(ctx, () => { ctx.fillStyle = '#FFFFFF'; rr(ctx, cx - w / 2, cy - h / 2, w, h, 34); ctx.fill(); }, 30, 0.35);
    ctx.save(); rr(ctx, cx - w / 2, cy - h / 2, w, h, 34); ctx.clip(); ctx.fillStyle = GOLD; ctx.fillRect(cx - w / 2, cy - h / 2, w, 70); ctx.restore();
    ctx.strokeStyle = FACE; ctx.lineWidth = 4; rr(ctx, cx - w / 2, cy - h / 2, w, h, 34); ctx.stroke();
    spaced(ctx, 'THE ANSWER', cx, cy - h / 2 + 47, 700, 28, GOLD_INK, 0.2);
    // the number counts up
    const cu = easeOut((t - T.card) / 0.6), v = post.countFrom != null ? lerp(post.countFrom, post.answer, cu) : post.answer * cu;
    jost(ctx, 700, 150); ctx.fillStyle = FACE; ctx.textAlign = 'center'; ctx.fillText(fmt(t - T.card > 0.6 ? post.answer : v), cx, cy + 58);
    ctx.font = '32px Fig700'; ctx.fillStyle = FACE;
    const lines = wrap(ctx, post.fact, w - 80).slice(0, 2);
    lines.forEach((l, i) => ctx.fillText(l, cx, cy + 112 + i * 36));
    ctx.restore();
  }
  function base(ctx, t) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    header(ctx, t);
    // the game's lid, until the countdown takes over
    const la = 1 - prog(t, T.cd0 - 0.25, 0.3);
    lidCard(ctx, post.game, 540, 770, 640, la, 0);
    countdown(ctx, t);
    answerCard(ctx, t);
    track(ctx, t);
    if (t >= T.win) { const a = prog(t, T.win + 0.15, 0.25); ctx.save(); ctx.globalAlpha = a; pill(ctx, "CLOSEST WINS", vx(best.v), TRACK.y + 82, GOLD, GOLD_INK, 22); ctx.restore(); }
    cta(ctx, t, post.cta || `Play ${lid.name} free · link in bio`, INK, BG, 'gamenightroom.com', INK, T.win + 0.6);
  }
  return { T, events, base, quiet: [[T.cd0, T.rev]] };
}

// ================================================================ SPIN
function makeSpin() {
  const keys = post.reel || Object.keys(LIDS);
  const target = post.game;
  const T = { spin0: 0.5, land: 4.4, info: 5.0, fin: 9.6, loop: 0.35 };
  const CW = 520, GAP = 46, STEP = CW + GAP, LOOPS = 3;
  const ti = keys.indexOf(target);
  const finalPos = (LOOPS * keys.length + ti) * STEP;
  const posAt = (t) => { // the reel position (px): accelerates, then eases to a stop on the target
    if (t < T.spin0) return 0;
    const k = clamp((t - T.spin0) / (T.land - T.spin0));
    const e = 1 - Math.pow(1 - k, 3.2);
    return finalPos * e;
  };
  const events = [{ t: 0, k: 'open' }];
  { let last = -1; for (let t = T.spin0; t < T.land; t += 1 / FPS) { const idx = Math.floor((posAt(t) + STEP / 2) / STEP); if (idx !== last) { events.push({ t: +t.toFixed(3), k: 'tick' }); last = idx; } } }
  events.push({ t: T.land, k: 'ding' }, { t: T.info, k: 'swish' }, { t: T.info + 0.6, k: 'pop' });
  function base(ctx, t) {
    ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
    lockup(ctx, 540, 296);
    const hook = post.hook || 'Can’t pick a game for tonight?';
    const { size, lines } = fitLines(ctx, hook, 'Fig800', 86, 56, 930, 2);
    ctx.font = `${size}px Fig800`; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 400 + i * size * 1.08));
    ctx.font = '64px Yellowtail'; ctx.fillStyle = GOLD; ctx.fillText(t < T.land ? (post.sub || 'Let the shelf pick…') : 'Tonight you’re playing', W / 2, 400 + (lines.length - 1) * size * 1.08 + 100);
    // the reel
    const pos = posAt(t), cy = 840;
    const landed = prog(t, T.land, 0.35, back);
    for (let j = -3; j <= 3; j++) {
      const idx = Math.floor(pos / STEP) + j, x = 540 + idx * STEP - pos;
      if (x < -CW || x > W + CW) continue;
      const key = keys[((idx % keys.length) + keys.length) % keys.length];
      const d = Math.abs(x - 540) / STEP;
      const isT = t >= T.land && Math.abs(x - 540) < 2;
      const sc = (1 - 0.18 * Math.min(1, d)) * (isT ? 1 + 0.22 * landed : 1);
      const al = t >= T.land && !isT ? 1 - 0.75 * prog(t, T.land, 0.3) : 1;
      lidCard(ctx, key, x, cy, CW * sc, al, 0);
    }
    // the selector frame
    ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 8; ctx.globalAlpha = 0.95;
    const fw = CW * (t >= T.land ? 1 + 0.22 * landed : 1) + 34, fh = fw * 110 / 166 + 6;
    rr(ctx, 540 - fw / 2, cy - fh / 2, fw, fh, 26); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(540 - 22, cy - fh / 2 - 34); ctx.lineTo(540 + 22, cy - fh / 2 - 34); ctx.lineTo(540, cy - fh / 2 - 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (t >= T.land) { // sparkles round the winner
      [[-330, -150, 1.8], [330, -170, 1.4], [350, 140, 1.6], [-340, 160, 1.2], [0, -250, 1.1]].forEach(([dx, dy, s], i) => {
        const p = prog(t, T.land + 0.05 + i * 0.06, 0.35, back); if (p <= 0) return;
        const x = 540 + dx, y = cy + dy; if (x > SAFE.rBand - 20 && y > SAFE.bandTop) return;
        sparkle(ctx, x, y, s * p * (0.75 + 0.25 * Math.sin((t - T.land) * 6 + i)) * 2, GOLD_INK);
      });
    }
    // what the game is
    if (t >= T.info) {
      const a = prog(t, T.info, 0.3), dy = (1 - a) * 40;
      ctx.save(); ctx.globalAlpha = a;
      const { size: s2, lines: l2 } = fitLines(ctx, post.line, 'Fig700', 46, 34, 740, 2);
      ctx.font = `${s2}px Fig700`; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
      l2.forEach((l, i) => ctx.fillText(l, 540, 1150 + dy + i * s2 * 1.18));
      const tags = post.tags || ['Everyone plays on their own phone', 'Free · no app download'];
      tags.forEach((tg, i) => { const p = prog(t, T.info + 0.35 + i * 0.15, 0.25, back); if (p <= 0) return; ctx.save(); ctx.globalAlpha = a * Math.min(1, p); pill(ctx, tg.toUpperCase(), 540, 1150 + l2.length * s2 * 1.18 + 6 + i * 70 + dy, '#2A3E6E', SKY, 25); ctx.restore(); });
      ctx.restore();
    }
    cta(ctx, t, post.cta || 'Play tonight · link in bio', RED, '#FFFFFF', 'gamenightroom.com', SKY, T.info + 1.2);
  }
  return { T, events, base, quiet: [] };
}

// ================================================================ output
const M = post.kind === 'guess' ? makeGuess() : makeSpin();
let _f0 = null;
function draw(ctx, t) {
  M.base(ctx, t);
  const lf = prog(t, M.T.fin - M.T.loop, M.T.loop, easeInOut);
  if (lf > 0) { if (!_f0) { _f0 = createCanvas(W, H); M.base(_f0.getContext('2d'), 0); } ctx.save(); ctx.globalAlpha = lf; ctx.drawImage(_f0, 0, 0); ctx.restore(); }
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
  const frames = Math.round(M.T.fin * FPS);
  for (let i = 0; i < frames; i++) { draw(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    const base = out.replace(/\.mp4$/, ''), evFile = base + '.events.json', wav = base + '.wav', tmp2 = base + '.mux.mp4';
    fs.writeFileSync(evFile, JSON.stringify({ v: 6, duration: M.T.fin, events: M.events, quiet: M.quiet, T: {} }));
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames, with sound');
  });
}
