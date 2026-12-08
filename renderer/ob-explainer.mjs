// Opening Bid rules explainer in Social Gamebox's hit format (Dec 7, 2026): two players at an auction table seen from
// above, big word-by-word captions synced to a vidIQ voiceover, and real v252 Opening Bid screens in a true-proportion iPhone.
//   node ob-explainer.mjs <out.mp4>              picture + music/sfx (the voice is laid on by vidIQ compose)
//   node ob-explainer.mjs <outdir> --stills 1,9
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30, DUR = 34.2;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/PlayfairDisplay-900-lnum.ttf'), 'PF900');
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/PlayfairDisplay-700-lnum.ttf'), 'PF700');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const STAGE = '#2a0f17', DEEP = '#1c080d', GOLD = '#e9c46a', CREAM = '#f6ead8', RED = '#B3262E', INK = '#170609';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x) => Math.pow(clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const win = (t, a, b, fi = 0.2, fo = 0.2) => Math.min(easeOut((t - a) / fi), 1 - easeIn((t - (b - fo)) / fo));

// captions from vidIQ's word timings of the voiceover (job_09d22cc5…)
const CAP = [
  [0.00, 'EVERYONE'], [0.26, 'GETS *$20*'], [1.04, 'TO BUILD'], [1.74, 'THE BEST'], [2.26, '*LINEUP*'],
  [3.12, 'PICK A'], [3.40, 'CATEGORY'], [4.30, 'TONIGHT,'], [4.82, 'IT’S'], [5.02, '*DRIVE-THRU ORDERS*'],
  [6.40, 'ONE ITEM'], [6.84, 'AT A TIME'], [7.28, 'GOES UP'], [7.72, 'FOR *AUCTION*'], [8.22, 'AND YOU'], [8.66, 'BID ON'], [9.10, 'YOUR OWN *PHONE*'],
  [10.40, 'AN EGG'], [10.74, '*McMUFFIN*'], [11.14, 'COMES UP'], [11.78, 'AND THE'], [12.02, '*BIDDING WAR*'], [12.52, 'STARTS'],
  [13.58, '*$3*'], [14.10, '*$5*'], [14.84, '*$7*'], [15.56, '*$9*'], [16.48, 'THEN KIM'], [16.90, 'JUMPS TO'], [17.22, '*$12!*'],
  [18.80, '*SOLD!*'], [19.18, 'BUT NOW'], [20.28, 'KIM ONLY'], [20.68, 'HAS *$8*'], [21.28, 'FOR TWO'], [22.08, 'MORE PICKS'],
  [23.10, 'SO ASHLEE'], [23.86, 'GRABS THE'], [24.30, '*BURGERS*'], [24.54, 'FOR *CHEAP*'],
  [25.40, 'THREE PICKS'], [25.88, 'EACH'], [26.26, 'AND THE'], [26.50, '*CURTAIN CALL*'], [27.04, 'CROWNS THE'], [27.60, 'BEST *LINEUP*'],
  [28.92, 'PLAY *OPENING BID*'], [29.80, '*FREE*'], [30.16, 'ON'], [30.50, 'GAMENIGHTROOM'], [31.56, 'EVERYONE PLAYS'], [32.16, 'ON THEIR'], [32.50, 'OWN *PHONE*'],
];

// screens: full-height captures (402×820 content, 2×) from cap/ob820_cap.py
const RUN = process.env.RUN || '/home/claude/cap/out/ob820/run';
const LOG = JSON.parse(fs.readFileSync(path.join(RUN, 'log.json'), 'utf8')); const BY = Object.fromEntries(LOG.filter((e) => e.f).map((e) => [e.tag, e.f]));
const img = {};
for (const [k, tag] of [['lobby', 'lobby'], ['lot', 'L2_card'], ['wins', 'end00']]) img[k] = await loadImage(path.join(RUN, BY[tag]));
// Layout (Dec 7 clean-up): every gap is measured. Avatar body is a 186 px circle centred on (x, y); its shadow ends at y + 137.
// Under it: name (cap top y + 154), budget tag (y + 206…268), three lineup rows (centres y + 322, 392, 462).
// Above it: bid bubbles and the "2 picks left" pill hang from a point 12 px above the body.
const P = {
  ashlee: { name: 'Ashlee', av: '00-pink-circle', x: 250, y: 880 },
  kim: { name: 'Kim', av: '01-yellow-square', x: 830, y: 880 },
};
for (const p of Object.values(P)) img[p.av] = await loadImage(path.join(HERE, 'assets/avatars', p.av + '.png'));
const TC = { x: 540, y: 880 }, AW = 220, BODY = 94, ROW0 = 322, ROWS = 70;

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }

