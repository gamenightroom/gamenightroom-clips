// GameNightRoom · Rarest Finds clip renderer v3: the Jet Age route map fills the screen.
// Three looks: A the game screen, B the full map with floating cards, C the window seat.
// node render3.mjs <card.json> <out.mp4> --style A
// node render3.mjs <card.json> <outdir> --style A --stills 1,5,10
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import { geoNaturalEarth1, geoPath, geoGraticule, geoContains, geoBounds, geoCentroid } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30;
const F = 'node_modules/@expo-google-fonts';
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('unbounded/800ExtraBold/Unbounded_800ExtraBold.ttf', 'Unbounded');
font('figtree/500Medium/Figtree_500Medium.ttf', 'Fig500');
font('figtree/600SemiBold/Figtree_600SemiBold.ttf', 'Fig600');
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
font('big-shoulders-display/BigShouldersDisplay_900Black.ttf', 'BigShoulders');
font('jost/600SemiBold/Jost_600SemiBold.ttf', 'Jost');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const [cardFile, out] = argv;
const STYLE = (opt('--style') || 'A').toUpperCase();
const stillsArg = opt('--stills');
const card = JSON.parse(fs.readFileSync(cardFile, 'utf8'));

// ---------------------------------------------------------------- Pin Drop's Jet Age palette
const FOH = '#142347', CREAM = '#F6E9D7', MUTED = '#B9AE9C', GOLD = '#E9C46A', RED = '#C8322B';
const OCEAN = '#D3EAF4', LAND = '#FBF6EA', NAVY = '#1C2F5E', BORDER = '#7C8BB3', PINK = '#F25C8C';
const WALL = FOH; // the ending and the cut use the navy front of house
const TIERS = [
  { k: 'c', name: 'Common', pts: 100, body: '#CFC6B6', tint: '#D6CDBB', ink: '#2A2418' },
  { k: 'u', name: 'Uncommon', pts: 250, body: '#45C9A3', tint: '#8EDCC3', ink: '#04342C' },
  { k: 'r', name: 'Rare', pts: 500, body: '#4F8FEA', tint: '#93B8F1', ink: '#0B2A5C' },
  { k: 'e', name: 'Epic', pts: 750, body: '#A970F0', tint: '#C9A8F4', ink: '#2A0F52' },
  { k: 'l', name: 'Legendary', pts: 1000, body: '#F6C453', tint: '#F6C453', ink: '#412402' }
];
const TIER = Object.fromEntries(TIERS.map((t, i) => [t.k, { ...t, i }]));
const HOLO = ['#FBE39A', '#F2B53A', '#FFF1C2', '#F6C453', '#E9A92E'];

// ---------------------------------------------------------------- timeline (seconds)
const T = {
  drop: 0.3, land: 0.8, zin: 0.95, ui: -1, prompt: -0.25, lock: 6.1,
  zoomOut: 6.9, reveal: 7.5, step: 0.8, wipe: 12.1, take: 12.5, end: 16.5, fin: 20.0
};
if (STYLE === 'C') Object.assign(T, { ui: 1.45, prompt: 1.57, drop: 1.75, land: 2.25, zin: 2.15 });
const tierAt = (i) => T.reveal + i * T.step;

// ---------------------------------------------------------------- easing
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x) => Math.pow(clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const prog = (t, s, d, e = easeOut) => e((t - s) / d);
const lerp = (a, b, p) => a + (b - a) * p;

// ---------------------------------------------------------------- small drawing helpers (from v2)
function setFont(ctx, fam, size) { ctx.font = `${size}px ${fam}`; }
function spaced(ctx, text, x, y, fam, size, color, em, align = 'center') {
  setFont(ctx, fam, size); ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const sp = size * em, chars = [...text], ws = chars.map((c) => ctx.measureText(c).width);
  const total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + sp; });
  return total;
}
function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = []; let line = '';
  for (const w of words) { const tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = w; } else line = tst; }
  if (line) lines.push(line); return lines;
}
function para(ctx, text, x, y, fam, size, color, maxW, lh = 1.2, align = 'center') {
  setFont(ctx, fam, size); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  const lines = wrap(ctx, text, maxW); lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh));
  return y + (lines.length - 1) * size * lh;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const fmt = (n) => n.toLocaleString('en-US');

