// Paint Chip ad, simple version (Dec 7, 2026; Aman: "make it simple… an item with a distinct color and try to pick that color").
// One idea per beat: the item → a blank chip while you picture the color → Ashlee's and Kim's chips → the real color →
// match % (the game's own formula) → closest gets +1. Four rounds from the approved decks, then the winner.
//   node colormatch.mjs <out.mp4> [--set 1]
//   node colormatch.mjs <outdir> --stills 1,3 [--set 1]
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const require = createRequire(import.meta.url);
const PC = require(path.join(HERE, 'assets/paint-chip-core.cjs')); // the game's own match % (CIEDE2000)
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const MAT = '#2E6A4F', MAT2 = '#255A42', CREAM = '#F7F1E6', INK = '#16201B', GOLD = '#F6C453', MUTED = 'rgba(247,241,230,0.72)';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills'), SET = opt('--set') || '1';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// items and real colors from the approved Paint Chip decks; a = Ashlee's pick, k = Kim's pick
const SETS = {
  1: [
    { thing: 'A school bus', name: 'School Bus Yellow', hex: '#FFD800', a: '#FBD000', k: '#FFEC80' },
    { thing: 'A Tiffany box', name: 'Tiffany Blue', hex: '#81D8D0', a: '#45BFC6', k: '#8CD8CB' },
    { thing: 'Shrek', name: 'Shrek Green', hex: '#A2B845', a: '#6BAA3A', k: '#9DB44E' },
    { thing: 'The Barbie logo', name: 'Barbie Pink', hex: '#DA1884', a: '#FF6FB5', k: '#D52A80' },
  ],
};
const ROUNDS = SETS[SET].map((r) => ({ ...r, ma: PC.matchPercent(r.a, r.hex), mk: PC.matchPercent(r.k, r.hex) }));
ROUNDS.forEach((r) => { r.win = r.ma > r.mk ? 0 : 1; if (r.ma === r.mk) throw new Error('tie: ' + r.thing); });
const RT = 5.8, OUTRO = 3.4, DUR = ROUNDS.length * RT + OUTRO;
const T = { think: 0.25, chips: 2.5, real: 3.3, pct: 3.85, win: 4.5 };