function stage(ctx) {
  ctx.fillStyle = STAGE; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 700, 60, W / 2, 800, 900); g.addColorStop(0, 'rgba(233,196,106,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const side of [0, 1]) { // curtains at the edges, as in the game
    for (let i = 0; i < 6; i++) {
      const x = side ? W - 84 + i * 14 : i * 14; const cg = ctx.createLinearGradient(x, 0, x + 14, 0);
      cg.addColorStop(0, '#5a0d14'); cg.addColorStop(0.5, '#8e1a22'); cg.addColorStop(1, '#4a0a10'); ctx.fillStyle = cg; ctx.fillRect(x, 0, 14, H);
    }
  }
  ctx.fillStyle = 'rgba(233,196,106,0.85)'; ctx.font = '800 28px Fig800'; spaced(ctx, 'GAMENIGHTROOM · OPENING BID', W / 2, 262, 5);
}

function table(ctx, a) {
  if (a <= 0) return; const R = 172; // clears both avatars by 20 px
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(TC.x, TC.y + 16, R + 6, R + 6, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(TC.x - 45, TC.y - 55, 20, TC.x, TC.y, R); g.addColorStop(0, '#5b2a1c'); g.addColorStop(1, '#3a170f');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(TC.x, TC.y, R, 0, 7); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.globalAlpha = a * 0.8; ctx.stroke(); ctx.restore();
}

function avatar(ctx, key, { s = 1, dy = 0, a = 1, dx = 0 } = {}) {
  if (a <= 0) return; const p = P[key], im = img[p.av]; const w = AW * s, h = w * 950 / 800;
  ctx.save(); ctx.globalAlpha = a; ctx.drawImage(im, p.x + dx - w / 2, p.y + dy - h * (107.5 / 237), w, h);
  ctx.fillStyle = CREAM; ctx.font = '800 36px Fig800'; ctx.textAlign = 'center'; ctx.fillText(p.name, p.x + dx, p.y + 180); ctx.restore();
}

function budget(ctx, key, v, flash, p) {
  if (p <= 0) return; const x = P[key].x, y = P[key].y + 237; const s = back(p);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = flash > 0 ? `rgba(179,38,46,${0.35 + 0.65 * flash})` : 'rgba(23,6,9,0.85)'; rr(ctx, -80, -31, 160, 62, 31); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '900 42px PF900'; ctx.textAlign = 'center'; ctx.fillText(`$${v}`, 0, 15); ctx.restore();
}

function chip(ctx, x, y, label, price, p) {
  if (p <= 0) return; const s = 0.7 + 0.3 * back(p);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2);
  ctx.font = '800 25px Fig800'; const tw = ctx.measureText(label).width;
  ctx.font = '900 30px PF900'; const pw = ctx.measureText(`$${price}`).width;
  const w = 20 + tw + 24 + pw + 20; // same 20 px inside both ends
  ctx.fillStyle = 'rgba(246,234,216,0.96)'; rr(ctx, -w / 2, -28, w, 56, 14); ctx.fill();
  ctx.fillStyle = INK; ctx.font = '800 25px Fig800'; ctx.textAlign = 'left'; ctx.fillText(label, -w / 2 + 20, 9);
  ctx.fillStyle = RED; ctx.font = '900 30px PF900'; ctx.textAlign = 'right'; ctx.fillText(`$${price}`, w / 2 - 20, 10); ctx.restore();
}

function slot(ctx, x, y, p) { if (p <= 0) return; ctx.save(); ctx.globalAlpha = 0.5 * p; ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; rr(ctx, x - 130, y - 28, 260, 56, 14); ctx.stroke(); ctx.restore(); }

