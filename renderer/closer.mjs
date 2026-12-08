// "Who's closer?" (TikTok recovery week, Dec 7, 2026). Ashlee and Kim lock two guesses for an everyday number question;
// the viewer calls who's closer before a number line reveals the answer. Five rounds, a running score, the friends angle
// of the Closest-wins games without spending any of the held hero videos. Facts and sources: number trivia batch 1 (Dec 5).
//   node closer.mjs <out.mp4> [--set 1]
//   node closer.mjs <outdir> --stills 1,4 [--set 1]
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
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/PlayfairDisplay-900-lnum.ttf'), 'PF900');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const BG = '#151B36', BG2 = '#0E1328', CREAM = '#F6EEDF', GOLD = '#F6C453', MUTED = '#9AA3C2', PINK = '#FF6FA5', YELLOW = '#FFC93C', INK = '#10142A';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills'), SET = opt('--set') || '1';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// rounds: q, answer, Ashlee's guess, Kim's guess, line min/max, number format, decimals, fact (all from batch 1, sourced)
const SETS = {
  1: [
    { q: "How long before you can skip a YouTube ad?", a: 5, g: [8, 3], min: 0, max: 15, fmt: '{v} sec', dp: 0, fact: 'Google tested lengths and found 5 seconds was the sweet spot.' },
    { q: 'How wide is an NBA rim?', a: 18, g: [24, 14], min: 0, max: 40, fmt: '{v} in', dp: 0, fact: 'A basketball is about 9.5 in wide, so two almost fit side by side.' },
    { q: 'What temp does chicken need to hit to be safe?', a: 165, g: [160, 145], min: 100, max: 220, fmt: '{v}°F', dp: 0, fact: "Color isn't a safe test. The USDA says use a thermometer." },
    { q: 'Odds of winning the Powerball jackpot?', a: 292, g: [100, 400], min: 0, max: 600, fmt: '1 in {v}M', dp: 0, fact: 'Exactly 1 in 292,201,338 per ticket.' },
    { q: "How fast was Usain Bolt's 100 m world record?", a: 9.58, g: [9.9, 8.5], min: 6, max: 14, fmt: '{v} sec', dp: 2, fact: 'Set in Berlin in 2009. Nobody has beaten it since.' },
  ],
  2: [
    { q: 'How long is a dollar bill?', a: 6.14, g: [5, 8], min: 0, max: 12, fmt: '{v} in', dp: 2, fact: 'Every US bill, from $1 to $100, is the same size.' },
    { q: 'Odds of being born on February 29?', a: 1461, g: [4000, 365], min: 0, max: 5000, fmt: '1 in {v}', dp: 0, fact: 'Four years have 1,461 days, and only one is a leap day.' },
    { q: "What's the hottest it's ever been in Las Vegas?", a: 120, g: [125, 112], min: 90, max: 140, fmt: '{v}°F', dp: 0, fact: 'July 7, 2024, beating the old record of 117°F.' },
    { q: 'How fast does a Tesla Model S Plaid go 0 to 60?', a: 1.99, g: [3.2, 1.5], min: 0, max: 8, fmt: '{v} sec', dp: 2, fact: "Tesla's time uses a 1-foot 'rollout', a drag-racing timing rule." },
    { q: 'How long did the fastest F1 pit stop ever take?', a: 1.8, g: [2.5, 1.0], min: 0, max: 6, fmt: '{v} sec', dp: 1, fact: 'McLaren changed all four tires on Lando Norris\'s car in 2023.' },
  ],
};
const ROUNDS = SETS[SET];
const RT = 5.4, OUTRO = 3.6, DUR = ROUNDS.length * RT + OUTRO;
const T = { ga: 0.45, gk: 0.85, line: 3.0, ans: 3.35, win: 3.75 };
const fmtV = (r, v) => r.fmt.replace('{v}', Number(v).toLocaleString('en-US', { minimumFractionDigits: r.dp, maximumFractionDigits: r.dp }));
const winner = (r) => (Math.abs(r.g[0] - r.a) < Math.abs(r.g[1] - r.a) ? 0 : 1);
ROUNDS.forEach((r, i) => { if (Math.abs(r.g[0] - r.a) === Math.abs(r.g[1] - r.a)) throw new Error('tie in round ' + (i + 1)); });

