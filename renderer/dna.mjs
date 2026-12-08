// "The DNA Test" ad (Dec 7, 2026): a dark-humor family cartoon built on how Imposter works.
// MOM = pink circle (Linda), JAKE = yellow square, GRANDMA = blue diamond, DAD = purple dome (bald), and the
// MAILMAN only as a square silhouette in the door glass (the punchline: he's Jake's shape). Official artwork, no arms.
// Speech bubbles with typewriter text; the phone shows Imposter's real look (red room, case files, mugshot).
// Voices: a babble placeholder now (dna_audio.py); real voices from Runway later via --voices <dir>
// (files L01.mp3…L13.mp3; each line then lasts exactly as long as its file and the mouths follow its loudness).
//   node dna.mjs <out.mp4> [--voices dir]
//   node dna.mjs <outdir> --stills 1,5 [--voices dir]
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
font('courier-prime/400Regular/CourierPrime_400Regular.ttf', 'Cour');
font('courier-prime/700Bold/CourierPrime_700Bold.ttf', 'CourB');
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/Anton-Regular.ttf'), 'Anton');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills'), voiceDir = opt('--voices'), noVox = argv.includes('--novox');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;
const NAVY = '#010E43', CREAM = '#FFF8EC';
const IMP = { red: '#D8382C', dark: '#1C0806', band: '#3A120D', btn: '#A8241B', paper: '#FBF5E8', ink: '#2A1206', mono: '#635044', kraft: '#E3C88F', kraftD: '#C9AA6B' };