// bid bubble hangs from a tip 12 px above the avatar's body and grows upward from there, so it never touches the avatar
function bid(ctx, key, text, p, big, dy) {
  if (p <= 0) return; const pl = P[key]; const s = 0.6 + 0.4 * back(p) + (big ? 0.16 : 0);
  ctx.save(); ctx.translate(pl.x, pl.y - BODY - 12 + dy); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2.2);
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(-14, -30); ctx.lineTo(14, -30); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -92, 64, 0, 7); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#b8892f'; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '900 52px PF900'; ctx.textAlign = 'center'; ctx.fillText(text, 0, -92 + 18); ctx.restore();
}

function pill(ctx, key, text, a, dy = 0) {
  if (a <= 0) return; const pl = P[key];
  ctx.save(); ctx.globalAlpha *= a; ctx.font = '800 28px Fig800'; const tw = ctx.measureText(text).width; const w = tw + 48, h = 52;
  const cy = pl.y - BODY - 18 - h / 2 + dy;
  ctx.fillStyle = RED; rr(ctx, pl.x - w / 2, cy - h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(text, pl.x, cy + 10); ctx.restore();
}

const BIDS = [12.24, 13.58, 14.10, 14.84, 15.56, 17.22];
function lotCard(ctx, t, a) {
  if (a <= 0) return; const p = easeOut((t - 10.74) / 0.35);
  let high = 1; [1, 3, 5, 7, 9, 12].forEach((v, i) => { if (t >= BIDS[i]) high = v; });
  const last = BIDS.filter((v) => v <= t).pop(); const bump = last ? 1 + 0.1 * (1 - easeOut((t - last) / 0.25)) : 1;
  const sp = clamp((t - 18.8) / 0.22); const k = 0.8 + 0.2 * back(p);
  const CW = 300, CH = 236; // inside: eyebrow, name, label, price, each 18–24 px apart; 30 px from the top and bottom edges
  ctx.save(); ctx.translate(TC.x, TC.y); ctx.scale(k, k); ctx.globalAlpha = a * clamp(p * 1.5);
  ctx.fillStyle = INK; rr(ctx, -CW / 2, -CH / 2, CW, CH, 22); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.save(); ctx.globalAlpha *= 1 - sp; // the card dims under the SOLD stamp so nothing reads through it
  ctx.fillStyle = 'rgba(233,196,106,0.8)'; ctx.font = '800 17px Fig800'; spaced(ctx, 'DRIVE-THRU ORDERS', 0, -76, 3);
  ctx.textAlign = 'center'; ctx.fillStyle = CREAM; ctx.font = '900 34px PF900'; ctx.fillText('Egg McMuffin', 0, -30);
  ctx.fillStyle = 'rgba(233,196,106,0.8)'; ctx.font = '800 15px Fig800'; spaced(ctx, t >= 13.58 ? 'HIGH BID' : 'OPENING BID', 0, 10, 3);
  ctx.save(); ctx.translate(0, 59); ctx.scale(bump, bump); ctx.textAlign = 'center'; ctx.fillStyle = GOLD; ctx.font = '900 64px PF900'; ctx.fillText(`$${high}`, 0, 23); ctx.restore();
  ctx.restore();
  if (sp > 0) {
    ctx.save(); ctx.rotate(-0.14); const ss = 1.5 - 0.5 * easeOut(sp); ctx.scale(ss, ss); ctx.globalAlpha *= clamp(sp * 1.5);
    ctx.fillStyle = 'rgba(23,6,9,0.92)'; rr(ctx, -118, -46, 236, 92, 14); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = CREAM; ctx.stroke();
    ctx.fillStyle = CREAM; ctx.font = '900 62px PF900'; ctx.textAlign = 'center'; ctx.fillText('SOLD', 0, 22); ctx.restore();
  }
  ctx.restore();
}

// iPhone at true proportions (screen 402 × 874 pt) with a status bar over the 402×820 capture
const SW = 470, SH = SW * 874 / 402, U = SW / 402, SB = 54 * U, BZ = 0.046 * SW, ED = 0.012 * SW, SR = 0.137 * SW;
function statusBar(ctx, x, y) {
  ctx.fillStyle = '#2a0f17'; ctx.fillRect(x, y, SW, SB + 2);
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${17 * U}px Fig700`; ctx.textAlign = 'center'; ctx.fillText('9:41', x + 74 * U, y + 37 * U);
  const rx = x + SW - 30 * U, cy = y + 31 * U;
  rr(ctx, rx - 25 * U, cy - 6.5 * U, 25 * U, 13 * U, 4 * U); ctx.lineWidth = 1.2 * U; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
  rr(ctx, rx - 23 * U, cy - 4.5 * U, 19 * U, 9 * U, 2.5 * U); ctx.fill();
  const wx = rx - 40 * U; ctx.lineCap = 'round';
  [9, 6, 3].forEach((r) => { ctx.beginPath(); ctx.lineWidth = 2.2 * U; ctx.strokeStyle = '#FFFFFF'; ctx.arc(wx, cy + 5 * U, r * U, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke(); });
  for (let i = 0; i < 4; i++) { const bh = (4 + i * 2.6) * U; rr(ctx, rx - 70 * U + i * 5 * U, cy + 5 * U - bh, 3.2 * U, bh, 1 * U); ctx.fill(); }
}
// highlight: el = the element's ink box in capture px (measured); the yellow ring sits HL_GAP px clear of it on all four sides
const HL_GAP = 6, HL_LINE = 5;
function phone(ctx, screen, cx, cy, s, a, hl) {
  if (a <= 0 || s <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  const ow = SW + 2 * (BZ + ED), oh = SH + 2 * (BZ + ED), orad = SR + BZ + ED;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -ow / 2 + 12, -oh / 2 + 26, ow, oh, orad); ctx.fill();
  ctx.fillStyle = '#2C2C30';
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.16, 7, oh * 0.045, 3); ctx.fill(); rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.235, 7, oh * 0.075, 3); ctx.fill();
  rr(ctx, -ow / 2 - 5, -oh / 2 + oh * 0.33, 7, oh * 0.075, 3); ctx.fill(); rr(ctx, ow / 2 - 2, -oh / 2 + oh * 0.27, 7, oh * 0.11, 3); ctx.fill();
  const g = ctx.createLinearGradient(-ow / 2, 0, ow / 2, 0); g.addColorStop(0, '#5A5A60'); g.addColorStop(0.5, '#3A3A3F'); g.addColorStop(1, '#5A5A60');
  ctx.fillStyle = g; rr(ctx, -ow / 2, -oh / 2, ow, oh, orad); ctx.fill();
  ctx.fillStyle = '#050505'; rr(ctx, -ow / 2 + ED, -oh / 2 + ED, ow - 2 * ED, oh - 2 * ED, orad - ED); ctx.fill();
  const sx = -SW / 2, sy = -SH / 2; ctx.save(); rr(ctx, sx, sy, SW, SH, SR); ctx.clip();
  statusBar(ctx, sx, sy); const k = SW / 804; ctx.drawImage(img[screen], sx, sy + SB, SW, SH - SB);
  let homeA = 1;
  if (hl && hl.p > 0) {
    const [x0, y0, x1, y1] = hl.el; const o = HL_GAP + HL_LINE / 2; // ring centreline
    const ex = sx + x0 * k, ey = sy + SB + y0 * k, ew = (x1 - x0 + 1) * k, eh = (y1 - y0 + 1) * k;
    const q = back(hl.p); const z = 0.85 + 0.15 * q;
    ctx.save(); ctx.translate(ex + ew / 2, ey + eh / 2); ctx.scale(z, z); ctx.globalAlpha = clamp(hl.p * 2);
    ctx.lineWidth = HL_LINE; ctx.strokeStyle = '#FFD84A'; rr(ctx, -ew / 2 - o, -eh / 2 - o, ew + 2 * o, eh + 2 * o, hl.r + o); ctx.stroke(); ctx.restore();
    if (hl.home) homeA = 1 - clamp(hl.p * 3); // the ring would cross the home indicator under the bid buttons
  }
  if (homeA > 0) { ctx.globalAlpha = a * homeA; ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, -0.18 * SW, SH / 2 - 13 * U, 0.36 * SW, 5 * U, 2.5 * U); ctx.fill(); ctx.globalAlpha = a; }
  ctx.restore();
  ctx.fillStyle = '#000000'; rr(ctx, -0.135 * SW, sy + 11 * U, 0.27 * SW, 34 * U, 17 * U); ctx.fill();
  ctx.restore();
}

const CAP_MAX = 860; // 26 px clear of the curtains on both sides
function captions(ctx, t) {
  let i = -1; for (let k = 0; k < CAP.length; k++) if (t >= CAP[k][0]) i = k; if (i < 0) return;
  const [t0, raw] = CAP[i]; const p = clamp((t - t0) / 0.16); const s = 0.82 + 0.18 * back(p); const parts = raw.split('*');
  ctx.save(); ctx.translate(W / 2, 400); ctx.scale(s, s);
  let size = 118; ctx.font = `900 ${size}px PF900`; const full = parts.join(''); let tw = ctx.measureText(full).width;
  if (tw > CAP_MAX) { size = Math.floor(size * CAP_MAX / tw); ctx.font = `900 ${size}px PF900`; tw = ctx.measureText(full).width; }
  let x = -tw / 2; ctx.textAlign = 'left';
  parts.forEach((seg, j) => { if (!seg) return; ctx.lineWidth = size * 0.11; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.strokeText(seg, x, size * 0.34); ctx.fillStyle = j % 2 ? GOLD : CREAM; ctx.fillText(seg, x, size * 0.34); x += ctx.measureText(seg).width; });
  ctx.restore();
}

// element boxes measured from the captures (ink bounds, capture px)
const EL = {
  category: { el: [182, 586, 622, 879], r: 10 },   // TONIGHT'S CATEGORY · Drive-thru orders · Big Mac · Chicken McNuggets…
  bids: { el: [84, 1504, 719, 1607], r: 13, home: true }, // Bid $1 · Bid $2 · Custom · Pay $1 to pass
  winner: { el: [126, 322, 671, 392], r: 10 },     // Ashlee wins!
};
function phoneState(t) {
  const H = (e, at) => ({ ...EL[e], p: clamp((t - at) / 0.25) });
  if (t >= 3.05 && t < 10.35) return { a: win(t, 3.1, 10.35, 0.3, 0.3), screen: t < 6.35 ? 'lobby' : 'lot', hl: t < 6.35 ? H('category', 5.02) : H('bids', 8.66), punch: t >= 6.35 ? 1 - clamp((t - 6.35) / 0.22) : 0 };
  if (t >= 25.35) return { a: easeOut((t - 25.4) / 0.3), screen: t < 28.9 ? 'wins' : 'lobby', hl: t < 28.9 ? H('winner', 27.04) : null, punch: t >= 28.9 ? 1 - clamp((t - 28.9) / 0.22) : 0 };
  return { a: 0 };
}

function draw(ctx, t) {
  stage(ctx);
  const ph = phoneState(t); const sceneA = 1 - clamp(ph.a * 1.6); // the table scene clears fully while the phone is up
  table(ctx, sceneA);
  const hop = (at) => (t >= at && t < at + 0.5 ? -Math.sin(clamp((t - at) / 0.5) * Math.PI) * 30 : 0);
  const dyA = hop(12.02) + hop(14.10) + hop(23.86), dyK = hop(12.1) + hop(17.22);
  const kimShake = t >= 20.28 && t < 21.0 ? Math.sin(t * 50) * 5 : 0;
  avatar(ctx, 'ashlee', { s: 0.5 + 0.5 * back((t - 0.0) / 0.3), dy: dyA, a: sceneA });
  avatar(ctx, 'kim', { s: 0.5 + 0.5 * back((t - 0.1) / 0.3), dy: dyK, dx: kimShake, a: sceneA });
  if (sceneA > 0) {
    ctx.save(); ctx.globalAlpha = sceneA;
    const kimV = t >= 24.78 ? 5 : t >= 20.28 ? 8 : 20, ashV = t >= 24.54 ? 9 : 20;
    budget(ctx, 'ashlee', ashV, t >= 24.54 && t < 25.1 ? 1 - (t - 24.54) / 0.56 : 0, clamp((t - 0.26) / 0.3));
    budget(ctx, 'kim', kimV, t >= 20.28 && t < 21.4 ? 1 - (t - 20.28) / 1.12 : 0, clamp((t - 0.34) / 0.3));
    const A = [['Big Mac', 4, 23.86], ['Double-Double', 2, 24.14], ['Baconator', 5, 24.54]], K = [['Egg McMuffin', 12, 18.95], ['McFlurry', 2, 24.78], ['McNuggets', 1, 25.0]];
    for (const [key, list] of [['ashlee', A], ['kim', K]]) list.forEach(([n, pr, ts], r) => {
      const y = P[key].y + ROW0 + r * ROWS, cp = clamp((t - ts) / 0.25);
      slot(ctx, P[key].x, y, clamp((t - 2.26 - r * 0.08) / 0.25) * (1 - clamp(cp * 3))); // the dashed slot goes as its chip lands
      chip(ctx, P[key].x, y, n, pr, cp);
    });
    const bids = [['ashlee', '$1', 12.24, 13.58], ['kim', '$3', 13.58, 14.84], ['ashlee', '$5', 14.10, 15.56], ['kim', '$7', 14.84, 17.22], ['ashlee', '$9', 15.56, 18.8], ['kim', '$12', 17.22, 18.8]];
    for (const [k, txt, a, b] of bids) bid(ctx, k, txt, t >= a && t < b + 0.15 ? clamp((t - a) / 0.2) * (1 - clamp((t - b) / 0.15)) : 0, txt === '$12', k === 'kim' ? dyK : dyA);
    lotCard(ctx, t, win(t, 10.6, 23.1, 0.2, 0.3));
    pill(ctx, 'kim', '2 picks left', win(t, 21.28, 23.0, 0.2, 0.3), dyK);
    ctx.restore();
  }
  if (ph.a > 0) phone(ctx, ph.screen, W / 2, 1118, (0.7 + 0.3 * back(ph.a)) * (1 + 0.05 * (ph.punch || 0)), clamp(ph.a * 1.4), ph.hl);
  const ua = clamp((t - 30.5) / 0.3);
  if (ua > 0) { // between the caption (ends ~453) and the phone (starts 580): 32 px each side
    ctx.save(); ctx.translate(W / 2, 517); const s = back(ua); ctx.scale(s, s); ctx.font = '900 40px Fig900'; const tw = ctx.measureText('gamenightroom.com').width;
    ctx.fillStyle = GOLD; rr(ctx, -tw / 2 - 32, -32, tw + 64, 64, 32); ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText('gamenightroom.com', 0, 14); ctx.restore();
  }
  captions(ctx, t);
}

function events() {
  return [{ t: 0, k: 'open' }, { t: 0.08, k: 'pop' }, { t: 0.26, k: 'ding' }, { t: 2.26, k: 'tick' }, { t: 3.1, k: 'swish' }, { t: 5.02, k: 'thunk', n: 0 },
    { t: 6.35, k: 'swish' }, { t: 8.66, k: 'tick' }, { t: 10.4, k: 'whoosh' }, { t: 10.74, k: 'pop' },
    { t: 12.24, k: 'thunk', n: 0 }, { t: 13.58, k: 'thunk', n: 1 }, { t: 14.10, k: 'thunk', n: 2 }, { t: 14.84, k: 'thunk', n: 3 }, { t: 15.56, k: 'thunk', n: 0 }, { t: 17.22, k: 'reveal' },
    { t: 18.8, k: 'ding' }, { t: 20.28, k: 'tick' }, { t: 23.86, k: 'pop' }, { t: 24.14, k: 'pop' }, { t: 24.54, k: 'pop' }, { t: 24.78, k: 'tick' }, { t: 25.0, k: 'tick' },
    { t: 25.4, k: 'swish' }, { t: 27.04, k: 'crown' }, { t: 28.9, k: 'swish' }, { t: 30.5, k: 'ding' }];
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `ob-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=-9dB', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) process.exit(1);
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames');
  });
}
