// Mic Drop rules explainer in Social Gamebox's hit format (Dec 8, 2026): four players around a comedy-club stage seen
// from above, big word-by-word captions, and real v252 Mic Drop screens (cap/md_cap.py, 4 players, Classics) in a
// true-proportion iPhone. Their "Comedy God" explainer is one of their biggest videos; Mic Drop is our version.
//   node micdrop-explainer.mjs <out.mp4>
//   node micdrop-explainer.mjs <outdir> --stills 1,9
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30, DUR = 30.4;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
font('shrikhand/400Regular/Shrikhand_400Regular.ttf', 'Shrik'); // Mic Drop's display face
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const LIME = '#C5EC3B', CREAM = '#F4EBDD', INK = '#0A0809', DARK = '#120E0F', BRICK = '#2B1F20', MORTAR = '#3D2C2D', MUTE = '#ABA09D';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x) => Math.pow(clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const win = (t, a, b, fi = 0.2, fo = 0.2) => Math.min(easeOut((t - a) / fi), 1 - easeIn((t - (b - fo)) / fo));

// captions (also the narration script, one beat per line in the voice pack)
const CAP = [
  [0.00, 'EVERYONE GETS'], [0.55, 'THE SAME'], [0.95, '*RIDICULOUS*'], [1.60, 'PROMPT'],
  [2.30, 'LIKE…'], [2.80, 'A BAD THING'], [3.35, 'TO YELL'], [3.80, 'DURING A *WEDDING*'],
  [5.10, 'EVERYONE'], [5.55, 'WRITES THEIR'], [6.10, '*FUNNIEST*'], [6.65, 'ANSWER'], [7.10, 'ON THEIR *OWN PHONE*'],
  [8.60, 'THEN TWO'], [9.10, 'ANSWERS GO'], [9.70, '*HEAD TO HEAD*'],
  [10.80, '“IS THE FOOD'], [11.40, 'READY YET?”'], [12.10, '*VS*'], [12.60, '“HE TOLD ME'], [13.20, 'HE WAS SINGLE!”'],
  [14.30, 'EVERYONE ELSE'], [14.90, 'VOTES FOR THE'], [15.50, '*FUNNIER ONE*'],
  [16.70, 'WIN'], [16.95, '*EVERY* VOTE…'], [17.80, 'AND IT’S A'], [18.30, '*MIC DROP!*'],
  [20.20, 'THEN YOU FIND OUT'], [21.00, '*WHO WROTE IT*'],
  [22.30, 'MOST POINTS'], [22.90, '*WINS THE NIGHT*'],
  [24.40, 'PLAY *MIC DROP*'], [25.20, '*FREE*'], [25.60, 'ON'], [25.95, 'GAMENIGHTROOM'], [27.10, 'EVERYONE PLAYS'], [27.70, 'ON THEIR'], [28.05, 'OWN *PHONE*'],
];

// real screens (402×820 content at 2×)
const RUN = process.env.RUN || '/home/claude/cap/out/md/run';
const img = {};
for (const [k, f] of [['write', '028_typed1_Kim'], ['vote', '173_fo3_Ashlee_picked'], ['drop', '181_rev3_06'], ['reveal', '192_rev3_17'], ['night', '306_end11'], ['lobby', '002_lobby2']]) img[k] = await loadImage(path.join(RUN, f + '.png'));
// the writing capture was taken with the input focused (the compact layout) but a headless phone draws no keyboard, so
// add an iOS dark keyboard under it, as the phone would show
{
  const c = createCanvas(804, 1640), g = c.getContext('2d'); g.drawImage(img.write, 0, 0);
  const ky = 1640 - 600; g.fillStyle = '#2B2B2D'; g.fillRect(0, ky, 804, 600);
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']; const kw = 72, kh = 92, gap = 8.4;
  const key = (x, y, w, label, dark) => { g.fillStyle = dark ? '#46464A' : '#6B6B70'; rr(g, x, y, w, kh, 10); g.fill(); g.fillStyle = '#FFFFFF'; g.font = `500 ${label.length > 1 ? 30 : 44}px Fig700`; g.textAlign = 'center'; g.fillText(label, x + w / 2, y + kh / 2 + (label.length > 1 ? 11 : 15)); };
  rows.forEach((r, i) => { const n = r.length; const tot = n * kw + (n - 1) * gap; let x = (804 - tot) / 2; const y = ky + 24 + i * (kh + 24); for (const ch of r) { key(x, y, kw, ch); x += kw + gap; } });
  const y3 = ky + 24 + 2 * (kh + 24); key(8, y3, 104, '⇧', true); key(804 - 112, y3, 104, '⌫', true);
  const y4 = ky + 24 + 3 * (kh + 24); key(8, y4, 170, '123', true); key(186, y4, 432, 'space'); key(626, y4, 170, 'return', true);
  img.write = await loadImage(c.toBuffer('image/png'));
}
// the four players (as in the capture): Kim wrote "He told me he was single!", Leo "Is the food ready yet?"; Ashlee and Oliver vote
const TC = { x: 540, y: 1130 }, RING = 330, AW = 190;
const P = {
  ashlee: { name: 'Ashlee', av: '00-pink-circle', x: TC.x, y: TC.y - RING },
  kim: { name: 'Kim', av: '01-yellow-square', x: TC.x + RING - 20, y: TC.y + 40 },
  leo: { name: 'Leo', av: '02-mint-triangle', x: TC.x, y: TC.y + RING + 30 },
  oliver: { name: 'Oliver', av: '03-blue-diamond', x: TC.x - RING + 20, y: TC.y + 40 },
};
for (const p of Object.values(P)) img[p.av] = await loadImage(path.join(HERE, 'assets/avatars', p.av + '.png'));

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }
function wrap(ctx, text, maxW) { const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); return lines; }