// ---------- characters: official bodies (no face) + faces drawn live
const ART = JSON.parse(fs.readFileSync(path.join(HERE, 'assets/avatars/player-avatar-artwork.json'), 'utf8'));
const BOUNDS = { 0: [18, 154], 1: [16, 151], 3: [3, 173], 11: [61, 157] }; // art-space top and bottom of each shape
async function body(i) {
  const s = ART.shapes[i];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 190" width="800" height="950"><defs><radialGradient id="g" cx=".3" cy=".2" r=".9"><stop stop-color="${s.light}"/><stop offset=".53" stop-color="${s.color}"/><stop offset="1" stop-color="${s.deep}"/></radialGradient></defs><ellipse cx="80" cy="177" rx="48" ry="9" fill="${s.color}" opacity=".16"/><path d="${s.path}" fill="url(#g)"/></svg>`;
  return { img: await loadImage(Buffer.from(svg)), faceY: s.faceY, color: s.color, top: BOUNDS[i][0], bot: BOUNDS[i][1], path: s.path };
}
const CH = { mom: await body(0), jake: await body(1), grandma: await body(3), dad: await body(11) }; CH.mailman = CH.jake;
const P2 = (d) => new Path2D(d);
const SQUARE = P2(ART.shapes[1].path);
const FACE = {
  mouthOpen: P2('M63 94H97Q101 94 99 101Q94 116 80 116Q66 116 61 101Q59 94 63 94Z'),
  mouthHalf: P2('M67 96H93Q96 96 94 101Q90 109 80 109Q70 109 66 101Q64 96 67 96Z'),
  smile: P2('M68 99Q80 112 92 99'), flat: P2('M70 104L90 104'), frown: P2('M68 110Q80 98 92 110'), smirk: P2('M70 105Q84 110 94 98'),
  grit: P2('M66 98H94V108H66Z'),
  wink: P2('M107 69L95 76L107 81'), closed: P2('M49 83Q60 61 71 83M89 83Q100 61 111 83'),
  browsAngry: P2('M47 58L71 66M113 58L89 66'), browsUp: P2('M48 58Q60 50 72 56M88 56Q100 50 112 58'), browsSad: P2('M48 64L70 58M112 64L90 58'),
};
// face = { eyes: normal|wink|wide|narrow|closed|down|side, mouth: smile|open|o|flat|frown|smirk|grit, brows: none|angry|up|sad }
function face(ctx, f, talk) {
  ctx.fillStyle = NAVY; ctx.strokeStyle = NAVY; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const e = f.eyes || 'normal';
  const ell = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  if (e === 'normal') { ell(60, 76, 6.5, 10.5); ell(100, 76, 6.5, 10.5); }
  else if (e === 'down') { ell(60, 80, 6.5, 8); ell(100, 80, 6.5, 8); }
  else if (e === 'wide') { ell(60, 75, 8.5, 13.5); ell(100, 75, 8.5, 13.5); ctx.fillStyle = '#FFFFFF'; ell(62.5, 70, 2.6, 3.6); ell(102.5, 70, 2.6, 3.6); ctx.fillStyle = NAVY; }
  else if (e === 'narrow') { ell(60, 78, 7, 4.6); ell(100, 78, 7, 4.6); }
  else if (e === 'side') { ell(53, 78, 6.5, 8.5); ell(93, 78, 6.5, 8.5); }
  else if (e === 'wink') { ell(60, 76, 6.5, 10.5); ctx.lineWidth = 6; ctx.stroke(FACE.wink); }
  else if (e === 'closed') { ctx.lineWidth = 6.5; ctx.stroke(FACE.closed); }
  if (f.brows && f.brows !== 'none') { ctx.lineWidth = 5.5; ctx.stroke(f.brows === 'angry' ? FACE.browsAngry : f.brows === 'up' ? FACE.browsUp : FACE.browsSad); }
  const m = talk === 2 ? 'open' : talk === 1 ? 'half' : (f.mouth || 'smile');
  if (m === 'open') ctx.fill(FACE.mouthOpen); else if (m === 'half') ctx.fill(FACE.mouthHalf);
  else if (m === 'o') ell(80, 104, 7.5, 9.5);
  else if (m === 'grit') { ctx.fillStyle = '#FFFFFF'; ctx.fill(FACE.grit); ctx.lineWidth = 4.5; ctx.stroke(FACE.grit); ctx.beginPath(); ctx.moveTo(73, 98); ctx.lineTo(73, 108); ctx.moveTo(80, 98); ctx.lineTo(80, 108); ctx.moveTo(87, 98); ctx.lineTo(87, 108); ctx.lineWidth = 3; ctx.stroke(); }
  else { ctx.lineWidth = 7; ctx.stroke(FACE[m] || FACE.smile); }
}
// a character standing on (x, base); h = drawn height; squash/stretch about the base, hop, tilt, look
function drawChar(ctx, key, x, base, h, st = {}) {
  const c = CH[key]; const w = h * 800 / 950; const sx = st.sx || 1, sy = st.sy || 1;
  ctx.save(); ctx.translate(x, base - (st.hop || 0)); ctx.rotate(st.tilt || 0); ctx.scale(sx, sy); ctx.translate(-w / 2, -h * (177 / 190));
  ctx.drawImage(c.img, 0, 0, w, h);
  if (st.shine) { // a glint on a bald head
    const k = st.shine; ctx.save(); ctx.translate(w * 0.74, h * ((c.top + 30) / 190)); ctx.scale(k, k); ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 30; const a = i * Math.PI / 4 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.restore();
  }
  if (st.cap) { ctx.save(); ctx.scale(w / 160, h / 190); ctx.fillStyle = '#2B4C9B'; ctx.beginPath(); ctx.moveTo(30, 24); ctx.quadraticCurveTo(34, -10, 80, -12); ctx.quadraticCurveTo(126, -10, 130, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1E3A7A'; rr(ctx, 26, 18, 120, 12, 6); ctx.fill(); ctx.fillStyle = '#FFFFFF'; rr(ctx, 70, 0, 22, 14, 3); ctx.fill(); ctx.restore(); }
  ctx.translate(0, (c.faceY + (st.lookY || 0)) * h / 190); ctx.translate((st.lookX || 0) * h / 190, 0); ctx.scale(w / 160, h / 190);
  face(ctx, st.face || {}, st.talk || 0);
  if (st.sweat) { ctx.fillStyle = '#7CC8FF'; ctx.beginPath(); ctx.moveTo(140, 28); ctx.quadraticCurveTo(150, 46, 140, 52); ctx.quadraticCurveTo(130, 46, 140, 28); ctx.fill(); if (st.sweat > 1) { ctx.beginPath(); ctx.moveTo(22, 40); ctx.quadraticCurveTo(30, 56, 22, 61); ctx.quadraticCurveTo(14, 56, 22, 40); ctx.fill(); } }
  ctx.restore();
}
const headTop = (key, base, h) => base - h * (177 - CH[key].top) / 190;

// ---------- the dining room (world space)
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const RAIN = Array.from({ length: 60 }, (_, i) => ({ x: (i * 97.3) % 290, s: 0.6 + ((i * 37) % 10) / 12, o: (i * 53) % 600 }));
const CARDS = [['grandma', 'GRANDMA'], ['mom', 'MOM', 'Linda'], ['dad', 'DAD'], ['jake', 'SON', 'Jake']];
const TABLE_Y = 1235; // back edge of the table top; everyone sits just behind it
const SEAT = { grandma: [175, 250], mom: [400, 272], dad: [632, 345], jake: [852, 250] }; // x, height
const baseOf = (k) => TABLE_Y + 12 + SEAT[k][1] * (177 - CH[k].bot) / 190;
function room(ctx, t, o = {}) {
  const flash = o.flash || 0;
  const X0 = -1400, XW = 4200;
  ctx.fillStyle = '#C9B08C'; ctx.fillRect(X0, -1400, XW, 3000); // wallpaper
  ctx.fillStyle = 'rgba(90,60,40,0.07)'; for (let x = X0; x < X0 + XW; x += 64) ctx.fillRect(x, -1400, 26, 3000);
  ctx.fillStyle = '#6E4A32'; ctx.fillRect(X0, 1010, XW, 26); // chair rail
  ctx.fillStyle = '#8A5E40'; ctx.fillRect(X0, 1036, XW, 700); // wainscot
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = X0 + 30; x < X0 + XW; x += 180) { rr(ctx, x, 1070, 140, 160, 8); ctx.fill(); }
  ctx.fillStyle = '#5E3F2A'; ctx.fillRect(X0, 1340, XW, 1600); ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 1380; y < 2900; y += 64) ctx.fillRect(X0, y, XW, 5); // floor
  ctx.fillStyle = 'rgba(20,14,40,0.18)'; ctx.fillRect(X0, -1400, XW, 4400); // night
  // window (left) with rain and lightning
  const wx = 20, wy = 300, ww = 290, wh = 520;
  ctx.fillStyle = '#5E3F2A'; rr(ctx, wx - 18, wy - 18, ww + 36, wh + 36, 10); ctx.fill();
  ctx.save(); rr(ctx, wx, wy, ww, wh, 4); ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, '#14204A'); sky.addColorStop(1, '#2B3970'); ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
  if (flash > 0) { ctx.fillStyle = `rgba(235,240,255,${0.92 * clamp(flash)})`; ctx.fillRect(wx, wy, ww, wh); }
  ctx.strokeStyle = 'rgba(200,215,255,0.45)'; ctx.lineWidth = 2.2; for (const d of RAIN) { const y = wy + ((d.o + t * 900 * d.s) % (wh + 80)) - 40; ctx.beginPath(); ctx.moveTo(wx + d.x, y); ctx.lineTo(wx + d.x - 6, y + 34); ctx.stroke(); }
  ctx.restore(); ctx.fillStyle = '#5E3F2A'; ctx.fillRect(wx + ww / 2 - 7, wy, 14, wh); ctx.fillRect(wx, wy + wh / 2 - 7, ww, 14);
  // family portrait (circle, dome, square… and a question mark of a frame)
  ctx.fillStyle = '#4A3222'; ctx.fillRect(842, 352, 196, 156); ctx.fillStyle = '#F4EBDA'; ctx.fillRect(854, 364, 172, 132);
  [[892, '#FE6DA4', 'c'], [940, '#AF69F3', 'd'], [988, '#FEC84C', 's']].forEach(([x, c, s]) => { ctx.fillStyle = c; ctx.beginPath(); if (s === 'c') ctx.arc(x, 450, 20, 0, 7); else if (s === 'd') { ctx.arc(x, 462, 24, Math.PI, 0); ctx.closePath(); } else rr(ctx, x - 18, 430, 36, 36, 7); ctx.fill(); });
  // front door (right, past Jake) with a frosted window
  ctx.fillStyle = '#4A3222'; ctx.fillRect(1150, 480, 300, 860);
  const op = o.open || 0;
  if (op > 0) { // the doorway: night porch, warm porch light, the mailman and his box
    const dg = ctx.createLinearGradient(0, 498, 0, 1340); dg.addColorStop(0, '#0E1638'); dg.addColorStop(1, '#27305A'); ctx.fillStyle = dg; ctx.fillRect(1168, 498, 264, 842);
    const pl = ctx.createRadialGradient(1300, 560, 10, 1300, 700, 420); pl.addColorStop(0, 'rgba(255,222,150,0.55)'); pl.addColorStop(1, 'rgba(255,222,150,0)'); ctx.fillStyle = pl; ctx.fillRect(1168, 498, 264, 842);
    ctx.fillStyle = '#3A3F55'; ctx.fillRect(1168, 1290, 264, 50);
    ctx.save(); ctx.beginPath(); ctx.rect(1168, 498, 264, 842); ctx.clip();
    if (o.mailman) o.mailman();
    ctx.fillStyle = '#C99A5B'; ctx.fillRect(1338, 1262, 84, 62); ctx.fillStyle = '#E2C9A0'; ctx.fillRect(1373, 1262, 14, 62); ctx.restore();
    // the door swung inward (hinge on the right), seen edge-on
    const dw = 264 * (1 - op * 0.86); ctx.fillStyle = '#6A4228'; ctx.fillRect(1432 - dw, 498, dw, 842); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(1432 - dw, 498, 8, 842);
  } else { ctx.fillStyle = '#7A4E2E'; ctx.fillRect(1168, 498, 264, 842); }
  if (op === 0) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; rr(ctx, 1196, 960, 208, 300, 10); ctx.fill();
  const gx = 1200, gy = 540, gw = 200, gh = 360;
  const gl = ctx.createLinearGradient(0, gy, 0, gy + gh); gl.addColorStop(0, '#C9D9E3'); gl.addColorStop(1, '#A9BCCB'); ctx.fillStyle = '#4A3222'; ctx.fillRect(gx - 10, gy - 10, gw + 20, gh + 20); ctx.fillStyle = gl; ctx.fillRect(gx, gy, gw, gh);
  if (o.porch) { const p = o.porch; ctx.fillStyle = `rgba(255,226,150,${0.35 * p})`; ctx.fillRect(gx, gy, gw, gh); }
  if (o.silhouette) { // the mailman: Jake's exact shape, with a postal cap, blurred through frosted glass
    const a = o.silhouette; ctx.save(); ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip(); ctx.filter = 'blur(5px)'; ctx.globalAlpha = 0.78 * a; ctx.fillStyle = '#2C3440';
    ctx.save(); ctx.translate(gx + gw / 2 - 86, gy + 120); ctx.scale(172 / 130, 172 / 130); ctx.translate(-15, -16); ctx.fill(SQUARE); ctx.restore();
    rr(ctx, gx + gw / 2 - 58, gy + 70, 116, 50, 18); ctx.fill(); ctx.fillRect(gx + gw / 2 - 64, gy + 112, 150, 14); // cap and brim
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(gx + 20, gy); ctx.lineTo(gx + 70, gy); ctx.lineTo(gx, gy + 110); ctx.lineTo(gx, gy + 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#E8C46A'; ctx.beginPath(); ctx.arc(1196, 960, 13, 0, 7); ctx.fill(); // knob
  }
  // pendant lamp over the table, warm cone
  ctx.strokeStyle = '#2A1D14'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(516, -1400); ctx.lineTo(516, 560); ctx.stroke();
  ctx.fillStyle = '#2F4A3E'; ctx.beginPath(); ctx.moveTo(446, 640); ctx.lineTo(586, 640); ctx.lineTo(556, 556); ctx.lineTo(476, 556); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFE7A6'; ctx.beginPath(); ctx.ellipse(516, 640, 70, 12, 0, 0, 7); ctx.fill();
  const cone = ctx.createRadialGradient(516, 700, 20, 516, 1000, 620); cone.addColorStop(0, 'rgba(255,214,140,0.38)'); cone.addColorStop(1, 'rgba(255,214,140,0)'); ctx.fillStyle = cone; ctx.fillRect(-1400, -1400, 4200, 4400);
}
function table(ctx, t, o = {}) {
  const ty = TABLE_Y;
  const TD = 170; // table top depth
  ctx.fillStyle = '#F2EBDD'; ctx.beginPath(); ctx.moveTo(-60, ty); ctx.lineTo(1140, ty); ctx.lineTo(1200, ty + TD); ctx.lineTo(-120, ty + TD); ctx.closePath(); ctx.fill(); // cloth top
  ctx.fillStyle = '#E3D9C6'; ctx.fillRect(-120, ty + TD, 1320, 1600); // cloth drape
  ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = -80; x < 1180; x += 110) ctx.fillRect(x, ty + TD + 20, 10, 1600);
  ctx.fillStyle = '#9E2F2A'; ctx.beginPath(); ctx.moveTo(380, ty); ctx.lineTo(680, ty); ctx.lineTo(712, ty + TD); ctx.lineTo(348, ty + TD); ctx.closePath(); ctx.fill(); ctx.fillRect(348, ty + TD, 364, 1600); // runner
  // plates
  for (const k of ['grandma', 'mom', 'dad', 'jake']) { const x = SEAT[k][0]; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(x, ty + 40, 76, 18, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#EDE6DA'; ctx.beginPath(); ctx.ellipse(x, ty + 40, 46, 10, 0, 0, 7); ctx.fill(); }
  // candles
  for (const x of [288, 762]) { ctx.fillStyle = '#F7F1E3'; ctx.fillRect(x - 7, ty - 52, 14, 66); const fl = 1 + 0.12 * Math.sin(t * 17 + x); ctx.fillStyle = '#FFC23D'; ctx.beginPath(); ctx.ellipse(x, ty - 62, 6 * fl, 13 * fl, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#C9A24A'; ctx.fillRect(x - 13, ty + 8, 26, 8); }
  // the envelope, lying at the front of the table between Mom and Dad
  if (o.envelope !== false) {
    ctx.save(); ctx.translate(516, ty + 136); ctx.rotate(-0.04);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-112, -24, 230, 62); ctx.fillStyle = '#E2C27E'; ctx.fillRect(-116, -30, 232, 62);
    ctx.strokeStyle = 'rgba(120,80,30,0.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-116, -30); ctx.lineTo(0, 2); ctx.lineTo(116, -30); ctx.stroke();
    ctx.fillStyle = '#B3261E'; ctx.font = '700 29px CourB'; ctx.textAlign = 'center'; ctx.fillText('DNA RESULTS', 0, 25); ctx.restore();
  }
  // place cards: who is who
  for (const [k, role, name] of CARDS) {
    const x = SEAT[k][0]; ctx.font = '900 34px Fig900'; const w = Math.max(118, ctx.measureText(role).width + 36), h = name ? 74 : 50, y1 = ty + 100;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; rr(ctx, x - w / 2 + 4, y1 - h + 6, w, h, 8); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; rr(ctx, x - w / 2, y1 - h, w, h, 8); ctx.fill(); ctx.strokeStyle = '#C9B48E'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText(role, x, y1 - h + 38);
    if (name) { ctx.font = '700 24px Fig700'; ctx.fillStyle = '#6B6F86'; ctx.fillText(name, x, y1 - 10); }
  }
}

// ---------- the script. Each line: id, speaker, text, gap before. Times come from how long each line takes to say
const CPS = 0.064; // close to a real voice reading these lines
function sayTime(text) { let t = 0; for (const c of text) t += c === '…' ? 0.5 : c === ',' ? 0.18 : '.!?'.includes(c) ? 0.22 : CPS; return t; }
const SCENES = [
  { id: 'dna', lines: [['mom', 'The DNA test came back.', 0.55], ['mom', 'Someone at this table… isn’t really family.', 0.3]], tail: 0.25 },
  { id: 'look', lines: [], tail: 1.9 },
  { id: 'grandma', lines: [['grandma', 'Don’t look at me. I’m too old to be a mistake.', 0.2]], tail: 0.4 },
  { id: 'fair', lines: [['mom', 'We settle it the fair way.', 0.2], ['mom', 'Imposter.', 0.3]], tail: 0.55 },
  { id: 'files', lines: [], tail: 4.1 },
  { id: 'clues', lines: [['jake', 'Bald.', 0.3], ['grandma', 'Disappointing.', 0.3], ['mom', 'Never home.', 0.3], ['dad', '…Handsome?', 0.45]], tail: 0.05 },
  { id: 'count', lines: [['mom', 'One, two, three!', 0.0]], tail: 1.05 },
  { id: 'reveal', lines: [], tail: 2.3 },
  { id: 'who', lines: [['jake', 'Wait… then who’s my real dad?', 0.25]], tail: 0.2 },
  { id: 'door', lines: [['mailman', 'Package for Linda!', 0.85]], tail: 0.3 },
  { id: 'glance', lines: [], tail: 1.75 },
  { id: 'next', lines: [['mom', '…Next round.', 0.3]], tail: 0.5 },
  { id: 'end', lines: [], tail: 2.7 },
];
// real voices: dur from each file, envelope for the mouths
const VOICE = {};
if (voiceDir) {
  for (const f of fs.readdirSync(voiceDir)) {
    const m = f.match(/^(L\d\d)\.(mp3|wav|m4a)$/i); if (!m) continue;
    const p = path.join(voiceDir, f);
    const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]);
    const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', p, '-ac', '1', '-ar', '1000', '-f', 's16le', '-'], { maxBuffer: 1 << 26 }).stdout;
    const s = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 2)); const env = [];
    for (let i = 0; i < s.length; i += 33) { let m2 = 0; for (let j = i; j < Math.min(s.length, i + 33); j++) m2 = Math.max(m2, Math.abs(s[j])); env.push(m2 / 32768); }
    const peak = Math.max(...env, 1e-6); VOICE[m[1]] = { file: p, dur: parseFloat(pr.stdout.toString()), env: env.map((v) => v / peak) };
  }
}
let clock = 0, n = 0; const LINES = [];
for (const sc of SCENES) {
  sc.t0 = clock; let t = clock;
  for (const [who, text, gap] of sc.lines) {
    const id = 'L' + String(++n).padStart(2, '0'); t += gap; const v = VOICE[id]; const d = v ? v.dur : sayTime(text);
    LINES.push({ id, scene: sc.id, who, text, t0: t, t1: t + d }); t += d + (v ? 0.25 : 0.42);
  }
  sc.t1 = t + sc.tail; clock = sc.t1;
}
const DUR = clock;
const SC = Object.fromEntries(SCENES.map((s) => [s.id, s]));
const lineAt = (sc, t) => LINES.filter((l) => l.scene === sc && t >= l.t0 - 0.05).pop();
const L = (id) => LINES.find((l) => l.id === id);
// babble blips (shared with dna_audio.py so the mouths move with the sound)
const PITCH = { mom: 300, jake: 430, grandma: 215, dad: 250, mailman: 160 };
const BLIPS = [];
for (const l of LINES) {
  if (VOICE[l.id]) continue; let t = l.t0, k = 0;
  for (const c of l.text) {
    const d = c === '…' ? 0.5 : c === ',' ? 0.18 : '.!?'.includes(c) ? 0.22 : CPS;
    if (/[a-z0-9$]/i.test(c) && k % 3 === 0) BLIPS.push({ who: l.who, t, d: 0.095, p: PITCH[l.who] * (0.9 + ((k * 7919) % 23) / 100) });
    if (/[a-z0-9$]/i.test(c)) k++; t += d;
  }
}
function talking(who, t) {
  const l = LINES.find((x) => x.who === who && t >= x.t0 && t < x.t1); if (!l) return 0;
  const v = VOICE[l.id];
  if (v) { const e = v.env[Math.floor((t - l.t0) * 30)] || 0; return e > 0.45 ? 2 : e > 0.15 ? 1 : 0; }
  const b = BLIPS.find((b) => b.who === who && t >= b.t && t < b.t + b.d); return b ? ((t - b.t) / b.d < 0.6 ? 2 : 1) : 0;
}