const P = [
  { name: 'Ashlee', av: '00-pink-circle', x: 300, col: PINK },
  { name: 'Kim', av: '01-yellow-square', x: 780, col: YELLOW },
];
const AV_Y = 980, AW = 200, BODY = 85;
for (const p of P) p.img = await loadImage(path.join(HERE, 'assets/avatars', p.av + '.png'));

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }
function wrap(ctx, text, maxW) { const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); return lines; }
// balanced wrap: never leave a short word alone on the last line
function balanced(ctx, text, maxW) { let lines = wrap(ctx, text, maxW); if (lines.length === 2) { const words = text.split(' '); let best = lines, bestD = Infinity; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '); const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width; if (wa <= maxW && wb <= maxW && Math.abs(wa - wb) < bestD) { bestD = Math.abs(wa - wb); best = [a, b]; } } lines = best; } return lines; }

function stage(ctx) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 760, 60, W / 2, 900, 1000); g.addColorStop(0, 'rgba(120,110,255,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(246,196,83,0.9)'; ctx.font = '800 28px Fig800'; spaced(ctx, "GAMENIGHTROOM · WHO'S CLOSER?", W / 2, 262, 5);
}

function scoreBar(ctx, sc, roundNo, flash) {
  const y = 300, h = 64; ctx.font = '900 32px Fig900';
  P.forEach((p, k) => {
    const w = 280, x = k === 0 ? W / 2 - 130 - w : W / 2 + 130; const f = flash[k];
    ctx.fillStyle = f > 0 ? `rgba(246,196,83,${0.25 + 0.5 * f})` : 'rgba(255,255,255,0.07)'; rr(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.drawImage(p.img, x + 10, y + 6, 44, 52); ctx.fillStyle = CREAM; ctx.textAlign = 'left'; ctx.fillText(p.name.toUpperCase(), x + 64, y + 43);
    ctx.fillStyle = GOLD; ctx.textAlign = 'right'; ctx.fillText(String(sc[k]), x + w - 24, y + 43);
  });
  ctx.fillStyle = MUTED; ctx.font = '800 24px Fig800'; ctx.textAlign = 'center'; ctx.fillText(roundNo ? `ROUND ${roundNo}/${ROUNDS.length}` : 'FINAL', W / 2, y + 42);
}

function avatar(ctx, k, dy, a = 1) {
  const p = P[k], w = AW, h = w * 950 / 800; ctx.save(); ctx.globalAlpha *= a;
  ctx.drawImage(p.img, p.x - w / 2, AV_Y + dy - h * (107.5 / 237), w, h);
  ctx.fillStyle = CREAM; ctx.font = '800 34px Fig800'; ctx.textAlign = 'center'; ctx.fillText(p.name, p.x, AV_Y + 166); ctx.restore();
}

function bubble(ctx, k, text, p, dy, glow) {
  if (p <= 0) return; const pl = P[k]; ctx.save(); ctx.font = '900 46px Fig900'; const tw = ctx.measureText(text).width; const w = tw + 56, h = 82;
  const tip = AV_Y - BODY - 14 + dy; const s = 0.6 + 0.4 * back(p); ctx.translate(pl.x, tip); ctx.scale(s, s); ctx.globalAlpha *= clamp(p * 2);
  if (glow > 0) { ctx.shadowColor = GOLD; ctx.shadowBlur = 30 * glow; }
  ctx.fillStyle = CREAM; ctx.beginPath(); ctx.moveTo(-14, -26); ctx.lineTo(14, -26); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  rr(ctx, -w / 2, -26 - h, w, h, 24); ctx.fill(); ctx.shadowBlur = 0;
  if (glow > 0) { ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.globalAlpha *= glow; ctx.stroke(); ctx.globalAlpha /= glow || 1; }
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(text, 0, -26 - h / 2 + 16); ctx.restore();
}

function questionCard(ctx, r, p) {
  if (p <= 0) return; const s = 0.9 + 0.1 * back(p); ctx.save(); ctx.globalAlpha *= clamp(p * 1.6); ctx.translate(W / 2, 560); ctx.scale(s, s);
  ctx.font = '900 54px Fig900'; const lines = balanced(ctx, r.q, 780); const lh = 66, h = lines.length * lh + 76, w = 880;
  ctx.fillStyle = CREAM; rr(ctx, -w / 2, -h / 2, w, h, 30); ctx.fill();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; lines.forEach((l, i) => ctx.fillText(l, 0, -h / 2 + 38 + 48 + i * lh));
  ctx.restore();
}

// number line: 230 → 850 (centred, clear of the right-hand buttons)
const NL = { x0: 230, x1: 850, y: 1340 };
function numberLine(ctx, r, tq) {
  const p = easeOut((tq - T.line) / 0.3); if (p <= 0) return; const X = (v) => NL.x0 + (NL.x1 - NL.x0) * clamp((v - r.min) / (r.max - r.min));
  ctx.save(); ctx.globalAlpha *= p;
  ctx.strokeStyle = 'rgba(246,238,223,0.35)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(NL.x0, NL.y); ctx.lineTo(NL.x0 + (NL.x1 - NL.x0) * p, NL.y); ctx.stroke();
  for (let k = 0; k <= 10; k++) { const x = NL.x0 + (NL.x1 - NL.x0) * k / 10; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, NL.y - (k % 5 ? 8 : 14)); ctx.lineTo(x, NL.y + (k % 5 ? 8 : 14)); ctx.stroke(); }
  ctx.fillStyle = MUTED; ctx.font = '700 24px Fig700'; ctx.textAlign = 'center'; const end = (v) => fmtV(r, v).replace(/^1 in /, ''); ctx.fillText(end(r.min), NL.x0, NL.y + 52); ctx.fillText(end(r.max), NL.x1, NL.y + 52); // '1 in 0' reads oddly
  // the two guesses
  r.g.forEach((v, k) => { ctx.fillStyle = P[k].col; ctx.beginPath(); ctx.arc(X(v), NL.y, 15, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = BG2; ctx.stroke(); });
  // the answer drops in
  const ap = clamp((tq - T.ans) / 0.25);
  if (ap > 0) {
    const ax = X(r.a), drop = (1 - easeOut(ap)) * 40; ctx.save(); ctx.globalAlpha *= clamp(ap * 2);
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(ax, NL.y - 24 - drop); ctx.lineTo(ax - 16, NL.y - 52 - drop); ctx.lineTo(ax + 16, NL.y - 52 - drop); ctx.closePath(); ctx.fill();
    ctx.font = '900 40px Fig900'; const label = fmtV(r, r.a); const tw = ctx.measureText(label).width; const lx = Math.max(NL.x0 + tw / 2 - 10, Math.min(NL.x1 - tw / 2 + 10, ax));
    ctx.fillStyle = GOLD; rr(ctx, lx - tw / 2 - 20, NL.y - 122 - drop, tw + 40, 60, 30); ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(label, lx, NL.y - 78 - drop);
    // gap brackets to each guess
    const wp = clamp((tq - T.win) / 0.25);
    if (wp > 0) r.g.forEach((v, k) => { const gx = X(v); ctx.strokeStyle = P[k].col; ctx.lineWidth = 5; ctx.globalAlpha = p * wp * (k === winner(r) ? 1 : 0.45); ctx.beginPath(); ctx.moveTo(ax, NL.y + 24 + k * 12); ctx.lineTo(ax + (gx - ax) * wp, NL.y + 24 + k * 12); ctx.stroke(); });
    ctx.restore();
  }
  ctx.restore();
}

function round(ctx, tq, i, score) {
  const r = ROUNDS[i]; const w = winner(r); const outA = 1 - clamp((tq - (RT - 0.18)) / 0.18); const inA = easeOut(tq / 0.25);
  const flash = [0, 0]; const wp = clamp((tq - T.win) / 0.3); if (wp > 0) flash[w] = 1 - clamp((tq - T.win - 0.3) / 0.8);
  const sc = score.slice(); if (tq >= T.win) sc[w]++;
  scoreBar(ctx, sc, i + 1, flash);
  ctx.save(); ctx.globalAlpha = outA;
  questionCard(ctx, r, inA);
  const hop = (k) => (k === w && tq >= T.win && tq < T.win + 0.5 ? -Math.sin(clamp((tq - T.win) / 0.5) * Math.PI) * 34 : 0);
  for (let k = 0; k < 2; k++) avatar(ctx, k, hop(k), k !== w && tq >= T.win ? 0.55 + 0.45 * (1 - wp) : 1);
  bubble(ctx, 0, fmtV(r, r.g[0]), clamp((tq - T.ga) / 0.22), hop(0), w === 0 ? wp : 0);
  bubble(ctx, 1, fmtV(r, r.g[1]), clamp((tq - T.gk) / 0.22), hop(1), w === 1 ? wp : 0);
  // "who's closer?" call with a 2-second count, then the line
  const ca = clamp((tq - T.gk - 0.25) / 0.2) * (1 - clamp((tq - T.line) / 0.2));
  if (ca > 0) {
    ctx.save(); ctx.globalAlpha *= ca; ctx.fillStyle = CREAM; ctx.font = '900 64px PF900'; ctx.textAlign = 'center'; ctx.fillText("WHO'S CLOSER?", W / 2, 1310);
    const left = Math.ceil(clamp(T.line - tq, 0, 2)); ctx.fillStyle = GOLD; ctx.font = '800 34px Fig800'; ctx.fillText(left >= 2 ? '●  ●' : left === 1 ? '●  ○' : '○  ○', W / 2, 1372); ctx.restore();
  }
  numberLine(ctx, r, tq);
  // result + fact
  if (wp > 0) {
    ctx.save(); ctx.globalAlpha *= wp; const s = 0.85 + 0.15 * back(wp); ctx.translate(W / 2, 1490); ctx.scale(s, s); ctx.textAlign = 'center';
    ctx.fillStyle = P[w].col; ctx.font = '900 56px PF900'; ctx.fillText(`${P[w].name.toUpperCase()} WINS IT  +1`, 0, 0);
    ctx.fillStyle = 'rgba(246,238,223,0.75)'; ctx.font = '700 30px Fig700'; const fl = balanced(ctx, r.fact, 760); fl.forEach((l, j) => ctx.fillText(l, 0, 52 + j * 38)); ctx.restore();
  }
  ctx.restore();
}

function outro(ctx, t, score) {
  scoreBar(ctx, score, 0, [0, 0]);
  const w = score[0] > score[1] ? 0 : 1; const a = easeOut(t / 0.3), s = 0.85 + 0.15 * back(t / 0.35);
  avatar(ctx, w, -Math.abs(Math.sin(t * 5)) * 24 * (t < 1.5 ? 1 : 0), 1); avatar(ctx, 1 - w, 0, 0.5);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 560); ctx.scale(s, s); ctx.textAlign = 'center';
  ctx.fillStyle = P[w].col; ctx.font = '900 110px PF900'; ctx.fillText(`${P[w].name.toUpperCase()} WINS`, 0, 0);
  ctx.fillStyle = GOLD; ctx.font = '900 96px PF900'; ctx.fillText(`${Math.max(...score)}–${Math.min(...score)}`, 0, 120); ctx.restore();
  const b = clamp((t - 0.5) / 0.3); if (b > 0) {
    ctx.save(); ctx.globalAlpha = b; ctx.textAlign = 'center'; ctx.fillStyle = CREAM; ctx.font = '900 54px Fig900'; ctx.fillText('How many did you call right?', W / 2, 1320);
    ctx.font = '800 44px Fig800'; ctx.fillText('Comment your score 👇', W / 2, 1392);
    ctx.fillStyle = MUTED; ctx.font = '700 30px Fig700'; ctx.fillText('Play with friends on GameNightRoom', W / 2, 1470); ctx.restore();
  }
}

function draw(ctx, t) {
  stage(ctx); const i = Math.floor(t / RT); const score = [0, 0]; for (let k = 0; k < Math.min(i, ROUNDS.length); k++) score[winner(ROUNDS[k])]++;
  if (i < ROUNDS.length) round(ctx, t - i * RT, i, score); else outro(ctx, t - ROUNDS.length * RT, score);
}

function events() {
  const ev = [{ t: 0, k: 'open' }];
  ROUNDS.forEach((r, i) => { const b = i * RT; ev.push({ t: b + 0.02, k: 'whoosh' }, { t: b + T.ga, k: 'pop' }, { t: b + T.gk, k: 'pop' }, { t: b + T.gk + 0.9, k: 'tick' }, { t: b + T.gk + 1.9, k: 'tick' }, { t: b + T.ans, k: 'thunk', n: i % 4 }, { t: b + T.win, k: 'ding' }); });
  ev.push({ t: ROUNDS.length * RT, k: 'reveal' }, { t: ROUNDS.length * RT + 0.25, k: 'crown' });
  return ev;
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `cl-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