// the club: a brick wall, a spotlight on the stage in the middle
function club(ctx) {
  ctx.fillStyle = DARK; ctx.fillRect(0, 0, W, H);
  const bw = 120, bh = 46;
  for (let r = 0, y = 0; y < H; r++, y += bh) for (let x = (r % 2) * -bw / 2; x < W; x += bw) { ctx.fillStyle = ((r * 7 + x) % 3 === 0) ? '#251A1B' : BRICK; ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6); }
  ctx.fillStyle = 'rgba(10,8,9,0.45)'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(TC.x, TC.y, 40, TC.x, TC.y, 520); g.addColorStop(0, 'rgba(255,236,200,0.20)'); g.addColorStop(0.7, 'rgba(255,236,200,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(197,236,59,0.9)'; ctx.font = '800 28px Fig800'; spaced(ctx, 'GAMENIGHTROOM · MIC DROP', W / 2, 262, 5);
}
function stage(ctx, a) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(255,236,200,0.10)'; ctx.beginPath(); ctx.arc(TC.x, TC.y, 230, 0, 7); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(197,236,59,0.55)'; ctx.setLineDash([14, 12]); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}
function mic(ctx, x, y, s, a, rot = 0) { // a mic on a stand, from above-ish
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.strokeStyle = '#8C8486'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 120); ctx.stroke();
  ctx.fillStyle = '#4A4446'; ctx.beginPath(); ctx.ellipse(0, 124, 54, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#D9D2CF'; rr(ctx, -26, -110, 52, 78, 26); ctx.fill(); ctx.strokeStyle = '#6E6668'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-22, -96 + i * 14); ctx.lineTo(22, -96 + i * 14); ctx.stroke(); }
  ctx.restore();
}
// at 8.3–8.8 everyone slides from the ring into a row at the bottom, like the game's player strip, so the
// face-off bubbles get the middle of the screen
const ROW = { y: 1420, x: { ashlee: 255, kim: 425, leo: 595, oliver: 765 } };
function pos(key, t) { const k = easeOut((t - 8.3) / 0.5); const p = P[key]; return { x: p.x + (ROW.x[key] - p.x) * k, y: p.y + (ROW.y - p.y) * k, z: 1 - 0.22 * k }; }
function avatar(ctx, key, t, { s = 1, dy = 0, a = 1 } = {}) {
  if (a <= 0) return; const p = P[key], q = pos(key, t), im = img[p.av]; const w = AW * s * q.z, h = w * 950 / 800;
  ctx.save(); ctx.globalAlpha = a; ctx.drawImage(im, q.x - w / 2, q.y + dy - h * 0.45, w, h);
  ctx.fillStyle = CREAM; ctx.font = '800 34px Fig800'; ctx.textAlign = 'center'; ctx.fillText(p.name, q.x, q.y + 150 * q.z + 8); ctx.restore();
}
// the prompt card in the middle of the stage
function promptCard(ctx, p, a) {
  if (p <= 0 || a <= 0) return; const s = 0.7 + 0.3 * back(p);
  ctx.save(); ctx.globalAlpha = a * clamp(p * 1.6); ctx.translate(TC.x, TC.y); ctx.scale(s, s); ctx.rotate(-0.03);
  const w = 380, h = 250; ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -w / 2 + 8, -h / 2 + 12, w, h, 26); ctx.fill();
  ctx.fillStyle = INK; rr(ctx, -w / 2, -h / 2, w, h, 26); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = LIME; ctx.stroke();
  ctx.fillStyle = LIME; ctx.font = '800 18px Fig800'; spaced(ctx, 'TONIGHT’S PROMPT', 0, -h / 2 + 46, 4);
  ctx.fillStyle = CREAM; ctx.font = '400 40px Shrik'; ctx.textAlign = 'center';
  ['A bad thing to yell', 'during a wedding'].forEach((l, i) => ctx.fillText(l, 0, -2 + i * 54));
  ctx.restore();
}
// a speech bubble like the game's: cream card, black outline, tail down, byline under the answer
function bubble(ctx, cx, cy, text, p, opts = {}) {
  if (p <= 0) return; const s = 0.6 + 0.4 * back(p); const w = 330, h = 250;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2) * (opts.a ?? 1);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, -w / 2 + 8, -h / 2 + 12, w, h, 24); ctx.fill();
  ctx.fillStyle = opts.win ? LIME : CREAM; rr(ctx, -w / 2, -h / 2, w, h, 24); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-34, h / 2 - 3); ctx.lineTo(0, h / 2 + 36); ctx.lineTo(10, h / 2 - 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = opts.win ? LIME : CREAM; ctx.fillRect(-30, h / 2 - 8, 36, 8);
  ctx.fillStyle = INK; ctx.font = '800 40px Fig800'; ctx.textAlign = 'left';
  wrap(ctx, text, w - 60).forEach((l, i) => ctx.fillText(l, -w / 2 + 30, -h / 2 + 66 + i * 48));
  // byline: "— ?" until the reveal, then the author
  const by = opts.by; ctx.font = '800 26px Fig800';
  if (by) { const bp = clamp(opts.byP ?? 1); ctx.globalAlpha *= bp; ctx.drawImage(img[P[by].av], -w / 2 + 28, h / 2 - 66, 40, 48); ctx.fillText('— ' + P[by].name.toUpperCase(), -w / 2 + 80, h / 2 - 32); }
  else { ctx.fillStyle = 'rgba(10,8,9,0.6)'; ctx.fillText('— ?', -w / 2 + 30, h / 2 - 32); }
  ctx.restore();
}
function sticker(ctx, key, x, y, p, t) { // a voter's face flies from their seat and lands on the bubble they picked
  if (p <= 0) return; const s = 1.5 - 0.5 * easeOut(p); const from = pos(key, t); const k = easeOut(p);
  const fx = from.x + (x - from.x) * k, fy = from.y + (y - from.y) * k - Math.sin(k * Math.PI) * 120;
  ctx.save(); ctx.translate(fx, fy); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2); ctx.rotate(0.15 * (1 - p));
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.drawImage(img[P[key].av], -26, -32, 52, 62); ctx.restore();
}
function vsChip(ctx, p) {
  if (p <= 0) return; const s = back(p); ctx.save(); ctx.translate((BL.x + BR.x) / 2, BL.y); ctx.scale(s, s);
  ctx.fillStyle = LIME; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '400 40px Shrik'; ctx.textAlign = 'center'; ctx.fillText('vs', 0, 12); ctx.restore();
}
function points(ctx, key, text, p, t) {
  if (p <= 0) return; const pl = pos(key, t); const s = back(p);
  ctx.save(); ctx.translate(pl.x, pl.y - 108 - 20 * easeOut(p)); ctx.scale(s, s); ctx.font = '900 34px Fig900'; const tw = ctx.measureText(text).width;
  ctx.fillStyle = LIME; rr(ctx, -tw / 2 - 22, -28, tw + 44, 56, 28); ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(text, 0, 12); ctx.restore();
}

