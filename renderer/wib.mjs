// "Which is bigger?" map quiz (TikTok recovery week, Dec 7, 2026). Six rounds of real country/state outlines:
// a 3-second countdown with both shapes fit to their own card (not to scale), then both slide to TRUE scale on top of
// each other (azimuthal equal-area projection, one scale for both) and the bigger one is named. Viewers keep score.
//   node wib.mjs <out.mp4>               picture + music/sfx
//   node wib.mjs <outdir> --stills 1,3.5
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { geoAzimuthalEqualArea, geoCentroid, geoPath } from 'd3-geo';

const W = 1080, H = 1920, FPS = 30;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/PlayfairDisplay-900-lnum.ttf'), 'PF900');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const OCEAN = '#0F2A3A', DEEP = '#0A1E2A', GOLD = '#F6C453', CREAM = '#F6EAD8', INK = '#10202B';
const COL = ['#F2735A', '#2BB3A3']; // left shape coral, right shape teal
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;

// rounds: [left, right, answer index, level, result line, fact]. Percentages from official total areas:
// Australia 7,688,287 / Greenland 2,166,086 km²; New Zealand 268,021 / UK 243,610; Texas 695,662 / metropolitan France 551,695;
// Spain 505,990 / California 423,970; Japan 377,975 / Germany 357,592; Italy 301,340 / Arizona 295,234.
const SET = opt('--set') || '1';
const SETS = {
  1: [
    ['Greenland', 'Australia', 1, 'EASY', '3.5× bigger', 'Greenland only looks huge on flat maps'],
    ['New Zealand', 'United Kingdom', 0, 'MEDIUM', '10% bigger', null],
    ['France', 'Texas', 1, 'MEDIUM', '26% bigger', null],
    ['Spain', 'California', 0, 'HARD', '19% bigger', null],
    ['Germany', 'Japan', 1, 'HARD', '6% bigger', null],
    ['Italy', 'Arizona', 0, 'IMPOSSIBLE', 'just 2% bigger', 'Basically a tie'],
  ],
  // set 2 (official totals; the order also holds on land area alone): India 3,287,263 / Alaska 1,717,856; Oregon 254,806 / UK 243,610;
  // Chile 756,102 / Texas 695,662; Sweden 450,295 / California 423,970; Montana 380,831 / Germany 357,592; Colorado 269,837 / New Zealand 268,021
  2: [
    ['India', 'Alaska', 0, 'EASY', 'almost 2× bigger', null],
    ['United Kingdom', 'Oregon', 1, 'MEDIUM', '5% bigger', null],
    ['Chile', 'Texas', 0, 'MEDIUM', '9% bigger', 'Skinny, but very, very long'],
    ['California', 'Sweden', 1, 'HARD', '6% bigger', null],
    ['Montana', 'Germany', 0, 'HARD', '6% bigger', null],
    ['New Zealand', 'Colorado', 1, 'IMPOSSIBLE', 'just 1% bigger', 'Basically a tie'],
  ],
};
const ROUNDS = SETS[SET];
const LABEL = { 'United Kingdom': 'UK' };
const RT = 4.4, Q = 2.7, MORPH = 0.6, OUTRO = 3.4, DUR = ROUNDS.length * RT + OUTRO;

// project every shape at unit scale with an equal-area projection centred on itself: relative areas stay true
const SH = JSON.parse(fs.readFileSync(path.join(HERE, 'assets/wib-shapes.json'), 'utf8'));
const shape = {};
for (const [name, f] of Object.entries(SH)) {
  const c = geoCentroid(f); const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).scale(1).translate([0, 0]).precision(0.0001);
  const gp = geoPath(proj); const [[x0, y0], [x1, y1]] = gp.bounds(f);
  shape[name] = { path: new Path2D(gp(f)), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }
function fitText(ctx, text, weight, family, size, maxW) { ctx.font = `${weight} ${size}px ${family}`; const w = ctx.measureText(text).width; if (w > maxW) { size = Math.floor(size * maxW / w); ctx.font = `${weight} ${size}px ${family}`; } return size; }

function background(ctx) {
  ctx.fillStyle = OCEAN; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 880, 80, W / 2, 900, 1100); g.addColorStop(0, 'rgba(43,179,163,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(246,234,216,0.05)'; ctx.lineWidth = 2; // a faint graticule, like a chart
  for (let x = 60; x < W; x += 120) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 40; y < H; y += 120) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(246,196,83,0.9)'; ctx.font = '800 28px Fig800'; spaced(ctx, 'GAMENIGHTROOM · MAP QUIZ', W / 2, 262, 5);
}