// the platform mark: pink circle, yellow square, teal triangle, blue diamond
function mark(ctx, cx, y, s) {
  ctx.save(); ctx.translate(cx - 28 * s, y); ctx.scale(s, s);
  ctx.fillStyle = '#F25C8C'; ctx.beginPath(); ctx.arc(7, 7, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F6C453'; rr(ctx, 15, 1.5, 11, 11, 3); ctx.fill();
  ctx.fillStyle = '#45C9A3'; ctx.strokeStyle = '#45C9A3'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(35, 1.8); ctx.lineTo(41.2, 12.2); ctx.lineTo(28.8, 12.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4F8FEA'; ctx.beginPath(); ctx.moveTo(49.5, 0.8); ctx.lineTo(55.2, 7); ctx.lineTo(49.5, 13.2); ctx.lineTo(43.8, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function gem(ctx, cx, cy, s, fill, ink) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5.5, -2.2); ctx.lineTo(0, 7); ctx.lineTo(-5.5, -2.2); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.globalAlpha *= 0.7; ctx.lineWidth = 0.35; ctx.beginPath();
  ctx.moveTo(-5.5, -2.2); ctx.lineTo(5.5, -2.2); ctx.moveTo(-2.4, -2.2); ctx.lineTo(0, 7); ctx.lineTo(2.4, -2.2);
  ctx.moveTo(-2.4, -2.2); ctx.lineTo(0, -7); ctx.lineTo(2.4, -2.2); ctx.stroke();
  ctx.restore();
}
function sparkle(ctx, x, y, s, ink) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(1.2, -3, 3, -1.2, 10, 0); ctx.bezierCurveTo(3, 1.2, 1.2, 3, 0, 10);
  ctx.bezierCurveTo(-1.2, 3, -3, 1.2, -10, 0); ctx.bezierCurveTo(-3, -1.2, -1.2, -3, 0, -10); ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
}
// a loot card in the boards' proportions (62 × 92 at scale 1); centered at cx, cy
function lootCard(ctx, tier, cx, cy, s, rot, opts = {}) {
  const w = 62 * s, h = 92 * s, x = -w / 2, y = -h / 2, r = 8 * s;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180);
  ctx.globalAlpha *= 0.35; ctx.fillStyle = '#000'; rr(ctx, x, y + 4 * s, w, h, r); ctx.fill(); ctx.globalAlpha /= 0.35;
  ctx.fillStyle = tier.body; rr(ctx, x, y, w, h, r); ctx.fill();
  if (tier.k === 'l') { // holo stripes
    ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip(); ctx.globalAlpha *= 0.55;
    for (let i = 0; i < 26; i++) { const ox = x - h + i * 9.9 * s; ctx.fillStyle = HOLO[i % 5];
      ctx.beginPath(); ctx.moveTo(ox, y + h); ctx.lineTo(ox + h, y); ctx.lineTo(ox + h + 5.5 * s, y); ctx.lineTo(ox + 5.5 * s, y + h); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  ctx.strokeStyle = tier.ink; ctx.globalAlpha *= 0.35; ctx.lineWidth = 1.5 * s * 0.6; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.5); ctx.stroke(); ctx.globalAlpha /= 0.35;
  const px = x + 3.7 * s, py = y + 3.7 * s, pw = 54.6 * s, ph = 60.7 * s;
  ctx.fillStyle = CREAM; rr(ctx, px, py, pw, ph, 5 * s); ctx.fill();
  ctx.save(); rr(ctx, px, py, pw, ph, 5 * s); ctx.clip(); ctx.globalAlpha *= 0.38; ctx.fillStyle = '#FFF';
  ctx.beginPath(); ctx.moveTo(px + 28.5 * s, py); ctx.lineTo(px + 45.9 * s, py); ctx.lineTo(px + 18.6 * s, py + ph); ctx.lineTo(px + 1.3 * s, py + ph); ctx.closePath(); ctx.fill(); ctx.restore();
  if (opts.word) { // a country name in the panel
    setFont(ctx, 'Unbounded', opts.wordSize || 11 * s); ctx.fillStyle = tier.ink; ctx.textAlign = 'center';
    ctx.fillText(opts.word, 0, py + ph / 2 + 4 * s);
  } else gem(ctx, 0, py + ph / 2, 2.8 * s, tier.body, tier.ink);
  setFont(ctx, 'Fig900', (tier.k === 'l' ? 7.7 : tier.k === 'u' ? 8.7 : 9.3) * s); ctx.fillStyle = tier.ink; ctx.textAlign = 'center';
  spaced(ctx, tier.name.toUpperCase(), 0, y + h - 10.5 * s, 'Fig900', (tier.k === 'l' ? 7.7 : tier.k === 'u' ? 8.7 : 9.3) * s, tier.ink, 0.03);
  ctx.restore();
}

// ---------------------------------------------------------------- scene pieces
function lockup(ctx, y, s, alpha = 1) { // GAMENIGHTROOM · RAREST FINDS · PIN DROP · DAILY
  ctx.globalAlpha = alpha;
  mark(ctx, W / 2, y, 1.4 * s);
  spaced(ctx, 'GAMENIGHTROOM', W / 2, y + 56 * s, 'Fig800', 11 * 2.4 * s, 'rgba(246,233,215,0.7)', 0.22);
  setFont(ctx, 'Unbounded', 28 * 2.4 * s); ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.fillText('RAREST FINDS', W / 2, y + 128 * s);
  spaced(ctx, 'PIN DROP · DAILY', W / 2, y + 170 * s, 'Fig800', 12 * 2.4 * s, MUTED, 0.16);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- layout per look
const HEAD = STYLE === 'B' ? 0 : 350;          // the header bar (its top 230 px sit under the apps' own bars)
const FLOOR_Y = STYLE === 'B' ? H : 1250;      // where the floor starts (the apps' captions cover y > ~1620)
const MAPH = FLOOR_Y;                           // the map runs from the top to the floor
const VIEW = STYLE === 'B'
  ? { x0: 130, x1: W - 130, y0: 520, y1: 1460 }
  : { x0: 120, x1: 840, y0: HEAD + 270, y1: FLOOR_Y - 70 };
// safe zones: the apps crop ~50 px a side, cover the top ~230 px, the bottom below ~1620,
// and the right edge (x > ~880) between y 950 and 1650 with their buttons
const SAFE = { l: 70, r: W - 70, rBand: 872, bandTop: 900 };

// ---------------------------------------------------------------- the map, turned to face the pick
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const world = feature(topo, topo.objects.countries);
world.features = world.features.filter((f) => f.properties.name !== 'Antarctica');
const feats0 = world.features.map((f) => ({ name: f.properties.name, f, bounds: geoBounds(f) }));
const byName0 = new Map(feats0.map((x) => [x.name, x]));
const pickName = card.clip.pick;
if (!byName0.get(pickName)) throw new Error('No map shape for the pick ' + pickName);
const L = card.clip.revealLon ?? geoCentroid(byName0.get(pickName).f)[0];
const projection = geoNaturalEarth1().rotate([-L, 0]).fitWidth(W, { type: 'Sphere' });
const gp = geoPath(projection);
const P = (geo) => new Path2D(gp(geo));
const landAll = P({ type: 'FeatureCollection', features: world.features });
const coast = P(mesh(topo, topo.objects.countries, (a, b) => a === b));
const borders = P(mesh(topo, topo.objects.countries, (a, b) => a !== b));
const grid = P(geoGraticule().extent([[-180, -89.9], [180, 89.9]]).step([15, 15])());
const feats = feats0.map((x) => ({ ...x, path: P(x.f) }));
const byName = new Map(feats.map((x) => [x.name, x]));
const answers = card.answers.map((a) => {
  const x = byName.get(a.map);
  if (!x) throw new Error('No map shape for ' + a.map);
  return { ...a, path: x.path };
});
const answerOf = new Map(answers.map((a) => [a.map, a]));
const pick = answerOf.get(pickName);
if (!pick) throw new Error('The pick must be a right answer');
const pickTier = TIER[pick.tier];

function countryAt(lon, lat) {
  for (const x of feats) {
    const [[x0, y0], [x1, y1]] = x.bounds;
    if (lat < y0 || lat > y1) continue;
    if (x0 <= x1 ? (lon < x0 || lon > x1) : (lon < x0 && lon > x1)) continue;
    if (geoContains(x.f, [lon, lat])) return x.name;
  }
  return null;
}

// ---------------------------------------------------------------- the pin's flight and the camera
const pin = card.clip.path; // [{t, lon, lat}]
function pinAt(t) {
  if (t <= pin[0].t) return pin[0];
  for (let i = 1; i < pin.length; i++) {
    if (t <= pin[i].t) {
      const a = pin[i - 1], b = pin[i], p = easeInOut((t - a.t) / (b.t - a.t));
      return { lon: lerp(a.lon, b.lon, p), lat: lerp(a.lat, b.lat, p) };
    }
  }
  return pin[pin.length - 1];
}
// home: the world fills the map's height, centered on the pick's longitude
const yTop = projection([L, 84])[1], yBot = projection([L, -62])[1];
const zHome = (FLOOR_Y - HEAD) / (yBot - yTop);
const HOME = { z: zHome, f: [projection([L, 0])[0], (yTop + yBot) / 2], s: [W / 2, (HEAD + FLOOR_Y) / 2] };
// search: fit the pin's whole flight into the open part of the screen
const SEARCH = (() => {
  const pts = pin.map((p) => projection([p.lon, p.lat]));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const zFit = Math.min((VIEW.x1 - VIEW.x0) / Math.max(1, bx1 - bx0), (VIEW.y1 - VIEW.y0) / Math.max(1, by1 - by0));
  const z = clamp(zFit, zHome * 1.3, zHome * 2.4);
  return { z, f: [(bx0 + bx1) / 2, (by0 + by1) / 2], s: [(VIEW.x0 + VIEW.x1) / 2, (VIEW.y0 + VIEW.y1) / 2] };
})();
let REVEAL_ = null;
function getReveal() { // the whole view again, nudged so the pick sits above the floor and below the prompt
  if (REVEAL_) return REVEAL_;
  const last = pin[pin.length - 1], py = HOME.s[1] + (projection([last.lon, last.lat])[1] - HOME.f[1]) * HOME.z;
  const twoLines = STYLE !== 'B' && promptFit(createCanvas(8, 8).getContext('2d')).lines.length > 1;
  const lo = STYLE === 'B' ? 560 : HEAD + (twoLines ? 360 : 280), hi = STYLE === 'B' ? 1300 : FLOOR_Y - 90;
  const shift = py > hi ? hi - py : py < lo ? lo - py : 0;
  return (REVEAL_ = { z: HOME.z, f: HOME.f, s: [HOME.s[0], HOME.s[1] + shift] });
}
const cam = (a) => ({ z: a.z, fx: a.f[0], fy: a.f[1], sx: a.s[0], sy: a.s[1] });
function mix(a, b, k) {
  return { z: a.z * Math.pow(b.z / a.z, k), fx: lerp(a.fx, b.fx, k), fy: lerp(a.fy, b.fy, k), sx: lerp(a.sx, b.sx, k), sy: lerp(a.sy, b.sy, k) };
}
function camAt(t) {
  const kin = prog(t, T.zin, 1.0, easeInOut), kout = prog(t, T.zoomOut, 0.7, easeInOut);
  return mix(mix(cam(HOME), cam(SEARCH), kin), cam(getReveal()), kout);
}
const toScreen = ([x, y], c) => [c.sx + (x - c.fx) * c.z, c.sy + (y - c.fy) * c.z];

const hoverCache = new Map();
function hoverAt(p) {
  const key = p.lon.toFixed(2) + ',' + p.lat.toFixed(2);
  if (!hoverCache.has(key)) hoverCache.set(key, countryAt(p.lon, p.lat));
  return hoverCache.get(key);
}
const LABEL = Object.fromEntries(card.answers.map((a) => [a.map, a.name]));
const SHORT = { 'United States of America': 'USA', 'Dem. Rep. Congo': 'DR Congo', 'Bosnia and Herz.': 'Bosnia' };
const labelFor = (name) => (LABEL[name] || SHORT[name] || name || '').toUpperCase();
Object.assign(SHORT, { 'São Tomé and Principe': 'São Tomé', 'Central African Rep.': 'CAR', 'St. Vin. and Gren.': 'St Vincent',
  'Antigua and Barb.': 'Antigua', 'Trinidad and Tobago': 'Trinidad', 'S. Geo. and the Is.': 'South Georgia', 'Solomon Is.': 'Solomon Islands' });
const tagLabel = (name) => { const l = labelFor(name); return l.length > 15 && SHORT[name] ? SHORT[name].toUpperCase() : l; };
function measureSpaced(ctx, text, fam, size, em) {
  setFont(ctx, fam, size); const chars = [...text];
  return chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + size * em * (chars.length - 1);
}
function fitSize(ctx, text, fam, size, em, maxW, min = 18) {
  while (size > min && measureSpaced(ctx, text, fam, size, em) > maxW) size -= 1;
  return size;
}

// ---------------------------------------------------------------- grain, drawn once
const grain = createCanvas(W, H);
{
  const g = grain.getContext('2d'), img = g.createImageData(W, H);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < img.data.length; i += 4) { const v = 70 + rnd() * 120; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
}
function wall(ctx) { ctx.fillStyle = WALL; ctx.fillRect(0, 0, W, H); }

// ---------------------------------------------------------------- text with a crisp cream outline (as built, over the map)
function outlined(ctx, text, x, y, fam, size, fill, em = 0, sw = 10, line = LAND) {
  setFont(ctx, fam, size); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const sp = size * em, chars = [...text], ws = chars.map((c) => ctx.measureText(c).width);
  const total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  for (const pass of [0, 1]) {
    let cx = x - total / 2;
    chars.forEach((c, i) => {
      if (pass === 0) { ctx.strokeStyle = line; ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeText(c, cx, y); }
      else { ctx.fillStyle = fill; ctx.fillText(c, cx, y); }
      cx += ws[i] + sp;
    });
  }
}

// ---------------------------------------------------------------- the map
function drawMap(ctx, t, c) {
  ctx.save();
  ctx.fillStyle = OCEAN; ctx.fillRect(0, 0, W, H);
  ctx.translate(c.sx, c.sy); ctx.scale(c.z, c.z); ctx.translate(-c.fx, -c.fy);
  const lw = (v) => v / c.z;
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = lw(2.2); ctx.stroke(grid);
  ctx.fillStyle = LAND; ctx.fill(landAll);
  if (t >= T.land && t < T.reveal) { // the country under the pin
    const x = byName.get(hoverAt(pinAt(t)));
    if (x) { ctx.fillStyle = 'rgba(242,92,140,0.28)'; ctx.fill(x.path); }
  }
  for (const a of answers) { // the right answers light up, tier by tier
    const tr = TIER[a.tier], p = prog(t, tierAt(tr.i), 0.35);
    if (p <= 0) continue;
    ctx.globalAlpha = p; ctx.fillStyle = tr.tint; ctx.fill(a.path);
    const flash = 1 - prog(t, tierAt(tr.i), 0.5);
    if (flash > 0) { ctx.globalAlpha = flash * 0.6; ctx.fillStyle = '#FFFFFF'; ctx.fill(a.path); }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = BORDER; ctx.lineWidth = lw(2.4); ctx.lineCap = 'round'; ctx.setLineDash([lw(0.3), lw(7)]); ctx.stroke(borders);
  ctx.setLineDash([]); ctx.lineCap = 'butt';
  ctx.strokeStyle = NAVY; ctx.lineWidth = lw(2.4); ctx.lineJoin = 'round'; ctx.stroke(coast);
  ctx.restore();
}
function cloud(ctx, x, y, s) {
  ctx.beginPath(); ctx.ellipse(x, y, 70 * s, 22 * s, 0, 0, Math.PI * 2); ctx.ellipse(x - 34 * s, y + 4 * s, 40 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 30 * s, y - 10 * s, 44 * s, 24 * s, 0, 0, Math.PI * 2); ctx.fill();
}
function clouds(ctx, t) { // flat clouds drifting over the map
  ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = '#FFFFFF';
  const ya = STYLE === 'B' ? 470 : HEAD + 290, yb = STYLE === 'B' ? 1500 : FLOOR_Y - 70;
  cloud(ctx, -120 + ((t * 22 + 160) % (W + 300)), ya, 1.1);
  cloud(ctx, W + 140 - ((t * 15 + 420) % (W + 320)), yb, 0.9);
  ctx.restore();
}

// ---------------------------------------------------------------- the pin: drops in from the sky, then searches
function drawPin(ctx, t, c) {
  if (t < T.drop || t >= T.take) return;
  const p = pinAt(t);
  const [x, gy] = toScreen(projection([p.lon, p.lat]), c);
  const f = clamp((t - T.drop) / (T.land - T.drop)), g = f * f; // falling, gravity
  const big = STYLE === 'B' ? 3.4 : 2.6;
  const scale = lerp(big, 1, g), y = gy - (1 - g) * (gy + 260);
  const u = t - T.land, sq = u < 0 ? 0 : u < 0.08 ? u / 0.08 : u < 0.32 ? 1 - easeOut((u - 0.08) / 0.24) : 0;
  // ripples where it lands
  for (const k of [0, 0.16]) {
    const v = (t - T.land - k) / 0.75;
    if (v > 0 && v < 1) { ctx.globalAlpha = 0.6 * (1 - v); ctx.strokeStyle = NAVY; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(x, gy, 26 + easeOut(v) * 150, 0, Math.PI * 2); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  // shadow on the map, growing as it falls
  ctx.globalAlpha = 0.28 * g; ctx.fillStyle = '#0B1530'; ctx.beginPath(); ctx.ellipse(x, gy + 10, 22 * (0.4 + 0.6 * g), 7 * (0.4 + 0.6 * g), 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  const pulse = t > tierAt(4) ? 1 + 0.18 * Math.max(0, Math.sin((t - tierAt(4)) * 7)) : 1;
  ctx.save(); ctx.translate(x, y + 25); ctx.scale(scale * pulse * (1 + 0.24 * sq), scale * pulse * (1 - 0.24 * sq)); ctx.translate(0, -25);
  ctx.fillStyle = 'rgba(11,21,48,0.25)'; ctx.beginPath(); ctx.arc(0, 4, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 3.8; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = t > tierAt(4) ? pickTier.body : PINK; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (t < T.land + 0.15) return;
  // the luggage tag: the country under the pin
  const name = t < T.reveal ? hoverAt(p) : pickName;
  if (!name) return;
  const a = prog(t, T.land + 0.15, 0.25);
  const locked = t >= T.lock, label = tagLabel(name);
  const rb = gy > SAFE.bandTop ? SAFE.rBand : SAFE.r;
  const roomR = rb - (x + 48), roomL = x - 48 - SAFE.l;
  let fs = 32, tw = measureSpaced(ctx, label, 'Jost', fs, 0.08);
  const flip = tw + 78 > roomR && roomL > roomR;
  while (fs > 20 && tw + 78 > (flip ? roomL : roomR)) { fs -= 1; tw = measureSpaced(ctx, label, 'Jost', fs, 0.08); }
  const w = tw + 78, h = 62;
  const tx = clamp(flip ? x - 48 - w : x + 48, SAFE.l, rb - w), ty = gy - h / 2;
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = NAVY; ctx.lineWidth = 2.6; ctx.beginPath();
  if (flip) { ctx.moveTo(x - 24, gy); ctx.lineTo(tx + w - 6, gy); } else { ctx.moveTo(x + 24, gy); ctx.lineTo(tx + 6, gy); }
  ctx.stroke();
  const fill = t > tierAt(4) ? pickTier.body : locked ? NAVY : LAND;
  const ink = t > tierAt(4) ? pickTier.ink : locked ? LAND : NAVY;
  ctx.fillStyle = 'rgba(11,21,48,0.28)'; rr(ctx, tx, ty + 6, w, h, 10); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, tx, ty, w, h, 10); ctx.fill();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 2.8; rr(ctx, tx, ty, w, h, 10); ctx.stroke();
  ctx.fillStyle = OCEAN; ctx.beginPath(); ctx.arc(flip ? tx + w - 23 : tx + 23, gy, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  spaced(ctx, label, flip ? tx + 30 : tx + 46, gy + fs * 0.37, 'Jost', fs, ink, 0.08, 'left');
  ctx.restore();
}

// ---------------------------------------------------------------- the timer (0:30 to 0:00 while pinning)
function timerText(t) {
  const left = Math.ceil(30 * (1 - clamp((t - T.land) / (T.lock - T.land))));
  return { s: '0:' + String(Math.max(0, left)).padStart(2, '0'), low: left <= 5 };
}
function timerPill(ctx, t, x, y, w, h, alpha) {
  if (alpha <= 0) return;
  const { s, low } = timerText(t);
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(11,21,48,0.35)'; rr(ctx, x, y + 5, w, h, h / 2); ctx.fill();
  ctx.fillStyle = LAND; rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 3; rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  // a little stopwatch
  const cx = x + 40, cy = y + h / 2 + 2;
  ctx.strokeStyle = low ? RED : NAVY; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 9); ctx.stroke(); ctx.fillStyle = low ? RED : NAVY; ctx.fillRect(cx - 5, cy - 24, 10, 5);
  setFont(ctx, 'BigShoulders', h * 0.72); ctx.fillStyle = low ? RED : NAVY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x + w / 2 + 20, y + h / 2 + 3); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}
function lockButton(ctx, t, x, y, w, h) {
  const press = t >= T.lock && t < T.lock + 0.18 ? 6 : 0, done = t >= T.lock + 0.18;
  ctx.fillStyle = done ? '#8C7A4B' : '#A9822F'; rr(ctx, x, y + 8, w, h, h / 2.6); ctx.fill();
  ctx.fillStyle = done ? '#BFA765' : GOLD; rr(ctx, x, y + press, w, h, h / 2.6); ctx.fill();
  setFont(ctx, 'Fig800', 50); ctx.fillStyle = '#3A2405'; ctx.textAlign = 'center';
  ctx.fillText(done ? 'Pin locked' : 'Lock in pin', x + w / 2, y + press + h / 2 + 17);
}
function legendAndCards(ctx, t, top, alpha) { // the tier legend and the loot cards, dealt one tier at a time
  ctx.globalAlpha = alpha;
  const gameLayout = STYLE !== 'B';
  let lx = 76; const ly = top + (gameLayout ? 62 : 72), lsz = gameLayout ? 23 : 28;
  TIERS.forEach((tr, i) => {
    const on = prog(t, tierAt(i), 0.3);
    ctx.globalAlpha = alpha * (0.3 + 0.7 * on);
    ctx.save(); ctx.translate(lx + 9, ly - 10); ctx.rotate(Math.PI / 4); ctx.fillStyle = tr.tint; rr(ctx, -9, -9, 18, 18, 4); ctx.fill(); ctx.restore();
    lx += spaced(ctx, tr.name.toUpperCase(), lx + 26, ly, 'Fig900', lsz, tr.body, 0.08, 'left') + (gameLayout ? 38 : 52);
  });
  const xs = gameLayout ? [140, 290, 440, 590, 740] : [120, 300, 480, 660, 840], rots = [-6, -3, 0, 3, 6];
  const cy0 = gameLayout ? 196 : 250, cs = gameLayout ? 1.8 : 2.25;
  TIERS.forEach((tr, i) => {
    const p = prog(t, tierAt(i), 0.5, back);
    if (p <= 0) return;
    ctx.globalAlpha = alpha * Math.min(1, p * 1.5);
    const lift = tr.k === pick.tier && t > tierAt(4) ? -18 * prog(t, tierAt(4) + 0.4, 0.3) : 0;
    lootCard(ctx, tr, xs[i], top + cy0 + (1 - p) * 120 + lift, cs * (0.85 + 0.15 * p), rots[i] * p);
  });
  ctx.globalAlpha = 1;
}

let _pf = null;
function promptFit(ctx) { // the prompt at 86 px on one line, else two lines at up to 76 px
  if (_pf) return _pf;
  if (measureSpaced(ctx, card.prompt, 'Fig900', 86, 0) <= 920) return (_pf = { lines: [card.prompt], size: 86 });
  for (let size = 76; size >= 52; size -= 2) {
    setFont(ctx, 'Fig900', size);
    const lines = wrap(ctx, card.prompt, 920);
    if (lines.length <= 2) return (_pf = { lines, size });
  }
  setFont(ctx, 'Fig900', 52); return (_pf = { lines: wrap(ctx, card.prompt, 920), size: 52 });
}
// ---------------------------------------------------------------- A and C: the game screen (header, prompt on the map, floor)
function gameScreen(ctx, t) {
  const ui = prog(t, T.ui, 0.35, easeOut);
  // the prompt sits on the map, with a crisp cream outline
  const pp = prog(t, T.prompt, 0.4, back);
  if (pp > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, pp * 1.4);
    ctx.translate(W / 2, HEAD + 150); ctx.scale(0.9 + 0.1 * pp, 0.9 + 0.1 * pp); ctx.translate(-W / 2, -(HEAD + 150));
    outlined(ctx, card.eyebrow.toUpperCase(), W / 2, HEAD + 78, 'Fig900', fitSize(ctx, card.eyebrow.toUpperCase(), 'Fig900', 30, 0.14, 920), RED, 0.14, 10);
    const pf = promptFit(ctx);
    pf.lines.forEach((l, i) => outlined(ctx, l, W / 2, HEAD + (pf.lines.length > 1 ? 150 : 168) + i * pf.size * 1.04, 'Fig900', pf.size, NAVY, 0, 16));
    ctx.restore();
  }
  // the header bar
  ctx.save(); ctx.translate(0, -(1 - ui) * (HEAD + 20));
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, HEAD);
  ctx.fillStyle = CREAM; ctx.fillRect(0, HEAD - 4, W, 4);
  mark(ctx, 76 + 28 * 1.5, HEAD - 100, 1.5);
  setFont(ctx, 'Unbounded', 38); ctx.fillStyle = CREAM; ctx.textAlign = 'left'; ctx.fillText('RAREST FINDS', 180, HEAD - 72);
  spaced(ctx, `PIN DROP · DAILY #${card.clip.day ?? 1} · CARD ${card.clip.slot ?? 5} OF 5`, 78, HEAD - 30, 'Fig800', 21, MUTED, 0.14, 'left');
  ctx.restore();
  timerPill(ctx, t, 792, HEAD - 118 - (1 - ui) * (HEAD + 20), 214, 74, t >= T.land ? 1 - prog(t, T.zoomOut, 0.3) : 0);
  // the floor: a thin cream line, the red cheatline, then navy
  ctx.save(); ctx.translate(0, (1 - ui) * (H - FLOOR_Y + 20));
  ctx.fillStyle = CREAM; ctx.fillRect(0, FLOOR_Y, W, 4);
  ctx.fillStyle = RED; ctx.fillRect(0, FLOOR_Y + 4, W, 10);
  ctx.fillStyle = FOH; ctx.fillRect(0, FLOOR_Y + 14, W, H - FLOOR_Y - 14);
  const top = FLOOR_Y + 14;
  const a = 1 - prog(t, T.zoomOut, 0.3);
  if (a > 0) {
    ctx.globalAlpha = a;
    setFont(ctx, 'Fig800', 44); ctx.fillStyle = CREAM; ctx.textAlign = 'left'; ctx.fillText('Drop your pin', 76, top + 62);
    setFont(ctx, 'Fig600', 31); ctx.fillStyle = MUTED; ctx.fillText('Comment your rarest pick before time’s up', 76, top + 108);
    lockButton(ctx, t, 76, top + 140, SAFE.rBand - 76, 132);
    ctx.globalAlpha = 1;
  }
  if (t >= T.reveal - 0.2) legendAndCards(ctx, t, top, prog(t, T.reveal - 0.2, 0.3));
  ctx.restore();
}

// ---------------------------------------------------------------- B: the full map with floating cards
function floating(ctx, t) {
  const ui = prog(t, T.ui, 0.4, back);
  // top chips
  ctx.save(); ctx.globalAlpha = clamp(ui * 1.5); ctx.translate(0, -(1 - ui) * 60);
  ctx.fillStyle = 'rgba(11,21,48,0.35)'; rr(ctx, 46, 66, 440, 76, 38); ctx.fill();
  ctx.fillStyle = FOH; rr(ctx, 46, 60, 440, 76, 38); ctx.fill();
  mark(ctx, 46 + 30 + 28 * 1.1, 87, 1.1);
  spaced(ctx, `RAREST FINDS #${card.clip.day ?? 1}`, 160, 110, 'Fig900', 28, CREAM, 0.1, 'left');
  ctx.restore();
  timerPill(ctx, t, 808, 60, 226, 76, t >= T.land ? 1 - prog(t, T.zoomOut, 0.3) : 0);
  // the prompt card
  const pp = prog(t, T.prompt, 0.45, back);
  if (pp > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, pp * 1.4);
    const x = 46, y = 176, w = W - 92, h = 262;
    ctx.translate(W / 2, y + h / 2); ctx.scale(0.86 + 0.14 * pp, 0.86 + 0.14 * pp); ctx.rotate((1 - pp) * -0.05); ctx.translate(-W / 2, -(y + h / 2));
    ctx.fillStyle = NAVY; rr(ctx, x, y + 10, w, h, 30); ctx.fill();
    ctx.fillStyle = LAND; rr(ctx, x, y, w, h, 30); ctx.fill();
    ctx.strokeStyle = NAVY; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 30); ctx.stroke();
    ctx.fillStyle = OCEAN; ctx.beginPath(); ctx.arc(x + 46, y + h / 2, 15, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3.5; ctx.stroke();
    spaced(ctx, card.eyebrow.toUpperCase(), W / 2 + 20, y + 100, 'Fig900', 29, RED, 0.14);
    setFont(ctx, 'Fig900', 88); ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText(card.prompt, W / 2 + 20, y + 200);
    ctx.restore();
  }
  // the bottom: a hint and the Lock in pin button, gone at the reveal
  const b = prog(t, T.prompt + 0.1, 0.4, back) * (1 - prog(t, T.zoomOut, 0.3));
  if (b > 0) {
    ctx.save(); ctx.globalAlpha = clamp(b); ctx.translate(0, (1 - clamp(b)) * 120);
    setFont(ctx, 'Fig700', 31); const hint = 'Comment your rarest pick before time’s up', hw = ctx.measureText(hint).width + 64;
    ctx.fillStyle = 'rgba(11,21,48,0.35)'; rr(ctx, (W - hw) / 2, 1548 + 5, hw, 66, 33); ctx.fill();
    ctx.fillStyle = FOH; rr(ctx, (W - hw) / 2, 1548, hw, 66, 33); ctx.fill();
    ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.fillText(hint, W / 2, 1592);
    lockButton(ctx, t, 90, 1650, W - 180, 150);
    ctx.restore();
  }
  // the reveal card
  if (t >= T.reveal - 0.3) {
    const r = prog(t, T.reveal - 0.3, 0.45, back);
    ctx.save(); ctx.translate(0, (1 - r) * 520);
    const top = 1430;
    ctx.fillStyle = 'rgba(11,21,48,0.4)'; rr(ctx, 30, top + 10, W - 60, 440, 40); ctx.fill();
    ctx.fillStyle = FOH; rr(ctx, 30, top, W - 60, 440, 40); ctx.fill();
    ctx.strokeStyle = CREAM; ctx.lineWidth = 3; rr(ctx, 30, top, W - 60, 440, 40); ctx.stroke();
    legendAndCards(ctx, t, top + 6, 1);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- C: the window seat (Pin Drop's own opening)
const WIN = { cx: W / 2, cy: 900, w: 680, h: 980, r: 300 };
function windowSub(ctx, s) { // the window outline as a subpath, clockwise
  const w = WIN.w * s, h = WIN.h * s, r = WIN.r * s, x = WIN.cx - w / 2, y = WIN.cy - h / 2;
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function windowPath(ctx, s) { ctx.beginPath(); windowSub(ctx, s); }
function plane(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-2, -1); ctx.lineTo(-7, -13); ctx.lineTo(-3, -13); ctx.lineTo(6, -1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-2, 1); ctx.lineTo(-7, 13); ctx.lineTo(-3, 13); ctx.lineTo(6, 1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-13, -1); ctx.lineTo(-17, -6); ctx.lineTo(-15, -6); ctx.lineTo(-10, -1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-13, 1); ctx.lineTo(-17, 6); ctx.lineTo(-15, 6); ctx.lineTo(-10, 1); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function windowSeat(ctx, t) {
  if (t >= 1.75) return;
  const dive = prog(t, 0.95, 0.8, easeIn), s = 1 + dive * 5.5;
  // clouds rushing past during the dive, outside the window
  if (t > 0.9) {
    ctx.save(); ctx.fillStyle = '#FFFFFF';
    const k = prog(t, 0.9, 0.85, easeIn);
    [[-260, -340, 1.6], [250, -120, 2.0], [-180, 260, 1.8], [300, 420, 1.4], [0, 40, 2.4]].forEach(([dx, dy, sc], i) => {
      const kk = clamp(k * 1.15 - i * 0.04);
      ctx.globalAlpha = 0.95 * (1 - prog(t, 1.45, 0.3));
      cloud(ctx, WIN.cx + dx * (0.6 + kk * 3.2), WIN.cy + dy * (0.6 + kk * 3.2), sc * (0.5 + kk * 4));
    });
    ctx.restore();
  }
  // the cabin wall with the window cut out
  ctx.save();
  ctx.beginPath(); // the wall, counterclockwise, so the window is a hole
  ctx.moveTo(-10, -10); ctx.lineTo(-10, H + 10); ctx.lineTo(W + 10, H + 10); ctx.lineTo(W + 10, -10); ctx.closePath();
  windowSub(ctx, s);
  ctx.fillStyle = '#EFE8D8'; ctx.fill();
  ctx.strokeStyle = '#E3D9C3'; ctx.lineWidth = 64 * s; windowPath(ctx, s * 1.045); ctx.stroke();
  ctx.strokeStyle = '#D2C7AE'; ctx.lineWidth = 16 * s; windowPath(ctx, s * 1.005); ctx.stroke();
  // the shade, pulled down, then lifting
  const lift = prog(t, 0.42, 0.5, easeInOut);
  if (lift < 1) {
    const w = WIN.w * s, h = WIN.h * s, top = WIN.cy - h / 2, bottom = top + h * (1 - lift);
    ctx.save(); windowPath(ctx, s); ctx.clip();
    ctx.fillStyle = '#F3E8D2'; ctx.fillRect(WIN.cx - w / 2, top, w, bottom - top);
    ctx.fillStyle = 'rgba(80,60,30,0.07)';
    for (let y = bottom - 70; y > top; y -= 70) ctx.fillRect(WIN.cx - w / 2, y, w, 3);
    ctx.fillStyle = '#D2C7AE'; rr(ctx, WIN.cx - 70, bottom - 34, 140, 22, 11); ctx.fill();
    const off = bottom - (top + h);
    ctx.translate(0, off);
    spaced(ctx, 'NOW BOARDING', W / 2, 700, 'Jost', 32, RED, 0.24);
    setFont(ctx, 'Unbounded', 64); ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText('Rarest Finds', W / 2, 810);
    ctx.strokeStyle = NAVY; ctx.lineWidth = 3; ctx.setLineDash([3, 12]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(320, 890); ctx.lineTo(760, 890); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
    plane(ctx, 540, 890, 2.2, NAVY);
    spaced(ctx, `FLIGHT RF ${String(card.clip.day ?? 1).padStart(3, '0')} · WINDOW SEAT`, W / 2, 980, 'Jost', 26, NAVY, 0.14);
    ctx.restore();
  }
  ctx.restore();
}

function takeover(ctx, t) {
  const into = prog(t, T.take, 0.6, back);
  // gold field and turning rays
  ctx.fillStyle = '#F6C453'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 800, rot = (t - T.take) * 0.25;
  ctx.fillStyle = '#FBE08F'; ctx.globalAlpha = 0.75;
  for (let i = 0; i < 20; i++) {
    const a0 = rot + (i / 20) * Math.PI * 2, a1 = a0 + 0.155;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * 2400, cy + Math.sin(a0) * 2400); ctx.lineTo(cx + Math.cos(a1) * 2400, cy + Math.sin(a1) * 2400); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // confetti in the tier colors
  const colors = ['#CFC6B6', '#45C9A3', '#4F8FEA', '#A970F0', '#F6C453', '#F25C8C', '#FFFFFF'];
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const x0 = rnd() * W, sp = 260 + rnd() * 260, delay = rnd() * 0.8, spin = (rnd() - 0.5) * 8, kind = rnd() > 0.5, col = colors[i % colors.length];
    const tt = t - T.take - delay; if (tt < 0) continue;
    const y = -40 + tt * sp, x = x0 + Math.sin(tt * 2 + i) * 30;
    if (y > H + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin * tt); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(65,36,2,0.35)'; ctx.lineWidth = 2.4;
    if (kind) { ctx.fillRect(-14, -7, 28, 14); ctx.strokeRect(-14, -7, 28, 14); }
    else { ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(12, 0); ctx.lineTo(0, 15); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // the eyebrow
  ctx.globalAlpha = prog(t, T.take + 0.2, 0.4);
  spaced(ctx, card.clip.line.toUpperCase(), W / 2, 330, 'Fig800', fitSize(ctx, card.clip.line.toUpperCase(), 'Fig800', 31, 0.16, 900), '#6B4A0B', 0.16);
  // the big Legendary card
  const s2 = 2.2, cw = 220 * s2, ch = 304 * s2;
  ctx.save(); ctx.globalAlpha = Math.min(1, into * 1.4);
  ctx.translate(cx, cy); ctx.scale(0.55 + 0.45 * into, 0.55 + 0.45 * into); ctx.rotate((1 - into) * -0.12);
  const x = -cw / 2, y = -ch / 2;
  ctx.fillStyle = '#412402'; rr(ctx, x - 3 * s2, y - 3 * s2, cw + 6 * s2, ch + 6 * s2, 20 * s2); ctx.fill();
  ctx.globalAlpha *= 0.35; ctx.fillStyle = '#000'; rr(ctx, x, y + 4 * s2, cw, ch, 17.6 * s2); ctx.fill(); ctx.globalAlpha /= 0.35;
  ctx.fillStyle = '#F6C453'; rr(ctx, x, y, cw, ch, 17.6 * s2); ctx.fill();
  ctx.save(); rr(ctx, x, y, cw, ch, 17.6 * s2); ctx.clip(); ctx.globalAlpha *= 0.55;
  const drift = (t - T.take) * 40;
  for (let i = 0; i < 26; i++) { const ox = x - ch + i * 35.2 * s2 * 0.5 + drift; ctx.fillStyle = HOLO[i % 5];
    ctx.beginPath(); ctx.moveTo(ox, y + ch); ctx.lineTo(ox + ch, y); ctx.lineTo(ox + ch + 19.4 * s2 * 0.5, y); ctx.lineTo(ox + 19.4 * s2 * 0.5, y + ch); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const px = x + 13.2 * s2, py = y + 13.2 * s2, pw = 193.6 * s2, ph = 200.6 * s2;
  ctx.fillStyle = CREAM; rr(ctx, px, py, pw, ph, 10.6 * s2); ctx.fill();
  ctx.save(); rr(ctx, px, py, pw, ph, 10.6 * s2); ctx.clip(); ctx.globalAlpha *= 0.38; ctx.fillStyle = '#FFF';
  ctx.beginPath(); ctx.moveTo(px + 101 * s2, py); ctx.lineTo(px + 163 * s2, py); ctx.lineTo(px + 66 * s2, py + ph); ctx.lineTo(px + 4 * s2, py + ph); ctx.closePath(); ctx.fill(); ctx.restore();
  spaced(ctx, 'OUR PICK', 0, y + 73 * s2, 'Fig800', 11.4 * s2, '#6A5440', 0.15);
  setFont(ctx, 'Unbounded', Math.min(26.7 * s2, 9.2 * s2 * 26 / Math.max(6, labelFor(pickName).length))); ctx.fillStyle = '#412402'; ctx.textAlign = 'center';
  ctx.fillText(labelFor(pickName), 0, y + 139 * s2);
  setFont(ctx, 'Unbounded', 23.1 * s2); ctx.fillText(pickTier.name.toUpperCase(), 0, y + 251.7 * s2);
  setFont(ctx, 'BigShoulders', 33 * s2); ctx.fillText('+' + fmt(pickTier.pts), 0, y + 289.6 * s2);
  ctx.restore();
  const sp = prog(t, T.take + 0.5, 0.4, back);
  if (sp > 0) { sparkle(ctx, cx + cw / 2 - 4, cy - ch / 2 + 6, 3.0 * sp, '#412402'); sparkle(ctx, cx - cw / 2 + 12, cy + ch / 2 - 10, 2.2 * sp, '#412402'); }
  // the fact
  ctx.globalAlpha = prog(t, T.take + 0.7, 0.4);
  const e = para(ctx, card.clip.fact || card.fact, 520, 1262, 'Fig800', 44, '#412402', 700, 1.2);
  para(ctx, card.clip.sub || card.sub, 520, e + 58, 'Fig600', 34, '#6B4A0B', 700, 1.25);
  ctx.globalAlpha = 1;
}
function ending(ctx, t) {
  wall(ctx);
  const a = prog(t, T.end, 0.4);
  lockup(ctx, 300, 1.25, a);
  const xs = [-136, -68, 0, 68, 136], ys = [286, 276, 272, 276, 286], rots = [-7, -3.5, 0, 3.5, 7], order = ['r', 'u', 'e', 'l', 'c'];
  order.forEach((k, i) => {
    const p = prog(t, T.end + 0.25 + i * 0.09, 0.5, back);
    if (p <= 0) return;
    ctx.globalAlpha = Math.min(1, p * 1.5);
    lootCard(ctx, TIER[k], W / 2 + xs[i] * 2.45, 600 + (ys[i] - 272) * 2.45 + 230 + (1 - p) * 140, 2.45, rots[i] * p);
  });
  ctx.globalAlpha = prog(t, T.end + 0.9, 0.4);
  setFont(ctx, 'Fig700', 52); ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.fillText('Can you find a rarer one?', W / 2, 1100);
  setFont(ctx, 'Fig600', 36); ctx.fillStyle = MUTED; ctx.fillText('Five new map cards every day. Free.', W / 2, 1158);
  const by = 1206;
  ctx.fillStyle = '#A9822F'; rr(ctx, 200, by + 6, 680, 136, 40); ctx.fill();
  ctx.fillStyle = GOLD; rr(ctx, 200, by, 680, 136, 40); ctx.fill();
  setFont(ctx, 'Fig800', 48); ctx.fillStyle = '#3A2405'; ctx.fillText('Play today’s five', W / 2, by + 84);
  setFont(ctx, 'Fig700', 38); ctx.fillStyle = '#D8B979'; ctx.fillText('gamenightroom.com/daily', W / 2, by + 214);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- one frame
function draw(ctx, t) {
  if (t >= T.end) ending(ctx, t);
  else if (t >= T.take) takeover(ctx, t);
  else {
    const c = camAt(t);
    drawMap(ctx, t, c);
    clouds(ctx, t);
    if (STYLE === 'C') windowSeat(ctx, t);
    if (STYLE === 'B') floating(ctx, t);
    else if (t >= T.ui) gameScreen(ctx, t);
    drawPin(ctx, t, c);
    if (t >= T.wipe) { // the gold wipe into the Legendary takeover, from the pin
      const p = pinAt(t), [x, y] = toScreen(projection([p.lon, p.lat]), c);
      ctx.fillStyle = '#F6C453'; ctx.beginPath(); ctx.arc(x, y, prog(t, T.wipe, T.take - T.wipe, easeInOut) * 2300, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (t >= T.end - 0.25 && t < T.end + 0.25) { // a quick cut into the ending
    ctx.globalAlpha = 1 - Math.abs(t - T.end) / 0.25; ctx.fillStyle = WALL; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.06; ctx.drawImage(grain, 0, 0); ctx.restore();
  if (argv.includes('--guides')) {
    ctx.save(); ctx.fillStyle = 'rgba(255,0,0,0.28)';
    ctx.fillRect(0, 0, W, 230); ctx.fillRect(0, 1620, W, H - 1620); ctx.fillRect(0, 230, SAFE.l, 1390); ctx.fillRect(SAFE.r, 230, W - SAFE.r, 670);
    ctx.fillRect(SAFE.rBand, 900, W - SAFE.rBand, 720); ctx.restore();
  }
}

// ---------------------------------------------------------------- output
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) {
    draw(ctx, s);
    fs.writeFileSync(path.join(out, `${STYLE}-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png'));
  }
  console.log('stills done');
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp],
    { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(T.fin * FPS);
  for (let i = 0; i < frames; i++) {
    draw(ctx, i / FPS);
    if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    if (argv.includes('--silent')) { fs.renameSync(tmp, out); console.log('rendered (silent)', out, frames, 'frames'); return; }
    // the soundtrack: original music and effects timed to this clip (audio.py), then muxed in
    const base = out.replace(/\.mp4$/, ''), evFile = base + '.events.json', wav = base + '.wav', tmp2 = base + '.mux.mp4';
    fs.writeFileSync(evFile, JSON.stringify({ style: STYLE, duration: T.fin, T, hovers: hoverChanges() }));
    const here = path.dirname(new URL(import.meta.url).pathname);
    const a = spawnSync('python3', [path.join(here, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out);
    for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames, with sound');
  });
}
function hoverChanges() { // when the luggage tag switches country, for the tick sound
  const out = []; let prev = null;
  for (let t = T.land + 0.15; t <= T.lock; t += 1 / FPS) {
    const n = hoverAt(pinAt(t));
    if (prev !== null && n !== prev) out.push(+t.toFixed(3));
    prev = n;
  }
  return out;
}
