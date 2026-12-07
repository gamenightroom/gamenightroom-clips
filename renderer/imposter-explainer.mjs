// Imposter rules explainer in Social Gamebox's hit format (Dec 7, 2026): a table seen from above, the real avatars,
// big word-by-word captions synced to a vidIQ voiceover, and the real v252 Imposter screens in a phone.
//   node imposter-explainer.mjs <out.mp4>                 picture + music/sfx (the voiceover is added by vidIQ compose)
//   node imposter-explainer.mjs <outdir> --stills 1.5,10.5,...
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30, DUR = 34.3;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/Anton-Regular.ttf'), 'Anton'); // Imposter's display face (from @fontsource/anton)
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const RED = '#D8382C', LINE = '#C52F24', LINE2 = '#B02A20', CREAM = '#FFF1DC', INK = '#2A0B07', YEL = '#FFD84A', NAVY = '#010E43';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills');

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x) => Math.pow(clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const win = (t, a, b, fi = 0.2, fo = 0.2) => Math.min(easeOut((t - a) / fi), 1 - easeIn((t - (b - fo)) / fo));

// ---------------------------------------------------------------- captions, from vidIQ's word timings of the voiceover
const CAP = [
  [0.10, 'EVERYONE'], [0.44, 'KNOWS'], [0.86, 'THE SECRET'], [1.36, 'WORD…'], [2.12, 'EXCEPT'], [2.84, '*ONE OF YOU*'],
  [4.00, 'PASS'], [4.28, 'ONE PHONE'], [4.82, 'AROUND'], [5.16, 'AND'], [5.66, 'HOLD TO OPEN'], [6.54, 'YOUR FILE'],
  [7.44, 'MOST OF YOU'], [7.96, 'GET THE WORD'], [9.10, 'HERE, IT’S'], [10.06, '*LOBSTER*'],
  [11.16, 'BUT ONE'], [11.62, 'PLAYER IS'], [12.26, 'THE *IMPOSTER*'], [12.98, 'WITH ONLY'], [13.92, 'A *HINT*'],
  [15.08, 'HERE, IT’S'], [15.94, '*LEO*'],
  [16.64, 'NOW GO'], [16.98, 'AROUND THE CIRCLE'], [17.98, 'ONE WORD'], [18.68, 'EACH'],
  [19.56, 'LEO HAS TO'], [20.34, '*BLUFF*'], [20.84, 'WITHOUT'], [21.68, 'KNOWING'], [22.08, 'THE WORD'],
  [23.18, 'THEN'], [23.82, 'COUNT TO'], [24.12, '*THREE*'], [24.60, 'AND EVERYONE'], [25.44, '*POINTS*'],
  [26.40, '*CAUGHT!*'], [27.22, 'THE WORD WAS'], [28.06, '*LOBSTER*'],
  [29.00, 'PLAY IMPOSTER'], [29.70, '*FREE*'], [30.10, 'ON'], [30.52, 'GAMENIGHTROOM'], [31.70, 'ONE PHONE'], [32.70, '*NO APP*'],
];

// ---------------------------------------------------------------- the table and the players (the real v252 seating)
const TC = { x: 540, y: 1090 }, TR = 215, RING = 310;
const P = {
  ashlee: { name: 'Ashlee', av: '00-pink-circle', x: TC.x, y: TC.y - RING },
  kim: { name: 'Kim', av: '01-yellow-square', x: TC.x + RING, y: TC.y },
  leo: { name: 'Leo', av: '02-mint-triangle', x: TC.x, y: TC.y + RING },
  oliver: { name: 'Oliver', av: '03-blue-diamond', x: TC.x - RING, y: TC.y },
};
const ORDER = ['oliver', 'ashlee', 'kim', 'leo']; // Oliver goes first, then clockwise (as in the real capture)

const img = {};
for (const p of Object.values(P)) img[p.av] = await loadImage(path.join(HERE, 'assets/avatars', p.av + '.png'));
// full-height captures (402×820 content, 2×) from cap/imp820_cap.py: they sit under a 54pt status bar in a true-proportion iPhone
const SCR = process.env.SCR || '/home/claude/cap/out/imp820';
for (const s of ['word_ashlee', 'imposter_leo', 'reveal', 'lobby']) img[s] = await loadImage(path.join(SCR, s + '.png'));

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

function wall(ctx) {
  ctx.fillStyle = RED; ctx.fillRect(0, 0, W, H);
  for (let y = 40, i = 0; y < H; y += 44, i++) { ctx.fillStyle = i % 4 === 0 ? LINE2 : LINE; ctx.fillRect(0, y, W, i % 4 === 0 ? 4 : 2); }
  ctx.fillStyle = 'rgba(150,28,20,0.55)'; ctx.font = '400 40px Anton'; ctx.textAlign = 'left';
  [[7, 216], [6, 568], [5, 920], [4, 1272], [3, 1624]].forEach(([n, y]) => { ctx.fillText(`${n}’`, 26, y); ctx.textAlign = 'right'; ctx.fillText(`${n}’`, W - 26, y); ctx.textAlign = 'left'; });
}

function table(ctx, a) {
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(60,8,4,0.28)'; ctx.beginPath(); ctx.ellipse(TC.x, TC.y + 16, TR + 8, TR + 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7A1F17'; ctx.beginPath(); ctx.arc(TC.x, TC.y, TR, 0, 7); ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#9C2B20'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,241,220,0.12)'; ctx.beginPath(); ctx.arc(TC.x, TC.y, TR - 34, 0, 7); ctx.stroke();
  ctx.restore();
}

function avatar(ctx, key, t, { s = 1, dx = 0, dy = 0, a = 1 } = {}) {
  const p = P[key], im = img[p.av];
  const w = 200 * s, h = w * 950 / 800;
  ctx.save(); ctx.globalAlpha = a;
  ctx.drawImage(im, p.x + dx - w / 2, p.y + dy - h * (107.5 / 237), w, h);
  ctx.fillStyle = CREAM; ctx.font = '800 34px Fig800'; ctx.textAlign = 'center';
  ctx.fillText(p.name, p.x + dx, p.y + dy + 128);
  ctx.restore();
}

function bubble(ctx, x, y, text, p, { color = NAVY, size = 46, think = false, below = false } = {}) {
  if (p <= 0) return;
  const s = 0.6 + 0.4 * back(p);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2);
  ctx.font = `900 ${size}px Fig900, Emoji`; const tw = ctx.measureText(text).width; const bw = tw + 56, bh = size + 40;
  ctx.fillStyle = 'rgba(60,8,4,0.25)'; rr(ctx, -bw / 2, -bh / 2 + 6, bw, bh, bh / 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fill();
  const ty = below ? -bh / 2 : bh / 2, dir = below ? -1 : 1;
  if (think) { [[10, 16], [-4, 34]].forEach(([ox, oy], i) => { ctx.beginPath(); ctx.arc(ox, ty + dir * oy, 10 - i * 4, 0, 7); ctx.fill(); }); }
  else { ctx.beginPath(); ctx.moveTo(-16, ty - dir * 2); ctx.lineTo(16, ty - dir * 2); ctx.lineTo(0, ty + dir * 26); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function badge(ctx, x, y, n, p) {
  if (p <= 0) return; const s = back(p);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = CREAM; ctx.stroke();
  ctx.fillStyle = CREAM; ctx.font = '400 38px Anton'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), 0, 2); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function arrow(ctx, x0, y0, x1, y1, p) {
  if (p <= 0) return; const k = easeOut(p); const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.strokeStyle = YEL; ctx.fillStyle = YEL; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(60,8,4,0.35)'; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x - Math.cos(ang) * 26, y - Math.sin(ang) * 26); ctx.stroke();
  ctx.translate(x, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-40, -30); ctx.lineTo(-40, 30); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function tag(ctx, x, y, text, p) {
  if (p <= 0) return; const s = back(p);
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.06); ctx.scale(s, s);
  ctx.font = '400 40px Anton'; const tw = ctx.measureText(text).width;
  ctx.fillStyle = INK; rr(ctx, -tw / 2 - 18, -30, tw + 36, 58, 10); ctx.fill();
  ctx.fillStyle = YEL; ctx.textAlign = 'center'; ctx.fillText(text, 0, 15);
  ctx.restore();
}

function drop(ctx, x, y, a) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#8ED6FF';
  ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.quadraticCurveTo(x - 17, y - 2, x - 15, y + 8); ctx.arc(x, y + 8, 15, Math.PI, 0, true); ctx.quadraticCurveTo(x + 17, y - 2, x, y - 26); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(x - 5, y + 6, 3.5, 6, 0, 0, 7); ctx.fill(); ctx.restore();
}

// the phone: an iPhone at true proportions (screen 402 × 874 pt), traced from Aman's reference frame:
// thin black bezel, titanium edge, Dynamic Island, side buttons, home indicator. The real screen sits under a status bar.
const SW = 470, SH = SW * 874 / 402, U = SW / 402, SB = 54 * U, BZ = 0.046 * SW, ED = 0.012 * SW, SR = 0.137 * SW;
function statusBar(ctx, x, y) {
  ctx.fillStyle = '#1C0806'; ctx.fillRect(x, y, SW, SB + 2);
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${17 * U}px Fig700`; ctx.textAlign = 'center'; ctx.fillText('9:41', x + 74 * U, y + 37 * U);
  const rx = x + SW - 30 * U, cy = y + 31 * U; // battery, wifi, signal from the right
  rr(ctx, rx - 25 * U, cy - 6.5 * U, 25 * U, 13 * U, 4 * U); ctx.lineWidth = 1.2 * U; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
  rr(ctx, rx - 23 * U, cy - 4.5 * U, 19 * U, 9 * U, 2.5 * U); ctx.fill();
  rr(ctx, rx + 1.5 * U, cy - 2.5 * U, 2 * U, 5 * U, 1 * U); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill(); ctx.fillStyle = '#FFFFFF';
  const wx = rx - 40 * U; ctx.lineCap = 'round';
  [9, 6, 3].forEach((r, i) => { ctx.beginPath(); ctx.lineWidth = 2.2 * U; ctx.strokeStyle = '#FFFFFF'; ctx.arc(wx, cy + 5 * U, r * U, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke(); });
  for (let i = 0; i < 4; i++) { const bh = (4 + i * 2.6) * U; rr(ctx, rx - 70 * U + i * 5 * U, cy + 5 * U - bh, 3.2 * U, bh, 1 * U); ctx.fill(); }
}
function phone(ctx, screen, cx, cy, s, a, hl) {
  if (a <= 0 || s <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  const ow = SW + 2 * (BZ + ED), oh = SH + 2 * (BZ + ED), orad = SR + BZ + ED;
  ctx.fillStyle = 'rgba(40,4,2,0.38)'; rr(ctx, -ow / 2 + 12, -oh / 2 + 26, ow, oh, orad); ctx.fill(); // shadow
  // side buttons (action + volume on the left, power on the right)
  ctx.fillStyle = '#2C2C30';
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.16, 7, oh * 0.045, 3); ctx.fill();
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.235, 7, oh * 0.075, 3); ctx.fill();
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.33, 7, oh * 0.075, 3); ctx.fill();
  rr(ctx, ow / 2 - 2, -oh / 2 + oh * 0.27, 7, oh * 0.11, 3); ctx.fill();
  // titanium edge, then the black bezel
  const g = ctx.createLinearGradient(-ow / 2, 0, ow / 2, 0); g.addColorStop(0, '#5A5A60'); g.addColorStop(0.5, '#3A3A3F'); g.addColorStop(1, '#5A5A60');
  ctx.fillStyle = g; rr(ctx, -ow / 2, -oh / 2, ow, oh, orad); ctx.fill();
  ctx.fillStyle = '#050505'; rr(ctx, -ow / 2 + ED, -oh / 2 + ED, ow - 2 * ED, oh - 2 * ED, orad - ED); ctx.fill();
  // the screen
  const sx = -SW / 2, sy = -SH / 2;
  ctx.save(); rr(ctx, sx, sy, SW, SH, SR); ctx.clip();
  statusBar(ctx, sx, sy);
  const ch = SH - SB, k = SW / 804;
  ctx.drawImage(img[screen], sx, sy + SB, SW, ch);
  if (hl && hl.p > 0) {
    const [x0, y0, x1, y1] = hl.box; const q = back(hl.p);
    const bx = sx + x0 * k, by = sy + SB + y0 * k, bw = (x1 - x0) * k, bh = (y1 - y0) * k;
    ctx.save(); ctx.translate(bx + bw / 2, by + bh / 2); ctx.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q); ctx.globalAlpha = clamp(hl.p * 2);
    ctx.lineWidth = 7; ctx.strokeStyle = YEL; rr(ctx, -bw / 2, -bh / 2, bw, bh, 14); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, -0.18 * SW, SH / 2 - 13 * U, 0.36 * SW, 5 * U, 2.5 * U); ctx.fill(); // home indicator
  ctx.restore();
  ctx.fillStyle = '#000000'; rr(ctx, -0.135 * SW, sy + 11 * U, 0.27 * SW, 34 * U, 17 * U); ctx.fill(); // Dynamic Island
  ctx.restore();
}

function captions(ctx, t) {
  let i = -1; for (let k = 0; k < CAP.length; k++) if (t >= CAP[k][0]) i = k;
  if (i < 0) return;
  const [t0, raw] = CAP[i]; const p = clamp((t - t0) / 0.16);
  const s = 0.82 + 0.18 * back(p);
  const parts = raw.split('*'); // *word* = yellow
  ctx.save(); ctx.translate(W / 2, 395); ctx.scale(s, s);
  let size = 132; ctx.font = `400 ${size}px Anton`;
  const full = parts.join(''); let tw = ctx.measureText(full).width;
  if (tw > 940) { size = Math.floor(size * 940 / tw); ctx.font = `400 ${size}px Anton`; tw = ctx.measureText(full).width; }
  let x = -tw / 2; ctx.textAlign = 'left';
  parts.forEach((seg, j) => {
    if (!seg) return;
    ctx.lineWidth = size * 0.12; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.strokeText(seg, x, size * 0.36);
    ctx.fillStyle = j % 2 ? YEL : CREAM; ctx.fillText(seg, x, size * 0.36);
    x += ctx.measureText(seg).width;
  });
  ctx.restore();
}

function topLabel(ctx) {
  ctx.save(); ctx.fillStyle = 'rgba(255,241,220,0.82)'; ctx.font = '800 30px Fig800';
  const text = 'GAMENIGHTROOM · IMPOSTER'; const chars = [...text]; const ws = chars.map((c) => ctx.measureText(c).width);
  const tot = ws.reduce((a, b) => a + b, 0) + 5 * (chars.length - 1); let x = W / 2 - tot / 2; ctx.textAlign = 'left';
  chars.forEach((c, i) => { ctx.fillText(c, x, 262); x += ws[i] + 5; }); ctx.restore();
}

// ---------------------------------------------------------------- the scene
function draw(ctx, t) {
  wall(ctx); topLabel(ctx);
  // where the phone is on screen: S2–S3 (7.35–15.3), S7–S8 (26.4–end)
  const phoneIn = t >= 7.3 && t < 15.45 ? win(t, 7.35, 15.4, 0.35, 0.35) : t >= 26.35 ? easeOut((t - 26.4) / 0.35) : 0;
  const tableA = 1 - 0.85 * phoneIn;
  table(ctx, tableA);

  // players
  const pop = (k) => easeOut((t - 0.0 - k * 0.1) / 0.3);
  const leoJit = t >= 20.3 && t < 23.1 ? Math.sin(t * 46) * 5 : t >= 2.84 && t < 3.9 ? Math.sin(t * 40) * 4 : 0;
  const leoHop = t >= 15.94 && t < 16.5 ? -Math.sin(clamp((t - 15.94) / 0.5) * Math.PI) * 30 : 0;
  ['ashlee', 'kim', 'leo', 'oliver'].forEach((k, i) => {
    const p = pop(i); if (p <= 0) return;
    let s = 0.5 + 0.5 * back(p);
    if (k === 'leo' && t >= 26.0 && t < 26.4) s *= 1 - 0.1 * Math.sin(clamp((t - 26) / 0.4) * Math.PI);
    avatar(ctx, k, t, { s, dx: k === 'leo' ? leoJit : 0, dy: k === 'leo' ? leoHop : 0, a: tableA });
  });

  if (phoneIn < 0.98) {
    ctx.save(); ctx.globalAlpha = 1 - phoneIn;
    // S0 · the word in three heads, ??? in Leo's
    const sw = win(t, 1.36, 4.15, 0.25, 0.25);
    if (sw > 0) {
      [['ashlee', 0], ['kim', 0.08], ['oliver', 0.16]].forEach(([k, d]) => { const q = clamp((t - 1.36 - d) / 0.3) * sw; const p = P[k]; bubble(ctx, p.x, p.y - 158, 'LOBSTER', q, { think: true }); });
      bubble(ctx, P.leo.x + 190, P.leo.y - 70, '???', clamp((t - 2.84) / 0.3) * sw, { think: true, color: RED, size: 54 });
    }
    // S1 · one phone goes around (Ashlee, Kim, Leo, Oliver)
    if (t >= 3.95 && t < 7.4) {
      const stops = ['ashlee', 'kim', 'leo', 'oliver'].map((k) => P[k]); const t0 = 4.0, seg = 0.62;
      const u = (t - t0) / seg; const i = Math.max(0, Math.min(3, Math.floor(u)));
      const from = i === 0 ? TC : stops[i - 1], to = stops[i]; const k = easeOut(clamp((u - i) / 0.55));
      const tx = from.x + (to.x - from.x) * k, ty = from.y + (to.y - from.y) * k;
      const toward = (pt) => ({ x: pt.x + (TC.x - pt.x) * 0.42, y: pt.y + (TC.y - pt.y) * 0.42 });
      const pp = i === 0 && u < 0.55 ? { x: tx, y: ty } : (() => { const a = i === 0 ? TC : toward(stops[i - 1]); const b = toward(to); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; })();
      const a = win(t, 3.95, 7.4, 0.2, 0.25);
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(pp.x, pp.y); ctx.rotate(-0.12);
      const glow = 0.5 + 0.5 * Math.sin(t * 12);
      ctx.fillStyle = `rgba(255,216,74,${0.25 + 0.2 * glow})`; ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fill();
      ctx.fillStyle = '#121012'; rr(ctx, -34, -58, 68, 116, 14); ctx.fill(); ctx.fillStyle = RED; rr(ctx, -27, -48, 54, 96, 9); ctx.fill();
      ctx.fillStyle = '#EAD29A'; rr(ctx, -19, -22, 38, 30, 4); ctx.fill();
      ctx.restore();
    }
    // S3 end · it's Leo
    const leoTag = t >= 15.94 && t < 26.4 ? clamp((t - 15.94) / 0.3) : 0;
    tag(ctx, P.leo.x - 178, P.leo.y + 30, 'IMPOSTER', leoTag);
    if (t >= 15.94 && t < 17.0) arrow(ctx, P.leo.x + 300, P.leo.y - 260, P.leo.x + 70, P.leo.y - 70, clamp((t - 15.94) / 0.3) * (1 - clamp((t - 16.7) / 0.3)));
    // S4 · one word each, clockwise from Oliver
    const clues = [['oliver', 'Claws', 17.24], ['ashlee', 'Red', 17.98], ['kim', 'Maine', 18.68]];
    const clueA = win(t, 17.2, 23.15, 0.2, 0.3);
    clues.forEach(([k, w, ts], i) => {
      const p = P[k]; const q = clamp((t - ts) / 0.3) * clueA;
      badge(ctx, p.x - 92, p.y - 92, i + 1, q);
      bubble(ctx, p.x, p.y - 165, w, q);
    });
    // S5 · Leo bluffs
    badge(ctx, P.leo.x - 92, P.leo.y - 92, 4, clamp((t - 20.34) / 0.3) * clueA);
    bubble(ctx, P.leo.x + 215, P.leo.y - 115, '…Popcorn?', clamp((t - 20.34) / 0.3) * clueA, { size: 44 });
    drop(ctx, P.leo.x + 62, P.leo.y - 80 + ((t - 20.6) % 1.2) * 20, t >= 20.6 && t < 23.1 ? 1 : 0);
    [['oliver', 21.68], ['ashlee', 21.78], ['kim', 21.88]].forEach(([k, ts]) => {
      const p = P[k], q = clamp((t - ts) / 0.25) * win(t, 21.6, 23.15, 0.1, 0.3); if (q <= 0) return;
      ctx.save(); ctx.globalAlpha *= clamp(q * 2); ctx.font = '84px Emoji'; ctx.textAlign = 'center';
      const s = back(q); ctx.translate(p.x + 88, p.y - 70); ctx.scale(s, s); ctx.fillText('🤨', 0, 28); ctx.restore();
    });
    // S6 · count to three, point
    [['3', 23.82], ['2', 24.26], ['1', 24.70]].forEach(([n, ts], i, arr) => {
      const end = i < 2 ? arr[i + 1][1] : 25.1; if (t < ts || t >= end) return;
      const q = clamp((t - ts) / 0.18);
      ctx.save(); ctx.translate(TC.x, TC.y); const s = 0.6 + 0.4 * back(q); ctx.scale(s, s);
      ctx.font = '400 230px Anton'; ctx.textAlign = 'center'; ctx.lineWidth = 22; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      ctx.strokeText(n, 0, 82); ctx.fillStyle = CREAM; ctx.fillText(n, 0, 82); ctx.restore();
    });
    const pa = t >= 25.0 && t < 26.45 ? 1 : 0;
    if (pa) {
      arrow(ctx, P.oliver.x + 70, P.oliver.y + 60, P.leo.x - 80, P.leo.y - 30, (t - 25.0) / 0.35);
      arrow(ctx, P.ashlee.x, P.ashlee.y + 150, P.leo.x, P.leo.y - 100, (t - 25.08) / 0.4);
      arrow(ctx, P.kim.x - 70, P.kim.y + 60, P.leo.x + 80, P.leo.y - 30, (t - 25.16) / 0.35);
    }
    ctx.restore();
  }

  // the phone scenes
  if (phoneIn > 0) {
    let screen = 'word_ashlee', hl = null, punch = 0;
    if (t < 16) {
      if (t >= 12.26) { screen = 'imposter_leo'; punch = 1 - clamp((t - 12.26) / 0.22); hl = { box: [250, 762, 556, 824], p: clamp((t - 13.92) / 0.25) }; }
      else hl = { box: [205, 634, 600, 780], p: clamp((t - 10.06) / 0.25) };
    } else if (t < 29.0) { screen = 'reveal'; hl = { box: [218, 1004, 584, 1132], p: clamp((t - 28.06) / 0.25) }; punch = 1 - clamp((t - 26.4) / 0.25); }
    else { screen = 'lobby'; punch = 1 - clamp((t - 29.0) / 0.2); }
    const s = (0.7 + 0.3 * back(phoneIn)) * (1 + 0.05 * punch);
    phone(ctx, screen, W / 2, 1118, s, clamp(phoneIn * 1.4), hl);
  }
  // the address, once it's said
  const ua = clamp((t - 30.52) / 0.3);
  if (ua > 0) {
    ctx.save(); ctx.translate(W / 2, 506); const s = back(ua); ctx.scale(s, s);
    ctx.font = '900 40px Fig900'; const tw = ctx.measureText('gamenightroom.com').width;
    ctx.fillStyle = CREAM; rr(ctx, -tw / 2 - 30, -36, tw + 60, 68, 34); ctx.fill();
    ctx.fillStyle = RED; ctx.textAlign = 'center'; ctx.fillText('gamenightroom.com', 0, 14); ctx.restore();
  }
  captions(ctx, t);
}

// ---------------------------------------------------------------- sound (music + effects; the voice comes in at compose)
function events() {
  return [
    { t: 0.0, k: 'open' }, { t: 0.08, k: 'pop' },
    { t: 1.36, k: 'pop' }, { t: 2.84, k: 'tick' },
    { t: 4.0, k: 'whoosh' }, ...[0, 1, 2, 3].map((i) => ({ t: +(4.35 + i * 0.62).toFixed(2), k: 'tick' })),
    { t: 7.35, k: 'swish' }, { t: 10.06, k: 'thunk', n: 0 }, { t: 12.26, k: 'thunk', n: 1 }, { t: 13.92, k: 'thunk', n: 2 },
    { t: 15.1, k: 'whoosh' }, { t: 15.94, k: 'pop' },
    { t: 17.24, k: 'thunk', n: 0 }, { t: 17.98, k: 'thunk', n: 1 }, { t: 18.68, k: 'thunk', n: 2 }, { t: 20.34, k: 'thunk', n: 3 },
    { t: 21.68, k: 'tick' }, { t: 23.82, k: 'beep' }, { t: 24.26, k: 'beep' }, { t: 24.7, k: 'beep2' }, { t: 25.0, k: 'swish' },
    { t: 26.4, k: 'reveal' }, { t: 29.0, k: 'swish' }, { t: 30.52, k: 'ding' },
  ];
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `imp-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    // music and effects sit about 9 dB under where they'd be alone, so the voiceover (added by vidIQ compose) sits on top
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=-9dB', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames');
  });
}