// ---------- speech bubble (screen space) with typewriter text
function wrap(ctx, text, maxW) { const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); return lines; }
function bubble(ctx, l, t, ax, ay, opts = {}) {
  if (!l) return; const p = clamp((t - l.t0 + 0.12) / 0.18); if (p <= 0) return;
  const shown = Math.ceil(l.text.length * clamp((t - l.t0) / Math.max(0.2, (l.t1 - l.t0) * 0.9)));
  const size = opts.size || 60; ctx.font = `900 ${size}px Fig900`; const maxW = opts.maxW || 700;
  const lines = wrap(ctx, l.text, maxW); const lh = size * 1.18; const tw = Math.max(...lines.map((s) => ctx.measureText(s).width));
  const w = tw + 76, h = lines.length * lh + 56; let bx = clamp(ax - w / 2, opts.left || 50, (opts.right || 860) - w), by = opts.below ? ay + 46 : ay - h - 46;
  if (opts.minY && by < opts.minY) by = opts.minY;
  const s = 0.85 + 0.15 * back(p); ctx.save(); ctx.globalAlpha = clamp(p * 1.5); ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; rr(ctx, bx + 6, by + 10, w, h, 34); ctx.fill();
  ctx.fillStyle = opts.fill || '#FFFFFF'; rr(ctx, bx, by, w, h, 34); ctx.fill();
  const tx = clamp(ax, bx + 50, bx + w - 50); ctx.beginPath();
  if (opts.below) { ctx.moveTo(tx - 22, by + 2); ctx.lineTo(tx + 22, by + 2); ctx.lineTo(ax, ay + 6); }
  else { ctx.moveTo(tx - 22, by + h - 2); ctx.lineTo(tx + 22, by + h - 2); ctx.lineTo(ax, ay - 6); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = opts.ink || NAVY; let left = shown;
  lines.forEach((s, i) => { const vis = s.slice(0, Math.max(0, left)); left -= s.length + 1; const full = ctx.measureText(s).width; ctx.textAlign = 'left'; ctx.fillText(vis, bx + w / 2 - full / 2, by + 28 + size * 0.95 + i * lh); });
  ctx.restore();
}

// ---------- camera: world → screen
function cam(ctx, c, fn) { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y); fn(); ctx.restore(); }
const C = (x, z, ty = 1330) => ({ x, y: TABLE_Y - (ty - H / 2) / z, z });
const toScreen = (c, x, y) => [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2];