function drawShape(ctx, s, x, y, scale, color, a, outline) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.scale(scale, scale); ctx.translate(-s.cx, -s.cy);
  ctx.fillStyle = color; ctx.fill(s.path);
  ctx.lineWidth = (outline ? 4 : 2.5) / scale; ctx.lineJoin = 'round'; ctx.strokeStyle = outline ? CREAM : 'rgba(10,30,42,0.55)'; ctx.stroke(s.path);
  ctx.restore();
}

// layout: cards side by side (y 500–920, clear of the right-hand buttons below y 900 except their last 20 px),
// countdown under them, the true-scale overlay centred at y 930 inside a 640 px box (x 220–860)
const CARD = { y: 500, h: 420, w: 440, gap: 40 }; const CX = [W / 2 - CARD.gap / 2 - CARD.w / 2, W / 2 + CARD.gap / 2 + CARD.w / 2];
const FIT = { w: 360, h: 290 }; const OV = { x: W / 2, y: 900, box: 620 };

function round(ctx, t, i) {
  const [L, R, ans, level, line, fact] = ROUNDS[i]; const names = [L, R]; const sh = names.map((n) => shape[n]);
  const tq = t; // time inside the round
  const inA = easeOut(tq / 0.25); const m = easeInOut((tq - Q) / MORPH); const outA = 1 - clamp((tq - (RT - 0.18)) / 0.18);
  // round chip + title
  ctx.save(); ctx.globalAlpha = outA;
  ctx.fillStyle = CREAM; const ts = fitText(ctx, 'WHICH IS BIGGER?', 900, 'PF900', 104, 860); ctx.textAlign = 'center';
  ctx.lineWidth = ts * 0.1; ctx.lineJoin = 'round'; ctx.strokeStyle = DEEP; ctx.strokeText('WHICH IS BIGGER?', W / 2, 392); ctx.fillText('WHICH IS BIGGER?', W / 2, 392);
  ctx.font = '800 26px Fig800'; const chip = `ROUND ${i + 1} OF ${ROUNDS.length}  ·  ${level}`; const cw = ctx.measureText(chip).width + 30 * 2 + 4 * chip.length;
  ctx.fillStyle = level === 'IMPOSSIBLE' ? '#C8323C' : 'rgba(246,196,83,0.16)'; rr(ctx, W / 2 - cw / 2, 426, cw, 46, 23); ctx.fill();
  ctx.fillStyle = level === 'IMPOSSIBLE' ? '#FFFFFF' : GOLD; spaced(ctx, chip, W / 2, 458, 4);
  // cards (fade as the shapes leave them)
  const ca = inA * (1 - m);
  for (let k = 0; k < 2; k++) {
    if (ca <= 0) break; ctx.save(); ctx.globalAlpha *= ca; const x = CX[k] - CARD.w / 2;
    ctx.fillStyle = 'rgba(246,234,216,0.07)'; rr(ctx, x, CARD.y, CARD.w, CARD.h, 26); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(246,234,216,0.18)'; ctx.stroke();
    ctx.fillStyle = CREAM; const nm = LABEL[names[k]] || names[k]; fitText(ctx, nm.toUpperCase(), 900, 'Fig900', 40, CARD.w - 60); ctx.textAlign = 'center'; ctx.fillText(nm.toUpperCase(), CX[k], CARD.y + CARD.h - 34);
    ctx.restore();
  }
  // shapes: card fit → true scale on top of each other
  const trueS = OV.box / Math.max(...sh.map((s) => Math.max(s.w, s.h)));
  const order = ans === 0 ? [0, 1] : [1, 0]; // the bigger one (the answer) underneath, the smaller on top
  for (const k of (m > 0 ? order : [0, 1])) {
    const s = sh[k]; const fitS = Math.min(FIT.w / s.w, FIT.h / s.h); const pop = 0.85 + 0.15 * back(inA);
    const sc = lerp(fitS * pop, trueS, m), x = lerp(CX[k], OV.x, m), y = lerp(CARD.y + 30 + FIT.h / 2 + 10, OV.y, m);
    drawShape(ctx, s, x, y, sc, COL[k], 1, m > 0.5 && k === order[1]); // the smaller one sits on top, solid, with a cream outline
  }
  // countdown ring under the cards (cards end at 920; ring 978–1102)
  const cd = 1 - clamp(tq / Q); const ra = inA * (1 - clamp((tq - Q) / 0.2));
  if (ra > 0) {
    ctx.save(); ctx.globalAlpha *= ra; const rx = W / 2, ry = 1040, r = 62;
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(246,234,216,0.15)'; ctx.beginPath(); ctx.arc(rx, ry, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cd); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.font = '900 64px PF900'; ctx.textAlign = 'center'; ctx.fillText(String(Math.max(1, Math.ceil(cd * 3))), rx, ry + 23); ctx.restore();
  }
  // result
  const rp = clamp((tq - Q - MORPH + 0.05) / 0.25);
  if (rp > 0) {
    const nm = LABEL[names[ans]] || names[ans]; ctx.save(); ctx.globalAlpha *= clamp(rp * 1.5); const s = 0.85 + 0.15 * back(rp);
    ctx.translate(W / 2, 1380); ctx.scale(s, s); ctx.textAlign = 'center';
    const size = fitText(ctx, `${nm.toUpperCase()} ✓`, 900, 'PF900', 92, 700); ctx.lineWidth = size * 0.1; ctx.lineJoin = 'round'; ctx.strokeStyle = DEEP;
    ctx.strokeText(`${nm.toUpperCase()} ✓`, 0, 0); ctx.fillStyle = COL[ans]; ctx.fillText(`${nm.toUpperCase()} ✓`, 0, 0);
    ctx.fillStyle = CREAM; ctx.font = '800 40px Fig800'; ctx.fillText(line, 0, 62);
    if (fact) { ctx.fillStyle = 'rgba(246,234,216,0.7)'; ctx.font = '700 30px Fig700'; ctx.fillText(fact, 0, 112); }
    ctx.restore();
  }
  // legend for the overlay (which colour is which), once overlaid
  const la = clamp((tq - Q - MORPH) / 0.2);
  if (la > 0) {
    ctx.save(); ctx.globalAlpha *= la; ctx.font = '800 28px Fig800'; const items = names.map((n, k) => [LABEL[n] || n, COL[k]]);
    const ws = items.map(([n]) => ctx.measureText(n).width + 34); const tot = ws[0] + ws[1] + 40; let x = W / 2 - tot / 2;
    items.forEach(([n, c], k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 11, 1262, 11, 0, 7); ctx.fill(); ctx.fillStyle = CREAM; ctx.textAlign = 'left'; ctx.fillText(n, x + 34, 1272); x += ws[k] + 40; });
    ctx.restore();
  }
  ctx.restore();
}

