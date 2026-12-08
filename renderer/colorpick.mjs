// Paint Chip ad, "pick the real color" (Dec 7, 2026). Aman: make it clear it's a color, give a few colors to pick from.
// Each round: "Which is the real color of a school bus?" over one paint-store sample strip with four shades A–D,
// a 3-second count, Ashlee's and Kim's picks land on the strip, then the real shade is named and the others fade.
//   node colorpick.mjs <out.mp4> [--set 1]
//   node colorpick.mjs <outdir> --stills 1,3 [--set 1]
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const MAT = '#2E6A4F', CREAM = '#F7F1E6', INK = '#16201B', GOLD = '#F6C453', MUTED = 'rgba(247,241,230,0.75)';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills'), SET = opt('--set') || '1';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// real colours from the approved Paint Chip decks; decoys are 9–15 ΔE2000 away (different side by side, still plausible).
// opts = the four shades top to bottom; ans = index of the real one; a/k = Ashlee's and Kim's picks
const SETS = {
  1: [
    { thing: 'a school bus', name: 'School Bus Yellow', opts: ['#FFEE80', '#F2AE00', '#FFD800', '#D8D22E'], ans: 2, a: 2, k: 0 },
    { thing: 'a Tiffany box', name: 'Tiffany Blue', opts: ['#81D8D0', '#5CC0DD', '#B4EBD3', '#5FB59E'], ans: 0, a: 1, k: 0 },
    { thing: 'Shrek', name: 'Shrek Green', opts: ['#6FAA38', '#CFCC60', '#859444', '#A2B845'], ans: 3, a: 3, k: 3 },
    { thing: 'the Barbie logo', name: 'Barbie Pink', opts: ['#F566B0', '#DA1884', '#A30E62', '#E8395A'], ans: 1, a: 1, k: 0 },
  ],
  // set 2 (Dec 7): real shades from the Paint Chip decks; decoys made 10–14 ΔE2000 away and 10+ apart from each other. Kim wins 3–2.
  2: [
    { thing: 'McDonald’s arches', name: 'Golden Arches Yellow', opts: ['#E4DF46', '#FFC72C', '#EEA531', '#C1B44E'], ans: 1, a: 1, k: 2 },
    { thing: 'a UPS truck', name: 'Pullman Brown', opts: ['#995617', '#402B15', '#644117', '#715A22'], ans: 2, a: 3, k: 2 },
    { thing: 'the Starbucks logo', name: 'Starbucks Green', opts: ['#00704A', '#0A872E', '#105543', '#025807'], ans: 0, a: 0, k: 0 },
    { thing: 'the Facebook logo', name: 'Facebook Blue', opts: ['#0094FF', '#4654FF', '#1653BB', '#1877F2'], ans: 3, a: 0, k: 3 },
  ],
};
const ROUNDS = SETS[SET];
const RT = 6.2, OUTRO = 3.6, DUR = ROUNDS.length * RT + OUTRO;
const T = { count: 0.35, picks: 3.15, reveal: 3.9, score: 4.6 };
const LET = ['A', 'B', 'C', 'D'];