// iPhone at true proportions (screen 402 × 874 pt) with a status bar over the 402×820 capture
const SW = 470, SH = SW * 874 / 402, U = SW / 402, SB = 54 * U, BZ = 0.046 * SW, ED = 0.012 * SW, SR = 0.137 * SW;
function statusBar(ctx, x, y) {
  ctx.fillStyle = '#120E0F'; ctx.fillRect(x, y, SW, SB + 2);
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${17 * U}px Fig700`; ctx.textAlign = 'center'; ctx.fillText('9:41', x + 74 * U, y + 37 * U);
  const rx = x + SW - 30 * U, cy = y + 31 * U;
  rr(ctx, rx - 25 * U, cy - 6.5 * U, 25 * U, 13 * U, 4 * U); ctx.lineWidth = 1.2 * U; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
  rr(ctx, rx - 23 * U, cy - 4.5 * U, 19 * U, 9 * U, 2.5 * U); ctx.fill();
  const wx = rx - 40 * U; ctx.lineCap = 'round';
  [9, 6, 3].forEach((r) => { ctx.beginPath(); ctx.lineWidth = 2.2 * U; ctx.strokeStyle = '#FFFFFF'; ctx.arc(wx, cy + 5 * U, r * U, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke(); });
  for (let i = 0; i < 4; i++) { const bh = (4 + i * 2.6) * U; rr(ctx, rx - 70 * U + i * 5 * U, cy + 5 * U - bh, 3.2 * U, bh, 1 * U); ctx.fill(); }
}
const HL_GAP = 8, HL_LINE = 5;
function phone(ctx, screen, cx, cy, s, a, hl) {
  if (a <= 0 || s <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  const ow = SW + 2 * (BZ + ED), oh = SH + 2 * (BZ + ED), orad = SR + BZ + ED;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, -ow / 2 + 12, -oh / 2 + 26, ow, oh, orad); ctx.fill();
  ctx.fillStyle = '#2C2C30';
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.16, 7, oh * 0.045, 3); ctx.fill(); rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.235, 7, oh * 0.075, 3); ctx.fill();
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.33, 7, oh * 0.075, 3); ctx.fill(); rr(ctx, ow / 2 - 2, -oh / 2 + oh * 0.27, 7, oh * 0.11, 3); ctx.fill();
  const g = ctx.createLinearGradient(-ow / 2, 0, ow / 2, 0); g.addColorStop(0, '#5A5A60'); g.addColorStop(0.5, '#3A3A3F'); g.addColorStop(1, '#5A5A60');
  ctx.fillStyle = g; rr(ctx, -ow / 2, -oh / 2, ow, oh, orad); ctx.fill();
  ctx.fillStyle = '#050505'; rr(ctx, -ow / 2 + ED, -oh / 2 + ED, ow - 2 * ED, oh - 2 * ED, orad - ED); ctx.fill();
  const sx = -SW / 2, sy = -SH / 2; ctx.save(); rr(ctx, sx, sy, SW, SH, SR); ctx.clip();
  statusBar(ctx, sx, sy); const k = SW / 804; ctx.drawImage(img[screen], sx, sy + SB, SW, SH - SB);
  if (hl && hl.p > 0) {
    const [x0, y0, x1, y1] = hl.el; const o = HL_GAP + HL_LINE / 2;
    const ex = sx + x0 * k, ey = sy + SB + y0 * k, ew = (x1 - x0 + 1) * k, eh = (y1 - y0 + 1) * k;
    const z = 0.85 + 0.15 * back(hl.p);
    ctx.save(); ctx.translate(ex + ew / 2, ey + eh / 2); ctx.scale(z, z); ctx.globalAlpha = clamp(hl.p * 2);
    ctx.lineWidth = HL_LINE; ctx.strokeStyle = '#FFD84A'; rr(ctx, -ew / 2 - o, -eh / 2 - o, ew + 2 * o, eh + 2 * o, hl.r + o); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, -0.18 * SW, SH / 2 - 13 * U, 0.36 * SW, 5 * U, 2.5 * U); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#000000'; rr(ctx, -0.135 * SW, sy + 11 * U, 0.27 * SW, 34 * U, 17 * U); ctx.fill();
  ctx.restore();
}

const CAP_MAX = 880;
function captions(ctx, t) {
  let i = -1; for (let k = 0; k < CAP.length; k++) if (t >= CAP[k][0]) i = k; if (i < 0) return;
  const [t0, raw] = CAP[i]; const p = clamp((t - t0) / 0.16); const s = 0.82 + 0.18 * back(p); const parts = raw.split('*');
  ctx.save(); ctx.translate(W / 2, 410); ctx.scale(s, s);
  let size = 112; ctx.font = `400 ${size}px Shrik`; const full = parts.join(''); let tw = ctx.measureText(full).width;
  if (tw > CAP_MAX) { size = Math.floor(size * CAP_MAX / tw); ctx.font = `400 ${size}px Shrik`; tw = ctx.measureText(full).width; }
  let x = -tw / 2; ctx.textAlign = 'left';
  parts.forEach((seg, j) => { if (!seg) return; ctx.lineWidth = size * 0.14; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.strokeText(seg, x, size * 0.34); ctx.fillStyle = j % 2 ? LIME : CREAM; ctx.fillText(seg, x, size * 0.34); x += ctx.measureText(seg).width; });
  ctx.restore();
}

// highlight boxes measured on the captures (capture px)
const EL = { input: { el: [28, 366, 775, 477], r: 26 }, pick: { el: [478, 470, 767, 700], r: 24 } };
function phoneState(t) {
  const H = (e, at) => ({ ...EL[e], p: clamp((t - at) / 0.25) });
  if (t >= 5.0 && t < 8.55) return { a: win(t, 5.0, 8.55, 0.3, 0.3), screen: 'write', hl: H('input', 6.1) };
  if (t >= 16.6 && t < 20.15) return { a: win(t, 16.6, 20.15, 0.3, 0.3), screen: t < 18.3 ? 'vote' : 'drop', hl: t < 18.3 ? H('pick', 16.95) : null, punch: t >= 18.3 ? 1 - clamp((t - 18.3) / 0.25) : 0 };
  if (t >= 22.2) return { a: easeOut((t - 22.2) / 0.3), screen: t < 24.35 ? 'night' : 'lobby', punch: t >= 24.35 ? 1 - clamp((t - 24.35) / 0.22) : 0 };
  return { a: 0 };
}

const BL = { x: 305, y: 1010 }, BR = { x: 720, y: 1010 }; // the two face-off bubbles (right edge 885, clear of the apps' buttons)
function draw(ctx, t) {
  club(ctx);
  const ph = phoneState(t); const sceneA = 1 - clamp(ph.a * 1.6);
  stage(ctx, sceneA * (1 - clamp((t - 8.3) / 0.4)));
  const hop = (at) => (t >= at && t < at + 0.5 ? -Math.sin(clamp((t - at) / 0.5) * Math.PI) * 28 : 0);
  if (sceneA > 0) {
    ctx.save(); ctx.globalAlpha = sceneA;
    // 0–5: the prompt; a mic waits on the stage until the card drops
    mic(ctx, TC.x, TC.y + 10, 1, win(t, 0.2, 2.9, 0.3, 0.25));
    promptCard(ctx, clamp((t - 2.8) / 0.35), 1 - clamp((t - 8.7) / 0.3));
    // 8.6–14.3: head to head; 14.3: the votes; 20.2: the authors
    const fo = t >= 8.6;
    const hd = clamp((t - 8.8) / 0.3); // the prompt stays on screen as the face-off's heading, like the game
    if (hd > 0) { ctx.save(); ctx.globalAlpha *= hd; ctx.fillStyle = LIME; ctx.font = '800 22px Fig800'; spaced(ctx, 'FACE-OFF', W / 2, 700, 5);
      ctx.fillStyle = CREAM; ctx.font = '400 54px Shrik'; ctx.textAlign = 'center'; ctx.fillText('A bad thing to yell', W / 2, 772); ctx.fillText('during a wedding', W / 2, 838); ctx.restore(); }
    if (fo) {
      const winP = clamp((t - 15.5) / 0.25);
      bubble(ctx, BL.x, BL.y, 'Is the food ready yet?', clamp((t - 10.8) / 0.3), { by: t >= 21.0 ? 'leo' : null, byP: (t - 21.0) / 0.3 });
      bubble(ctx, BR.x, BR.y, 'He told me he was single!', clamp((t - 12.6) / 0.3), { win: winP > 0.5, by: t >= 21.2 ? 'kim' : null, byP: (t - 21.2) / 0.3 });
      vsChip(ctx, clamp((t - 12.1) / 0.25));
      points(ctx, 'kim', '+300', clamp((t - 21.5) / 0.3), t);
      points(ctx, 'leo', '+0', clamp((t - 21.6) / 0.3), t);
    }
    const dyA = hop(15.0), dyO = hop(15.3), dyK = hop(21.5) + hop(13.2) * 0.6, dyL = hop(11.4) * 0.6;
    avatar(ctx, 'ashlee', t, { s: 0.5 + 0.5 * back(t / 0.3), dy: dyA });
    avatar(ctx, 'kim', t, { s: 0.5 + 0.5 * back((t - 0.08) / 0.3), dy: dyK });
    avatar(ctx, 'leo', t, { s: 0.5 + 0.5 * back((t - 0.16) / 0.3), dy: dyL });
    avatar(ctx, 'oliver', t, { s: 0.5 + 0.5 * back((t - 0.24) / 0.3), dy: dyO });
    if (t >= 8.6) { sticker(ctx, 'ashlee', BR.x + 110, BR.y + 92, clamp((t - 14.95) / 0.4), t); sticker(ctx, 'oliver', BR.x + 44, BR.y + 100, clamp((t - 15.25) / 0.4), t); }
    ctx.restore();
  }
  if (ph.a > 0) phone(ctx, ph.screen, W / 2, 1150, (0.7 + 0.3 * back(ph.a)) * (1 + 0.06 * (ph.punch || 0)), clamp(ph.a * 1.4), ph.hl);
  const ua = clamp((t - 25.95) / 0.3);
  if (ua > 0) {
    ctx.save(); ctx.translate(W / 2, 532); const s = back(ua); ctx.scale(s, s); ctx.font = '900 40px Fig900'; const tw = ctx.measureText('gamenightroom.com').width;
    ctx.fillStyle = LIME; rr(ctx, -tw / 2 - 32, -32, tw + 64, 64, 32); ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText('gamenightroom.com', 0, 14); ctx.restore();
  }
  captions(ctx, t);
}

function events() {
  return [{ t: 0, k: 'open' }, { t: 0.08, k: 'pop' }, { t: 0.16, k: 'pop' }, { t: 0.24, k: 'pop' }, { t: 0.32, k: 'pop' }, { t: 2.8, k: 'thunk', n: 0 },
    { t: 5.0, k: 'swish' }, { t: 6.1, k: 'tick' }, { t: 8.6, k: 'whoosh' }, { t: 10.8, k: 'pop' }, { t: 12.1, k: 'thunk', n: 1 }, { t: 12.6, k: 'pop' },
    { t: 15.0, k: 'pop' }, { t: 15.3, k: 'pop' }, { t: 15.5, k: 'ding' }, { t: 16.6, k: 'swish' }, { t: 16.95, k: 'tick' }, { t: 18.3, k: 'reveal' },
    { t: 20.2, k: 'whoosh' }, { t: 21.0, k: 'tick' }, { t: 21.2, k: 'tick' }, { t: 21.5, k: 'ding' }, { t: 22.2, k: 'swish' }, { t: 22.9, k: 'crown' }, { t: 24.35, k: 'swish' }, { t: 25.95, k: 'ding' }];
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `md-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) process.exit(1);
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames');
  });
}