function outro(ctx, t) {
  const a = easeOut(t / 0.3), s = 0.85 + 0.15 * back(t / 0.35);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 820); ctx.scale(s, s); ctx.textAlign = 'center';
  ctx.fillStyle = CREAM; ctx.lineJoin = 'round'; ctx.strokeStyle = DEEP;
  let size = fitText(ctx, 'HOW MANY', 900, 'PF900', 120, 860); ctx.lineWidth = size * 0.1; ctx.strokeText('HOW MANY', 0, 0); ctx.fillText('HOW MANY', 0, 0);
  size = fitText(ctx, 'DID YOU GET?', 900, 'PF900', 120, 860); ctx.strokeText('DID YOU GET?', 0, 130); ctx.fillText('DID YOU GET?', 0, 130);
  ctx.fillStyle = GOLD; ctx.font = '900 150px PF900'; ctx.fillText('?/6', 0, 330);
  ctx.fillStyle = CREAM; ctx.font = '800 44px Fig800'; ctx.fillText('Comment your score 👇', 0, 440);
  ctx.restore();
  const b = clamp((t - 0.6) / 0.3); if (b > 0) { ctx.save(); ctx.globalAlpha = b; ctx.fillStyle = 'rgba(246,234,216,0.7)'; ctx.font = '700 32px Fig700'; ctx.textAlign = 'center'; ctx.fillText('More map games on GameNightRoom', W / 2, 1420); ctx.restore(); }
}

function draw(ctx, t) {
  background(ctx);
  const i = Math.floor(t / RT);
  if (i < ROUNDS.length) round(ctx, t - i * RT, i); else outro(ctx, t - ROUNDS.length * RT);
}

function events() {
  const ev = [{ t: 0, k: 'open' }];
  ROUNDS.forEach((r, i) => { const b = i * RT; ev.push({ t: b + 0.02, k: 'pop' }, { t: b + 0.9, k: 'tick' }, { t: b + 1.8, k: 'tick' }, { t: b + Q, k: 'whoosh' }, { t: b + Q + MORPH, k: i === ROUNDS.length - 1 ? 'reveal' : 'ding' }); });
  ev.push({ t: ROUNDS.length * RT, k: 'swish' }, { t: ROUNDS.length * RT + 0.3, k: 'crown' });
  return ev;
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `wib-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
    fs.writeFileSync(evFile, JSON.stringify({ v: 6, duration: DUR, events: events(), quiet: [], T: {} }));
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' }); if (a.status !== 0) process.exit(1);
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) process.exit(1);
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames');
  });
}