const P = [{ name: 'Ashlee', av: '00-pink-circle' }, { name: 'Kim', av: '01-yellow-square' }];
for (const p of P) p.img = await loadImage(path.join(HERE, 'assets/avatars', p.av + '.png'));

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }
function lum(hex) { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

function mat(ctx) {
  ctx.fillStyle = MAT; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 2; // a quiet cutting-mat grid, nothing busier
  for (let x = 0; x <= W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 30; y <= H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(247,241,230,0.85)'; ctx.font = '800 28px Fig800'; spaced(ctx, 'GAMENIGHTROOM · PAINT CHIP', W / 2, 262, 5);
}

function score(ctx, sc, flash) {
  const y = 300, h = 60, w = 250; ctx.font = '900 30px Fig900';
  P.forEach((p, k) => {
    const x = k === 0 ? W / 2 - 16 - w : W / 2 + 16; const f = flash[k] || 0;
    ctx.fillStyle = f > 0 ? `rgba(246,196,83,${0.3 + 0.5 * f})` : 'rgba(0,0,0,0.18)'; rr(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.drawImage(p.img, x + 10, y + 6, 42, 50); ctx.fillStyle = CREAM; ctx.textAlign = 'left'; ctx.fillText(p.name.toUpperCase(), x + 62, y + 41);
    ctx.fillStyle = f > 0.15 ? INK : GOLD; ctx.textAlign = 'right'; ctx.fillText(String(sc[k]), x + w - 24, y + 41);
  });
}

function prompt(ctx, r, p) {
  if (p <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(p * 1.5); const dy = (1 - easeOut(p)) * 24;
  ctx.textAlign = 'center'; ctx.fillStyle = MUTED; ctx.font = '800 30px Fig800'; spaced(ctx, 'WHAT COLOR IS', W / 2, 470 + dy, 6);
  let size = 96; ctx.font = `900 ${size}px Fig900`; const tw = ctx.measureText(r.thing).width; if (tw > 880) { size = Math.floor(size * 880 / tw); ctx.font = `900 ${size}px Fig900`; }
  ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.fillText(r.thing, W / 2, 568 + dy); ctx.restore();
}

// a paint chip: cream card, colour block, a label line. `fill` null = blank (a "?")
const CW = 400, CH = 500;
function chip(ctx, cx, cy, fill, label, sub, s, a, avatar, glow) {
  if (a <= 0 || s <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(ctx, -CW / 2 + 8, -CH / 2 + 14, CW, CH, 22); ctx.fill();
  if (glow > 0) { ctx.save(); ctx.globalAlpha *= glow; ctx.lineWidth = 10; ctx.strokeStyle = GOLD; rr(ctx, -CW / 2 - 8, -CH / 2 - 8, CW + 16, CH + 16, 28); ctx.stroke(); ctx.restore(); }
  ctx.fillStyle = CREAM; rr(ctx, -CW / 2, -CH / 2, CW, CH, 22); ctx.fill();
  const bx = -CW / 2 + 22, by = -CH / 2 + 22, bw = CW - 44, bh = 330;
  if (fill) { ctx.fillStyle = fill; rr(ctx, bx, by, bw, bh, 12); ctx.fill(); }
  else { ctx.setLineDash([14, 10]); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(22,32,27,0.35)'; rr(ctx, bx, by, bw, bh, 12); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(22,32,27,0.35)'; ctx.font = '900 150px Fig900'; ctx.textAlign = 'center'; ctx.fillText('?', 0, by + bh / 2 + 54); }
  const ly = by + bh + (sub ? 66 : 84);
  if (avatar) { ctx.drawImage(avatar, bx, ly - 44, 48, 57); }
  ctx.fillStyle = INK; ctx.font = '900 38px Fig900'; ctx.textAlign = 'left'; ctx.fillText(label, bx + (avatar ? 62 : 0), ly);
  if (sub) { ctx.fillStyle = 'rgba(22,32,27,0.55)'; ctx.font = '700 24px Fig700'; ctx.fillText(sub, bx + (avatar ? 62 : 0), ly + 40); }
  ctx.restore();
}

function badge(ctx, cx, cy, text, p, gold) {
  if (p <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(p * 2); const s = 0.6 + 0.4 * back(p); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.font = '900 46px Fig900'; const w = ctx.measureText(text).width + 44, h = 72;
  ctx.fillStyle = gold ? GOLD : INK; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = gold ? INK : CREAM; ctx.textAlign = 'center'; ctx.fillText(text, 0, 16); ctx.restore();
}

// the real colour: a wide chip under the two picks
function realBar(ctx, r, p) {
  if (p <= 0) return; const w = 860, h = 170, x = (W - w) / 2, y = 1338 + (1 - easeOut(p)) * 60;
  ctx.save(); ctx.globalAlpha *= clamp(p * 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(ctx, x + 8, y + 14, w, h, 26); ctx.fill();
  ctx.fillStyle = r.hex; rr(ctx, x, y, w, h, 26); ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = CREAM; ctx.stroke();
  const dark = lum(r.hex) > 0.45; ctx.fillStyle = dark ? 'rgba(22,32,27,0.7)' : 'rgba(255,255,255,0.8)'; ctx.font = '800 24px Fig800'; ctx.textAlign = 'left'; spacedLeft(ctx, 'THE REAL ONE', x + 40, y + 62, 4);
  ctx.fillStyle = dark ? INK : '#FFFFFF'; ctx.font = '900 56px Fig900'; ctx.textAlign = 'left'; ctx.fillText(r.name, x + 40, y + 128); ctx.restore();
}
function spacedLeft(ctx, text, x, y, px) { let cx = x; for (const c of text) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + px; } }

const CX = [W / 2 - CW / 2 - 18, W / 2 + CW / 2 + 18], CY = 940;
function round(ctx, tq, i, sc0) {
  const r = ROUNDS[i]; const inA = easeOut(tq / 0.3); const outA = 1 - clamp((tq - (RT - 0.2)) / 0.2);
  const wp = clamp((tq - T.win) / 0.3); const sc = sc0.slice(); if (tq >= T.win) sc[r.win]++;
  const flash = [0, 0]; if (wp > 0) flash[r.win] = 1 - clamp((tq - T.win - 0.3) / 0.9);
  score(ctx, sc, flash);
  ctx.save(); ctx.globalAlpha = outA;
  prompt(ctx, r, inA);
  // beat 1: the blank chip while you picture it, with a quiet countdown line
  const bl = clamp((tq - 0.1) / 0.3) * (1 - clamp((tq - T.chips + 0.1) / 0.25));
  chip(ctx, W / 2, CY, null, 'Your guess?', 'Picture the exact shade', 0.9 + 0.1 * back(clamp((tq - 0.1) / 0.35)), bl, null, 0);
  if (bl > 0) {
    const k = 1 - clamp((tq - T.think) / (T.chips - T.think - 0.2)); ctx.save(); ctx.globalAlpha *= bl;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; rr(ctx, W / 2 - 200, 1238, 400, 14, 7); ctx.fill(); ctx.fillStyle = GOLD; rr(ctx, W / 2 - 200, 1238, Math.max(14, 400 * k), 14, 7); ctx.fill(); ctx.restore();
  }
  // beat 2: Ashlee's and Kim's chips
  for (let k = 0; k < 2; k++) {
    const p = clamp((tq - T.chips - k * 0.18) / 0.3); if (p <= 0) continue;
    const hop = k === r.win && tq >= T.win && tq < T.win + 0.5 ? -Math.sin(clamp((tq - T.win) / 0.5) * Math.PI) * 26 : 0;
    const dim = k !== r.win && wp > 0 ? 1 - 0.35 * wp : 1;
    chip(ctx, CX[k], CY + hop, k === 0 ? r.a : r.k, P[k].name, null, 0.86 + 0.14 * back(p), clamp(p * 1.6) * dim, P[k].img, k === r.win ? wp : 0);
    badge(ctx, CX[k], CY - CH / 2 - 6 + hop, `${k === 0 ? r.ma : r.mk}%`, clamp((tq - T.pct - k * 0.12) / 0.25), k === r.win && wp > 0);
  }
  // beat 3: the real colour
  realBar(ctx, r, clamp((tq - T.real) / 0.35));
  // beat 4: closest +1
  if (wp > 0) { ctx.save(); ctx.globalAlpha *= wp; ctx.fillStyle = GOLD; ctx.font = '900 44px Fig900'; ctx.textAlign = 'center'; ctx.fillText(`${P[r.win].name.toUpperCase()} WAS CLOSEST  +1`, W / 2, 1590); ctx.restore(); }
  ctx.restore();
}

function outro(ctx, t, sc) {
  score(ctx, sc, [0, 0]); const w = sc[0] > sc[1] ? 0 : 1; const a = easeOut(t / 0.3), s = 0.85 + 0.15 * back(t / 0.35);
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
  const ah = 300, aw = ah * 800 / 950; ctx.drawImage(P[w].img, W / 2 - aw / 2, 520 - Math.abs(Math.sin(t * 5)) * 20 * (t < 1.5 ? 1 : 0), aw, ah);
  ctx.translate(W / 2, 980); ctx.scale(s, s); ctx.fillStyle = CREAM; ctx.font = '900 112px Fig900'; ctx.fillText(`${P[w].name.toUpperCase()} WINS`, 0, 0);
  ctx.fillStyle = GOLD; ctx.font = '900 92px Fig900'; ctx.fillText(`${Math.max(...sc)}–${Math.min(...sc)}`, 0, 112); ctx.restore();
  const b = clamp((t - 0.5) / 0.3); if (b > 0) { ctx.save(); ctx.globalAlpha = b; ctx.textAlign = 'center'; ctx.fillStyle = CREAM; ctx.font = '900 52px Fig900'; ctx.fillText('Which one did you nail?', W / 2, 1300); ctx.font = '800 42px Fig800'; ctx.fillText('Comment it 👇', W / 2, 1368); ctx.fillStyle = MUTED; ctx.font = '700 30px Fig700'; ctx.fillText('Paint Chip · play with friends on GameNightRoom', W / 2, 1450); ctx.restore(); }
}

function draw(ctx, t) {
  mat(ctx); const i = Math.floor(t / RT); const sc = [0, 0]; for (let k = 0; k < Math.min(i, ROUNDS.length); k++) sc[ROUNDS[k].win]++;
  if (i < ROUNDS.length) round(ctx, t - i * RT, i, sc); else outro(ctx, t - ROUNDS.length * RT, sc);
}

function events() {
  const ev = [{ t: 0, k: 'open' }];
  ROUNDS.forEach((r, i) => { const b = i * RT; ev.push({ t: b + 0.05, k: 'swish' }, { t: b + 1.0, k: 'tick' }, { t: b + 1.8, k: 'tick' }, { t: b + T.chips, k: 'pop' }, { t: b + T.chips + 0.18, k: 'pop' }, { t: b + T.real, k: 'whoosh' }, { t: b + T.pct, k: 'thunk', n: i % 4 }, { t: b + T.win, k: 'ding' }); });
  ev.push({ t: ROUNDS.length * RT, k: 'reveal' }, { t: ROUNDS.length * RT + 0.25, k: 'crown' });
  return ev;
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `cm-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done', ROUNDS.map((r) => `${r.thing}: A ${r.ma}% K ${r.mk}%`).join(' | '));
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