// ---------- Imposter's screens, drawn in the game's own look (402×820 CSS px at 2×)
const AV = {}; for (const [k, f] of Object.entries({ mom: '00-pink-circle', jake: '01-yellow-square', grandma: '03-blue-diamond', dad: '11-purple-dome' })) AV[k] = await loadImage(path.join(HERE, `assets/avatars/${f}.png`));
const SEATS = [['mom', 'Mom'], ['jake', 'Jake'], ['grandma', 'Grandma'], ['dad', 'Dad']];
function spaced(c, s, x, y, sp) { const chars = [...s]; let w = 0; for (const ch of chars) w += c.measureText(ch).width + sp; w -= sp; let cx = x - w / 2; c.textAlign = 'left'; for (const ch of chars) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + sp; } }
function screen(kind) {
  const cv = createCanvas(804, 1640), c = cv.getContext('2d'); c.scale(2, 2);
  c.fillStyle = IMP.dark; c.fillRect(0, 0, 402, 820);
  // header
  c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1.5; c.beginPath(); c.arc(32, 28, 18, 0, 7); c.stroke(); rr(c, 352, 10, 38, 36, 12); c.stroke();
  c.strokeStyle = '#FFFFFF'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(36, 21); c.lineTo(29, 28); c.lineTo(36, 35); c.stroke();
  c.fillStyle = '#FFFFFF'; [361, 371, 381].forEach((x) => { c.beginPath(); c.arc(x, 28, 2, 0, 7); c.fill(); });
  c.font = '800 21px Fig800'; c.textAlign = 'center'; c.fillText('GameNightRoom', 201, 35);
  // red room with height marks
  const top = 58, roomB = kind === 'reveal' ? 640 : 560;
  c.fillStyle = IMP.red; c.fillRect(0, top, 402, roomB - top);
  c.fillStyle = 'rgba(0,0,0,0.10)'; c.font = '400 11px Anton'; for (let y = top + 70, f = 7; y < roomB - 20; y += 66, f--) { c.fillRect(0, y, 402, 1.5); c.textAlign = 'left'; c.fillText(f + "'", 10, y - 4); c.textAlign = 'right'; c.fillText(f + "'", 392, y - 4); }
  c.fillStyle = '#FFFFFF'; c.font = '700 13px Fig700'; c.textAlign = 'left'; c.fillText(kind === 'reveal' || kind === 'order' ? 'Round 1 · Family' : 'Round 1', 18, top + 26);
  if (kind === 'word' || kind === 'imposter') { c.textAlign = 'right'; c.fillText(kind === 'word' ? '1 of 4 looked' : '3 of 4 looked', 384, top + 26); }
  const strip = (now) => { // the four seats
    const y0 = 400; SEATS.forEach(([k, name], i) => {
      const x = 62 + i * 93;
      if (kind === 'word' || kind === 'imposter') {
        if (i === now) { c.fillStyle = '#FFFFFF'; rr(c, x - 21, y0 - 8, 42, 18, 9); c.fill(); c.fillStyle = IMP.red; c.font = '800 10px Fig800'; c.textAlign = 'center'; c.fillText('NOW', x, y0 + 5); }
        else if (i < now) { c.fillStyle = IMP.dark; c.beginPath(); c.arc(x, y0 + 1, 10, 0, 7); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 4.5, y0 + 1); c.lineTo(x - 1, y0 + 4.5); c.lineTo(x + 5, y0 - 3); c.stroke(); }
      }
      c.drawImage(AV[k], x - 26, y0 + 18, 52, 62);
    });
    c.fillStyle = IMP.band; c.fillRect(0, y0 + 86, 402, 36); c.fillStyle = '#FFFFFF'; c.font = '700 13px Fig700'; c.textAlign = 'center';
    SEATS.forEach(([, name], i) => c.fillText(name, 62 + i * 93, y0 + 109));
  };
  const file = (label, small, big, bigColor, line2, line3) => {
    c.fillStyle = '#FFFFFF'; c.font = '800 12px Fig800'; spaced(c, label, 201, 132, 1.6);
    c.save(); c.translate(201, 252); c.rotate(-0.012);
    c.fillStyle = 'rgba(0,0,0,0.25)'; rr(c, -146, -96, 300, 210, 8); c.fill();
    c.fillStyle = IMP.kraftD; rr(c, -150, -114, 112, 26, 6); c.fill(); c.fillStyle = IMP.kraft; rr(c, -150, -100, 300, 206, 6); c.fill();
    c.fillStyle = 'rgba(70,50,20,0.75)'; c.font = '700 9px CourB'; c.textAlign = 'left'; c.fillText('CASE FILE', -138, -97);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-136, -84, 276, 178); c.fillStyle = IMP.paper; c.fillRect(-138, -88, 276, 176);
    c.strokeStyle = '#9A9AA0'; c.lineWidth = 2.2; rr(c, 104, -104, 12, 34, 6); c.stroke();
    c.fillStyle = IMP.mono; c.font = '700 10px CourB'; spaced(c, small, 0, -54, 1.8);
    c.fillStyle = bigColor; c.font = '400 58px Anton'; c.textAlign = 'center'; c.fillText(big, 0, 8);
    c.fillStyle = IMP.mono; c.font = '400 12px Cour'; c.fillText(line2[0], -c.measureText(line2[1]).width / 2, 30); c.font = '700 12px CourB'; c.textAlign = 'left'; const w0 = (() => { c.font = '400 12px Cour'; return c.measureText(line2[0]).width; })(); c.font = '700 12px CourB'; c.fillText(line2[1], -c.measureText(line2[0] + line2[1]).width / 2 + w0, 30);
    c.strokeStyle = 'rgba(99,80,68,0.4)'; c.setLineDash([3, 3]); c.lineWidth = 1; c.beginPath(); c.moveTo(-118, 44); c.lineTo(118, 44); c.stroke(); c.setLineDash([]);
    c.font = '400 11px Cour'; c.textAlign = 'center'; c.fillStyle = IMP.mono; c.fillText(line3, 0, 66); c.restore();
  };
  const bottom = (title, sub, btn, btnColor, right) => {
    const y = roomB + (kind === 'reveal' ? 0 : 128); c.fillStyle = '#FFFFFF'; c.font = '800 16px Fig800'; c.textAlign = 'left'; c.fillText(title, 20, y + 34);
    c.fillStyle = 'rgba(255,255,255,0.72)'; c.font = '700 12.5px Fig700'; c.fillText(sub, 20, y + 54);
    if (right) { c.fillStyle = '#F2C14E'; c.font = '800 13px Fig800'; c.textAlign = 'right'; c.fillText(right, 382, y + 42); }
    c.fillStyle = btnColor; rr(c, 20, y + 76, 362, 52, 14); c.fill(); c.fillStyle = '#FFFFFF'; c.font = '800 16px Fig800'; c.textAlign = 'center'; c.fillText(btn, 201, y + 108);
  };
  if (kind === 'word') { file("JAKE'S FILE", 'YOUR SECRET WORD', 'DAD', IMP.ink, ['Category: ', 'Family'], 'Give clues. Don’t give it away.'); strip(1); bottom('Got it? Let go to close it', 'Then pass the phone to Grandma.', 'Release to close', IMP.btn); }
  if (kind === 'imposter') { file("DAD'S FILE", 'YOU ARE THE', 'IMPOSTER', IMP.red, ['Your hint: ', 'Family'], 'Blend in. Don’t get caught.'); strip(3); bottom('Got it? Let go to close it', 'Then put the phone in the middle.', 'Release to close', IMP.btn); }
  if (kind === 'order') {
    c.fillStyle = '#FFFFFF'; c.font = '400 46px Anton'; c.textAlign = 'center'; c.fillText('JAKE GOES FIRST', 201, 196);
    [['jake', 'Jake'], ['grandma', 'Grandma'], ['mom', 'Mom'], ['dad', 'Dad']].forEach(([k, name], i) => {
      const x = 58 + i * 95, sz = i === 0 ? 1.2 : 1;
      c.fillStyle = '#FFFFFF'; rr(c, x - 14, 300 - (i === 0 ? 14 : 0), 28, 30, 4); c.fill(); c.fillStyle = IMP.ink; c.font = '400 19px Anton'; c.fillText(String(i + 1), x, 323 - (i === 0 ? 14 : 0));
      c.drawImage(AV[k], x - 33 * sz, 340 - 10 * (sz - 1) * 4, 66 * sz, 78 * sz);
    });
    c.fillStyle = IMP.band; c.fillRect(0, 486, 402, 36); c.fillStyle = '#FFFFFF'; c.font = '700 13px Fig700';
    ['Jake', 'Grandma', 'Mom', 'Dad'].forEach((nm, i) => c.fillText(nm, 58 + i * 95, 509));
    bottom('One word each, left to right', 'Then everyone points on three', 'Hold to reveal the imposter', IMP.red);
  }
  if (kind === 'reveal') {
    c.save(); c.translate(201, 268); c.rotate(-0.035);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-112, -132, 232, 270); c.fillStyle = IMP.paper; c.fillRect(-118, -140, 236, 272);
    c.fillStyle = IMP.band; c.fillRect(-104, -126, 208, 214);
    c.fillStyle = 'rgba(255,255,255,0.10)'; for (let y = -100; y < 80; y += 36) c.fillRect(-104, y, 208, 1.2);
    c.drawImage(AV.dad, -70, -86, 140, 166);
    c.fillStyle = '#0E0E10'; c.fillRect(-60, 46, 120, 40); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1; c.strokeRect(-56, 49, 112, 34);
    c.fillStyle = '#FFFFFF'; c.font = '700 17px CourB'; spaced(c, 'DAD', 0, 69, 4); c.font = '700 7.5px CourB'; spaced(c, 'ROUND 1', 0, 80, 1.5);
    c.fillStyle = 'rgba(233,217,168,0.85)'; c.save(); c.translate(-108, -134); c.rotate(-0.7); c.fillRect(-30, -10, 60, 20); c.restore(); c.save(); c.translate(108, -134); c.rotate(0.7); c.fillRect(-30, -10, 60, 20); c.restore();
    c.save(); c.translate(-4, -84); c.rotate(-0.13); c.strokeStyle = IMP.red; c.lineWidth = 5; rr(c, -112, -30, 224, 58, 8); c.stroke(); c.fillStyle = IMP.red; c.font = '400 44px Anton'; c.textAlign = 'center'; c.fillText('IMPOSTER', 0, 16); c.restore();
    c.restore();
    c.fillStyle = '#FFFFFF'; c.font = '800 12px Fig800'; spaced(c, 'THE WORD WAS', 201, 464, 1.8);
    c.font = '400 70px Anton'; c.textAlign = 'center'; c.fillText('DAD', 201, 548);
    bottom('Ready for round 2?', 'New word, new imposter', '→  Next round', IMP.red, 'Change category');
  }
  return loadImage(cv.toBuffer('image/png'));
}
const SCR = { word: await screen('word'), imposter: await screen('imposter'), order: await screen('order'), reveal: await screen('reveal') };
const SW = 430, SHh = SW * 874 / 402, U = SW / 402, SB = 54 * U, BZ = 0.046 * SW, ED = 0.012 * SW, SR = 0.137 * SW;
function phone(ctx, img, cx, cy, s, a, prev, mix) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  const ow = SW + 2 * (BZ + ED), oh = SHh + 2 * (BZ + ED), orad = SR + BZ + ED;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -ow / 2 + 12, -oh / 2 + 24, ow, oh, orad); ctx.fill();
  const g = ctx.createLinearGradient(-ow / 2, 0, ow / 2, 0); g.addColorStop(0, '#5A5A60'); g.addColorStop(0.5, '#3A3A3F'); g.addColorStop(1, '#5A5A60');
  ctx.fillStyle = g; rr(ctx, -ow / 2, -oh / 2, ow, oh, orad); ctx.fill(); ctx.fillStyle = '#050505'; rr(ctx, -ow / 2 + ED, -oh / 2 + ED, ow - 2 * ED, oh - 2 * ED, orad - ED); ctx.fill();
  const sx = -SW / 2, sy = -SHh / 2; ctx.save(); rr(ctx, sx, sy, SW, SHh, SR); ctx.clip();
  ctx.fillStyle = IMP.dark; ctx.fillRect(sx, sy, SW, SB + 2); ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${17 * U}px Fig700`; ctx.textAlign = 'center'; ctx.fillText('9:41', sx + 74 * U, sy + 37 * U);
  if (prev && mix < 1) ctx.drawImage(prev, sx, sy + SB, SW, SHh - SB);
  ctx.globalAlpha = a * (prev ? mix : 1); ctx.drawImage(img, sx, sy + SB, SW, SHh - SB); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, -0.18 * SW, SHh / 2 - 13 * U, 0.36 * SW, 5 * U, 2.5 * U); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#000'; rr(ctx, -0.135 * SW, sy + 11 * U, 0.27 * SW, 34 * U, 17 * U); ctx.fill(); ctx.restore();
}
function redRoom(ctx) {
  ctx.fillStyle = IMP.red; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.font = '400 40px Anton';
  for (let y = 300, f = 8; y < H; y += 190, f--) { ctx.fillRect(0, y, W, 4); ctx.textAlign = 'left'; ctx.fillText(f + "'", 30, y - 12); ctx.textAlign = 'right'; ctx.fillText(f + "'", W - 30, y - 12); }
  const v = ctx.createRadialGradient(W / 2, H * 0.45, 200, W / 2, H * 0.45, 1200); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,0,0,0.45)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// ---------- the family at the table, with per-shot moods
function family(ctx, t, m = {}) {
  for (const k of ['grandma', 'mom', 'dad', 'jake']) {
    const st = Object.assign({ face: { eyes: 'normal', mouth: 'flat' } }, m[k] || {}); st.talk = talking(k, t);
    drawChar(ctx, k, SEAT[k][0] + (st.dx || 0), baseOf(k), SEAT[k][1], st);
  }
}
const lightning = (t, at) => { const d = t - at; if (d < 0 || d > 0.6) return 0; return Math.max(0, 1 - d / 0.12) + (d > 0.18 && d < 0.32 ? 0.8 * (1 - (d - 0.18) / 0.14) : 0); };
const anchor = (c, k, dy = 14) => toScreen(c, SEAT[k][0], headTop(k, baseOf(k), SEAT[k][1]) - dy);
function flashOver(ctx, fl, a = 0.35) { if (fl > 0) { ctx.fillStyle = `rgba(235,240,255,${a * clamp(fl)})`; ctx.fillRect(0, 0, W, H); } }
function chip(ctx, text, x, y, s = 1, bg = NAVY, fg = '#FFFFFF', rot = 0, fontName = '900 34px Fig900') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.font = fontName; const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(ctx, -w / 2 + 4, -26 + 6, w, 52, 26); ctx.fill(); ctx.fillStyle = bg; rr(ctx, -w / 2, -26, w, 52, 26); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.restore();
}
function wordBanner(ctx, a = 1) { // the audience knows the word and the imposter; the family doesn't
  ctx.save(); ctx.globalAlpha = a; const x = W / 2, y = 330;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, x - 230 + 6, y - 78 + 8, 460, 156, 22); ctx.fill(); ctx.fillStyle = IMP.red; rr(ctx, x - 230, y - 78, 460, 156, 22); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '800 28px Fig800'; spaced(ctx, 'THE SECRET WORD', x, y - 28, 3); ctx.font = '400 96px Anton'; ctx.textAlign = 'center'; ctx.fillText('DAD', x, y + 64); ctx.restore();
}
function impTag(ctx, c, s = 1, a = 1) { // an "IMPOSTER" sticker on top of Dad's dome, only the audience can see it
  const [x, y] = toScreen(c, SEAT.dad[0] + 4, headTop('dad', baseOf('dad'), SEAT.dad[1]) + 46);
  ctx.save(); ctx.globalAlpha = a; chip(ctx, '🤫 IMPOSTER', x, y, s * c.z * 0.56, IMP.red, '#FFFFFF', -0.06, '400 40px Anton'); ctx.restore();
}
function caption(ctx, text, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.font = '900 54px Fig900'; ctx.textAlign = 'center'; const lines = wrap(ctx, text, 900);
  lines.forEach((ln, i) => { ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(40,0,0,0.55)'; ctx.lineJoin = 'round'; ctx.strokeText(ln, W / 2, 330 + i * 64); ctx.fillStyle = '#FFFFFF'; ctx.fillText(ln, W / 2, 330 + i * 64); });
  ctx.restore();
}
function emoji(ctx, ch, x, y, s, a = 1) { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); ctx.font = '110px Emoji'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 0); ctx.restore(); }

function sceneDraw(ctx, t) {
  const sc = SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1]; const lt = t - sc.t0; const l = lineAt(sc.id, t);
  const mailman = (st = {}) => () => drawChar(ctx, 'mailman', 1290, 1322, 290, Object.assign({ cap: 1, face: { eyes: 'wink', mouth: 'smirk' }, talk: talking('mailman', t) }, st));
  if (sc.id === 'dna') {
    const fl = lightning(lt, 0.12); const k = easeInOut(lt / (sc.t1 - sc.t0)); const c = C(lerp(530, 450, k), lerp(1.22, 1.5, k), lerp(1300, 1340, k));
    const second = t >= L('L02').t0 - 0.1;
    cam(ctx, c, () => { room(ctx, t, { flash: fl }); family(ctx, t, {
      mom: { face: { eyes: 'narrow', brows: second ? 'angry' : 'up', mouth: 'flat' } },
      dad: { face: { eyes: second ? 'side' : 'normal', mouth: 'flat' }, lookX: second ? -6 : -3 },
      grandma: { face: { eyes: 'normal', mouth: 'flat' }, lookX: 5 }, jake: { face: { eyes: 'normal', mouth: second ? 'o' : 'flat' }, lookX: -6 } }); table(ctx, t); });
    flashOver(ctx, fl); const [x, y] = anchor(c, 'mom'); bubble(ctx, l, t, x, y, { maxW: 660, minY: 300 });
  } else if (sc.id === 'look') {
    // everyone side-eyes everyone; three snap zooms on the stings
    const step = lt < 0.55 ? 0 : lt < 1.1 ? 1 : 2; const shots = [C(515, 1.0, 1300), C(742, 1.6), C(290, 1.6)];
    const c = shots[step]; const sh = Math.sin(lt * 70) * 5 * Math.max(0, 1 - ((lt % 0.55) / 0.2));
    const dart = (ph) => Math.sin(lt * 9 + ph) > 0 ? 8 : -8;
    cam(ctx, { x: c.x + sh, y: c.y, z: c.z }, () => { room(ctx, t, {}); family(ctx, t, {
      grandma: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: dart(0) }, mom: { face: { eyes: 'narrow', brows: 'angry', mouth: 'flat' }, lookX: dart(1.3) },
      dad: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: dart(2.6), sweat: step > 0 ? 1 : 0 }, jake: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: dart(4) } }); table(ctx, t); });
  } else if (sc.id === 'grandma') {
    const c = C(290, 1.8);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, { grandma: { face: { eyes: 'closed', mouth: 'smirk' }, tilt: -0.04 }, mom: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: -8 } }); table(ctx, t); });
    const [x, y] = anchor(c, 'grandma'); bubble(ctx, l, t, x, y, { maxW: 640, minY: 300, left: 60 });
  } else if (sc.id === 'fair') {
    const imp = L('L05'); const red = clamp((t - imp.t0 + 0.05) / 0.12); const fl = lightning(t, imp.t0 - 0.02);
    const k = easeInOut(lt / 1.2); const c = C(lerp(470, 430, k), lerp(1.5, 1.85, k) + 0.25 * easeOut((t - imp.t0) / 0.25) * (t > imp.t0 ? 1 : 0), 1360);
    cam(ctx, c, () => { room(ctx, t, { flash: fl }); family(ctx, t, { mom: { face: { eyes: 'narrow', brows: 'angry', mouth: 'smirk' } }, dad: { face: { eyes: 'side', mouth: 'flat' }, lookX: -8, sweat: red > 0 ? 1 : 0 } }); table(ctx, t); });
    if (red > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(216,56,44,${0.75 * red})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    flashOver(ctx, fl, 0.3); const [x, y] = anchor(c, 'mom'); const imL = l && l.id === 'L05'; bubble(ctx, l, t, x, y, { maxW: 660, minY: 300, ink: imL ? IMP.red : NAVY, size: imL ? 96 : 60 });
  } else if (sc.id === 'files') {
    redRoom(ctx);
    const seq = [['word', 0, 'jake'], ['imposter', 1.45, 'dad'], ['order', 2.85, null]]; let i = 0; for (let j = 0; j < seq.length; j++) if (lt >= seq[j][1]) i = j;
    const mix = clamp((lt - seq[i][1]) / 0.22); const pin = easeOut(lt / 0.35);
    phone(ctx, SCR[seq[i][0]], 590, 1250, 1.62 + 0.06 * back(pin), clamp(pin * 1.4), i > 0 ? SCR[seq[i - 1][0]] : null, i > 0 ? mix : 1);
    const caps = ['Everyone gets the secret word…', '…except the imposter: Dad.', 'One word each. Then point at the imposter.'];
    caption(ctx, caps[i], i === 0 ? clamp(lt / 0.25) : clamp((lt - seq[i][1]) / 0.2));
    const who = seq[i][2];
    if (who) { const up = easeOut((lt - seq[i][1]) / 0.3); drawChar(ctx, who, 165, 1930 - 170 * up, who === 'dad' ? 420 : 330, { face: who === 'dad' ? { eyes: 'wide', brows: 'sad', mouth: 'grit' } : { eyes: 'narrow', mouth: 'smirk' }, lookX: 8, lookY: -6, sweat: who === 'dad' ? 2 : 0, tilt: 0.08 }); }
  } else if (sc.id === 'clues') {
    const cl = LINES.filter((x) => x.scene === 'clues'); let i = 0; cl.forEach((x, j) => { if (t >= x.t0 - 0.28) i = j; });
    const shots = [C(742, 1.6), C(410, 1.12, 1300), C(520, 1.5), C(632, 2.05, 1380)];
    const c = shots[i]; const cur = cl[i];
    const glint = i === 0 ? clamp((t - cl[0].t1 + 0.05) / 0.15) * (1 - clamp((t - cl[0].t1 - 0.5) / 0.25)) : 0;
    const dadFace = [{ eyes: 'wide', brows: 'up', mouth: 'flat' }, { eyes: 'down', brows: 'sad', mouth: 'frown' }, { eyes: 'narrow', brows: 'sad', mouth: 'flat' }, { eyes: 'normal', brows: 'up', mouth: 'smile' }][i];
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      jake: { face: { eyes: 'narrow', mouth: 'smirk' }, lookX: -8 }, grandma: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: 9 },
      mom: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: 8 }, dad: { face: dadFace, lookX: i === 3 ? Math.sin(t * 14) * 6 : 0, sweat: i === 3 ? 2 : i > 0 ? 1 : 0, shine: glint ? 0.4 + 0.9 * back(glint) : 0 } }); table(ctx, t); });
    impTag(ctx, c, 1, clamp(lt / 0.3)); wordBanner(ctx, clamp(lt / 0.25));
    const [x, y] = anchor(c, cur.who); bubble(ctx, l && l.scene === 'clues' && t >= cur.t0 - 0.05 ? cur : null, t, x, y, { maxW: 640, minY: 450, size: 72 });
  } else if (sc.id === 'count') {
    const ln = L('L10'); const go = clamp((t - ln.t1 + 0.05) / 0.16); const c = C(520, 1.0 + 0.12 * easeOut(go), 1300);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      grandma: { face: { eyes: go > 0 ? 'narrow' : 'normal', brows: go > 0 ? 'angry' : 'none', mouth: 'flat' }, lookX: 10 * go, tilt: 0.06 * go },
      mom: { face: { eyes: go > 0 ? 'narrow' : 'normal', brows: 'angry', mouth: go > 0 ? 'smirk' : 'flat' }, lookX: 10 * go, tilt: 0.07 * go },
      jake: { face: { eyes: go > 0 ? 'narrow' : 'normal', brows: go > 0 ? 'angry' : 'none', mouth: 'flat' }, lookX: -10 * go, tilt: -0.07 * go },
      dad: { face: go > 0 ? { eyes: 'wide', brows: 'sad', mouth: 'grit' } : { eyes: 'normal', brows: 'up', mouth: 'smile' }, sy: 1 - 0.08 * go, sx: 1 + 0.04 * go, sweat: go > 0 ? 2 : 1 } }); table(ctx, t); });
    if (go > 0) { const s = 0.8 + 0.35 * back(go); for (const [k, ch, dx, dy] of [['grandma', '👉', 95, 40], ['mom', '👉', 110, 40], ['jake', '👈', -100, 40]]) { const [x, y] = toScreen(c, SEAT[k][0] + dx, headTop(k, baseOf(k), SEAT[k][1]) + dy); emoji(ctx, ch, x, y, s, clamp(go * 2)); } }
    impTag(ctx, c, 1, 1); wordBanner(ctx, 1);
    const [x, y] = anchor(c, 'mom'); bubble(ctx, l, t, x, y, { maxW: 660, minY: 450 });
  } else if (sc.id === 'reveal') {
    redRoom(ctx); const pin = easeOut(lt / 0.3); const shake = lt > 0.32 && lt < 0.6 ? Math.sin(lt * 90) * 10 * (1 - (lt - 0.32) / 0.28) : 0;
    const s = 1.62 + 0.05 * back(pin);
    phone(ctx, SCR.order, 590 + shake, 1250, s, 1, null, 1);
    phone(ctx, SCR.reveal, 590 + shake, 1250, s, clamp(lt / 0.18), null, 1);
    caption(ctx, 'Dad was the imposter.', clamp((lt - 0.3) / 0.2));
  } else if (sc.id === 'who') {
    const c = C(770, 1.7, 1360);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, { jake: { face: { eyes: 'wide', brows: 'up', mouth: 'o' }, lookX: -4 }, dad: { face: { eyes: 'closed', brows: 'sad', mouth: 'frown' }, sweat: 1 } }); table(ctx, t); });
    const [x, y] = anchor(c, 'jake'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300 });
  } else if (sc.id === 'door') {
    // ding-dong: whip to the door, it swings open, the mailman (Jake's exact shape) winks
    const pan = easeInOut(lt / 0.4); const c = C(lerp(800, 1290, pan), lerp(1.6, 1.45, pan), lerp(1360, 1400, pan));
    const op = easeOut((lt - 0.45) / 0.35);
    cam(ctx, c, () => { room(ctx, t, { open: op, mailman: mailman() }); family(ctx, t, { jake: { face: { eyes: 'wide', mouth: 'flat' }, lookX: 9 } }); table(ctx, t); });
    if (op > 0.6) { const [mx, my] = toScreen(c, 1290, 1372); chip(ctx, 'MAILMAN', mx, my, c.z * 0.75 * back(clamp((op - 0.6) / 0.4))); }
    const [x, y] = toScreen(c, 1290, headTop('mailman', 1322, 290) - 40); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300, left: 120 });
  } else if (sc.id === 'glance') {
    // Jake looks at the mailman… down at his own square body… back at the mailman
    const c = C(1075, 1.22, 1380);
    const ph = lt < 0.55 ? 0 : lt < 1.15 ? 1 : 2;
    const jf = [{ eyes: 'narrow', mouth: 'flat' }, { eyes: 'down', mouth: 'flat' }, { eyes: 'wide', brows: 'up', mouth: 'o' }][ph];
    cam(ctx, c, () => { room(ctx, t, { open: 1, mailman: mailman({ face: ph === 2 ? { eyes: 'wink', mouth: 'smile' } : { eyes: 'normal', mouth: 'smile' }, lookX: -6 }) }); family(ctx, t, { jake: { face: jf, lookX: ph === 1 ? 0 : 10, lookY: ph === 1 ? 7 : 0, hop: ph === 2 ? 16 * Math.sin(clamp((lt - 1.15) / 0.25) * Math.PI) : 0 }, dad: { face: { eyes: 'side', brows: 'sad', mouth: 'flat' }, lookX: 8 } }); table(ctx, t); });
    { const [mx, my] = toScreen(c, 1290, 1372); chip(ctx, 'MAILMAN', mx, my, c.z * 0.75); }
  } else if (sc.id === 'next') {
    const c = C(420, 1.9, 1380);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, { mom: { face: { eyes: 'narrow', brows: 'sad', mouth: 'smile' }, lookX: Math.sin(t * 7) * 9, sweat: 2 } }); table(ctx, t); });
    const [x, y] = anchor(c, 'mom'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300 });
  } else {
    // end card
    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H); const p = easeOut(lt / 0.5);
    [['mom', 225, 270], ['dad', 435, 330], ['jake', 645, 255], ['grandma', 855, 255]].forEach(([k, x, h], i) => {
      const pop = back(clamp((lt - i * 0.08) / 0.4)); const hop = Math.abs(Math.sin((lt + i * 0.3) * 4)) * 16 * (lt < 1.4 ? 1 : 0);
      drawChar(ctx, k, x, 900, h * (0.8 + 0.2 * pop), { hop, face: k === 'dad' ? { eyes: 'down', brows: 'sad', mouth: 'flat' } : { eyes: k === 'jake' ? 'wink' : 'normal', mouth: 'open' } });
    });
    ctx.save(); ctx.globalAlpha = p; ctx.textAlign = 'center'; ctx.fillStyle = NAVY; ctx.font = '900 104px Fig900'; ctx.fillText('GameNightRoom', W / 2, 1080);
    ctx.font = '800 44px Fig800'; ctx.fillStyle = '#3A4466'; ctx.fillText('Free party games on everyone’s phone', W / 2, 1170); ctx.fillText('Nothing to download', W / 2, 1232); ctx.restore();
  }
}

function draw(ctx, t) { ctx.save(); sceneDraw(ctx, t); ctx.restore(); }

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
const timing = () => JSON.stringify({ duration: +DUR.toFixed(2), scenes: SCENES.map((s) => [s.id, +s.t0.toFixed(2)]), lines: LINES.map((l) => [l.id, l.who, +l.t0.toFixed(2), +(l.t1 - l.t0).toFixed(2), l.text]) });
if (argv.includes('--timing')) { console.log(timing()); process.exit(0); }
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `dna-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done', timing());
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) { draw(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    const b = out.replace(/\.mp4$/, ''); const plan = b + '.plan.json', wav = b + '.wav', tmp2 = b + '.mux.mp4';
    const s = Object.fromEntries(SCENES.map((x) => [x.id, x.t0]));
    const cl = LINES.filter((x) => x.scene === 'clues');
    fs.writeFileSync(plan, JSON.stringify({
      duration: DUR, blips: noVox ? [] : BLIPS, voices: LINES.filter((l) => VOICE[l.id]).map((l) => ({ t: l.t0, file: VOICE[l.id].file })),
      thunder: [s.dna + 0.12, L('L05').t0 - 0.02], rain: [0, s.files, s.clues, s.end],
      stings: [[s.look + 0.02, 0], [s.look + 0.57, 1], [s.look + 1.12, 2], [s.reveal + 0.3, 3], [s.glance + 1.15, 4]],
      imposterHit: L('L05').t0, doorbell: s.door + 0.05, swish: [s.files, s.files + 1.45, s.files + 2.85, s.end], pops: [cl[1].t0 - 0.28, cl[2].t0 - 0.28, cl[3].t0 - 0.28, s.who, s.next].map((x) => +x.toFixed(3)),
      glint: cl[0].t1, point: L('L10').t1, stamp: s.reveal + 0.3, end: s.end,
      pad: [[0, s.files, 'drama'], [s.files, s.reveal, 'tense'], [s.reveal, s.end, 'drama'], [s.end, DUR, 'end']],
    }));
    if (spawnSync('python3', [path.join(HERE, 'dna_audio.py'), plan, wav], { stdio: 'inherit' }).status !== 0) process.exit(1);
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) process.exit(1);
    // loudness: two-pass loudnorm to about -14 LUFS, true peak -1.5
    const meas = spawnSync('ffmpeg', ['-hide_banner', '-i', tmp2, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const j = JSON.parse(meas.slice(meas.lastIndexOf('{'), meas.lastIndexOf('}') + 1)); const ln = b + '.ln.mp4';
    const r2 = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp2, '-c:v', 'copy', '-af', `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`, '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart', ln], { stdio: 'inherit' });
    if (r2.status !== 0) process.exit(1);
    fs.renameSync(ln, out); for (const f of [tmp, tmp2, wav, plan]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames', DUR.toFixed(2), 's');
  });
}
