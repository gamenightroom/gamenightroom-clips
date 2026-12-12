// GameNightRoom · Dec 10 remake. One real-looking iPhone 16, everything centred on x = 540, a karaoke caption up top.
// iPhone 16 per Apple's spec page: 147.6 × 71.6 mm, 6.1" display at 2556 × 1179 px (460 ppi) → 393 × 852 pt.
// The site's screens are Safari viewports (402 × 660 pt); they sit under a drawn status bar and Safari's bottom bar.
//   node reel.mjs <out.mp4> --v xmas5|imposter|mafia|chat|bid|pin|flamingos|jersey [--voice dir] [--stills 1,4,9]
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import * as topojson from 'topojson-client';

const W = 1080, H = 1920, FPS = 30, CX = 540;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const reg = (p, n) => GlobalFonts.registerFromPath(p, n);
reg(`${F}/figtree/700Bold/Figtree_700Bold.ttf`, 'Fig700');
reg(`${F}/figtree/800ExtraBold/Figtree_800ExtraBold.ttf`, 'Fig800');
reg(`${F}/figtree/900Black/Figtree_900Black.ttf`, 'Fig900');
reg(`${F}/playfair-display/700Bold/PlayfairDisplay_700Bold.ttf`, 'Playfair');
reg(`${F}/special-elite/400Regular/SpecialElite_400Regular.ttf`, 'Elite');
const INTER = '/usr/share/fonts/opentype/inter/';
reg(INTER + 'Inter-Regular.otf', 'InterR'); reg(INTER + 'Inter-Medium.otf', 'InterM');
reg(INTER + 'Inter-SemiBold.otf', 'InterSB'); reg(INTER + 'Inter-Bold.otf', 'InterB');
reg('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], V = opt('--v'), stillsArg = opt('--stills'), voiceDir = opt('--voice');
// --jingle: cuts land on the music's bar grid, words pop on 8th notes, the phone pulses on the beat (Aman, Dec 11: 'like a jingle')
const JINGLE = argv.includes('--jingle'), JBPM = 128, JBEAT = 60 / JBPM, JBAR = 4 * JBEAT;
const JKEY = { glaciers: 2, quake: -2, nato: 1, bears: 3, ottoman: 4, xmas5: 0, imposter: 2, mafia: -3, chat: 5, bid: -2, pin: 3, flamingos: 1, jersey: -1 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x) => Math.pow(clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function wrap(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

const CREAM = '#FFF1DC', INK = '#14100C';
const img = {};
const load = async (key, file) => { if (!img[key]) img[key] = await loadImage(file); return img[key]; };
const AV = { ashlee: '00-pink-circle', kim: '01-yellow-square', leo: '02-mint-triangle', oliver: '03-blue-diamond' };
const loadAv = async () => { for (const [k, f] of Object.entries(AV)) await load('av:' + k, path.join(HERE, 'assets/avatars', f + '.png')); };
const loadScr = (k) => load('scr:' + k, path.join(HERE, 'assets/screens', k + '.png'));
const loadLid = (k) => load('lid:' + k, path.join(HERE, 'assets/lids', k + '.png'));

// ================================================================ iPhone 16
const MM = { w: 71.6, h: 147.6, sw: 65.10, sh: 141.13 };       // body, and the 2556 × 1179 px panel at 460 ppi
const SW = 393, SH = 852, STAT = 59, BAR = 148, VP = SH - STAT - BAR; // points; VP = the Safari viewport, 645 pt
const S = 2;                                                     // screen buffer: 2 px per pt
const DISPLAY_R = 55;                                            // display corner radius, pt
const screenCv = createCanvas(SW * S, SH * S), sc = screenCv.getContext('2d');
const PHONE_H = 1220, PHONE_CY = 1112;                           // on the 1080 × 1920 frame: top 503, bottom 1653, width 558

function phoneGeom(h = PHONE_H, cy = PHONE_CY) {
  const k = h / MM.h, w = MM.w * k;
  const sw = MM.sw * k, sh = MM.sh * k;
  return { k, w, h, x: CX - w / 2, y: cy - h / 2, sx: CX - sw / 2, sy: cy - sh / 2, sw, sh, pt: sw / SW };
}
// screen point → frame pixel
const toFrame = (g, x, y) => [g.sx + x * g.pt, g.sy + y * g.pt];

function drawPhone(ctx, g, a = 1) {
  if (a <= 0) return;
  const { k, w, h, x, y } = g;
  const R = 12.4 * k;                                             // body corner: display radius (55 pt ≈ 9.1 mm) + the 3.25 mm border
  ctx.save(); ctx.globalAlpha = a;
  // side buttons (mm from the top): left Action, volume up, volume down; right side button, Camera Control
  const btn = (side, top, len, depth = 0.7) => {
    const bx = side < 0 ? x - depth * k : x + w - 0.6 * k, by = y + top * k;
    const grd = ctx.createLinearGradient(bx, 0, bx + (depth + 0.6) * k, 0);
    grd.addColorStop(0, side < 0 ? '#1b1c1f' : '#55575d'); grd.addColorStop(1, side < 0 ? '#55575d' : '#1b1c1f');
    ctx.fillStyle = grd; rr(ctx, bx, by, (depth + 0.6) * k, len * k, 0.6 * k); ctx.fill();
  };
  btn(-1, 25.5, 6.5); btn(-1, 39.5, 12); btn(-1, 56, 12); btn(1, 41, 18); btn(1, 93, 18, 0.35);
  // the aluminium band, with a soft shadow under the phone
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 90; ctx.shadowOffsetY = 46;
  const band = ctx.createLinearGradient(x, 0, x + w, 0);
  band.addColorStop(0, '#5d5f65'); band.addColorStop(0.04, '#2a2b2f'); band.addColorStop(0.5, '#232427'); band.addColorStop(0.96, '#2a2b2f'); band.addColorStop(1, '#5d5f65');
  ctx.fillStyle = band; rr(ctx, x, y, w, h, R); ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.6; rr(ctx, x + 0.8, y + 0.8, w - 1.6, h - 1.6, R - 0.8); ctx.stroke();
  // the black glass border
  const gi = 0.75 * k; ctx.fillStyle = '#050506'; rr(ctx, x + gi, y + gi, w - 2 * gi, h - 2 * gi, R - gi); ctx.fill();
  // the screen
  ctx.save(); rr(ctx, g.sx, g.sy, g.sw, g.sh, DISPLAY_R * g.pt); ctx.clip();
  ctx.drawImage(screenCv, g.sx, g.sy, g.sw, g.sh);
  // Dynamic Island: 126 × 37.33 pt, 11 pt from the top
  const [ix, iy] = toFrame(g, (SW - 126) / 2, 11);
  ctx.fillStyle = '#000'; rr(ctx, ix, iy, 126 * g.pt, 37.33 * g.pt, 18.7 * g.pt); ctx.fill();
  ctx.fillStyle = '#0d0f16'; ctx.beginPath(); ctx.arc(ix + 107 * g.pt, iy + 18.7 * g.pt, 6.2 * g.pt, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(70,90,140,0.35)'; ctx.beginPath(); ctx.arc(ix + 105.5 * g.pt, iy + 17.2 * g.pt, 2 * g.pt, 0, 7); ctx.fill();
  // a faint glass reflection
  const gl = ctx.createLinearGradient(g.sx, g.sy, g.sx + g.sw * 0.9, g.sy + g.sh * 0.55);
  gl.addColorStop(0, 'rgba(255,255,255,0.075)'); gl.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = gl; ctx.fillRect(g.sx, g.sy, g.sw, g.sh);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- the screen's chrome (drawn in pt)
function statusBar(c, bg, light = true) {
  c.fillStyle = bg; c.fillRect(0, 0, SW, STAT);
  const fg = light ? '#FFFFFF' : '#000000'; c.fillStyle = fg; c.strokeStyle = fg;
  c.font = '17px InterSB'; c.textAlign = 'center'; c.fillText('9:41', 66, 36.5);
  // signal, wifi, battery
  const bx = 300; for (let i = 0; i < 4; i++) { rr(c, bx + i * 5, 32 - (4 + i * 2.6), 3.2, 4 + i * 2.6, 0.8); c.fill(); }
  c.lineWidth = 2.1; c.lineCap = 'round';
  for (const [r, o] of [[9.5, 1], [6.2, 1], [2.6, 1]]) { c.beginPath(); c.arc(334, 34, r, -Math.PI * 0.75, -Math.PI * 0.25); c.globalAlpha = o; if (r < 3) { c.fill(); } else c.stroke(); }
  c.beginPath(); c.arc(334, 33.5, 1.8, 0, 7); c.fill();
  c.globalAlpha = 0.4; c.lineWidth = 1; rr(c, 348.5, 23.5, 25, 12, 3.6); c.stroke(); c.globalAlpha = 1;
  rr(c, 350.5, 25.5, 21, 8, 2.2); c.fill(); c.globalAlpha = 0.4; rr(c, 374.6, 27.5, 1.6, 4, 0.8); c.fill(); c.globalAlpha = 1;
}
function homeBar(c, light = true) { c.fillStyle = light ? '#FFFFFF' : '#000000'; rr(c, (SW - 134) / 2, SH - 13, 134, 5, 2.5); c.fill(); }
function safariBar(c, url = 'gamenightroom.com') {
  const y0 = SH - BAR;
  c.fillStyle = 'rgba(28,28,30,0.97)'; c.fillRect(0, y0, SW, BAR);
  c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(0, y0, SW, 0.6);
  c.fillStyle = '#2C2C2E'; rr(c, 12, y0 + 8, SW - 24, 46, 13); c.fill();
  c.fillStyle = '#FFFFFF'; c.textAlign = 'left'; c.font = '13px InterSB'; c.fillText('A', 30, y0 + 36); c.font = '17px InterSB'; c.fillText('A', 38.5, y0 + 37);
  c.font = '17px InterR'; c.textAlign = 'center'; c.fillText(url, SW / 2, y0 + 37);
  // reload
  c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.arc(SW - 34, y0 + 31, 7, -Math.PI * 0.35, Math.PI * 1.45); c.stroke();
  c.beginPath(); c.moveTo(SW - 34 + 7 * Math.cos(-Math.PI * 0.35) - 4, y0 + 31 + 7 * Math.sin(-Math.PI * 0.35) - 1.5); c.lineTo(SW - 34 + 7 * Math.cos(-Math.PI * 0.35), y0 + 31 + 7 * Math.sin(-Math.PI * 0.35)); c.lineTo(SW - 34 + 7 * Math.cos(-Math.PI * 0.35) + 0.5, y0 + 31 + 7 * Math.sin(-Math.PI * 0.35) - 4.5); c.stroke();
  // toolbar: back, forward, share, bookmarks, tabs
  const ty = y0 + 84, blue = '#0A84FF'; c.lineWidth = 2.2; c.lineJoin = 'round';
  const xs = [40, 118, 196.5, 275, 353];
  c.strokeStyle = blue; c.beginPath(); c.moveTo(xs[0] + 5, ty - 10); c.lineTo(xs[0] - 5, ty); c.lineTo(xs[0] + 5, ty + 10); c.stroke();
  c.strokeStyle = '#5A5A5E'; c.beginPath(); c.moveTo(xs[1] - 5, ty - 10); c.lineTo(xs[1] + 5, ty); c.lineTo(xs[1] - 5, ty + 10); c.stroke();
  c.strokeStyle = blue; c.beginPath(); c.moveTo(xs[2] - 5, ty - 4); c.lineTo(xs[2] - 9, ty - 4); c.lineTo(xs[2] - 9, ty + 12); c.lineTo(xs[2] + 9, ty + 12); c.lineTo(xs[2] + 9, ty - 4); c.lineTo(xs[2] + 5, ty - 4); c.stroke();
  c.beginPath(); c.moveTo(xs[2], ty + 4); c.lineTo(xs[2], ty - 13); c.moveTo(xs[2] - 5, ty - 8); c.lineTo(xs[2], ty - 13); c.lineTo(xs[2] + 5, ty - 8); c.stroke();
  c.beginPath(); c.moveTo(xs[3], ty - 7); c.quadraticCurveTo(xs[3] - 5, ty - 11, xs[3] - 11, ty - 10); c.lineTo(xs[3] - 11, ty + 9); c.quadraticCurveTo(xs[3] - 5, ty + 8, xs[3], ty + 11);
  c.quadraticCurveTo(xs[3] + 5, ty + 8, xs[3] + 11, ty + 9); c.lineTo(xs[3] + 11, ty - 10); c.quadraticCurveTo(xs[3] + 5, ty - 11, xs[3], ty - 7); c.lineTo(xs[3], ty + 11); c.stroke();
  rr(c, xs[4] - 9, ty - 6, 15, 15, 3); c.stroke(); c.beginPath(); c.moveTo(xs[4] - 5, ty - 10); c.lineTo(xs[4] + 7, ty - 10); c.quadraticCurveTo(xs[4] + 10, ty - 10, xs[4] + 10, ty - 7); c.lineTo(xs[4] + 10, ty + 5); c.stroke();
  homeBar(c);
}
// a 402 × 660 pt site screen, scaled to the 393 pt width
const SCR_K = SW / 402;
function siteScreen(c, key) { const im = img['scr:' + key]; c.drawImage(im, 0, 0, SW, im.height / im.width * SW); }
function topColor(key) { // the site's own colour at the top edge of a screen, for the status bar
  const im = img['scr:' + key]; const cv = createCanvas(4, 4); const g = cv.getContext('2d'); g.drawImage(im, 0, 0, im.width, 6, 0, 0, 4, 4);
  const d = g.getImageData(1, 1, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`;
}

// Safari around a viewport drawn by fn(c) in viewport points (393 × 645)
function safari(fn, top) {
  sc.setTransform(S, 0, 0, S, 0, 0); sc.clearRect(0, 0, SW, SH);
  sc.fillStyle = top; sc.fillRect(0, 0, SW, SH);
  sc.save(); sc.beginPath(); sc.rect(0, STAT, SW, VP); sc.clip(); sc.translate(0, STAT); fn(sc); sc.restore();
  statusBar(sc, top); safariBar(sc);
}

// ================================================================ the frame: background, captions, end card
const THEMES = {
  pine: { a: '#123D30', b: '#06140F', glow: 'rgba(246,196,83,0.20)', bokeh: ['#F6C453', '#E8473C', '#7FD18B', '#FFF1DC'], accent: '#FFD84A', snow: true },
  red: { a: '#5A1410', b: '#1C0505', glow: 'rgba(255,120,90,0.22)', bokeh: ['#FFB25A', '#FF5E4D', '#FFD84A', '#FFFFFF'], accent: '#FFD84A', snow: false },
  mafia: { a: '#0F3F31', b: '#04110C', glow: 'rgba(233,196,106,0.18)', bokeh: ['#E9C46A', '#C8322B', '#FFF1DC', '#7FD18B'], accent: '#E9C46A', snow: false },
  navy: { a: '#1B2A66', b: '#070B22', glow: 'rgba(143,199,232,0.22)', bokeh: ['#8FC7E8', '#F25C8C', '#F6C453', '#FFFFFF'], accent: '#FFD84A', snow: true },
  plum: { a: '#4A1430', b: '#14050D', glow: 'rgba(246,196,83,0.20)', bokeh: ['#F6C453', '#F25C8C', '#FFF1DC', '#E8473C'], accent: '#FFD84A', snow: false },
  sky: { a: '#163E66', b: '#06111F', glow: 'rgba(143,199,232,0.25)', bokeh: ['#8FC7E8', '#FFFFFF', '#F6C453', '#F25C8C'], accent: '#FFD84A', snow: false },
};
const sprite = (() => { const cv = createCanvas(200, 200), g = cv.getContext('2d'); const r = g.createRadialGradient(100, 100, 0, 100, 100, 100); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 200, 200); return cv; })();
const tinted = {};
function tint(color) { if (tinted[color]) return tinted[color]; const cv = createCanvas(200, 200), g = cv.getContext('2d'); g.drawImage(sprite, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, 200, 200); return (tinted[color] = cv); }
const BOKEH = Array.from({ length: 34 }, (_, i) => ({ x: (i * 617) % W, y: (i * 389) % H, r: 30 + (i * 37) % 110, sp: 6 + (i * 13) % 18, ph: i * 1.7, al: 0.10 + ((i * 7) % 10) / 40, c: i % 4 }));
let bgCache = null;
function background(ctx, th, t) {
  if (!bgCache || bgCache.th !== th) {
    const cv = createCanvas(W, H), g = cv.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 0, H); lin.addColorStop(0, th.a); lin.addColorStop(1, th.b); g.fillStyle = lin; g.fillRect(0, 0, W, H);
    const gl = g.createRadialGradient(CX, PHONE_CY, 80, CX, PHONE_CY, 900); gl.addColorStop(0, th.glow); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    bgCache = { th, cv };
  }
  ctx.drawImage(bgCache.cv, 0, 0);
  for (const b of BOKEH) {
    const y = ((b.y - t * b.sp) % H + H) % H, x = b.x + Math.sin(t * 0.35 + b.ph) * 18;
    ctx.globalAlpha = b.al * (0.75 + 0.25 * Math.sin(t * 1.3 + b.ph)); const s = b.r * 2;
    ctx.drawImage(tint(th.bokeh[b.c]), x - b.r, y - b.r, s, s);
  }
  ctx.globalAlpha = 1;
  if (th.snow) {
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 60; i++) { const sx = (i * 397) % W, sp = 50 + (i * 53) % 70, r = 1.5 + (i * 7) % 3; const y = ((i * 211) % H + t * sp) % H; ctx.globalAlpha = 0.18 + (i % 5) * 0.06; ctx.beginPath(); ctx.arc(sx + Math.sin(t + i) * 12, y, r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const v = ctx.createRadialGradient(CX, H / 2, 500, CX, H / 2, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// the caption: one spoken line, word by word; *word* = always accent
const CAP_Y = 330, CAP_MAXW = 920;
function caption(ctx, text, p, th, { size = 74, a = 1, pop = 1, y = CAP_Y } = {}) {
  if (a <= 0 || !text) return;
  let inHot = false; const words = text.split(' ').map((w) => { const st = w.startsWith('*'); if (st) inHot = true; const hot = inHot; if (w.endsWith('*') || (w.slice(1).includes('*'))) inHot = false; if (st && w.length > 1 && !w.slice(1).includes('*')) inHot = true; return { w: w.replace(/\*/g, ''), hot }; });
  let fs = size; let lines;
  let maxW = CAP_MAXW;
  const layout = () => { ctx.font = `${fs}px Fig900, Emoji`; const sp = fs * 0.27; lines = [[]]; let lw = 0;
    for (const wd of words) { const ww = ctx.measureText(wd.w).width; if (lw + ww > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push({ ...wd, ww }); lw += ww + sp; }
    return sp; };
  let sp = layout(); while (lines.length > 3 && fs > 50) { fs -= 4; sp = layout(); }
  const n = lines.length; if (n > 1) { while (maxW > 300) { maxW -= 20; layout(); if (lines.length > n) { maxW += 20; break; } } sp = layout(); }
  const lh = fs * 1.14, y0 = y - ((lines.length - 1) * lh) / 2;
  const total = words.reduce((s, w) => s + w.w.length + 1, 0); let acc = 0;
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  lines.forEach((line, li) => {
    const lw = line.reduce((s, w) => s + w.ww, 0) + sp * (line.length - 1); let x = CX - lw / 2; const y = y0 + li * lh + fs * 0.36;
    for (const wd of line) {
      const start = acc / total; acc += wd.w.length + 1; const on = p >= start;
      const cur = on && p < 1 && p < acc / total + 0.02;
      const s = (cur ? 1.06 : 1) * pop;
      ctx.save(); ctx.translate(x + wd.ww / 2, y - fs * 0.36); ctx.scale(s, s); ctx.translate(-(x + wd.ww / 2), -(y - fs * 0.36));
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      ctx.lineWidth = fs * 0.15; ctx.strokeStyle = INK; ctx.strokeText(wd.w, x, y); ctx.shadowColor = 'transparent';
      ctx.fillStyle = wd.hot || cur ? th.accent : on ? '#FFFFFF' : 'rgba(255,255,255,0.78)'; ctx.fillText(wd.w, x, y);
      ctx.restore();
      x += wd.ww + sp;
    }
  });
  ctx.restore();
}

function pill(ctx, text, cx, cy, { size = 56, bg = CREAM, ink = INK, s = 1, a = 1 } = {}) {
  if (a <= 0 || s <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.font = `${size}px Fig900`; const tw = ctx.measureText(text).width; const h = size * 1.75, w = tw + size * 1.5;
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  ctx.fillStyle = bg; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 3); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}
function line(ctx, text, cy, size, color, a = 1, font = 'Fig800') {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.font = `${size}px ${font}, Emoji`; ctx.fillStyle = color; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  const ls = wrap(ctx, text, 900); ls.forEach((l, i) => ctx.fillText(l, CX, cy + i * size * 1.25)); ctx.restore();
}
function avatar(ctx, key, x, y, size, a = 1) { if (a <= 0 || size <= 0) return; const im = img['av:' + key]; const h = size * im.height / im.width; ctx.save(); ctx.globalAlpha = a; ctx.drawImage(im, x - size / 2, y - h / 2, size, h); ctx.restore(); }

function endCard(ctx, t, t0, th, e) {
  const p = (d) => clamp((t - t0 - d) / 0.4);
  ['ashlee', 'kim', 'leo', 'oliver'].forEach((k, i) => {
    const hop = Math.abs(Math.sin((t - t0) * 4.5 + i * 0.9)) * 18; const s = back(p(0.1 + i * 0.06));
    avatar(ctx, k, CX + (i - 1.5) * 215, 880 - hop, 185 * s, clamp(p(0.1 + i * 0.06) * 3));
  });
  pill(ctx, 'gamenightroom.com', CX, 1105, { size: 74, s: back(p(0.35)), a: clamp(p(0.35) * 3) });
  line(ctx, e.sub, 1275, 52, CREAM, clamp(p(0.55) * 2), 'Fig800');
  line(ctx, e.cta, 1400, 56, th.accent, clamp(p(0.75) * 2), 'Fig900');
}

// ================================================================ in-phone screens drawn in code
// a game's card, laid out like the site's own (lid on the shelf, name, line, chips, the gold Play button)
function gameCard(c, g) {
  c.fillStyle = '#1C2420'; c.fillRect(0, 0, SW, VP);
  c.fillStyle = '#F2E8D8'; c.font = '17px Fig900'; c.textAlign = 'left'; c.fillText('GameNightRoom', 20, 34);
  c.strokeStyle = 'rgba(242,232,216,0.25)'; c.lineWidth = 1; c.beginPath(); c.arc(SW - 37, 28, 19, 0, 7); c.stroke();
  c.fillStyle = '#F2E8D8'; for (const dx of [-6, 0, 6]) { c.beginPath(); c.arc(SW - 37 + dx, 28, 1.8, 0, 7); c.fill(); }
  // the shelf
  c.fillStyle = '#2A332E'; c.fillRect(0, 72, SW, 190);
  const lid = img['lid:' + g.lid]; const lw = 250, lh = lw * lid.height / lid.width, lx = (SW - lw) / 2, ly = 232 - lh;
  c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 6; c.drawImage(lid, lx, ly, lw, lh); c.restore();
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(lx + lw, ly + 6, 10, lh - 6);
  c.fillStyle = '#7A5638'; c.fillRect(0, 232, SW, 12); c.fillStyle = '#5A3E28'; c.fillRect(0, 244, SW, 5);
  c.fillStyle = '#F2E8D8'; c.textAlign = 'center'; c.font = '38px Playfair'; c.fillText(g.name, SW / 2, 312);
  c.font = '16px Fig700'; c.fillStyle = 'rgba(242,232,216,0.78)'; wrap(c, g.line, 330).forEach((l, i) => c.fillText(l, SW / 2, 342 + i * 21));
  c.font = '14px Fig800'; const chips = g.chips; const cw = chips.map((s) => c.measureText(s).width + 30); const tot = cw.reduce((a, b) => a + b, 0) + 10 * (chips.length - 1);
  let x = (SW - tot) / 2; chips.forEach((s, i) => { c.strokeStyle = i ? '#E9C46A' : 'rgba(242,232,216,0.3)'; c.lineWidth = 1.2; rr(c, x, 384, cw[i], 34, 17); c.stroke(); c.fillStyle = i ? '#E9C46A' : '#F2E8D8'; c.fillText(s, x + cw[i] / 2, 406); x += cw[i] + 10; });
  c.fillStyle = '#E9C46A'; rr(c, 16, 448, SW - 32, 52, 12); c.fill(); c.fillStyle = '#1C1408'; c.font = '18px Fig800'; c.fillText('Play ' + g.name, SW / 2, 480);
  c.fillStyle = 'rgba(242,232,216,0.75)'; c.font = '15px Fig700'; c.fillText('Everyone joins on their own phone', SW / 2, 538);
}

// Messages, dark mode
function messages(t, msgs, title) {
  sc.setTransform(S, 0, 0, S, 0, 0); sc.fillStyle = '#000'; sc.fillRect(0, 0, SW, SH);
  // the thread
  const top = 140, bottom = SH - 92;
  sc.save(); sc.beginPath(); sc.rect(0, top, SW, bottom - top); sc.clip();
  const rows = []; let y = 0;
  sc.font = '17px InterR, Emoji';
  for (const m of msgs) {
    if (t < m.t - 0.7) break;
    const mine = m.who === 'me', shown = t >= m.t;
    const lines = m.link ? [] : wrap(sc, m.text, 236); const bh = m.link ? 178 : lines.length * 22 + 15;
    const prev = rows[rows.length - 1]; const gap = prev && prev.who === m.who ? 3 : 14; const nameH = !mine && (!prev || prev.who !== m.who) ? 16 : 0;
    y += gap + nameH; rows.push({ ...m, mine, shown, lines, bh: shown ? bh : 38, y, nameH }); y += shown ? bh : 38;
  }
  const scroll = Math.max(0, y - (bottom - top - 12));
  for (const r of rows) {
    const yy = top + r.y - scroll + 6;
    if (!r.shown) {
      if (r.mine) continue;
      sc.fillStyle = '#26262A'; rr(sc, 48, yy, 62, 36, 18); sc.fill();
      for (let i = 0; i < 3; i++) { sc.fillStyle = `rgba(160,160,168,${0.45 + 0.55 * Math.max(0, Math.sin(t * 8 - i * 0.9))})`; sc.beginPath(); sc.arc(66 + i * 13, yy + 18, 4, 0, 7); sc.fill(); }
      sc.drawImage(img['av:' + r.who], 12, yy + 6, 28, 28 * img['av:' + r.who].height / img['av:' + r.who].width); continue;
    }
    const p = clamp((t - r.t) / 0.25), s = 0.8 + 0.2 * back(p);
    sc.save(); sc.globalAlpha = clamp(p * 2.5);
    if (r.nameH) { sc.fillStyle = '#8E8E93'; sc.font = '12px InterR'; sc.textAlign = 'left'; sc.fillText(r.name, 60, yy - 4); }
    let bw;
    if (r.link) bw = 250; else { sc.font = '17px InterR, Emoji'; bw = Math.max(...r.lines.map((l) => sc.measureText(l).width)) + 26; }
    const bx = r.mine ? SW - 12 - bw : 48;
    sc.translate(r.mine ? SW - 12 : 48, yy + r.bh); sc.scale(s, s); sc.translate(-(r.mine ? SW - 12 : 48), -(yy + r.bh));
    if (!r.mine) { const av = img['av:' + r.who]; sc.drawImage(av, 12, yy + r.bh - 28, 28, 28 * av.height / av.width); }
    if (r.link) {
      sc.save(); rr(sc, bx, yy, bw, r.bh, 18); sc.clip();
      sc.fillStyle = '#1C2420'; sc.fillRect(bx, yy, bw, 118);
      ['ashlee', 'kim', 'leo', 'oliver'].forEach((k, i) => { const av = img['av:' + k]; sc.drawImage(av, bx + 40 + i * 46, yy + 38, 38, 38 * av.height / av.width); });
      sc.fillStyle = '#F2E8D8'; sc.font = '15px Fig900'; sc.textAlign = 'center'; sc.fillText('GameNightRoom', bx + bw / 2, yy + 26);
      sc.fillStyle = '#26262A'; sc.fillRect(bx, yy + 118, bw, 60);
      sc.textAlign = 'left'; sc.fillStyle = '#FFFFFF'; sc.font = '14px InterSB'; sc.fillText('Party games for a room full of', bx + 12, yy + 140); sc.fillText('friends', bx + 12, yy + 157);
      sc.fillStyle = '#8E8E93'; sc.font = '12px InterR'; sc.fillText('gamenightroom.com', bx + 12, yy + 172);
      sc.restore();
    } else {
      sc.fillStyle = r.mine ? '#0A84FF' : '#26262A'; rr(sc, bx, yy, bw, r.bh, 18); sc.fill();
      sc.fillStyle = '#FFFFFF'; sc.font = '17px InterR, Emoji'; sc.textAlign = 'left';
      r.lines.forEach((l, i) => sc.fillText(l, bx + 13, yy + 21.5 + i * 22));
    }
    sc.restore();
  }
  sc.restore();
  // header: back, the group's faces and name
  sc.fillStyle = 'rgba(22,22,24,0.96)'; sc.fillRect(0, 0, SW, top - 6); sc.fillStyle = 'rgba(255,255,255,0.12)'; sc.fillRect(0, top - 6, SW, 0.6);
  statusBar(sc, 'rgba(0,0,0,0)');
  sc.strokeStyle = '#0A84FF'; sc.lineWidth = 2.6; sc.lineCap = 'round'; sc.lineJoin = 'round'; sc.beginPath(); sc.moveTo(26, 82); sc.lineTo(16, 94); sc.lineTo(26, 106); sc.stroke();
  [['kim', -22, 86], ['leo', 0, 76], ['oliver', 22, 86], ['ashlee', 0, 96]].forEach(([k, dx, yy]) => { const av = img['av:' + k]; sc.drawImage(av, SW / 2 + dx - 13, yy - 8, 26, 26 * av.height / av.width); });
  sc.fillStyle = '#FFFFFF'; sc.font = '12px InterM, Emoji'; sc.textAlign = 'center'; sc.fillText(title + ' ›', SW / 2, 128);
  // the input bar
  sc.fillStyle = '#000'; sc.fillRect(0, bottom, SW, SH - bottom);
  sc.fillStyle = '#26262A'; sc.beginPath(); sc.arc(30, bottom + 26, 16, 0, 7); sc.fill();
  sc.strokeStyle = '#B0B0B6'; sc.lineWidth = 2; sc.beginPath(); sc.moveTo(30, bottom + 19); sc.lineTo(30, bottom + 33); sc.moveTo(23, bottom + 26); sc.lineTo(37, bottom + 26); sc.stroke();
  sc.strokeStyle = '#3A3A3C'; sc.lineWidth = 1; rr(sc, 56, bottom + 9, SW - 70, 34, 17); sc.stroke();
  sc.fillStyle = '#6E6E73'; sc.font = '16px InterR'; sc.textAlign = 'left'; sc.fillText('iMessage', 70, bottom + 31);
  homeBar(sc);
}

// ---------------------------------------------------------------- the Daily: Rarest Finds, drawn the way the site draws it
const world = JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules/world-atlas/countries-110m.json'), 'utf8'));
const countries = topojson.feature(world, world.objects.countries).features.filter((f) => f.properties.name !== 'Antarctica');
const FOH = '#142347', SKY = '#8FC7E8', OCEAN = '#D3EAF4', LAND = '#FBF6EA', NAVY = '#1C2F5E', BORDER = '#7C8BB3', DGOLD = '#E9C46A', BTN_RED = '#C8322B';
const TIERS = [['Common', '100', '#B9AE9C'], ['Uncommon', '250', '#6FBF73'], ['Rare', '500', '#4F8FE0'], ['Epic', '750', '#A86BE0'], ['Legendary', '1,000', '#E9C46A']];
const MAP = { top: 172, h: 262 };
const proj = geoNaturalEarth1().fitExtent([[6, MAP.top + 6], [SW - 6, MAP.top + MAP.h - 6]], { type: 'FeatureCollection', features: countries });
const gp = geoPath(proj);
const landPath = new Path2D(countries.map((f) => gp(f)).join(''));
const gridPath = new Path2D(gp(geoGraticule10()));
function daily(c, t, d) {
  c.fillStyle = FOH; c.fillRect(0, 0, SW, VP);
  c.fillStyle = CREAM; c.font = '18px Fig900'; c.textAlign = 'center'; c.fillText('GameNightRoom', SW / 2, 33);
  c.strokeStyle = CREAM; c.lineWidth = 2; c.lineCap = 'round'; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(30, 27); c.lineTo(20, 27); c.moveTo(25, 22); c.lineTo(20, 27); c.lineTo(25, 32); c.stroke();
  c.fillStyle = CREAM; for (const dx of [-6, 0, 6]) { c.beginPath(); c.arc(SW - 26 + dx, 27, 1.8, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = SKY; c.font = '11px Fig900'; c.fillText(d.label.split('').join(String.fromCharCode(8202)), SW / 2, 74);
  c.fillStyle = 'rgba(246,233,215,0.75)'; c.font = '14px Fig700'; c.fillText(d.eyebrow, SW / 2, 104);
  c.fillStyle = CREAM; { let fs = 31; c.font = `${fs}px Fig800`; while (fs > 18 && c.measureText(d.prompt).width > SW - 36) { fs--; c.font = `${fs}px Fig800`; } } c.fillText(d.prompt, SW / 2, 142);
  // the map
  c.save(); c.beginPath(); c.rect(0, MAP.top, SW, MAP.h); c.clip();
  c.fillStyle = OCEAN; c.fillRect(0, MAP.top, SW, MAP.h);
  c.strokeStyle = '#FFFFFF'; c.lineWidth = 0.8; c.stroke(gridPath);
  c.fillStyle = LAND; c.fill(landPath);
  for (const p of d.pins) { // a common pick tints its country as it lands
    const k = clamp((t - p.t - 0.3) / 0.3); if (k <= 0 || !p.f) continue; c.globalAlpha = k; c.fillStyle = '#D9CFBE'; c.fill(new Path2D(gp(p.f))); c.globalAlpha = 1;
  }
  c.strokeStyle = NAVY; c.lineWidth = 0.9; c.lineJoin = 'round'; c.stroke(landPath);
  for (const p of d.pins) dailyPin(c, t, p);
  c.restore();
  c.fillStyle = '#30467A'; c.fillRect(0, MAP.top - 1, SW, 1); c.fillRect(0, MAP.top + MAP.h, SW, 1);
  // the tiers
  c.font = '10px Fig900'; const pw = (SW - 24 - 4 * 6) / 5;
  TIERS.forEach(([n, pts, col], i) => {
    const x = 12 + i * (pw + 6), y = 452; const hl = d.hl && d.hl(t, i);
    c.globalAlpha = hl === 0 ? 0.35 : 1;
    c.fillStyle = hl ? col : 'rgba(255,255,255,0.08)'; rr(c, x, y, pw, 44, 10); c.fill();
    c.strokeStyle = col; c.lineWidth = 1.2; rr(c, x, y, pw, 44, 10); c.stroke();
    c.fillStyle = hl ? '#14100C' : col; c.textAlign = 'center'; c.font = '10px Fig900'; c.fillText(n.toUpperCase(), x + pw / 2, y + 18);
    c.font = '14px Fig900'; c.fillStyle = hl ? '#14100C' : CREAM; c.fillText(pts, x + pw / 2, y + 36); c.globalAlpha = 1;
  });
  // the answer box and the button
  c.fillStyle = 'rgba(255,255,255,0.08)'; rr(c, 16, 516, SW - 32, 46, 12); c.fill(); c.strokeStyle = 'rgba(143,199,232,0.5)'; c.lineWidth = 1; rr(c, 16, 516, SW - 32, 46, 12); c.stroke();
  c.fillStyle = 'rgba(246,233,215,0.55)'; c.font = '16px Fig700'; c.textAlign = 'left'; c.fillText('Drop a pin or type a country', 32, 545);
  c.fillStyle = BTN_RED; rr(c, 16, 574, SW - 32, 50, 14); c.fill(); c.fillStyle = '#FFFFFF'; c.font = '18px Fig800'; c.textAlign = 'center'; c.fillText('Lock in my pin', SW / 2, 605);
  if (d.lock) lockCard(c, t, d);
}
function dailyPin(c, t, p) {
  if (t < p.t) return;
  const [x, gy] = proj(p.ll); const f = clamp((t - p.t) / 0.35), g = f * f; const y = gy - (1 - g) * 120; const s = lerp(2, 1, g);
  const u = t - p.t - 0.35;
  if (u > 0 && u < 0.7) { c.globalAlpha = 0.6 * (1 - u / 0.7); c.strokeStyle = NAVY; c.lineWidth = 1.6; c.beginPath(); c.arc(x, gy, 6 + easeOut(u / 0.7) * 34, 0, 7); c.stroke(); c.globalAlpha = 1; }
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = NAVY; c.strokeStyle = '#FFF'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, -6, 6, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#FFF'; c.beginPath(); c.arc(0, -6, 2, 0, 7); c.fill();
  c.restore();
  const a = clamp((t - p.t - 0.3) / 0.25); if (a <= 0) return;
  c.globalAlpha = a; c.font = '10px Fig900'; const label = (p.lab || p.name).toUpperCase(); const tw = c.measureText(label).width + 20;
  const tx = p.side < 0 ? x - 10 - tw : x + 10, ty = gy - 18 + (p.dy || 0);
  c.fillStyle = LAND; rr(c, tx, ty, tw, 22, 11); c.fill(); c.strokeStyle = NAVY; c.lineWidth = 1.2; rr(c, tx, ty, tw, 22, 11); c.stroke();
  c.fillStyle = NAVY; c.textAlign = 'center'; c.fillText(label, tx + tw / 2, ty + 15); c.globalAlpha = 1;
}
function lockCard(c, t, d) {
  const k = clamp((t - d.lock) / 0.35); if (k <= 0) return; const s = 0.85 + 0.15 * back(k);
  c.save(); c.globalAlpha = clamp(k * 2); c.translate(SW / 2, MAP.top + MAP.h / 2); c.scale(s, s);
  c.fillStyle = 'rgba(20,35,71,0.35)'; c.fillRect(-SW, -MAP.h / 2, SW * 2, MAP.h);
  const w = 330, h = 128; c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
  c.fillStyle = LAND; rr(c, -w / 2, -h / 2, w, h, 14); c.fill(); c.shadowColor = 'transparent';
  c.fillStyle = DGOLD; rr(c, -w / 2, -h / 2, w, 30, 14); c.fill(); c.fillRect(-w / 2, -h / 2 + 16, w, 14);
  c.fillStyle = NAVY; c.font = '11px Fig900'; c.textAlign = 'left'; c.fillText('LEGENDARY  ·  +1,000', -w / 2 + 16, -h / 2 + 20);
  // the padlock
  c.fillStyle = NAVY; rr(c, -w / 2 + 18, -6, 40, 34, 6); c.fill(); c.strokeStyle = NAVY; c.lineWidth = 6; c.beginPath(); c.arc(-w / 2 + 38, -8, 12, Math.PI, 0); c.stroke();
  c.fillStyle = DGOLD; c.beginPath(); c.arc(-w / 2 + 38, 8, 5, 0, 7); c.fill(); c.fillRect(-w / 2 + 36, 8, 4, 10);
  c.fillStyle = NAVY; c.font = '24px Fig900'; c.fillText(`${d.legendary} answers are`, -w / 2 + 76, 2); c.fillText('Legendary', -w / 2 + 76, 30);
  c.fillStyle = '#4A5A86'; c.font = '13px Fig700'; c.fillText('Find one in today’s Daily', -w / 2 + 76, 50);
  c.restore();
}

// ================================================================ the videos
// A video is a list of beats. Each beat: say (the spoken line, also the caption), screen(lt, t) drawing into the phone,
// zoom {z, x, y} in screen points, and sound. Without a voice track a beat lasts as long as the line takes to say.
const est = (s) => s ? Math.max(1.5, s.replace(/\*/g, '').split(/\s+/).length / 2.75 + 0.45) : 1.6;
const scrBeat = (key, extra = {}) => ({ scr: key, ...extra });
const GAME = {
  scribble: { lid: 'scribble-chain', name: 'Scribble Chain', line: 'Draw it. Guess it. Ruin it.', chips: ['3–12 players', 'Own phones'] },
  bear: { lid: 'poke-the-bear', name: 'Poke the Bear', line: '20 sleeping bears. One bad mood.', chips: ['2–8 players', 'Own phones'] },
  mic: { lid: 'mic-drop', name: 'Mic Drop', line: 'Write it. Win the room. Drop the mic.', chips: ['3–8 players', 'Own phones'] },
};
const byName = new Map(countries.map((f) => [f.properties.name, f]));

const VIDEOS = {
  xmas5: () => ({
    theme: THEMES.pine, assets: async () => { await loadAv(); for (const k of ['choose', 'im_word_ashlee', 'ob_sold1']) await loadScr(k); for (const g of Object.values(GAME)) await loadLid(g.lid); },
    beats: [
      { say: '5 Christmas Eve games that *aren’t* *Monopoly*', hook: true, scr: 'choose', zoom: { z: 1.0 } },
      { say: '*1.* Imposter. Everyone gets the secret word, except one person', scr: 'im_word_ashlee', zoom: { z: 1.32, x: 201, y: 150 } },
      { say: '*2.* Opening Bid. Build the best lineup on a $20 budget', scr: 'ob_sold1', zoom: { z: 1.25, x: 201, y: 160 } },
      { say: '*3.* Scribble Chain. Draw it, guess it, ruin it', game: GAME.scribble, zoom: { z: 1.2, x: 196.5, y: 345 } },
      { say: '*4.* Poke the Bear. 20 sleeping bears, one bad mood', game: GAME.bear, zoom: { z: 1.2, x: 196.5, y: 345 } },
      { say: '*5.* Mic Drop. The funniest answer wins the room', game: GAME.mic, zoom: { z: 1.2, x: 196.5, y: 345 } },
    ],
    end: { say: 'All free at gamenightroom.com, on everyone’s own phone', head: 'All free. *No app. No TV.*', sub: 'Everyone plays on their own phone', cta: 'Save this for Christmas Eve 🎄' },
  }),
  imposter: () => ({
    theme: THEMES.red, assets: async () => { await loadAv(); for (const k of ['im_pass_leo', 'im_word_ashlee', 'im_imposter_leo', 'im_order', 'im_reveal']) await loadScr(k); },
    beats: [
      { say: 'Everyone’s secret word is *lobster.* Except one person', hook: true, scr: 'im_pass_leo', zoom: { z: 1.0 } },
      { say: 'Ashlee opens her file. *Lobster*', scr: 'im_word_ashlee', zoom: { z: 1.38, x: 201, y: 150 } },
      { say: 'Leo’s file says *imposter.* The only hint: butter', scr: 'im_imposter_leo', zoom: { z: 1.38, x: 201, y: 150 } },
      { say: 'Now everyone gives *one* clue', scr: 'im_order', zoom: { z: 1.0 } },
      { say: 'Claws. Red. Maine.', scr: 'im_order', clues: [['oliver', 'Claws', 0.1], ['ashlee', 'Red', 0.55], ['kim', 'Maine', 1.0]] },
      { say: 'And Leo says… *popcorn?*', scr: 'im_order', clues: [['oliver', 'Claws', -9], ['ashlee', 'Red', -9], ['kim', 'Maine', -9], ['leo', '…Popcorn?', 0.5]] },
      { say: 'Would you catch *Leo?*', scr: 'im_reveal', zoom: { z: 1.3, x: 201, y: 230 } },
    ],
    end: { say: 'Play Imposter free tonight at gamenightroom.com', head: 'Play *Imposter* free tonight', sub: 'Own phones. No app. No TV.', cta: 'Send this to the friend who gets caught first' },
  }),
  mafia: () => ({
    theme: THEMES.mafia, assets: async () => { await loadAv(); for (const k of ['MS_01_opening', 'MS_06_civilian', 'MS_07_mafia', 'MS_11_narrator', 'MS_12_phonedown', 'MS_13_whowon']) await loadScr(k); },
    beats: [
      { say: 'Mafia for the *whole family,* and the phone runs the game', hook: true, scr: 'MS_01_opening', zoom: { z: 1.0 } },
      { say: 'Everyone gets a *secret card*', scr: 'MS_06_civilian', zoom: { z: 1.3, x: 201, y: 190 } },
      { say: 'This one’s in the *Mafia.* Keep a straight face', scr: 'MS_07_mafia', zoom: { z: 1.3, x: 201, y: 190 } },
      { say: 'The narrator sees *every card* and gets the script', scr: 'MS_11_narrator', zoom: { z: 1.25, x: 201, y: 200 } },
      { say: 'Phones down. *Night falls*', scr: 'MS_12_phonedown', zoom: { z: 1.0 } },
      { say: 'Town or Mafia. *Who won?*', scr: 'MS_13_whowon', zoom: { z: 1.2, x: 201, y: 190 } },
    ],
    end: { say: '6 to 12 players. Free at gamenightroom.com', head: '*Mafia* for 6 to 12 players', sub: 'Free. No cards to print. No app.', cta: 'Save this for Christmas night' },
  }),
  bid: () => ({
    theme: THEMES.plum, assets: async () => { await loadAv(); for (const k of ['pick', 'ob_lot', 'ob_custom', 'ob_sold1', 'ob_vote', 'ob_wins']) await loadScr(k); },
    beats: [
      { say: 'You get *$20* to build the best fast food lineup', hook: true, scr: 'pick', zoom: { z: 1.0 } },
      { say: 'Every chain goes up for *auction*', scr: 'ob_lot', zoom: { z: 1.25, x: 201, y: 150 } },
      { say: 'Wendy’s for *$5?*', scr: 'ob_custom', zoom: { z: 1.3, x: 201, y: 420 } },
      { say: '*Sold*', scr: 'ob_sold1', zoom: { z: 1.3, x: 201, y: 170 } },
      { say: 'Then everyone votes on the *best lineup*', scr: 'ob_vote', zoom: { z: 1.2, x: 201, y: 200 } },
      { say: '*Ashlee* takes it', scr: 'ob_wins', zoom: { z: 1.25, x: 201, y: 200 } },
    ],
    end: { say: 'Opening Bid. Free at gamenightroom.com', head: '*Opening Bid,* 2 to 6 players', sub: 'Free. Everyone plays on their own phone.', cta: 'Tag the friend who overspends' },
  }),
  pin: () => ({
    theme: THEMES.sky, assets: async () => { await loadAv(); for (const k of ['pd_card', 'pd_pinned', 'pd_rev2', 'pd_rev4', 'pd_rev6']) await loadScr(k); },
    beats: [
      { say: 'Your friend swears they know where *Bora Bora* is', hook: true, scr: 'pd_card', zoom: { z: 1.0 } },
      { say: 'Everyone drops a pin on their *own phone*', scr: 'pd_pinned', zoom: { z: 1.3, x: 201, y: 250 } },
      { say: 'Then the pins come in', scr: 'pd_rev2', zoom: { z: 1.3, x: 201, y: 250 } },
      { say: '3,000 miles off…', scr: 'pd_rev4', zoom: { z: 1.3, x: 201, y: 250 } },
      { say: 'Closest wins at *391 miles*', scr: 'pd_rev6', zoom: { z: 1.2, x: 201, y: 300 } },
    ],
    end: { say: 'Could you get closer? Play free at gamenightroom.com', head: 'Could you get *closer?*', sub: 'Pin Drop. Free, on everyone’s phone.', cta: 'Comment your guess before you play' },
  }),
  flamingos: () => dailyVideo({
    label: 'RAREST FINDS #10 · DEC 11', eyebrow: 'Drop a pin in any country with', prompt: 'Wild flamingos', legendary: 18,
    hook: 'Name a country with *wild flamingos*',
    commons: [['Mexico', [-102, 23.5], -1], ['Chile', [-71, -30], -1], ['Kenya', [37.9, 0.3], 1]],
    sayCommon: 'Mexico, Chile, Kenya. That’s what *everyone* says',
  }),
  ottoman: () => dailyVideo({
    label: 'RAREST FINDS #12 · DEC 13', eyebrow: 'Drop a pin in any country that', prompt: 'Was part of the Ottoman Empire', legendary: 10,
    hook: 'Name a country that was *part of the Ottoman Empire*',
    commons: [['Turkey', [35, 39], 1], ['Greece', [22, 39.3], -1], ['Egypt', [30, 26.8], -1]],
    sayCommon: 'Turkey, Greece, Egypt. That’s what *everyone* says',
  }),
  glaciers: () => dailyVideo({
    label: 'RAREST FINDS #13 · DEC 14', eyebrow: 'Drop a pin in any country with', prompt: 'Glaciers', legendary: 13,
    hook: 'Name a country with *glaciers*',
    commons: [['Canada', [-100, 58], -1], ['Iceland', [-18.5, 64.9], -1], ['Switzerland', [8.2, 46.8], 1]],
    sayCommon: 'Canada, Iceland, Switzerland. That’s what *everyone* says',
  }),
  quake: () => dailyVideo({
    label: 'RAREST FINDS #14 · DEC 15', eyebrow: 'Drop a pin in any country that has', prompt: 'Had a 7.0+ earthquake since 2000', legendary: 11,
    hook: 'Name a country that’s had a *7.0 earthquake* since 2000',
    commons: [['Japan', [138, 36.5], -1], ['Indonesia', [117, -2], -1], ['Chile', [-71, -30], 1]],
    sayCommon: 'Japan, Indonesia, Chile. That’s what *everyone* says',
  }),
  nato: () => dailyVideo({
    label: 'RAREST FINDS #15 · DEC 16', eyebrow: 'Drop a pin in any country that is', prompt: 'In NATO', legendary: 10,
    hook: 'Name a country *in NATO*',
    commons: [['United States of America', [-98, 39], -1, 0, 'USA'], ['United Kingdom', [-2, 54], -1, 0, 'UK'], ['France', [2.5, 46.5], 1]],
    sayCommon: 'The US, the UK, France. That’s what *everyone* says',
  }),
  bears: () => dailyVideo({
    label: 'RAREST FINDS #16 · DEC 17', eyebrow: 'Drop a pin in any country with', prompt: 'Wild bears', legendary: 19,
    hook: 'Name a country with *wild bears*',
    commons: [['United States of America', [-98, 39], -1, 0, 'USA'], ['Canada', [-100, 58], 1], ['Russia', [95, 62], -1]],
    sayCommon: 'The US, Canada, Russia. That’s what *everyone* says',
  }),
  jersey: () => dailyVideo({
    label: 'RAREST FINDS #11 · DEC 12', eyebrow: 'Drop a pin in any country', prompt: 'Smaller than New Jersey', legendary: 14,
    hook: 'Name a country *smaller than New Jersey*',
    commons: [['Vatican City', [12.45, 41.9], 1, 10], ['Monaco', [7.42, 43.73], -1, -16], ['Singapore', [103.8, 1.35], -1]],
    sayCommon: 'Vatican City, Monaco, Singapore. That’s what *everyone* says',
  }),
};
VIDEOS.chat = () => {
  const MSG = [
    ['kim', 'Kim', 'christmas eve at grandma’s again 🙃', 0.6],
    ['leo', 'Leo', 'pls not monopoly. last year took 4 hours', 2.0],
    ['oliver', 'Oliver', 'and grandpa won’t give up the TV', 3.5],
    ['me', 'You', 'i got this', 4.9],
    ['me', 'You', '', 5.6, true],
    ['me', 'You', 'everyone joins on their own phone', 6.8],
    ['kim', 'Kim', 'no app??', 8.2],
    ['me', 'You', 'no app. no TV. 27 games. free', 9.1],
    ['leo', 'Leo', 'grandma playing Imposter is gonna be elite 😭', 10.6],
    ['oliver', 'Oliver', 'i’m in', 12.2],
  ];
  return {
    theme: THEMES.navy, assets: loadAv,
    chat: { title: 'cousins 🎄', msgs: MSG.map(([who, name, text, t, link]) => ({ who, name, text, t, link })) },
    beats: [{ say: 'POV: the cousins’ group chat, the day before *Christmas* *Eve*', hook: true, fixed: 13.6, zoom: { z: 1.3, x: 196.5, y: 520 } }],
    end: { say: 'The new Christmas Eve tradition. gamenightroom.com', head: 'The new *Christmas Eve* tradition', sub: '27 games. Free. Join with a code.', cta: 'Send this to your family group chat' },
  };
};
function dailyVideo(o) {
  const d = { label: o.label, eyebrow: o.eyebrow, prompt: o.prompt, legendary: o.legendary, pins: [], lock: null, hl: null };
  return {
    theme: THEMES.navy, assets: loadAv, daily: d,
    beats: [
      { say: o.hook, hook: true, dailyStep: 0, zoom: { z: 1.0 } },
      { say: o.sayCommon, dailyStep: 1, zoom: { z: 1.3, x: 196, y: STAT + 300 } },
      { say: 'Those score *100.* That’s Common', dailyStep: 2, zoom: { z: 1.3, x: 196, y: STAT + 474 } },
      { say: `*${o.legendary}* answers are Legendary. Worth *1,000*`, dailyStep: 3, zoom: { z: 1.3, x: 196, y: STAT + 300 } },
    ],
    commons: o.commons,
    end: { say: 'Can you find one? Play free at gamenightroom.com', head: 'Can you find *a Legendary one?*', sub: 'Today’s Daily. Free, no app.', cta: 'Comment your rarest guess' },
  };
}

// ================================================================ timeline
const vid = VIDEOS[V](); await vid.assets();
const voice = voiceDir && fs.existsSync(voiceDir) ? voiceDir : null;
const vdur = (i) => { const f = voice && path.join(voice, `${i}.mp3`); if (!f || !fs.existsSync(f)) return null; const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }); return parseFloat(r.stdout); };
const allBeats = [...vid.beats, { ...vid.end, isEnd: true }];
let tt = 0.0;
allBeats.forEach((b, i) => {
  const v = vdur(i); b.speak = v ?? est(b.say); b.t0 = tt; b.voice = v != null; b.d = b.fixed ?? (b.speak + (b.isEnd ? 1.6 : v != null ? 0.25 : 0.1));
  if (JINGLE) { // snap every cut to the bar grid (half bars for short beats); the end card gets 2+ bars and a ring-out
    if (b.isEnd) b.d = Math.max(2, Math.ceil((b.speak + 0.9) / JBAR)) * JBAR + 0.5;
    else if (b.fixed) b.d = Math.max(1, Math.round(b.fixed / JBAR)) * JBAR;
    else { const q = JBAR / 2; b.d = Math.max(2, Math.ceil((b.speak + 0.05) / q)) * q; }
  }
  tt += b.d;
});
const DUR = tt;
const END_T = allBeats[allBeats.length - 1].t0;
if (vid.daily) { // pins and the lock follow the beats
  const d = vid.daily; const b1 = allBeats[1].t0, b2 = allBeats[2].t0, b3 = allBeats[3].t0;
  d.pins = vid.commons.map(([name, ll, side, dy, lab], i) => ({ name, lab, ll, side, dy, t: b1 + 0.2 + i * (allBeats[1].speak / 3.2), f: byName.get(name) || null }));
  d.hl = (t, i) => (t >= b2 && t < b3 ? (i === 0 ? 1 : 0) : t >= b3 ? (i === 4 ? 1 : 0) : null);
  d.lock = b3 + 0.3;
}
const beatAt = (t) => { let k = 0; allBeats.forEach((b, i) => { if (t >= b.t0) k = i; }); return k; };

function vp(b, t) {
  if (vid.daily) return { fn: (c) => daily(c, t, vid.daily), top: FOH };
  if (b.scr) return { fn: (c) => siteScreen(c, b.scr), top: topColor(b.scr) };
  if (b.game) return { fn: (c) => gameCard(c, b.game), top: '#1C2420' };
  return null;
}
function screenAt(t) {
  const i = beatAt(t), b = allBeats[i].isEnd ? allBeats[i - 1] : allBeats[i];
  if (vid.chat) { messages(t, vid.chat.msgs, vid.chat.title); return; }
  const bi = allBeats.indexOf(b), cur = vp(b, t), prev = bi > 0 ? allBeats[bi - 1] : null, lt = t - b.t0;
  const same = !prev || (prev.scr && prev.scr === b.scr) || vid.daily;
  if (same || lt >= 0.32) { safari(cur.fn, cur.top); return; }
  const old = vp(prev, t), k = easeInOut(lt / 0.32);
  sc.setTransform(S, 0, 0, S, 0, 0); sc.fillStyle = cur.top; sc.fillRect(0, 0, SW, SH);
  sc.save(); sc.beginPath(); sc.rect(0, STAT, SW, VP); sc.clip();
  sc.save(); sc.translate(-k * SW * 0.3, STAT); old.fn(sc); sc.fillStyle = `rgba(0,0,0,${0.35 * k})`; sc.fillRect(0, 0, SW, VP); sc.restore();
  sc.save(); sc.translate((1 - k) * SW, STAT); sc.shadowColor = 'rgba(0,0,0,0.5)'; sc.shadowBlur = 20; sc.fillStyle = cur.top; sc.fillRect(0, 0, SW, VP); sc.shadowColor = 'transparent'; cur.fn(sc); sc.restore();
  sc.restore();
  statusBar(sc, k < 0.5 ? old.top : cur.top); safariBar(sc);
}

// the camera: punch in on the part of the screen each beat is about, then ease back out before the next beat
function camera(t) {
  const i = beatAt(t), b = allBeats[i];
  if (b.isEnd) return { z: 1, x: SW / 2, y: SH / 2, k: 0 };
  const z = b.zoom?.z ?? 1, zx = b.zoom?.x ?? 196.5, zy = b.zoom?.y ?? 300;
  const lt = t - b.t0; const kin = easeInOut((lt - 0.25) / 0.55), kout = easeInOut((lt - (b.d - 0.35)) / 0.35);
  const nxt = allBeats[i + 1]; const keep = nxt && !nxt.isEnd && nxt.zoom && nxt.zoom.z === z && nxt.zoom.x === b.zoom?.x && nxt.zoom.y === b.zoom?.y && !!nxt.scr === !!b.scr;
  const k = z === 1 ? 0 : clamp(kin - (keep ? 0 : kout));
  // site screenshots are in their own 402-pt coordinates; everything else is in screen points
  return { z: 1 + (z - 1) * k, x: b.scr ? zx * SCR_K : zx, y: b.scr ? zy * SCR_K + STAT : zy, k };
}

function frame(ctx, t) {
  const th = vid.theme;
  background(ctx, th, t);
  const i = beatAt(t), b = allBeats[i];
  // the phone
  const endK = easeInOut((t - END_T) / 0.45);
  const g = phoneGeom(PHONE_H, PHONE_CY + (JINGLE ? 0 : Math.sin(t * 1.4) * 5) + endK * 1100);
  if (endK < 1) {
    screenAt(t);
    const cam = camera(t);
    const [ax, ay] = toFrame(g, cam.x, cam.y); const tx = lerp(ax, CX, cam.k), ty = lerp(ay, PHONE_CY + 20, cam.k);
    const intro = easeOut(t / 0.45);
    const pulse = JINGLE ? 1 + 0.014 * Math.exp(-((t % JBEAT) / 0.11)) * (Math.floor(t / JBEAT) % 2 === 0 ? 1 : 0.55) : 1;
    const scl = cam.z * (0.92 + 0.08 * intro) * pulse; let tyy = ty; const top = ty + (g.y - ay) * scl; if (top < 470) tyy += 470 - top;
    ctx.save(); ctx.translate(tx, tyy); ctx.scale(scl, scl); ctx.translate(-ax, -ay);
    drawPhone(ctx, g, intro);
    ctx.restore();
    // clue bubbles for Imposter, over the phone
    if (b.clues) clueBubbles(ctx, t - b.t0, b.clues, th);
  }
  // a scrim behind the caption keeps it readable when the phone is zoomed in under it
  const sg = ctx.createLinearGradient(0, 120, 0, 560); sg.addColorStop(0, 'rgba(0,0,0,0.35)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 120, W, 440);
  // the caption
  if (b.isEnd) {
    const p = clamp((t - b.t0) / 0.3);
    caption(ctx, b.head, 1, th, { size: 92, a: p, pop: 0.85 + 0.15 * back(p), y: 620 });
    endCard(ctx, t, b.t0 + 0.2, th, b);
  } else {
    const lt = t - b.t0, ltq = JINGLE ? Math.floor(lt / (JBEAT / 2) + 1e-6) * (JBEAT / 2) : lt, p = clamp(ltq / Math.max(0.6, b.speak - 0.15));
    const pop = 0.9 + 0.1 * back(clamp(lt / 0.2)); const fade = 1 - clamp((lt - (b.d - 0.08)) / 0.08);
    caption(ctx, b.cap ?? b.say, b.static ? 1 : p, th, { size: b.hook ? 92 : 76, pop, a: fade });
  }
}

function clueBubbles(ctx, lt, clues, th) {
  const pos = { oliver: [-1, -0.55], ashlee: [1, -0.15], kim: [-1, 0.25], leo: [1, 0.62] };
  for (const [who, word, ts] of clues) {
    const p = clamp((lt - ts) / 0.3); if (p <= 0) continue; const s = 0.6 + 0.4 * back(p);
    const [sx, sy] = pos[who]; const y = PHONE_CY + sy * 380; const x = CX + sx * 150;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2);
    ctx.font = '56px Fig900, Emoji'; const tw = ctx.measureText(word).width; const bw = tw + 150, bh = 108;
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 10;
    ctx.fillStyle = who === 'leo' ? th.accent : '#FFFFFF'; rr(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fill(); ctx.shadowColor = 'transparent';
    avatar(ctx, who, -bw / 2 + 58, 0, 74);
    ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(word, -bw / 2 + 108, 3); ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }
}

// sound effects, from the beats
function soundEvents() {
  const ev = [{ t: 0, k: 'open' }];
  if (V === 'chat') { for (const m of vid.chat.msgs) ev.push({ t: m.t, k: m.who === 'me' ? 'pop' : 'tick' }); }
  allBeats.forEach((b, i) => {
    if (i === 0) return;
    if (b.isEnd) { ev.push({ t: b.t0, k: 'whoosh' }, { t: b.t0 + 0.55, k: 'ding' }); return; }
    const prev = allBeats[i - 1];
    if (b.scr !== prev.scr || b.game) ev.push({ t: b.t0, k: 'swish' });
    if (b.clues) b.clues.forEach(([, , ts], j) => ts >= 0 && ev.push({ t: b.t0 + ts, k: 'thunk', n: j }));
  });
  if (vid.daily) { vid.daily.pins.forEach((p, j) => ev.push({ t: p.t + 0.35, k: 'thunk', n: j })); ev.push({ t: vid.daily.lock, k: 'reveal' }); }
  return ev.sort((a, b) => a.t - b.t);
}

// ================================================================ output
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
const frameAt = (t) => frame(ctx, t);
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { frameAt(s); fs.writeFileSync(path.join(out, `${V}-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done', DUR.toFixed(2), 's', JSON.stringify(allBeats.map((b) => +b.t0.toFixed(2))));
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) { frameAt(i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  const b = out.replace(/\.mp4$/, ''), evFile = b + '.events.json', wav = b + '.wav', tmp2 = b + '.mux.mp4';
  fs.writeFileSync(evFile, JSON.stringify(JINGLE ? { v: 7, duration: DUR, bpm: JBPM, key: JKEY[V] ?? 0, cuts: allBeats.map((bb) => bb.t0), endT: END_T, events: soundEvents(), T: {} } : { v: 6, duration: DUR, events: soundEvents(), quiet: [], T: {} }));
  const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
  if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
  let mixIn = wav;
  if (voice) { // lay each spoken line at its beat, and duck the music under it
    const vfiles = allBeats.map((bb, i) => [path.join(voice, `${i}.mp3`), bb.t0 + 0.05]).filter(([f]) => fs.existsSync(f));
    const args = ['-y', '-loglevel', 'error', '-i', wav]; vfiles.forEach(([f]) => args.push('-i', f));
    const delays = vfiles.map(([, t0], j) => `[${j + 1}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(t0 * 1000)}|${Math.round(t0 * 1000)}[v${j}]`).join(';');
    const vm = `${vfiles.map((_, j) => `[v${j}]`).join('')}amix=inputs=${vfiles.length}:normalize=0,volume=1.0[vo]`;
    const fc = `${delays};${vm};[vo]apad,asplit=2[vo1][vo2];[0:a]aresample=44100[mu];[mu][vo1]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350[duck];[duck][vo2]amix=inputs=2:normalize=0[mix]`;
    const vw = b + '.voice.wav';
    const r = spawnSync('ffmpeg', [...args, '-filter_complex', fc, '-map', '[mix]', '-t', String(DUR), vw], { stdio: 'inherit' });
    if (r.status !== 0) { console.error('voice mix failed'); process.exit(1); }
    mixIn = vw;
  }
  const m1 = spawnSync('ffmpeg', ['-hide_banner', '-i', mixIn, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
  const js = JSON.parse(m1.stderr.slice(m1.stderr.lastIndexOf('{')));
  const ln = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true`;
  const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', mixIn, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', ln, '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
  if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
  fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile, b + '.voice.wav']) fs.rmSync(f, { force: true });
  console.log('rendered', out, frames, 'frames', DUR.toFixed(2), 's');
}
