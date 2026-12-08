// "Family Night" ad (Dec 7, 2026): a soap-opera reveal parody with GameNightRoom's own characters as the family.
// MOM = pink circle, JAKE = yellow square, GRANDMA = blue diamond (official artwork, no arms). Speech bubbles with
// typewriter text and a babble voice (babble.py), real game screens in the middle, end card. No AI video, no TTS.
//   node family.mjs <out.mp4>
//   node family.mjs <outdir> --stills 1,5
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas';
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
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;
const NAVY = '#010E43', CREAM = '#FFF8EC';

// ---------- characters: official bodies (no face) + faces drawn live so they can talk and react
const ART = JSON.parse(fs.readFileSync(path.join(HERE, 'assets/avatars/player-avatar-artwork.json'), 'utf8'));
async function body(i) {
  const s = ART.shapes[i];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 190" width="800" height="950"><defs><radialGradient id="g" cx=".3" cy=".2" r=".9"><stop stop-color="${s.light}"/><stop offset=".53" stop-color="${s.color}"/><stop offset="1" stop-color="${s.deep}"/></radialGradient></defs><ellipse cx="80" cy="177" rx="48" ry="9" fill="${s.color}" opacity=".16"/><path d="${s.path}" fill="url(#g)"/></svg>`;
  return { img: await loadImage(Buffer.from(svg)), faceY: s.faceY, color: s.color };
}
const CH = { mom: await body(0), jake: await body(1), grandma: await body(3) };
const P2 = (d) => new Path2D(d);
const FACE = {
  mouthOpen: P2('M63 94H97Q101 94 99 101Q94 116 80 116Q66 116 61 101Q59 94 63 94Z'),
  mouthHalf: P2('M67 96H93Q96 96 94 101Q90 109 80 109Q70 109 66 101Q64 96 67 96Z'),
  smile: P2('M68 99Q80 112 92 99'), flat: P2('M70 104L90 104'), frown: P2('M68 110Q80 98 92 110'), smirk: P2('M70 105Q84 110 94 98'),
  wink: P2('M107 69L95 76L107 81'), closed: P2('M49 83Q60 61 71 83M89 83Q100 61 111 83'),
  browsAngry: P2('M47 58L71 66M113 58L89 66'), browsUp: P2('M48 58Q60 50 72 56M88 56Q100 50 112 58'), browsSad: P2('M48 64L70 58M112 64L90 58'),
};
// face = { eyes: normal|wink|wide|narrow|closed|down, mouth: smile|open|o|flat|frown|smirk, brows: none|angry|up|sad }, talking = 0/1/2
function face(ctx, f, talk) {
  ctx.fillStyle = NAVY; ctx.strokeStyle = NAVY; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const e = f.eyes || 'normal';
  const ell = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  if (e === 'normal') { ell(60, 76, 6.5, 10.5); ell(100, 76, 6.5, 10.5); }
  else if (e === 'down') { ell(60, 80, 6.5, 8); ell(100, 80, 6.5, 8); }
  else if (e === 'wide') { ell(60, 75, 8.5, 13.5); ell(100, 75, 8.5, 13.5); ctx.fillStyle = '#FFFFFF'; ell(62.5, 70, 2.6, 3.6); ell(102.5, 70, 2.6, 3.6); ctx.fillStyle = NAVY; }
  else if (e === 'narrow') { ell(60, 78, 7, 4.6); ell(100, 78, 7, 4.6); }
  else if (e === 'wink') { ell(60, 76, 6.5, 10.5); ctx.lineWidth = 6; ctx.stroke(FACE.wink); }
  else if (e === 'closed') { ctx.lineWidth = 6.5; ctx.stroke(FACE.closed); }
  if (f.brows && f.brows !== 'none') { ctx.lineWidth = 5.5; ctx.stroke(f.brows === 'angry' ? FACE.browsAngry : f.brows === 'up' ? FACE.browsUp : FACE.browsSad); }
  const m = talk === 2 ? 'open' : talk === 1 ? 'half' : (f.mouth || 'smile');
  if (m === 'open') ctx.fill(FACE.mouthOpen); else if (m === 'half') ctx.fill(FACE.mouthHalf);
  else if (m === 'o') ell(80, 104, 7.5, 9.5);
  else { ctx.lineWidth = 7; ctx.stroke(FACE[m] || FACE.smile); }
}
// draw a character standing on (x, base); h = drawn height; squash/stretch about the base, hop, tilt
function drawChar(ctx, key, x, base, h, st = {}) {
  const c = CH[key]; const w = h * 800 / 950; const sx = st.sx || 1, sy = st.sy || 1;
  ctx.save(); ctx.translate(x, base - (st.hop || 0)); ctx.rotate(st.tilt || 0); ctx.scale(sx, sy); ctx.translate(-w / 2, -h * (177 / 190));
  ctx.drawImage(c.img, 0, 0, w, h);
  ctx.translate(0, (c.faceY + (st.lookY || 0)) * h / 190); ctx.translate((st.lookX || 0) * h / 190, 0); ctx.scale(w / 160, h / 190);
  face(ctx, st.face || {}, st.talk || 0);
  if (st.sweat) { ctx.fillStyle = '#7CC8FF'; ctx.beginPath(); ctx.moveTo(140, 28); ctx.quadraticCurveTo(150, 46, 140, 52); ctx.quadraticCurveTo(130, 46, 140, 28); ctx.fill(); }
  ctx.restore();
}

// ---------- the room (world space 1080×1920)
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const RAIN = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97.3) % 350, s: 0.6 + ((i * 37) % 10) / 12, o: (i * 53) % 600 }));
function room(ctx, t, o = {}) {
  const night = o.night ?? 1, flash = o.flash || 0;
  const X0 = -1400, XW = W + 2800; // the room runs past the frame so no camera move ever shows an edge
  ctx.fillStyle = '#EBDDC6'; ctx.fillRect(X0, -1400, XW, 2740); // wall
  ctx.fillStyle = 'rgba(40,30,60,0.10)'; ctx.fillRect(X0, -1400, XW, 2740);
  ctx.fillStyle = '#D9C6A8'; ctx.fillRect(X0, 1270, XW, 70); // skirting
  ctx.fillStyle = '#B98A5E'; ctx.fillRect(X0, 1340, XW, 2400); // floor
  for (let y = 1380; y < 3600; y += 70) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(X0, y, XW, 4); }
  ctx.fillStyle = '#8E3F4C'; rr(ctx, 120, 1560, 860, 260, 30); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let k = 0; k < 4; k++) ctx.fillRect(120, 1590 + k * 60, 860, 18); // rug
  // window (left) with rain and lightning
  const wx = 70, wy = 330, ww = 350, wh = 540;
  ctx.fillStyle = '#7A5A3E'; rr(ctx, wx - 18, wy - 18, ww + 36, wh + 36, 10); ctx.fill();
  ctx.save(); rr(ctx, wx, wy, ww, wh, 4); ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, night ? '#14204A' : '#8FC3E8'); sky.addColorStop(1, night ? '#2B3970' : '#CFE8F6'); ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
  if (flash > 0) { ctx.fillStyle = `rgba(235,240,255,${0.9 * flash})`; ctx.fillRect(wx, wy, ww, wh); }
  if (o.rain !== false) { ctx.strokeStyle = 'rgba(200,215,255,0.45)'; ctx.lineWidth = 2.2; for (const d of RAIN) { const y = wy + ((d.o + t * 900 * d.s) % (wh + 80)) - 40; ctx.beginPath(); ctx.moveTo(wx + d.x, y); ctx.lineTo(wx + d.x - 6, y + 34); ctx.stroke(); } }
  ctx.restore(); ctx.fillStyle = '#7A5A3E'; ctx.fillRect(wx + ww / 2 - 7, wy, 14, wh); ctx.fillRect(wx, wy + wh / 2 - 7, ww, 14);
  // frames above the couch (simple shapes, no faces)
  [[570, 470, 150, 190, '#F2C14E'], [745, 430, 120, 150, '#5FB3A1'], [890, 500, 110, 130, '#E5766B']].forEach(([x, y, w, h, c]) => { ctx.fillStyle = '#5B4330'; ctx.fillRect(x - 10, y - 10, w + 20, h + 20); ctx.fillStyle = '#FBF3E4'; ctx.fillRect(x, y, w, h); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.55, w * 0.28, 0, 7); ctx.fill(); });
  // lamp (right edge)
  ctx.fillStyle = '#5B4330'; ctx.fillRect(1022, 760, 10, 520); ctx.fillStyle = '#F6D58E'; ctx.beginPath(); ctx.moveTo(975, 760); ctx.lineTo(1080, 760); ctx.lineTo(1060, 650); ctx.lineTo(995, 650); ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(1027, 760, 10, 1027, 760, 380); glow.addColorStop(0, 'rgba(255,214,140,0.35)'); glow.addColorStop(1, 'rgba(255,214,140,0)'); ctx.fillStyle = glow; ctx.fillRect(600, 380, 480, 800);
  // couch
  ctx.fillStyle = '#23857E'; rr(ctx, 360, 1000, 620, 200, 40); ctx.fill(); // back
  ctx.fillStyle = '#2FA39A'; rr(ctx, 380, 1150, 580, 130, 26); ctx.fill(); // seat
  ctx.fillStyle = '#23857E'; rr(ctx, 330, 1090, 80, 210, 30); ctx.fill(); rr(ctx, 930, 1090, 80, 210, 30); ctx.fill(); // arms
  ctx.fillStyle = '#E8B23A'; rr(ctx, 420, 1060, 120, 100, 24); ctx.fill(); ctx.fillStyle = '#E8B23A'; rr(ctx, 820, 1060, 110, 100, 24); ctx.fill(); // cushions
  ctx.fillStyle = '#4C3423'; ctx.fillRect(400, 1280, 18, 40); ctx.fillRect(922, 1280, 18, 40);
}
function table(ctx, pizza) {
  ctx.fillStyle = '#7A5136'; rr(ctx, 410, 1440, 520, 46, 12); ctx.fill(); ctx.fillStyle = '#5B3B27'; ctx.fillRect(440, 1486, 22, 90); ctx.fillRect(878, 1486, 22, 90);
  if (pizza) { ctx.fillStyle = '#E9D2A6'; rr(ctx, 520, 1392, 300, 56, 8); ctx.fill(); ctx.fillStyle = '#F2C14E'; ctx.beginPath(); ctx.moveTo(560, 1400); ctx.lineTo(780, 1400); ctx.lineTo(670, 1438); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#C8452F'; [[620, 1408], [700, 1410], [665, 1424]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); }); }
}

// ---------- the script. Each line: speaker, text; times are worked out from how long the words take to say
const SPEAKER = { mom: { pitch: 300 }, jake: { pitch: 430 }, grandma: { pitch: 215 } };
const CPS = 0.047; // seconds per character while speaking
function sayTime(text) { let t = 0; for (const c of text) t += c === '…' ? 0.4 : c === ',' ? 0.14 : '.!?'.includes(c) ? 0.2 : CPS; return t; }
const SCENES = [
  { id: 'reveal', lines: [['mom', 'Jake… I’m your mother.', 0.5], ['jake', 'Yeah. I know?', 0.25]], tail: 0.5 },
  { id: 'twist', lines: [['mom', 'I’m also… the undefeated Opening Bid champion of this family.', 0.35]], tail: 0.55 },
  { id: 'how', lines: [['jake', 'What?! Is that even possible?', 0.2], ['mom', 'I know. But that’s what happened.', 0.1], ['jake', 'How did that even happen?!', 0.1]], tail: 0.35 },
  { id: 'pitch', lines: [['mom', 'I won’t bore you with the details.', 0.3], ['mom', 'Join me, and tonight we’ll order pizza, grab Grandma, and play GameNightRoom.', 0.1]], tail: 0.45 },
  { id: 'what', lines: [['jake', 'What’s GameNightRoom?', 0.2]], tail: 0.35 },
  { id: 'explain', lines: [['mom', 'Free party games where everyone plays on their own phone.', 0.25], ['mom', 'Bidding wars…', 0.0], ['mom', 'Imposter…', 0.0], ['mom', 'guessing games…', 0.0], ['mom', 'and nothing to download.', 0.0]], tail: 0.4 },
  { id: 'payoff', lines: [['grandma', 'Jake. You bid $12 on an Egg McMuffin.', 0.45], ['mom', 'Together, we’ll have a really good night.', 0.5]], tail: 0.7 },
  { id: 'end', lines: [], tail: 2.8 },
];
let clock = 0; const LINES = [];
for (const sc of SCENES) {
  sc.t0 = clock; let t = clock;
  for (const [who, text, gap] of sc.lines) { t += gap; const d = sayTime(text); LINES.push({ scene: sc.id, who, text, t0: t, t1: t + d }); t += d + 0.42; }
  sc.t1 = t + sc.tail; clock = sc.t1;
}
const DUR = clock;
const lineAt = (sc, t) => LINES.filter((l) => l.scene === sc && t >= l.t0 - 0.05).pop();
// babble blips (shared with babble.py so the mouths move with the sound)
const BLIPS = [];
for (const l of LINES) {
  let t = l.t0; let k = 0;
  for (const c of l.text) {
    const d = c === '…' ? 0.4 : c === ',' ? 0.14 : '.!?'.includes(c) ? 0.2 : CPS;
    if (/[a-z0-9$]/i.test(c) && k % 3 === 0) BLIPS.push({ who: l.who, t, d: 0.09, p: SPEAKER[l.who].pitch * (0.9 + ((k * 7919) % 23) / 100) });
    if (/[a-z0-9$]/i.test(c)) k++; t += d;
  }
}
const talking = (who, t) => { const b = BLIPS.find((b) => b.who === who && t >= b.t && t < b.t + b.d); return b ? ((t - b.t) / b.d < 0.6 ? 2 : 1) : 0; };

// ---------- speech bubble (screen space) with typewriter text
function wrap(ctx, text, maxW) { const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); return lines; }
function bubble(ctx, l, t, ax, ay, opts = {}) {
  if (!l) return; const p = clamp((t - l.t0 + 0.12) / 0.18); if (p <= 0) return;
  const shown = Math.ceil(l.text.length * clamp((t - l.t0) / (l.t1 - l.t0)));
  const size = opts.size || 58; ctx.font = `900 ${size}px Fig900`; const maxW = opts.maxW || 740;
  const lines = wrap(ctx, l.text, maxW); const lh = size * 1.18; const tw = Math.max(...lines.map((s) => ctx.measureText(s).width));
  const w = tw + 76, h = lines.length * lh + 56; let bx = clamp(ax - w / 2, 50, (opts.right || 1030) - w), by = ay - h - 46;
  if (opts.below) by = ay + 46;
  const s = 0.85 + 0.15 * back(p); ctx.save(); ctx.globalAlpha = clamp(p * 1.5); ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; rr(ctx, bx + 6, by + 10, w, h, 34); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, bx, by, w, h, 34); ctx.fill();
  const tx = clamp(ax, bx + 50, bx + w - 50); ctx.beginPath();
  if (opts.below) { ctx.moveTo(tx - 22, by + 2); ctx.lineTo(tx + 22, by + 2); ctx.lineTo(ax, ay + 6); }
  else { ctx.moveTo(tx - 22, by + h - 2); ctx.lineTo(tx + 22, by + h - 2); ctx.lineTo(ax, ay - 6); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = NAVY; ctx.textAlign = 'center'; let left = shown;
  lines.forEach((s, i) => { const vis = s.slice(0, Math.max(0, left)); left -= s.length + 1; const full = ctx.measureText(s).width; ctx.textAlign = 'left'; ctx.fillText(vis, bx + w / 2 - full / 2, by + 28 + size * 0.95 + i * lh); });
  ctx.restore();
}