const P = [{ name: 'Ashlee', av: '00-pink-circle' }, { name: 'Kim', av: '01-yellow-square' }];
for (const p of P) p.img = await loadImage(path.join(HERE, 'assets/avatars', p.av + '.png'));

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }
function lum(hex) { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

function mat(ctx) {
  ctx.fillStyle = MAT; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 2;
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

// the question: "Which is the real color of" + the thing, two lines, centred
function question(ctx, r, p) {
  if (p <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(p * 1.5); const dy = (1 - easeOut(p)) * 20; ctx.textAlign = 'center';
  ctx.fillStyle = MUTED; ctx.font = '800 40px Fig800'; ctx.fillText('Which is the real color of', W / 2, 468 + dy);
  let size = 92; ctx.font = `900 ${size}px Fig900`; const tw = ctx.measureText(r.thing + '?').width; if (tw > 860) { size = Math.floor(size * 860 / tw); ctx.font = `900 ${size}px Fig900`; }
  ctx.fillStyle = CREAM; ctx.fillText(r.thing + '?', W / 2, 562 + dy); ctx.restore();
}

// one paint-store sample strip: a cream card holding four shades, a letter on each (x 190–870, clear of the right-hand buttons)
const STRIP = { x: 190, y: 640, w: 680, row: 178, gap: 14, pad: 18 };
const rowY = (i) => STRIP.y + STRIP.pad + i * (STRIP.row + STRIP.gap);
function strip(ctx, r, tq) {
  const inP = easeOut((tq - 0.08) / 0.35); if (inP <= 0) return;
  const rev = clamp((tq - T.reveal) / 0.3); const h = STRIP.pad * 2 + 4 * STRIP.row + 3 * STRIP.gap;
  ctx.save(); ctx.globalAlpha *= clamp(inP * 1.5); ctx.translate(0, (1 - inP) * 40);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(ctx, STRIP.x + 10, STRIP.y + 16, STRIP.w, h, 26); ctx.fill();
  ctx.fillStyle = CREAM; rr(ctx, STRIP.x, STRIP.y, STRIP.w, h, 26); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const y = rowY(i), x = STRIP.x + STRIP.pad, w = STRIP.w - STRIP.pad * 2; const right = i === r.ans;
    const fade = right ? 1 : 1 - 0.75 * rev; // wrong shades fade back once the real one is named
    ctx.save(); ctx.globalAlpha *= fade; ctx.fillStyle = r.opts[i]; rr(ctx, x, y, w, STRIP.row, 14); ctx.fill(); ctx.restore();
    // letter disc on the left of each shade
    const dark = lum(r.opts[i]) > 0.42; ctx.save(); ctx.globalAlpha *= fade;
    ctx.fillStyle = dark ? 'rgba(22,32,27,0.82)' : 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(x + 58, y + STRIP.row / 2, 36, 0, 7); ctx.fill();
    ctx.fillStyle = dark ? CREAM : INK; ctx.font = '900 40px Fig900'; ctx.textAlign = 'center'; ctx.fillText(LET[i], x + 58, y + STRIP.row / 2 + 14); ctx.restore();
    if (right && rev > 0) { // the real one: gold frame, its name, a tick
      ctx.save(); ctx.globalAlpha *= rev; ctx.lineWidth = 10; ctx.strokeStyle = GOLD; rr(ctx, x - 7, y - 7, w + 14, STRIP.row + 14, 20); ctx.stroke();
      ctx.fillStyle = dark ? INK : '#FFFFFF'; ctx.textAlign = 'left'; ctx.font = '800 24px Fig800';
      let cx = x + 118; for (const c of 'THE REAL ONE') { ctx.fillText(c, cx, y + 70); cx += ctx.measureText(c).width + 4; }
      const onRow = [r.a, r.k].filter((v) => v === i).length; const maxW = w - 118 - (onRow === 2 ? 290 : onRow === 1 ? 150 : 30); // never run under the avatars
      let fs = 50; ctx.font = `900 ${fs}px Fig900`; const nw = ctx.measureText(r.name).width; if (nw > maxW) { fs = Math.floor(fs * maxW / nw); ctx.font = `900 ${fs}px Fig900`; }
      ctx.fillText(r.name, x + 118, y + 128); ctx.restore();
    }
  }
  ctx.restore();
}

// Ashlee's and Kim's picks: their avatars land on the right end of the shade they chose
function picks(ctx, r, tq) {
  const counts = {}; [r.a, r.k].forEach((v) => (counts[v] = (counts[v] || 0) + 1));
  const slot = {}; [[0, r.a], [1, r.k]].forEach(([p, v]) => { slot[p] = (counts[v] === 2 ? (p === 0 ? -1 : 1) : 0); });
  [[0, r.a], [1, r.k]].forEach(([p, v]) => {
    const pp = clamp((tq - T.picks - p * 0.28) / 0.25); if (pp <= 0) return;
    const right = v === r.ans; const rev = clamp((tq - T.score) / 0.3);
    const cx = STRIP.x + STRIP.w - STRIP.pad - 74 + (counts[v] === 2 ? (p === 0 ? -128 : 0) : 0), cy = rowY(v) + STRIP.row / 2; // both inside the shade
    const s = 0.5 + 0.5 * back(pp); const sz = 92; const hop = right && rev > 0 && rev < 1 ? -Math.sin(rev * Math.PI) * 22 : 0;
    ctx.save(); ctx.globalAlpha *= clamp(pp * 2); ctx.translate(cx, cy + hop); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(0, 0, 56, 0, 7); ctx.fill();
    ctx.drawImage(P[p].img, -sz / 2, -sz * 0.55, sz, sz * 950 / 800);
    if (rev > 0) { // ✓ or ✗ on the avatar
      ctx.globalAlpha *= rev; ctx.fillStyle = right ? '#2BAE66' : '#D63A3A'; ctx.beginPath(); ctx.arc(38, -38, 22, 0, 7); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
      if (right) { ctx.moveTo(28, -38); ctx.lineTo(35, -30); ctx.lineTo(49, -46); } else { ctx.moveTo(30, -46); ctx.lineTo(46, -30); ctx.moveTo(46, -46); ctx.lineTo(30, -30); }
      ctx.stroke();
    }
    ctx.restore();
  });
}

function countdown(ctx, tq) {
  const a = clamp((tq - T.count) / 0.2) * (1 - clamp((tq - T.picks + 0.15) / 0.2)); if (a <= 0) return;
  const left = Math.max(1, Math.ceil(3 * (1 - clamp((tq - T.count) / (T.picks - T.count - 0.1)))));
  ctx.save(); ctx.globalAlpha *= a; ctx.textAlign = 'center'; ctx.fillStyle = CREAM; ctx.font = '900 46px Fig900';
  ctx.fillText(`Pick a letter  ·  ${left}`, W / 2, 1530); ctx.restore();
}

function round(ctx, tq, i, sc0) {
  const r = ROUNDS[i]; const inA = easeOut(tq / 0.3); const outA = 1 - clamp((tq - (RT - 0.2)) / 0.2);
  const rev = clamp((tq - T.score) / 0.3); const sc = sc0.slice(); const right = [r.a === r.ans, r.k === r.ans];
  if (tq >= T.score) right.forEach((ok, k) => { if (ok) sc[k]++; });
  const flash = right.map((ok) => (ok && rev > 0 ? 1 - clamp((tq - T.score - 0.3) / 0.9) : 0));
  score(ctx, sc, flash);
  ctx.save(); ctx.globalAlpha = outA;
  question(ctx, r, inA); strip(ctx, r, tq); picks(ctx, r, tq); countdown(ctx, tq);
  const la = clamp((tq - T.reveal) / 0.3);
  if (la > 0) { ctx.save(); ctx.globalAlpha *= la; ctx.textAlign = 'center'; ctx.fillStyle = GOLD; ctx.font = '900 50px Fig900'; ctx.fillText(`It was ${LET[r.ans]}`, W / 2, 1530); ctx.restore(); }
  ctx.restore();
}

function outro(ctx, t, sc) {
  score(ctx, sc, [0, 0]); const w = sc[0] >= sc[1] ? 0 : 1; const a = easeOut(t / 0.3), s = 0.85 + 0.15 * back(t / 0.35);
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
  const ah = 300, aw = ah * 800 / 950; ctx.drawImage(P[w].img, W / 2 - aw / 2, 520 - Math.abs(Math.sin(t * 5)) * 20 * (t < 1.5 ? 1 : 0), aw, ah);
  ctx.translate(W / 2, 980); ctx.scale(s, s); ctx.fillStyle = CREAM; ctx.font = '900 112px Fig900'; ctx.fillText(`${P[w].name.toUpperCase()} WINS`, 0, 0);
  ctx.fillStyle = GOLD; ctx.font = '900 92px Fig900'; ctx.fillText(`${Math.max(...sc)}–${Math.min(...sc)}`, 0, 112); ctx.restore();
  const b = clamp((t - 0.5) / 0.3); if (b > 0) { ctx.save(); ctx.globalAlpha = b; ctx.textAlign = 'center'; ctx.fillStyle = CREAM; ctx.font = '900 54px Fig900'; ctx.fillText(`How many did you get out of ${ROUNDS.length}?`, W / 2, 1300); ctx.font = '800 42px Fig800'; ctx.fillText('Comment your score 👇', W / 2, 1368); ctx.fillStyle = MUTED; ctx.font = '700 30px Fig700'; ctx.fillText('Paint Chip · play with friends on GameNightRoom', W / 2, 1450); ctx.restore(); }
}

function draw(ctx, t) {
  mat(ctx); const i = Math.floor(t / RT); const sc = [0, 0];
  for (let k = 0; k < Math.min(i, ROUNDS.length); k++) { if (ROUNDS[k].a === ROUNDS[k].ans) sc[0]++; if (ROUNDS[k].k === ROUNDS[k].ans) sc[1]++; }
  if (i < ROUNDS.length) round(ctx, t - i * RT, i, sc); else outro(ctx, t - ROUNDS.length * RT, sc);
}

function events() {
  const ev = [{ t: 0, k: 'open' }];
  ROUNDS.forEach((r, i) => { const b = i * RT; ev.push({ t: b + 0.06, k: 'swish' }, { t: b + T.count + 0.05, k: 'tick' }, { t: b + T.count + 0.95, k: 'tick' }, { t: b + T.count + 1.85, k: 'tick' }, { t: b + T.picks, k: 'pop' }, { t: b + T.picks + 0.28, k: 'pop' }, { t: b + T.reveal, k: 'reveal' }, { t: b + T.score, k: 'ding' }); });
  ev.push({ t: ROUNDS.length * RT, k: 'swish' }, { t: ROUNDS.length * RT + 0.25, k: 'crown' });
  return ev;
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `cp-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