// ---------- camera: world → screen
function cam(ctx, c, fn) { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y); fn(); ctx.restore(); }
const toScreen = (c, x, y) => [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2];

// ---------- real game screens in a true-proportion iPhone (for the explainer)
const SCR = {};
for (const [k, f] of Object.entries({ door: '/home/claude/cap/out/imp820/x_door.png', lot: '/home/claude/cap/out/ob820/run/045_L2_card.png', imp: '/home/claude/cap/out/imp820/imposter_leo.png', paint: '/home/claude/cap/out/cw/paint_chip/02_round.png', lobby: '/home/claude/cap/out/ob820/run/001_lobby.png' })) SCR[k] = await loadImage(f);
const SW = 430, SHh = SW * 874 / 402, U = SW / 402, SB = 54 * U, BZ = 0.046 * SW, ED = 0.012 * SW, SR = 0.137 * SW;
function phone(ctx, img, cx, cy, s, a, prev, mix) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  const ow = SW + 2 * (BZ + ED), oh = SHh + 2 * (BZ + ED), orad = SR + BZ + ED;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -ow / 2 + 12, -oh / 2 + 24, ow, oh, orad); ctx.fill();
  const g = ctx.createLinearGradient(-ow / 2, 0, ow / 2, 0); g.addColorStop(0, '#5A5A60'); g.addColorStop(0.5, '#3A3A3F'); g.addColorStop(1, '#5A5A60');
  ctx.fillStyle = g; rr(ctx, -ow / 2, -oh / 2, ow, oh, orad); ctx.fill(); ctx.fillStyle = '#050505'; rr(ctx, -ow / 2 + ED, -oh / 2 + ED, ow - 2 * ED, oh - 2 * ED, orad - ED); ctx.fill();
  const sx = -SW / 2, sy = -SHh / 2; ctx.save(); rr(ctx, sx, sy, SW, SHh, SR); ctx.clip();
  ctx.fillStyle = '#16120F'; ctx.fillRect(sx, sy, SW, SB + 2); ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${17 * U}px Fig700`; ctx.textAlign = 'center'; ctx.fillText('9:41', sx + 74 * U, sy + 37 * U);
  if (prev && mix < 1) ctx.drawImage(prev, sx, sy + SB, SW, SHh - SB);
  ctx.globalAlpha = a * (prev ? mix : 1); ctx.drawImage(img, sx, sy + SB, SW, SHh - SB); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, -0.18 * SW, SHh / 2 - 13 * U, 0.36 * SW, 5 * U, 2.5 * U); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#000'; rr(ctx, -0.135 * SW, sy + 11 * U, 0.27 * SW, 34 * U, 17 * U); ctx.fill(); ctx.restore();
}

// ---------- scenes
const POS = { momWin: [330, 1430, 430], jakeSeat: [760, 1262, 300] };
const lightning = (t, at) => { const d = t - at; if (d < 0 || d > 0.6) return 0; return Math.max(0, 1 - d / 0.12) + (d > 0.18 && d < 0.32 ? 0.8 * (1 - (d - 0.18) / 0.14) : 0); };
function sceneDraw(ctx, t) {
  const sc = SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1]; const lt = t - sc.t0; const l = lineAt(sc.id, t);
  const jakeLook = { eyes: 'down', mouth: 'flat' };
  if (sc.id === 'reveal') {
    const fl = lightning(lt, 0.15); const c = { x: 560, y: 1160, z: 1.3 };
    cam(ctx, c, () => { room(ctx, t, { flash: fl }); table(ctx, false);
      drawChar(ctx, 'mom', POS.momWin[0], POS.momWin[1], POS.momWin[2], { face: { eyes: 'narrow', brows: 'up', mouth: 'smile' }, talk: talking('mom', t), tilt: -0.05 });
      const looked = l && l.who === 'jake'; drawChar(ctx, 'jake', POS.jakeSeat[0], POS.jakeSeat[1], POS.jakeSeat[2], { face: looked ? { eyes: 'normal', mouth: 'flat' } : jakeLook, talk: talking('jake', t), lookX: looked ? -6 : 0 }); });
    if (fl > 0) { ctx.fillStyle = `rgba(235,240,255,${0.35 * fl})`; ctx.fillRect(0, 0, W, H); }
    const who = l ? l.who : 'mom'; const [x, y] = who === 'mom' ? toScreen(c, POS.momWin[0], POS.momWin[1] - POS.momWin[2] * 0.95) : toScreen(c, POS.jakeSeat[0], POS.jakeSeat[1] - POS.jakeSeat[2] * 0.95);
    bubble(ctx, l, t, x, y, { right: 860 });
  } else if (sc.id === 'twist') {
    const fl = lightning(lt, 0.05) + lightning(lt, 3.6) * 0.6; const k = easeInOut(lt / (sc.t1 - sc.t0)); const c = { x: 250, y: 1230 + 10 * k, z: 2.0 + 0.45 * k };
    cam(ctx, c, () => { room(ctx, t, { flash: fl }); drawChar(ctx, 'mom', POS.momWin[0], POS.momWin[1], POS.momWin[2], { face: { eyes: 'narrow', brows: 'angry', mouth: 'smirk' }, talk: talking('mom', t) }); });
    if (fl > 0) { ctx.fillStyle = `rgba(235,240,255,${0.4 * fl})`; ctx.fillRect(0, 0, W, H); }
    bubble(ctx, l, t, 540, 560, { below: false, maxW: 800 });
  } else if (sc.id === 'how') {
    const c = { x: 560, y: 1190, z: 1.35 }; const jl = LINES.filter((x) => x.scene === 'how');
    const jump = clamp((t - jl[0].t0 + 0.2) / 0.35); const hop = Math.sin(jump * Math.PI) * 60 * (jump < 1 ? 1 : 0); const standing = jump > 0.5 ? 1 : 0;
    const shake = l && l.who === 'jake' && l === jl[2] ? Math.sin(t * 60) * 6 : 0;
    cam(ctx, c, () => { room(ctx, t, {}); table(ctx, false);
      drawChar(ctx, 'mom', 360, 1430, 430, { face: { eyes: 'closed', mouth: 'smile' }, talk: talking('mom', t) });
      drawChar(ctx, 'jake', POS.jakeSeat[0] + shake, POS.jakeSeat[1] + standing * 168, POS.jakeSeat[2] * (1 + 0.1 * standing), { face: { eyes: 'wide', brows: 'up', mouth: 'o' }, talk: talking('jake', t), hop, sy: 1 + 0.12 * Math.sin(jump * Math.PI), sx: 1 - 0.08 * Math.sin(jump * Math.PI) }); });
    const who = l ? l.who : 'jake'; const [x, y] = who === 'mom' ? toScreen(c, 360, 1430 - 430 * 0.95) : toScreen(c, POS.jakeSeat[0], POS.jakeSeat[1] + 168 - 330 * 0.97);
    bubble(ctx, l, t, x, y, { right: 860, maxW: 640 });
  } else if (sc.id === 'pitch') {
    const k = easeInOut(lt / 0.8); const mx = lerp(330, 560, k); const c = { x: 650, y: 1190, z: 1.45 };
    const second = l && l === LINES.filter((x) => x.scene === 'pitch')[1];
    cam(ctx, c, () => { room(ctx, t, {}); table(ctx, false);
      drawChar(ctx, 'mom', mx, 1430, 430, { face: second ? { eyes: 'normal', mouth: 'open' } : { eyes: 'narrow', brows: 'angry', mouth: 'smirk' }, talk: talking('mom', t), tilt: 0.06 * k });
      drawChar(ctx, 'jake', POS.jakeSeat[0] + 30, POS.jakeSeat[1], POS.jakeSeat[2], { face: { eyes: 'narrow', mouth: 'flat' }, tilt: -0.05 }); });
    const [x, y] = toScreen(c, mx, 1430 - 430 * 0.95); bubble(ctx, l, t, x, y, { right: 860, maxW: 680, size: 50 });
  } else if (sc.id === 'what') {
    const c = { x: 760, y: 1160, z: 2.3 };
    cam(ctx, c, () => { room(ctx, t, {}); drawChar(ctx, 'jake', POS.jakeSeat[0], POS.jakeSeat[1], POS.jakeSeat[2], { face: { eyes: 'narrow', brows: 'sad', mouth: 'flat' }, talk: talking('jake', t), tilt: -0.12 * easeOut(lt / 0.4) }); });
    bubble(ctx, l, t, 520, 600, { maxW: 760 });
  } else if (sc.id === 'explain') {
    // brand stage: real screens in a phone, Mom bottom-left doing the infomercial
    ctx.fillStyle = '#FFF4DE'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(254,109,164,0.10)'; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc((i * 211) % W, 300 + ((i * 397) % 1400), 60 + (i % 3) * 30, 0, 7); ctx.fill(); }
    const el = LINES.filter((x) => x.scene === 'explain'); const idx = Math.max(0, el.findIndex((x) => x === l));
    const map = ['door', 'lot', 'imp', 'paint', 'lobby']; const cur = SCR[map[idx]], prv = idx > 0 ? SCR[map[idx - 1]] : null;
    const mix = l ? clamp((t - l.t0 + 0.1) / 0.25) : 1; const pin = easeOut(lt / 0.4);
    phone(ctx, cur, 625, 800, 0.70 + 0.05 * back(pin), clamp(pin * 1.4), prv, mix); // phone x 450–800, y 450–1150
    drawChar(ctx, 'mom', 225, 1130, 250, { face: { eyes: 'normal', brows: 'up', mouth: 'open' }, talk: talking('mom', t), hop: Math.abs(Math.sin(lt * 3)) * 8 });
    bubble(ctx, l, t, 300, 1150, { below: true, maxW: 700, size: 54, right: 900 }); // under both, tail up to Mom
  } else if (sc.id === 'payoff') {
    const pl = LINES.filter((x) => x.scene === 'payoff'); const momTurn = t >= pl[1].t0 - 0.2; const k = easeInOut((t - pl[1].t0 + 0.2) / 0.6);
    const c = momTurn ? { x: lerp(650, 650, k), y: lerp(1190, 1150, k), z: lerp(1.15, 1.8, k) } : { x: 650, y: 1190, z: 1.15 };
    const sink = clamp((t - pl[0].t1 + 0.1) / 0.4);
    cam(ctx, c, () => { room(ctx, t, { rain: false, night: 1 }); table(ctx, true);
      drawChar(ctx, 'grandma', 470, 1262, 270, { face: { eyes: 'narrow', mouth: 'flat' }, talk: talking('grandma', t) });
      drawChar(ctx, 'mom', 650, 1262, 280, { face: momTurn ? { eyes: 'normal', mouth: 'open' } : { eyes: 'closed', mouth: 'open' }, talk: talking('mom', t) });
      drawChar(ctx, 'jake', 830, 1262 + 18 * sink, 260, { face: sink > 0 ? { eyes: 'closed', brows: 'sad', mouth: 'frown' } : { eyes: 'down', mouth: 'smile' }, sy: 1 - 0.14 * sink, sx: 1 + 0.08 * sink, sweat: sink > 0.6 }); });
    const who = l ? l.who : 'grandma'; const [x, y] = who === 'grandma' ? toScreen(c, 470, 1262 - 270 * 0.95) : toScreen(c, 650, 1262 - 280 * 0.95);
    bubble(ctx, l, t, x, y, { right: 860, maxW: 660, size: 50 });
  } else {
    // end card
    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H); const p = easeOut(lt / 0.5);
    ['mom', 'jake', 'grandma'].forEach((k, i) => drawChar(ctx, k, 300 + i * 240, 860 - Math.abs(Math.sin((lt + i * 0.3) * 4)) * 18 * (lt < 1.6 ? 1 : 0), 230 * (0.8 + 0.2 * back(clamp((lt - i * 0.08) / 0.4))), { face: { eyes: k === 'jake' ? 'wink' : 'normal', mouth: 'open' } }));
    ctx.save(); ctx.globalAlpha = p; ctx.textAlign = 'center'; ctx.fillStyle = NAVY; ctx.font = '900 104px Fig900'; ctx.fillText('GameNightRoom', W / 2, 1060);
    ctx.font = '800 44px Fig800'; ctx.fillStyle = '#3A4466'; ctx.fillText('Free party games for family night', W / 2, 1150); ctx.fillText('Everyone plays on their own phone', W / 2, 1212); ctx.restore();
  }
}

function draw(ctx, t) { ctx.save(); sceneDraw(ctx, t); ctx.restore(); }

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `fam-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done; duration', DUR.toFixed(2), JSON.stringify(SCENES.map((s) => [s.id, +s.t0.toFixed(2)])));
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) { draw(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    const b = out.replace(/\.mp4$/, ''); const plan = b + '.voice.json', wav = b + '.wav', mus = b + '.music.wav', evf = b + '.events.json', tmp2 = b + '.mux.mp4';
    const sc = Object.fromEntries(SCENES.map((s) => [s.id, s.t0]));
    fs.writeFileSync(plan, JSON.stringify({ duration: DUR, blips: BLIPS, thunder: [sc.reveal + 0.15, sc.twist + 0.05, sc.twist + 3.6], rain: [0, sc.payoff], pops: SCENES.map((s) => s.t0).filter((x) => x > 0) }));
    // music bed from audio.py (quiet), then babble + rain + thunder on top
    fs.writeFileSync(evf, JSON.stringify({ v: 6, duration: DUR, events: [{ t: 0, k: 'open' }, { t: sc.explain, k: 'swish' }, { t: sc.end, k: 'crown' }], quiet: [], T: {} }));
    if (spawnSync('python3', [path.join(HERE, 'audio.py'), evf, mus], { stdio: 'inherit' }).status !== 0) process.exit(1);
    if (spawnSync('python3', [path.join(HERE, 'babble.py'), plan, mus, wav], { stdio: 'inherit' }).status !== 0) process.exit(1);
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) process.exit(1);
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, mus, evf, plan]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames', DUR.toFixed(2), 's');
  });
}
