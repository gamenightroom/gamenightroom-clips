// GameNightRoom · new clip formats (Dec 5), built on the Rarest Finds clip renderer v5 (render.mjs).
// --style E easy trivia (default from Dec 6) · T beat the clock · F fail of the day · U unfinished reveal · L tier list · K obvious answers lose · IG Instagram carousel (PNG slides)
// node formats.mjs <post.json> <out.mp4> --style T   ·   node formats.mjs <post.json> <outdir> --style IG
// Original header follows.
// GameNightRoom · Rarest Finds clip renderer v5.
// --style C: the window seat in the Rarest Finds 2 look (Dec 3). --style Q: "Guess the rarest" (Dec 3), built for retention.
// node render3.mjs <card.json> <out.mp4> --style A
// node render3.mjs <card.json> <outdir> --style A --stills 1,5,10
import { createCanvas, GlobalFonts, Path2D, loadImage } from '@napi-rs/canvas';
import { geoNaturalEarth1, geoPath, geoGraticule, geoContains, geoBounds, geoCentroid, geoArea, geoDistance } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const W = 1080, H = 1920, FPS = 30;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('unbounded/800ExtraBold/Unbounded_800ExtraBold.ttf', 'Unbounded');
font('figtree/500Medium/Figtree_500Medium.ttf', 'Fig500');
font('figtree/600SemiBold/Figtree_600SemiBold.ttf', 'Fig600');
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
font('big-shoulders-display/BigShouldersDisplay_900Black.ttf', 'BigShoulders');
font('jost/600SemiBold/Jost_600SemiBold.ttf', 'Jost');
font('jost/700Bold/Jost_700Bold.ttf', 'Jost7');
font('jost/500Medium/Jost_500Medium.ttf', 'Jost5');
font('yellowtail/400Regular/Yellowtail_400Regular.ttf', 'Yellowtail');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const [cardFile, out] = argv;
const STYLE = (opt('--style') || 'A').toUpperCase();
const QFAM = ['Q', 'T', 'E', 'F', 'U', 'L', 'K', 'IG'].includes(STYLE);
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
// Rarest Finds 2 (Dec 3): a wrong try, the lock, then the take-off; no answer map, no takeover
{
  const pickT = (card.answers.find((a) => a.map === card.clip.pick) || {}).tier || 'l';
  const climbDur = { c: 1.2, u: 1.4, r: 1.6, e: 1.8, l: 2.2 }[pickT];
  const lock = card.clip.lock ?? 6.1;
  Object.assign(T, { try: card.clip.try ?? null, lock, zoomOut: 999, reveal: 999, wipe: 999, take: 999,
    climb0: lock + 0.75, climb1: lock + 0.75 + climbDur });
  T.card = T.climb1 + 0.05; T.end = T.card + 3.4; T.fin = T.end + 4.2;
}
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
const HEAD = STYLE === 'B' ? 0 : 495;          // the header bar (its top 230 px sit under the apps' own bars)
const FLOOR_Y = STYLE === 'B' ? H : 1330;      // where the floor starts (the apps' captions cover y > ~1620)
const MAPH = FLOOR_Y;                           // the map runs from the top to the floor
const VIEW = STYLE === 'B'
  ? { x0: 130, x1: W - 130, y0: 520, y1: 1460 }
  : { x0: 120, x1: 840, y0: HEAD + 90, y1: FLOOR_Y - 70 };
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
// ---------------------------------------------------------------- style Q: the common picks and the map's centre (before the projection)
function mainPoint(f) { // the centre of a country's largest piece (so France is France, not its overseas parts)
  if (f.geometry.type !== 'MultiPolygon') return geoCentroid(f);
  let best = null, ba = -1;
  for (const coords of f.geometry.coordinates) { const g = { type: 'Polygon', coordinates: coords }; const a = geoArea(g); if (a > ba) { ba = a; best = g; } }
  return geoCentroid(best);
}
const Q_PICK_LL = (() => { const p = card.clip.path[card.clip.path.length - 1]; return [p.lon, p.lat]; })();
const QC0 = (() => { // up to three common picks, spread out and away from the pick
  if (!QFAM) return [];
  const pool = (card.clip.common || card.answers.filter((a) => a.tier === 'c').map((a) => a.map))
    .filter((n) => n !== card.clip.pick && byName0.get(n))
    .map((n) => ({ name: n, ll: (card.clip.commonPts && card.clip.commonPts[n]) || mainPoint(byName0.get(n).f) }));
  const chosen = [], anchors = [Q_PICK_LL];
  while (chosen.length < Math.min(card.clip.maxCommon ?? 3, pool.length)) {
    let best = null, bd = -1;
    for (const p of pool) {
      if (chosen.includes(p)) continue;
      const d = Math.min(...anchors.map((a) => geoDistance(a, p.ll)));
      if (d > bd) { bd = d; best = p; }
    }
    if (chosen.length >= 2 && bd < (card.clip.minSep ?? 0.6)) break; // a third pick only if it is ~3,800 km from the others
    chosen.push(best); anchors.push(best.ll);
  }
  return chosen;
})();
function qCenterLon() { // centre the map so the farthest pin is as close to the middle as it can be, leaning toward the usual Atlantic-centred view
  const lons = [...QC0.map((c) => c.ll[0]), Q_PICK_LL[0]];
  const off = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };
  let best = 10, bs = Infinity;
  for (let Lc = -180; Lc < 180; Lc += 1) {
    const score = Math.max(...lons.map((l) => off(l, Lc))) + 0.35 * off(Lc, 10);
    if (score < bs) { bs = score; best = Lc; }
  }
  return best;
}
const L = QFAM ? qCenterLon() : (card.clip.revealLon ?? geoCentroid(byName0.get(pickName).f)[0]);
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
    if (x) { ctx.fillStyle = '#F3DFA2'; ctx.fill(x.path); }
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
function drawPinV3(ctx, t, c) {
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
function gameScreenV3(ctx, t) {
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
function endingV3(ctx, t) {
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
function drawV3(ctx, t) {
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


// ================================================================ Rarest Finds 2 (Dec 3): the card, the retry, the take-off
// Layout in video pixels, inside the apps' safe zone. The board is 402 x 660; its parts are scaled ~2.35x.
const RF2 = {
  bar: { y: 230, h: 150 },          // top bar: ✕, FLIGHT n OF 5 + pips, ALTITUDE
  sub: { y: 380, h: 115 },          // card only: eyebrow, prompt (Yellowtail), timer ring
  stage: { y: 495, b: 1330 },       // the map; the reveal scene fills from the top bar down
  floor: 1330,                      // bottom bar (navy) with the red button
  btn: { x: 208, y: 1366, w: 664, h: 118 }
};
const SKY = '#8FC7E8', BTN_RED = '#C8322B', PIN_HL = '#F3DFA2';
const TIER_TEXT = { c: '#6A6152', u: '#11745A', r: '#2559B8', e: '#6A33C2', l: '#8A5D00' };
const SCENE_IMG = {};
for (const k of ['J6', 'J7']) SCENE_IMG[k] = await loadImage(fs.readFileSync(path.join(HERE, 'assets', `scene-${k}.png`)));
const SCENES = [
  { from: 35000, to: 44999, img: 'J6', level: 'Cruising altitude' },
  { from: 45000, to: 50000, img: 'J7', level: 'Next to the sun' }
];
const sceneIdx = (ft) => (ft >= 45000 ? 1 : 0);
const FROM_FT = card.clip.fromFt ?? 37500, TO_FT = FROM_FT + pickTier.pts * 10;
const PRIOR = card.clip.prior ?? ['l', 'e', 'l', 'l'];   // the four earlier flights' tiers (37,500 ft)
const T_CROSS = (() => { // when the count crosses into the next scene
  if (sceneIdx(FROM_FT) === sceneIdx(TO_FT)) return null;
  // invert the eased count numerically
  for (let i = 0; i <= 400; i++) { const p = i / 400; if (FROM_FT + (TO_FT - FROM_FT) * easeInOut(p) >= 45000) return T.climb0 + p * (T.climb1 - T.climb0); }
  return null;
})();
T.cross = T_CROSS;
const ftAt = (t) => Math.round((FROM_FT + (TO_FT - FROM_FT) * easeInOut((t - T.climb0) / (T.climb1 - T.climb0))) / 10) * 10;
const fmtFt = (ft) => ft.toLocaleString('en-US') + ' ft';
const displayName = (name) => LABEL[name] || SHORT[name] || name;
const tryName = T.try != null ? hoverAt(pinAt(T.try)) : null;
if (T.try != null && (!tryName || answerOf.has(tryName))) throw new Error('clip.try must land on a country that is not a right answer (got ' + tryName + ')');

function jost(ctx, w, size) { ctx.font = `${size}px ${w === 700 ? 'Jost7' : w === 500 ? 'Jost5' : 'Jost'}`; }
function spacedJ(ctx, text, x, y, w, size, color, em, align = 'center') {
  jost(ctx, w, size); ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const chars = [...text], ws = chars.map((c) => ctx.measureText(c).width), sp = size * em;
  const total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + sp; });
  return total;
}
const measureJ = (ctx, text, w, size, em) => { jost(ctx, w, size); const ch = [...text]; return ch.reduce((a, c) => a + ctx.measureText(c).width, 0) + size * em * (ch.length - 1); };

// ---------------------------------------------------------------- the pin and the arrow luggage tag (board H1)
function drawPin(ctx, t, c) {
  if (t < T.drop || t >= T.lock + 0.65) return;
  const fadeOut = 1 - prog(t, T.lock + 0.25, 0.4, easeInOut);
  const p = pinAt(t);
  const [x, gy] = toScreen(projection([p.lon, p.lat]), c);
  const f = clamp((t - T.drop) / (T.land - T.drop)), g = f * f;
  const scale = lerp(2.6, 1, g), y = gy - (1 - g) * (gy + 260);
  const u = t - T.land, sq = u < 0 ? 0 : u < 0.08 ? u / 0.08 : u < 0.32 ? 1 - easeOut((u - 0.08) / 0.24) : 0;
  ctx.save(); ctx.globalAlpha = fadeOut;
  for (const k of [0, 0.16]) {
    const v = (t - T.land - k) / 0.75;
    if (v > 0 && v < 1) { ctx.globalAlpha = fadeOut * 0.6 * (1 - v); ctx.strokeStyle = NAVY; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(x, gy, 22 + easeOut(v) * 140, 0, Math.PI * 2); ctx.stroke(); }
  }
  ctx.globalAlpha = fadeOut * 0.18 * g; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, gy + 7, 21, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = fadeOut;
  ctx.save(); ctx.translate(x, y + 19); ctx.scale(scale * (1 + 0.24 * sq), scale * (1 - 0.24 * sq)); ctx.translate(0, -19);
  ctx.fillStyle = NAVY; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 7.5; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (t < T.land + 0.12) { ctx.restore(); return; }
  // the tag: the country under the pin, then BOARDED once locked
  const boarded = t >= T.lock;
  const name = hoverAt(p);
  if (!name && !boarded) { ctx.restore(); return; }
  const label = boarded ? 'BOARDED' : tagLabel(name);
  const a = prog(t, T.land + 0.12, 0.2);
  let fs = 26, tw = measureJ(ctx, label, 700, fs, 0.1);
  const rb = gy - 52 > SAFE.bandTop ? SAFE.rBand : SAFE.r;
  let w = tw + 74; const h = 56;
  let flip = x + 33 + w > rb;
  if (flip && x - 33 - w < SAFE.l) { flip = (rb - x) < (x - SAFE.l); while (fs > 18 && tw + 74 > (flip ? x - 33 - SAFE.l : rb - x - 33)) { fs--; tw = measureJ(ctx, label, 700, fs, 0.1); } w = tw + 74; }
  const tipX = flip ? x - 33 : x + 33, ty = gy - 80, cy = ty + h / 2, dir = flip ? -1 : 1;
  ctx.globalAlpha = fadeOut * a;
  ctx.beginPath();
  ctx.moveTo(tipX, cy); ctx.lineTo(tipX + dir * 23, ty); ctx.lineTo(tipX + dir * w, ty); ctx.lineTo(tipX + dir * w, ty + h); ctx.lineTo(tipX + dir * 23, ty + h); ctx.closePath();
  ctx.fillStyle = boarded ? NAVY : LAND; ctx.fill(); ctx.strokeStyle = NAVY; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = boarded ? LAND : NAVY; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tipX + dir * 28, cy, 6, 0, Math.PI * 2); ctx.stroke();
  spacedJ(ctx, label, flip ? tipX - w + 12 : tipX + 46, cy + fs * 0.36, 700, fs, boarded ? LAND : NAVY, 0.1, 'left');
  ctx.restore();
}

// ---------------------------------------------------------------- the header (board H1 / I5) and the bottom bar
function pips(ctx, cx, y, currentFilled) {
  const s = 2.35, size = 16 * s, offs = [-44, -22, 0, 22, 44].map((o) => o * s);
  PRIOR.forEach((k, i) => { ctx.fillStyle = TIER[k].body; rr(ctx, cx + offs[i] - size / 2, y, size, size, 4 * s); ctx.fill(); ctx.strokeStyle = LAND; ctx.lineWidth = 1.4 * s; ctx.stroke(); });
  const cs = currentFilled ? size : 14 * s, cxx = cx + offs[4] - cs / 2, cyy = y + (size - cs) / 2;
  if (currentFilled) { ctx.fillStyle = pickTier.body; rr(ctx, cxx, cyy, cs, cs, 4 * s); ctx.fill(); ctx.strokeStyle = LAND; ctx.lineWidth = 1.4 * s; ctx.stroke(); }
  else { ctx.strokeStyle = LAND; ctx.lineWidth = 2.2 * s; rr(ctx, cxx, cyy, cs, cs, 3.5 * s); ctx.stroke(); }
}
function topBar(ctx, t, offY = 0) {
  const { y, h } = RF2.bar;
  ctx.save(); ctx.translate(0, offY);
  ctx.fillStyle = FOH; ctx.fillRect(0, -offY - 10, W, y + h + offY + 10);
  // ✕
  ctx.strokeStyle = LAND; ctx.lineWidth = 5.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(80, y + 62); ctx.lineTo(108, y + 90); ctx.moveTo(108, y + 62); ctx.lineTo(80, y + 90); ctx.stroke(); ctx.lineCap = 'butt';
  spacedJ(ctx, 'FLIGHT 5 OF 5', W / 2, y + 62, 600, 25, SKY, 0.21);
  pips(ctx, W / 2, y + 84, t >= T.card);
  spacedJ(ctx, 'ALTITUDE', 1000, y + 64, 600, 21, SKY, 0.18, 'right');
  const ft = t < T.climb0 ? FROM_FT : t >= T.climb1 ? TO_FT : ftAt(t);
  spacedJ(ctx, fmtFt(ft), 1000, y + 108, 700, 36, LAND, 0, 'right');
  ctx.restore();
}
let _pf2 = null;
function promptFit2(ctx) { // Yellowtail, one line, shrink to fit left of the timer
  if (_pf2) return _pf2;
  let size = 50;
  while (size > 30) { ctx.font = `${size}px Yellowtail`; if (ctx.measureText(card.prompt).width <= 790) break; size -= 1; }
  return (_pf2 = size);
}
function subHeader(ctx, t, alpha) {
  if (alpha <= 0) return;
  const { y, h } = RF2.sub;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = FOH; ctx.fillRect(0, y, W, h); ctx.fillStyle = '#30467A'; ctx.fillRect(0, y + h - 2, W, 2);
  const eb = card.eyebrow.toUpperCase();
  spacedJ(ctx, eb, 76, y + 44, 600, Math.min(24, 24 * 780 / Math.max(1, measureJ(ctx, eb, 600, 24, 0.2))), SKY, 0.2, 'left');
  ctx.font = `${promptFit2(ctx)}px Yellowtail`; ctx.fillStyle = LAND; ctx.textAlign = 'left'; ctx.fillText(card.prompt, 76, y + 98);
  // the timer ring, counting the card's 30 seconds (it keeps running through a wrong try)
  const left = 30 * (1 - clamp((t - T.land) / (T.lock - T.land) * (30 - 9) / 30)); // ends near 0:09 at the lock
  const shown = t < T.land ? 30 : Math.ceil(left);
  const cx = 958, cy = y + 56, r = 40;
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(251,246,234,0.22)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = LAND; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (shown / 30)); ctx.stroke(); ctx.lineCap = 'butt';
  jost(ctx, 700, 29); ctx.fillStyle = LAND; ctx.textAlign = 'center'; ctx.fillText('0:' + String(shown).padStart(2, '0'), cx, cy + 10);
  ctx.restore();
}
function bottomBar(ctx, t, offY = 0) {
  ctx.save(); ctx.translate(0, offY);
  ctx.fillStyle = FOH; ctx.fillRect(0, RF2.floor, W, H - RF2.floor + 10);
  const { x, y, w, h } = RF2.btn;
  const pressed = (T.try != null && t >= T.try && t < T.try + 0.15) || (t >= T.lock && t < T.lock + 0.15);
  const label = t >= T.card ? 'See your flight' : 'Lock in pin';
  const dim = t >= T.lock && t < T.card; // the button is dimmed while the climb runs
  ctx.globalAlpha = dim ? 0.55 : 1;
  ctx.fillStyle = BTN_RED; rr(ctx, x, y + (pressed ? 4 : 0), w, h, 34); ctx.fill();
  ctx.font = '42px Fig800'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + 15 + (pressed ? 4 : 0));
  ctx.restore();
}
function retryPill(ctx, t) {
  if (T.try == null) return;
  const a = prog(t, T.try + 0.05, 0.15) * (1 - prog(t, T.try + 1.95, 0.2));
  if (a <= 0) return;
  const text = `${displayName(tryName)} isn’t on the list · try again`;
  let size = 30; while (size > 20 && measureJ(ctx, text, 700, size, 0) > 760) size--;
  const w = measureJ(ctx, text, 700, size, 0) + 72, h = 76, x = (W - w) / 2, y = RF2.stage.y + 40 + (1 - a) * -16;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(11,21,48,0.25)'; rr(ctx, x, y + 6, w, h, h / 2); ctx.fill();
  ctx.fillStyle = BTN_RED; rr(ctx, x, y, w, h, h / 2); ctx.fill();
  jost(ctx, 700, size); ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(text, W / 2, y + h / 2 + size * 0.36);
  ctx.restore();
}

// ---------------------------------------------------------------- the take-off: scene, plane, altitude, result card
const TRAIL = { sx: -20, sy: 1642, ex: 720, ey: 760 }; // 40° from vertical
function drawScene(ctx, t) {
  const pc = easeInOut((t - T.climb0) / (T.climb1 - T.climb0));
  const offY = -128 - 140 * (1 - pc); // the camera rises: the art moves down
  const ft = t < T.climb0 ? FROM_FT : t >= T.climb1 ? TO_FT : ftAt(t);
  const i0 = sceneIdx(FROM_FT);
  const imgA = SCENE_IMG[SCENES[i0].img];
  // sky above the art: the art's own top colour
  ctx.fillStyle = SCENES[i0].img === 'J7' ? '#070E26' : '#10275A'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(imgA, 0, offY, W, 1773);
  if (T.cross != null) {
    const k = clamp((t - T.cross) / 0.4 + 0.5);
    if (k > 0) { ctx.globalAlpha = k; ctx.fillStyle = '#070E26'; ctx.fillRect(0, 0, W, Math.max(0, offY)); ctx.drawImage(SCENE_IMG[SCENES[1].img], 0, offY, W, 1773); ctx.globalAlpha = 1; }
  }
  return ft;
}
function planeShape(ctx, x, y, rotDeg, s, color = '#FFFFFF') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotDeg * Math.PI / 180); ctx.scale(s, s); ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.bezierCurveTo(1, -9, 1.6, -8, 1.6, -6.5); ctx.lineTo(1.6, -2.5); ctx.lineTo(8.5, 1.5); ctx.lineTo(8.5, 3.5); ctx.lineTo(1.6, 1.5);
  ctx.lineTo(1.4, 5.5); ctx.lineTo(3.6, 7.3); ctx.lineTo(3.6, 8.8); ctx.lineTo(0, 7.8); ctx.lineTo(-3.6, 8.8); ctx.lineTo(-3.6, 7.3); ctx.lineTo(-1.4, 5.5);
  ctx.lineTo(-1.6, 1.5); ctx.lineTo(-8.5, 3.5); ctx.lineTo(-8.5, 1.5); ctx.lineTo(-1.6, -2.5); ctx.lineTo(-1.6, -6.5); ctx.bezierCurveTo(-1.6, -8, -1, -9, 0, -9); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function shadowText(ctx, draw) { ctx.save(); ctx.shadowColor = 'rgba(7,14,38,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3; draw(); ctx.restore(); }
function takeoff(ctx, t) {
  const ft = drawScene(ctx, t);
  const pc = easeInOut((t - T.climb0) / (T.climb1 - T.climb0));
  const u = lerp(0.42, 1, pc);
  const px = lerp(TRAIL.sx, TRAIL.ex, u), py = lerp(TRAIL.sy, TRAIL.ey, u);
  const appear = prog(t, T.lock + 0.4, 0.35);
  // Legendary: a soft gold glow behind the plane
  if (pickTier.k === 'l') {
    const ga = prog(t, T.climb0, 0.6) * appear;
    const g = ctx.createRadialGradient(px, py, 0, px, py, 400);
    g.addColorStop(0, 'rgba(255,233,168,0.95)'); g.addColorStop(0.35, 'rgba(246,196,83,0.7)'); g.addColorStop(1, 'rgba(246,196,83,0)');
    ctx.globalAlpha = ga; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 400, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  // the dashed trail and the plane
  ctx.save(); ctx.globalAlpha = 0.9 * appear; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.setLineDash([27, 24]);
  ctx.beginPath(); ctx.moveTo(TRAIL.sx, TRAIL.sy); ctx.lineTo(px - (TRAIL.ex - TRAIL.sx) * 0.03, py - (TRAIL.ey - TRAIL.sy) * 0.03); ctx.stroke(); ctx.restore();
  ctx.globalAlpha = appear; planeShape(ctx, px, py, 40, 8.6); ctx.globalAlpha = 1;
  // the words: LEGENDARY, the altitude, the level line
  const ta = prog(t, T.lock + 0.45, 0.3);
  ctx.save(); ctx.globalAlpha = ta;
  if (pickTier.k === 'l') { const la = prog(t, T.climb0, 0.3); ctx.globalAlpha = ta * la; shadowText(ctx, () => spacedJ(ctx, 'LEGENDARY', W / 2, 478, 700, 34, '#F6C453', 0.36)); ctx.globalAlpha = ta; }
  shadowText(ctx, () => { jost(ctx, 700, 134); ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(fmtFt(ft), W / 2, 618); });
  const level = SCENES[sceneIdx(ft)].level;
  shadowText(ctx, () => { ctx.font = '68px Yellowtail'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(level, W / 2, 712); });
  ctx.restore();
  // the result card slides up
  if (t >= T.card) {
    const s = easeOut((t - T.card) / 0.3);
    const x = 70, w = 802, h = 270, y = lerp(RF2.floor + 20, 1040, s);
    ctx.save();
    ctx.fillStyle = LAND; rr(ctx, x, y, w, h, 30); ctx.fill();
    ctx.save(); rr(ctx, x, y, w, h, 30); ctx.clip(); ctx.fillStyle = pickTier.body; ctx.fillRect(x, y, w, 64); ctx.restore();
    ctx.strokeStyle = NAVY; ctx.lineWidth = 3.8; rr(ctx, x, y, w, h, 30); ctx.stroke();
    const head = `${displayName(pickName).toUpperCase()} · ${pickTier.name.toUpperCase()}`;
    let hs = 26; while (hs > 18 && measureJ(ctx, head, 700, hs, 0.15) > w - 60) hs--;
    spacedJ(ctx, head, x + 30, y + 44, 700, hs, NAVY, 0.15, 'left');
    jost(ctx, 700, 64); ctx.fillStyle = NAVY; ctx.textAlign = 'left'; ctx.fillText('+' + pickTier.pts.toLocaleString('en-US'), x + 30, y + 142);
    jost(ctx, 700, 34); ctx.fillStyle = TIER_TEXT[pickTier.k]; ctx.textAlign = 'right'; ctx.fillText('▲ ' + fmtFt(pickTier.pts * 10), x + w - 30, y + 140);
    jost(ctx, 500, 27); ctx.fillStyle = NAVY; ctx.textAlign = 'left';
    const lines = wrap(ctx, card.clip.fact || card.fact, w - 60).slice(0, 2);
    lines.forEach((l, i) => ctx.fillText(l, x + 30, y + 198 + i * 34));
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the end card
function ending(ctx, t) {
  wall(ctx);
  const a = prog(t, T.end, 0.4);
  lockup(ctx, 300, 1.25, a);
  // the five tier pips with a plane climbing over them
  const s = 5.2, size = 16 * s, gap = 22 * s;
  ['c', 'u', 'r', 'e', 'l'].forEach((k, i) => {
    const p = prog(t, T.end + 0.25 + i * 0.08, 0.45, back);
    if (p <= 0) return;
    ctx.save(); ctx.globalAlpha = Math.min(1, p * 1.5);
    const cx = W / 2 + (i - 2) * gap, cy = 820 - i * 34 + (1 - p) * 60;
    ctx.translate(cx, cy); ctx.scale(p, p);
    ctx.fillStyle = TIER[k].body; rr(ctx, -size / 2, -size / 2, size, size, 4 * s); ctx.fill(); ctx.strokeStyle = LAND; ctx.lineWidth = 6; ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = Math.min(1, p * 1.5);
    spacedJ(ctx, TIER[k].name.toUpperCase(), W / 2 + (i - 2) * gap, 820 - i * 34 + size / 2 + 34, 700, 17, TIER[k].body, 0.1);
    ctx.globalAlpha = 1;
  });
  const fp = prog(t, T.end + 0.5, 1.4, easeInOut);
  if (fp > 0) {
    const sx = 120, sy = 900, ex = 960, ey = 620, px = lerp(sx, ex, fp), py = lerp(sy, ey, fp);
    ctx.save(); ctx.globalAlpha = 0.85; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5; ctx.setLineDash([18, 16]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(px, py); ctx.stroke(); ctx.restore();
    planeShape(ctx, px, py, 72, 5.2);
  }
  ctx.globalAlpha = prog(t, T.end + 0.9, 0.4);
  ctx.font = '54px Fig700'; ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.fillText('How high can you fly?', W / 2, 1100);
  ctx.font = '36px Fig600'; ctx.fillStyle = MUTED; ctx.fillText('Five new map cards every day. Free.', W / 2, 1158);
  const by = 1206;
  ctx.fillStyle = BTN_RED; rr(ctx, 208, by, 664, 128, 34); ctx.fill();
  ctx.font = '46px Fig800'; ctx.fillStyle = '#FFFFFF'; ctx.fillText('Play today’s five', W / 2, by + 81);
  jost(ctx, 600, 36); ctx.fillStyle = SKY; ctx.fillText('gamenightroom.com/daily', W / 2, by + 212);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- one frame
function draw(ctx, t) {
  if (t >= T.end) ending(ctx, t);
  else {
    const c = camAt(t);
    const sceneA = prog(t, T.lock + 0.25, 0.4, easeInOut); // the map cross-fades to the scene
    if (sceneA < 1) { drawMap(ctx, t, c); clouds(ctx, t); windowSeat(ctx, t); }
    if (sceneA > 0) { ctx.save(); ctx.globalAlpha = sceneA; takeoff(ctx, t); ctx.restore(); }
    if (t >= T.ui) {
      const ui = prog(t, T.ui, 0.35, easeOut);
      subHeader(ctx, t, prog(t, T.prompt, 0.3) * (1 - sceneA));
      topBar(ctx, t, -(1 - ui) * (RF2.bar.y + RF2.bar.h + 20));
      bottomBar(ctx, t, (1 - ui) * (H - RF2.floor + 20));
      retryPill(ctx, t);
    }
    drawPin(ctx, t, c);
  }
  if (t >= T.end - 0.25 && t < T.end + 0.25) {
    ctx.globalAlpha = 1 - Math.abs(t - T.end) / 0.25; ctx.fillStyle = WALL; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.06; ctx.drawImage(grain, 0, 0); ctx.restore();
  if (argv.includes('--guides')) {
    ctx.save(); ctx.fillStyle = 'rgba(255,0,0,0.28)';
    ctx.fillRect(0, 0, W, 230); ctx.fillRect(0, 1620, W, H - 1620); ctx.fillRect(0, 230, SAFE.l, 1390); ctx.fillRect(SAFE.r, 230, W - SAFE.r, 670);
    ctx.fillRect(SAFE.rBand, 900, W - SAFE.rBand, 720); ctx.restore();
  }
}

// ---------------------------------------------------------------- style Q: "Guess the rarest" (Dec 3)
// Built for retention. The question is on screen from frame 1, common picks drop in, then
// "Pause · guess the rarest" counts down 3-2-1, and the Legendary answer appears only at the end.
// The CTA stays on screen the whole time, and the last 0.35 s fades back to frame 1 so it loops.
const QL = { mapTop: 640, mapBot: 1350, cta: { x: 208, y: 1384, w: 664, h: 116 }, url: 1566 }; // everything centred on x 540; the CTA's right edge stops at the apps' buttons (x 872)
const QT = { pins: [0.45, 1.15, 1.85], fall: 0.45, cd0: 2.9, cd1: 5.9, roll: 5.9, rev: 6.6, fin: 9.8, loop: 0.35 };
QT.drop = QT.rev - 0.45; QT.card = QT.rev + 0.3;
const GOLD_T = '#F6C453', GOLD_D = '#8A5D00', GOLD_INK = '#412402';

const QC = (() => {
  const chosen = [...QC0].sort((a, b) => projection(a.ll)[0] - projection(b.ll)[0]);
  if (chosen.length === 2) QT.pins = [0.5, 1.3];
  if (chosen.length === 1) QT.pins = [0.7];
  return chosen.map((c, i) => ({ ...c, drop: QT.pins[i], land: QT.pins[i] + QT.fall, path: byName.get(c.name).path }));
})();

// cameras: everything that drops fits the map; at the reveal, push in on the pick
function fitCam(lls) {
  const pts = lls.map((ll) => projection(ll));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const box = { x0: 208, x1: 872, y0: QL.mapTop + 150, y1: QL.mapBot - 110 }; // centred on x 540; pins stay left of the apps' buttons
  const z = clamp(Math.min((box.x1 - box.x0) / Math.max(1, bx1 - bx0), (box.y1 - box.y0) / Math.max(1, by1 - by0)), 0.6, 7);
  const sx = (box.x0 + box.x1) / 2, sy = (box.y0 + box.y1) / 2;
  if (z > 1.15) return { z, fx: (bx0 + bx1) / 2, fy: (by0 + by1) / 2, sx, sy };
  // the whole world: centre it, then shrink until every pin sits inside the box
  const fx = W / 2, fy = (projection([L, 84])[1] + projection([L, -60])[1]) / 2;
  let zw = 1.15;
  for (const [px, py] of pts) {
    if (Math.abs(px - fx) > 1) zw = Math.min(zw, ((box.x1 - box.x0) / 2) / Math.abs(px - fx));
    if (Math.abs(py - fy) > 1) zw = Math.min(zw, ((box.y1 - box.y0) / 2) / Math.abs(py - fy));
  }
  return { z: clamp(zw, 0.55, 1.15), fx, fy, sx, sy };
}
const QCAM0 = fitCam([...QC.map((c) => c.ll), Q_PICK_LL]);
const QCAM1 = (() => {
  const z = clamp(QCAM0.z * 1.35, 1.7, 8), [px, py] = projection(Q_PICK_LL);
  return { z, fx: px, fy: py, sx: 540, sy: 1105 }; // the pick sits centred, below the result card
})();
function qCam(t) {
  const k = prog(t, QT.roll, QT.rev - QT.roll + 0.15, easeInOut);
  const c = mix(QCAM0, QCAM1, k);
  return { ...c, z: c.z * (1 + 0.035 * clamp(t / QT.fin)) };
}

function drawMapQ(ctx, t, c) {
  ctx.save();
  ctx.fillStyle = OCEAN; ctx.fillRect(0, 0, W, H);
  ctx.translate(c.sx, c.sy); ctx.scale(c.z, c.z); ctx.translate(-c.fx, -c.fy);
  const lw = (v) => v / c.z;
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = lw(2.2); ctx.stroke(grid);
  ctx.fillStyle = LAND; ctx.fill(landAll);
  for (const q of QC) { // common picks tint grey-beige as they land
    const p = prog(t, q.land, 0.3); if (p <= 0) continue;
    ctx.globalAlpha = p; ctx.fillStyle = TIER.c.tint; ctx.fill(q.path);
  }
  const g = prog(t, QT.rev, 0.3);
  if (g > 0) { // the pick turns gold, with a white flash
    const x = byName.get(pickName);
    ctx.globalAlpha = g; ctx.fillStyle = GOLD_T; ctx.fill(x.path);
    const fl = 1 - prog(t, QT.rev, 0.6); if (fl > 0) { ctx.globalAlpha = fl * 0.7; ctx.fillStyle = '#FFFFFF'; ctx.fill(x.path); }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = BORDER; ctx.lineWidth = lw(2.4); ctx.lineCap = 'round'; ctx.setLineDash([lw(0.3), lw(7)]); ctx.stroke(borders);
  ctx.setLineDash([]); ctx.lineCap = 'butt';
  ctx.strokeStyle = NAVY; ctx.lineWidth = lw(2.4); ctx.lineJoin = 'round'; ctx.stroke(coast);
  ctx.restore();
}

function qPin(ctx, t, drop, land, x, gy, big = 1, fill = NAVY) {
  if (t < drop) return;
  const f = clamp((t - drop) / (land - drop)), g = f * f;
  const scale = lerp(2.6, 1, g) * big, y = gy - (1 - g) * (gy + 260);
  const u = t - land, sq = u < 0 ? 0 : u < 0.08 ? u / 0.08 : u < 0.32 ? 1 - easeOut((u - 0.08) / 0.24) : 0;
  ctx.save();
  for (const k of [0, 0.16]) {
    const v = (t - land - k) / 0.75;
    if (v > 0 && v < 1) { ctx.globalAlpha = 0.6 * (1 - v); ctx.strokeStyle = fill; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(x, gy, 22 + easeOut(v) * 120 * big, 0, Math.PI * 2); ctx.stroke(); }
  }
  ctx.globalAlpha = 0.18 * g; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, gy + 7, 21 * big, 7 * big, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.translate(x, y + 19 * big); ctx.scale(scale * (1 + 0.24 * sq), scale * (1 - 0.24 * sq)); ctx.translate(0, -19);
  ctx.fillStyle = fill; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 7.5; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function qTag(ctx, x, gy, label, a, gold = false, fs0 = 26, taken = null) {
  if (a <= 0) return;
  let fs = fs0, tw = measureJ(ctx, label, 700, fs, 0.1);
  let w = tw + 74; const h = Math.round(fs0 * 2.15);
  const rbAt = (ty) => (ty + h > SAFE.bandTop ? SAFE.rBand : SAFE.r); // the tag's bottom edge, so a tag straddling y 900 stays left of the buttons
  const rectOf = (flip, dy) => { const ty = gy - 80 + dy, tipX = flip ? x - 33 : x + 33; return { x0: flip ? tipX - w : tipX, x1: flip ? tipX : tipX + w, y0: ty, y1: ty + h }; };
  const fits = (r) => r.x0 >= SAFE.l && r.x1 <= rbAt(r.y0) && r.y0 >= QL.mapTop + 8 && r.y1 <= QL.mapBot - 8;
  const clear = (r) => !taken || taken.every((q) => r.x1 + 10 < q.x0 || r.x0 - 10 > q.x1 || r.y1 + 8 < q.y0 || r.y0 - 8 > q.y1);
  let flip0 = x + 33 + w > rbAt(gy - 80);
  let pick = null;
  for (const dy of [0, -(h + 12), h + 12]) {
    for (const f of [flip0, !flip0]) { const r = rectOf(f, dy); if (fits(r) && clear(r)) { pick = { f, dy }; break; } }
    if (pick) break;
  }
  if (!pick) { // shrink to fit on the roomier side
    const flip = (rbAt(gy - 80) - x) < (x - SAFE.l);
    while (fs > 16 && tw + 74 > (flip ? x - 33 - SAFE.l : rbAt(gy - 80) - x - 33)) { fs--; tw = measureJ(ctx, label, 700, fs, 0.1); }
    w = tw + 74; pick = { f: flip, dy: 0 };
  }
  const flip = pick.f, dy = pick.dy;
  if (taken) taken.push(rectOf(flip, dy));
  const tipX = flip ? x - 33 : x + 33, ty = gy - 80 + dy, cy = ty + h / 2, dir = flip ? -1 : 1;
  ctx.save(); ctx.globalAlpha = a;
  if (dy !== 0) { ctx.strokeStyle = gold ? GOLD_INK : NAVY; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, gy - 22); ctx.lineTo(tipX, cy); ctx.stroke(); }
  ctx.beginPath();
  ctx.moveTo(tipX, cy); ctx.lineTo(tipX + dir * 23, ty); ctx.lineTo(tipX + dir * w, ty); ctx.lineTo(tipX + dir * w, ty + h); ctx.lineTo(tipX + dir * 23, ty + h); ctx.closePath();
  ctx.fillStyle = gold ? GOLD_T : LAND; ctx.fill(); ctx.strokeStyle = gold ? GOLD_INK : NAVY; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = gold ? GOLD_INK : NAVY; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tipX + dir * 28, cy, 6, 0, Math.PI * 2); ctx.stroke();
  spacedJ(ctx, label, flip ? tipX - w + 12 : tipX + 46, cy + fs * 0.36, 700, fs, gold ? GOLD_INK : NAVY, 0.1, 'left');
  ctx.restore();
}
const Q_HOOK = card.clip.hook || (() => { // "Drop a pin in any country with" + 'A "Z" in its name' → 'Name a country with a "Z" in its name'
  const tail = card.eyebrow.replace(/^drop a pin (in|on) any (country|place)\s*/i, '');
  const w0 = card.prompt.split(' ')[0];
  const low = /^(a|an|the)$/i.test(w0) || /(s|ed)$/.test(w0); // "Drives on the left" → "drives", "Portuguese is…" stays
  const p = low ? card.prompt.charAt(0).toLowerCase() + card.prompt.slice(1) : card.prompt;
  return `Name a country ${tail ? tail + ' ' : ''}${p}`;
})();
let _qh = null;
function qHookFit(ctx) {
  if (_qh) return _qh;
  for (let size = 86; size >= 52; size -= 2) {
    ctx.font = `${size}px Fig800`;
    const lines = wrap(ctx, Q_HOOK, 930);
    if (lines.length <= 2) return (_qh = { size, lines });
  }
  ctx.font = '52px Fig800';
  return (_qh = { size: 52, lines: wrap(ctx, Q_HOOK, 930).slice(0, 3) });
}
function qBalanced(ctx, text, maxW, nLines) { // the narrowest width that still gives the same number of lines, so lines come out even
  let lo = 200, hi = maxW, best = wrap(ctx, text, maxW);
  if (best.length !== nLines) return best;
  while (hi - lo > 4) { const mid = (lo + hi) / 2, l = wrap(ctx, text, mid); if (l.length <= nLines) { hi = mid; best = l; } else lo = mid; }
  return best;
}
function qHeader(ctx, t) {
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, QL.mapTop); ctx.fillStyle = '#30467A'; ctx.fillRect(0, QL.mapTop - 3, W, 3);
  // the platform's shared header: back, the GameNightRoom wordmark, menu
  ctx.save(); ctx.fillStyle = CREAM; ctx.strokeStyle = CREAM; ctx.font = '44px Fig900'; ctx.textAlign = 'center'; ctx.fillText('GameNightRoom', W / 2, 292);
  ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.moveTo(130, 277); ctx.lineTo(102, 277); ctx.moveTo(116, 263); ctx.lineTo(102, 277); ctx.lineTo(116, 291); ctx.stroke();
  for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.arc(960 + dx, 277, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  spacedJ(ctx, 'RAREST FINDS · TODAY’S DAILY', W / 2, 372, 600, 24, SKY, 0.22);
  let size = 74; ctx.font = `${size}px Fig800`;
  while (size > 50 && wrap(ctx, Q_HOOK, 900).length > 2) { size -= 2; ctx.font = `${size}px Fig800`; }
  const n = wrap(ctx, Q_HOOK, 900).length, lines = qBalanced(ctx, Q_HOOK, 900, n);
  const lh = Math.round(size * 1.12), top = lines.length === 1 ? 478 : 450;
  ctx.fillStyle = CREAM; ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * lh));
  const sub = t < QT.rev ? '…can you find the rarest one?' : 'The rarest one:';
  ctx.font = '56px Yellowtail'; ctx.fillStyle = GOLD_T; ctx.fillText(sub, W / 2, top + (lines.length - 1) * lh + 86);
}
function qCta(ctx, t) {
  ctx.fillStyle = FOH; ctx.fillRect(0, QL.mapBot, W, H - QL.mapBot); ctx.fillStyle = '#30467A'; ctx.fillRect(0, QL.mapBot, W, 3);
  const { x, y, w, h } = QL.cta;
  const pulse = 1 + 0.045 * Math.sin(Math.PI * clamp((t - (QT.rev + 0.9)) / 0.5));
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.fillStyle = BTN_RED; rr(ctx, x, y, w, h, 32); ctx.fill();
  const label = card.social ? 'Free daily map game · link in bio' : 'Today’s 5 are live · link in bio'; // social-only cards aren't today's 5 (Dec 7)
  let fs = 44; ctx.font = `${fs}px Fig800`; while (fs > 30 && ctx.measureText(label).width > w - 60) { fs--; ctx.font = `${fs}px Fig800`; }
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + fs * 0.36);
  ctx.restore();
  jost(ctx, 600, 32); ctx.fillStyle = SKY; ctx.textAlign = 'center'; ctx.fillText('gamenightroom.com/daily', x + w / 2, QL.url);
}
function qPill(ctx, text, x, y, fill, ink, size = 26) {
  const tw = measureJ(ctx, text, 700, size, 0.14), w = tw + 56, h = size * 2.1;
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, h / 2); ctx.fill();
  spacedJ(ctx, text, x + 28, y + h / 2 + size * 0.36, 700, size, ink, 0.14, 'left');
}
function qCountdown(ctx, t) {
  if (t < QT.cd0 - 0.2 || t > QT.cd1 + 0.35) return;
  const a = prog(t, QT.cd0 - 0.2, 0.25) * (1 - prog(t, QT.cd1, 0.3));
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a * 0.42; ctx.fillStyle = FOH; ctx.fillRect(0, QL.mapTop, W, QL.mapBot - QL.mapTop); ctx.restore();
  const cx = 540, cy = 990, r = 150;
  ctx.save(); ctx.globalAlpha = a;
  // the pill above
  const pt = 'PAUSE · GUESS THE RAREST', ps = 32, pw = measureJ(ctx, pt, 700, ps, 0.14) + 56;
  qPill(ctx, pt, cx - pw / 2, cy - r - 120, GOLD_T, GOLD_INK, ps);
  // the clock
  const k = clamp((t - QT.cd0) / (QT.cd1 - QT.cd0)), n = Math.max(1, 3 - Math.floor((t - QT.cd0)));
  ctx.fillStyle = LAND; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = BTN_RED; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r - 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke(); ctx.lineCap = 'butt';
  const beat = (t - QT.cd0) % 1, pop = t < QT.cd0 ? 1 : 1 + 0.18 * (1 - easeOut(beat / 0.25));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(pop, pop);
  jost(ctx, 700, 170); ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText(String(n), 0, 60);
  ctx.restore();
  shadowText(ctx, () => { ctx.font = '50px Fig800'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText('Comment your guess', cx, cy + r + 82); });
  ctx.restore();
}
function qResultCard(ctx, t) {
  if (t < QT.card) return;
  const s = easeOut((t - QT.card) / 0.3);
  const x = 70, w = 940, h = 250, y = lerp(QL.mapTop - 280, QL.mapTop + 24, s);
  ctx.save();
  ctx.fillStyle = LAND; rr(ctx, x, y, w, h, 30); ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 30); ctx.clip(); ctx.fillStyle = pickTier.body; ctx.fillRect(x, y, w, 64); ctx.restore();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 3.8; rr(ctx, x, y, w, h, 30); ctx.stroke();
  const head = `${displayName(pickName).toUpperCase()} · ${pickTier.name.toUpperCase()}`;
  let hs = 26; while (hs > 18 && measureJ(ctx, head, 700, hs, 0.15) > w - 60) hs--;
  spacedJ(ctx, head, x + 30, y + 44, 700, hs, NAVY, 0.15, 'left');
  jost(ctx, 700, 60); ctx.fillStyle = NAVY; ctx.textAlign = 'left'; ctx.fillText('+' + pickTier.pts.toLocaleString('en-US'), x + 30, y + 134);
  jost(ctx, 500, 27); ctx.fillStyle = NAVY; ctx.textAlign = 'left';
  const lines = wrap(ctx, card.clip.fact || card.fact, w - 60).slice(0, 2);
  lines.forEach((l, i) => ctx.fillText(l, x + 30, y + 186 + i * 34));
  ctx.restore();
}
function qGlow(ctx, t, x, y) {
  const a = prog(t, QT.rev, 0.25) * (0.75 + 0.25 * Math.sin((t - QT.rev) * 5));
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, 300);
  g.addColorStop(0, 'rgba(255,233,168,0.85)'); g.addColorStop(0.4, 'rgba(246,196,83,0.45)'); g.addColorStop(1, 'rgba(246,196,83,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 300, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  const sp = [[-150, -90, 1.6], [130, -130, 1.2], [170, 40, 1.4], [-120, 70, 1.0], [20, -175, 1.0], [-200, -20, 0.9]];
  sp.forEach(([dx, dy, s], i) => {
    const p = prog(t, QT.rev + 0.08 + i * 0.07, 0.35, back); if (p <= 0) return;
    const tw = 0.7 + 0.3 * Math.sin((t - QT.rev) * 7 + i);
    ctx.save(); ctx.globalAlpha = Math.min(1, p); sparkle(ctx, x + dx, y + dy, s * p * tw * 2, GOLD_D); ctx.restore();
  });
}
function drawQBase(ctx, t) {
  const c = qCam(t);
  drawMapQ(ctx, t, c);
  // common picks
  const taken = [];
  for (const q of QC) {
    const [x, gy] = toScreen(projection(q.ll), c);
    const fade = 1 - prog(t, QT.rev - 0.1, 0.35) * 0.75;
    ctx.save(); ctx.globalAlpha = fade;
    qPin(ctx, t, q.drop, q.land, x, gy);
    qTag(ctx, x, gy, tagLabel(q.name), prog(t, q.land + 0.08, 0.2) * (1 - prog(t, QT.rev - 0.1, 0.3)), false, 28, taken);
    ctx.restore();
  }
  if (QC.length) { // the label for the common picks
    const a = prog(t, QC[0].land, 0.25) * (1 - prog(t, QT.rev - 0.2, 0.3));
    if (a > 0) { const lt = `COMMON PICKS · +${TIER.c.pts}`, lw2 = measureJ(ctx, lt, 700, 28, 0.14) + 56; ctx.save(); ctx.globalAlpha = a; qPill(ctx, lt, W / 2 - lw2 / 2, QL.mapTop + 26, LAND, NAVY, 28); ctx.restore(); }
  }
  // the pick
  const [px, py] = toScreen(projection(Q_PICK_LL), c);
  qGlow(ctx, t, px, py);
  qPin(ctx, t, QT.drop, QT.rev, px, py, 1.25, NAVY);
  qTag(ctx, px, py - 6, tagLabel(pickName), prog(t, QT.rev + 0.1, 0.2), true, 34);
  qCountdown(ctx, t);
  qResultCard(ctx, t);
  qHeader(ctx, t);
  qCta(ctx, t);
}

// ---------------------------------------------------------------- opening: the prompt, with the Pin Drop card box below it (Aman, Dec 4)
// The question big in the top half; under it "Now playing · Today's Daily" and the box. Both from the first frame. Then the map.
const Q_INTRO = 2.2, Q_XF = 0.4, Q_PROMPT_C = 590;
const Q_LID = await loadImage(fs.readFileSync(path.join(HERE, 'assets/lids', 'pin-drop.png')));
const NAVY_FACE = '#1B1446';
function capsule(ctx, x, y, w, h, rot = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); rr(ctx, -w / 2, -h / 2, w, h, w / 2); ctx.fill(); ctx.restore(); }
function dSmile(ctx, x, top, hw, depth, rot = 0) {
  ctx.save(); ctx.translate(x, top); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.ellipse(0, 0, hw, depth, 0, 0, Math.PI); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = hw * 0.18; ctx.strokeStyle = NAVY_FACE; ctx.stroke(); ctx.fill(); ctx.restore();
}
function character(ctx, kind, cx, cy, h, opts = {}) {
  ctx.save();
  if (opts.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(cx, cy + h / 2 + h * 0.04, h * 0.4, h * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(cx, cy); if (opts.rot) ctx.rotate(opts.rot);
  if (opts.squash) ctx.scale(1 + opts.squash, 1 - opts.squash);
  ctx.fillStyle = NAVY_FACE;
  if (kind === 'pink') {
    const R = h / 2, g = ctx.createRadialGradient(-0.35 * R, -0.4 * R, 0, 0, 0, R * 1.15);
    g.addColorStop(0, '#FA7EAB'); g.addColorStop(0.55, '#F05D92'); g.addColorStop(1, '#E0437C');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = NAVY_FACE;
    capsule(ctx, -0.29 * R, -0.2 * R, 0.13 * R, 0.32 * R, 0.05); capsule(ctx, 0.29 * R, -0.2 * R, 0.13 * R, 0.32 * R, 0.05);
    dSmile(ctx, 0, 0.12 * R, 0.25 * R, 0.33 * R, -0.04);
  } else if (kind === 'yellow') {
    const S = h * 0.92; ctx.rotate(-0.08);
    const g = ctx.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); g.addColorStop(0, '#FFD86C'); g.addColorStop(1, '#F3AC2E');
    ctx.fillStyle = g; rr(ctx, -S / 2, -S / 2, S, S, S * 0.24); ctx.fill();
    ctx.fillStyle = NAVY_FACE; capsule(ctx, -0.17 * S, -0.07 * S, 0.065 * S, 0.17 * S);
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 0.06 * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0.27 * S, -0.18 * S); ctx.lineTo(0.15 * S, -0.1 * S); ctx.lineTo(0.27 * S, -0.03 * S); ctx.stroke();
    dSmile(ctx, 0.03 * S, 0.05 * S, 0.12 * S, 0.16 * S);
  } else if (kind === 'teal') {
    const Wd = h * 1.12, r = h * 0.13, A = [0, -h / 2], B = [Wd / 2, h / 2], C = [-Wd / 2, h / 2];
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#66EBC0'); g.addColorStop(1, '#2BC090');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
    ctx.arcTo(B[0], B[1], C[0], C[1], r); ctx.arcTo(C[0], C[1], A[0], A[1], r); ctx.arcTo(A[0], A[1], B[0], B[1], r); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = NAVY_FACE; ctx.lineWidth = 0.045 * Wd; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 0.16 * Wd, 0.2 * h, 0.075 * Wd, Math.PI + 0.35, 2 * Math.PI - 0.35); ctx.stroke(); }
  } else {
    const S = h * 0.74; ctx.save(); ctx.rotate(Math.PI / 4 - 0.12);
    const g = ctx.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); g.addColorStop(0, '#78B0F9'); g.addColorStop(1, '#3B77E2');
    ctx.fillStyle = g; rr(ctx, -S / 2, -S / 2, S, S, S * 0.22); ctx.fill(); ctx.restore();
    ctx.rotate(-0.12); ctx.fillStyle = NAVY_FACE;
    capsule(ctx, -0.15 * h, -0.1 * h, 0.055 * h, 0.15 * h); capsule(ctx, 0.15 * h, -0.12 * h, 0.055 * h, 0.15 * h);
    dSmile(ctx, 0.0, 0.06 * h, 0.11 * h, 0.15 * h, -0.06);
  }
  ctx.restore();
}

function qPlatformHeader(ctx) {
  ctx.save(); ctx.fillStyle = CREAM; ctx.strokeStyle = CREAM; ctx.font = '44px Fig900'; ctx.textAlign = 'center'; ctx.fillText('GameNightRoom', W / 2, 292);
  ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.moveTo(130, 277); ctx.lineTo(102, 277); ctx.moveTo(116, 263); ctx.lineTo(102, 277); ctx.lineTo(116, 291); ctx.stroke();
  for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.arc(960 + dx, 277, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// Fit the prompt as big as it goes, centred near y 860. A line that reaches below y 900 must stay inside x 208–872 (the apps' buttons sit on the right).
function fitPrompt(ctx, text, C = 860) { // 3 lines at most, unless 4 lines make the text at least 10% bigger without leaving a short word alone
  const r3 = fitPromptN(ctx, text, C, 3), r4 = fitPromptN(ctx, text, C, 4);
  const r = r4 && !r4.orphan && (!r3 || r4.size >= r3.size * 1.1) ? r4 : r3;
  if (r) return r;
  ctx.font = '72px Fig800'; return { size: 72, lh: 78, top: 700, lines: wrap(ctx, text, 664) };
}
function promptSplits(words, n) { // every way to cut the words into n lines
  const out = [], rec = (start, k, acc) => {
    if (k === 1) { out.push([...acc, words.slice(start).join(' ')]); return; }
    for (let i = start + 1; i <= words.length - k + 1; i++) rec(i, k - 1, [...acc, words.slice(start, i).join(' ')]);
  };
  if (words.length >= n) rec(0, n, []);
  return out;
}
function fitPromptN(ctx, text, C, maxN) { // the biggest size that fits in maxN lines; at that size the most even split wins
  const words = text.split(' '), isOrphan = (l) => !l.includes(' ') && l.replace(/[^A-Za-z0-9]/g, '').length <= 4;
  for (let s = 136; s >= 72; s -= 2) {
    ctx.font = `${s}px Fig800`;
    const lh = Math.round(s * 1.08);
    for (let n = 1; n <= maxN; n++) {
      const top = Math.round(C - (n * lh) / 2);
      const widths = Array.from({ length: n }, (_, i) => (top + (i + 1) * lh > 900 ? 664 : 860));
      let best = null, bestScore = Infinity;
      for (const lines of promptSplits(words, n)) {
        const ws = lines.map((l) => ctx.measureText(l).width);
        if (ws.some((w, i) => w > widths[i])) continue;
        const score = Math.max(...ws) - Math.min(...ws) + (n > 1 && lines.some(isOrphan) ? 5000 : 0);
        if (score < bestScore) { bestScore = score; best = lines; }
      }
      if (best) return { size: s, lh, top, lines: best, orphan: bestScore >= 5000 };
    }
  }
  return null;
}
function drawPrompt(ctx, text, ink, t, intro, C = 860) {
  const P = fitPrompt(ctx, text, C), z = 1 + 0.03 * clamp(t / intro); // a slow push-in keeps the still frame alive
  ctx.save(); ctx.translate(540, C); ctx.scale(z, z); ctx.translate(-540, -C);
  ctx.font = `${P.size}px Fig800`; ctx.fillStyle = ink; ctx.textAlign = 'center';
  P.lines.forEach((l, i) => ctx.fillText(l, W / 2, P.top + Math.round(P.size * 0.86) + i * P.lh));
  ctx.restore();
}
function qBoxLayer(ctx, t) {
  const pop = prog(t + 0.15, 0, 0.5, back), w = 500 * (0.92 + 0.08 * pop), h = w * 110 / 166, cy = 1210 + Math.sin(t * 3) * 3;
  spacedJ(ctx, 'NOW PLAYING · TODAY’S DAILY', W / 2, 1000, 700, 30, CREAM, 0.3);
  ctx.save(); ctx.shadowColor = 'rgba(7,14,38,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8; ctx.fillStyle = '#000'; rr(ctx, 540 - w / 2, cy - h / 2, w, h, w * 0.04); ctx.fill(); ctx.restore();
  ctx.save(); rr(ctx, 540 - w / 2, cy - h / 2, w, h, w * 0.04); ctx.clip(); ctx.drawImage(Q_LID, 540 - w / 2, cy - h / 2, w, h); ctx.restore();
}
function qPrompt(ctx, t, k = 0) {
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -80 * easeInOut(k));
  drawPrompt(ctx, Q_HOOK, CREAM, t, Q_INTRO, Q_PROMPT_C);
  qBoxLayer(ctx, t);
  ctx.restore();
}
let _qi = null;
function drawQFrame(ctx, t) {
  if (t >= Q_INTRO) return drawQBase(ctx, t - Q_INTRO);
  const k = prog(t, Q_INTRO - Q_XF, Q_XF, easeInOut);
  if (k <= 0) return qPrompt(ctx, t, 0);
  drawQBase(ctx, 0);
  if (!_qi) _qi = createCanvas(W, H);
  const g = _qi.getContext('2d'); g.clearRect(0, 0, W, H); qPrompt(g, t, k);
  ctx.save(); ctx.globalAlpha = clamp(1 - 1.5 * k); ctx.drawImage(_qi, 0, 0); ctx.restore();
}
let _q0 = null;
function drawQ(ctx, t) {
  drawQFrame(ctx, t);
  const lf = prog(t, QT.fin + Q_INTRO - QT.loop, QT.loop, easeInOut);
  if (lf > 0) { // fade back to the first frame (the prompt screen) so the clip loops cleanly
    if (!_q0) { _q0 = createCanvas(W, H); drawQFrame(_q0.getContext('2d'), 0); }
    ctx.save(); ctx.globalAlpha = lf; ctx.drawImage(_q0, 0, 0); ctx.restore();
  }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.06; ctx.drawImage(grain, 0, 0); ctx.restore();
  if (argv.includes('--guides')) {
    ctx.save(); ctx.fillStyle = 'rgba(255,0,0,0.28)';
    ctx.fillRect(0, 0, W, 230); ctx.fillRect(0, 1620, W, H - 1620); ctx.fillRect(0, 230, SAFE.l, 1390); ctx.fillRect(SAFE.r, 230, W - SAFE.r, 670);
    ctx.fillRect(SAFE.rBand, 900, W - SAFE.rBand, 720); ctx.restore();
  }
}


// ================================================================ the new formats (Dec 5)
// Every format is faceless and auto-renderable from a post file: a Rarest Finds card (from a Daily that is over)
// plus a `clip` block. Shared look: Pin Drop's Jet Age palette, the platform header, the lo-fi bed (audio.py v6).
// Honesty rules: no made-up percentages or player counts; the tiers are the card's own; facts never name another right answer.
const X = card.clip;
const POSTER = STYLE === 'IG';
const xMain = (name) => byName0.get(name) ? mainPoint(byName0.get(name).f) : null;
const llOf = (name) => (X.pts && X.pts[name]) || xMain(name);

function xHook(ctx, text, maxW = 900, top1 = 478, top2 = 450, size0 = 74) { // the question, at most 2 balanced lines
  let size = size0; ctx.font = `${size}px Fig800`;
  while (size > 50 && wrap(ctx, text, maxW).length > 2) { size -= 2; ctx.font = `${size}px Fig800`; }
  const n = wrap(ctx, text, maxW).length, lines = qBalanced(ctx, text, maxW, n);
  const lh = Math.round(size * 1.12), top = lines.length === 1 ? top1 : top2;
  ctx.fillStyle = CREAM; ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * lh));
  return top + (lines.length - 1) * lh;
}
function xHdr(ctx, o) { // navy band, the platform header, an eyebrow, the question and a gold Yellowtail line
  const bot = o.bot ?? QL.mapTop;
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, bot);
  if (o.rule !== false) { ctx.fillStyle = '#30467A'; ctx.fillRect(0, bot - 3, W, 3); }
  qPlatformHeader(ctx);
  spacedJ(ctx, o.eyebrow, W / 2, 372, 600, 24, o.eyeInk || SKY, 0.22);
  const last = xHook(ctx, o.hook);
  if (o.sub) { ctx.font = '56px Yellowtail'; ctx.fillStyle = GOLD_T; ctx.textAlign = 'center'; ctx.fillText(o.sub, W / 2, last + 86); }
}
function xCta(ctx, t, label, url, pulseAt = -9, top = QL.mapBot) {
  ctx.fillStyle = FOH; ctx.fillRect(0, top, W, H - top); ctx.fillStyle = '#30467A'; ctx.fillRect(0, top, W, 3);
  const { x, y, w, h } = QL.cta;
  const pulse = 1 + 0.045 * Math.sin(Math.PI * clamp((t - pulseAt) / 0.5));
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.fillStyle = BTN_RED; rr(ctx, x, y, w, h, 32); ctx.fill();
  let fs = 44; ctx.font = `${fs}px Fig800`; while (fs > 30 && ctx.measureText(label).width > w - 60) { fs--; ctx.font = `${fs}px Fig800`; }
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + fs * 0.36);
  ctx.restore();
  jost(ctx, 600, 32); ctx.fillStyle = SKY; ctx.textAlign = 'center'; ctx.fillText(url, x + w / 2, QL.url);
}
function xMap(ctx, c, tints = []) { // the Jet Age map: ocean, grid, land, tinted countries, dotted borders, navy coast
  ctx.save();
  ctx.fillStyle = OCEAN; ctx.fillRect(0, 0, W, H);
  ctx.translate(c.sx, c.sy); ctx.scale(c.z, c.z); ctx.translate(-c.fx, -c.fy);
  const lw = (v) => v / c.z;
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = lw(2.2); ctx.stroke(grid);
  ctx.fillStyle = LAND; ctx.fill(landAll);
  for (const k of tints) {
    if (k.a <= 0) continue;
    const x = byName.get(k.name); if (!x) continue;
    ctx.globalAlpha = k.a; ctx.fillStyle = k.color; ctx.fill(x.path);
    if (k.flash > 0) { ctx.globalAlpha = k.flash * 0.7; ctx.fillStyle = '#FFFFFF'; ctx.fill(x.path); }
    if (k.ring > 0) { ctx.globalAlpha = k.ring; ctx.strokeStyle = GOLD_T; ctx.lineWidth = lw(9); ctx.stroke(x.path); }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = BORDER; ctx.lineWidth = lw(2.4); ctx.lineCap = 'round'; ctx.setLineDash([lw(0.3), lw(7)]); ctx.stroke(borders);
  ctx.setLineDash([]); ctx.lineCap = 'butt';
  ctx.strokeStyle = NAVY; ctx.lineWidth = lw(2.4); ctx.lineJoin = 'round'; ctx.stroke(coast);
  ctx.restore();
}
function xGlow(ctx, t, t0, x, y, spread = 1, sparks = true, R = 300) {
  const a = prog(t, t0, 0.25) * (0.75 + 0.25 * Math.sin((t - t0) * 5));
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, 'rgba(255,233,168,0.85)'); g.addColorStop(0.4, 'rgba(246,196,83,0.45)'); g.addColorStop(1, 'rgba(246,196,83,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (!sparks) return;
  const sp = [[-150, -90, 1.6], [130, -130, 1.2], [170, 40, 1.4], [-120, 70, 1.0], [20, -175, 1.0], [-200, -20, 0.9]];
  sp.forEach(([dx, dy, s], i) => {
    const p = prog(t, t0 + 0.08 + i * 0.07, 0.35, back); if (p <= 0) return;
    const tw = 0.7 + 0.3 * Math.sin((t - t0) * 7 + i);
    ctx.save(); ctx.globalAlpha = Math.min(1, p); sparkle(ctx, x + dx * spread, y + dy * spread, s * p * tw * 2, GOLD_D); ctx.restore();
  });
}
function xCard(ctx, t, t0, o) { // the result card sliding down over the top of the map
  if (t < t0) return;
  const s = easeOut((t - t0) / 0.3), tier = o.tier;
  const x = 70, w = 940, h = o.fact ? 250 : 170, y = lerp(QL.mapTop - 280, QL.mapTop + 24, s);
  ctx.save();
  ctx.fillStyle = LAND; rr(ctx, x, y, w, h, 30); ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 30); ctx.clip(); ctx.fillStyle = tier.body; ctx.fillRect(x, y, w, 64); ctx.restore();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 3.8; rr(ctx, x, y, w, h, 30); ctx.stroke();
  let hs = 26; while (hs > 18 && measureJ(ctx, o.head, 700, hs, 0.15) > w - 60) hs--;
  spacedJ(ctx, o.head, x + 30, y + 44, 700, hs, NAVY, 0.15, 'left');
  jost(ctx, 700, 60); ctx.fillStyle = NAVY; ctx.textAlign = 'left'; ctx.fillText(o.big, x + 30, y + 134);
  if (o.fact) {
    jost(ctx, 500, 27); ctx.fillStyle = NAVY; ctx.textAlign = 'left';
    wrap(ctx, o.fact, w - 60).slice(0, 2).forEach((l, i) => ctx.fillText(l, x + 30, y + 186 + i * 34));
  }
  ctx.restore();
}
function xClock(ctx, t, t0, n0, cx, cy, r, a = 1, numSize = 170) { // a clock that counts n0 … 1 from t0, one beat a second, draining red
  const k = clamp((t - t0) / n0), n = t < t0 ? n0 : Math.max(0, n0 - Math.floor(t - t0));
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = LAND; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 6; ctx.stroke();
  if (k < 1) {
    ctx.strokeStyle = BTN_RED; ctx.lineWidth = r * 0.107; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r - r * 0.147, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke(); ctx.lineCap = 'butt';
  }
  const beat = t < t0 ? 1 : (t - t0) % 1, pop = t < t0 ? 1 : 1 + 0.18 * (1 - easeOut(beat / 0.25));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(pop, pop);
  if (n > 0) { jost(ctx, 700, numSize); ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText(String(n), 0, numSize * 0.35); }
  else { ctx.font = `${Math.round(numSize * 0.5)}px Fig900`; ctx.fillStyle = BTN_RED; ctx.textAlign = 'center'; ctx.fillText('TIME!', 0, numSize * 0.18); }
  ctx.restore(); ctx.restore();
}
function xDim(ctx, a, top = QL.mapTop, bot = QL.mapBot) { if (a > 0) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = FOH; ctx.fillRect(0, top, W, bot - top); ctx.restore(); } }
function xBig(ctx, text, cx, y, size, color = '#FFFFFF', maxW = 664) { // white words over the map, with a soft shadow, balanced lines
  shadowText(ctx, () => {
    ctx.font = `${size}px Fig800`; ctx.fillStyle = color; ctx.textAlign = 'center';
    const n = wrap(ctx, text, maxW).length, lines = qBalanced(ctx, text, maxW, n), lh = Math.round(size * 1.12);
    lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lh));
  });
}
function xAsk(ctx, text, cy, a = 1) { // a navy pill with white words, for the question to the viewer (sits inside x 208–872)
  if (a <= 0) return;
  let fs = 46; ctx.font = `${fs}px Fig800`; while (fs > 30 && ctx.measureText(text).width > 664 - 64) { fs--; ctx.font = `${fs}px Fig800`; }
  const w = Math.min(664, ctx.measureText(text).width + 64), h = Math.round(fs * 2), x = 540 - w / 2, y = cy - h / 2;
  const pop = prog(a, 0, 1, back);
  ctx.save(); ctx.globalAlpha = clamp(a * 1.3); ctx.translate(540, cy); ctx.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop); ctx.translate(-540, -cy);
  ctx.shadowColor = 'rgba(7,14,38,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillStyle = FOH; rr(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = GOLD_T; ctx.lineWidth = 3; rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(text, 540, cy + fs * 0.36);
  ctx.restore();
}
function xPill(ctx, text, cy, fill, ink, size = 28, a = 1) {
  if (a <= 0) return;
  const w = measureJ(ctx, text, 700, size, 0.14) + 56;
  ctx.save(); ctx.globalAlpha = a; qPill(ctx, text, W / 2 - w / 2, cy - size * 1.05, fill, ink, size); ctx.restore();
}
function xIntro(ctx, t, intro, xf, drawPromptScreen, drawMain) { // a prompt screen that hands off into the main scene
  if (t >= intro) return drawMain(ctx, t - intro);
  const k = prog(t, intro - xf, xf, easeInOut);
  if (k <= 0) return drawPromptScreen(ctx, t, 0);
  drawMain(ctx, 0);
  if (!_qi) _qi = createCanvas(W, H);
  const g = _qi.getContext('2d'); g.clearRect(0, 0, W, H); drawPromptScreen(g, t, k);
  ctx.save(); ctx.globalAlpha = clamp(1 - 1.5 * k); ctx.drawImage(_qi, 0, 0); ctx.restore();
}
const tierOf = (name) => TIER[(card.answers.find((a) => a.map === name) || {}).tier || 'c'];
const showName = (name) => displayName(name).toUpperCase();
const PICK_HEAD = `${showName(pickName)} · ${pickTier.name.toUpperCase()}`;
const PICK_BIG = '+' + fmt(pickTier.pts);
const PICK_FACT = X.fact || card.fact;
const CTA_LABEL = X.cta || (card.social ? 'Free daily map game · link in bio' : 'Today’s 5 are live · link in bio'), CTA_URL = X.url || 'gamenightroom.com/daily';
const EV = []; const QUIET = []; // sound events for audio.py v6
const ev = (t, k, more = {}) => EV.push({ t: +t.toFixed(3), k, ...more });

// ---------------------------------------------------------------- T · beat the clock
// Frame 1: the question and a 5-second clock. Then the map shows what you scored: the Common picks, then the Legendary one.
const TT = { cd: X.seconds ?? 5, xf: 0.4 };
TT.intro = TT.cd + 0.4;
Object.assign(TT, { pins: [0.15, 0.5, 0.85], fall: 0.4, roll: 1.9, rev: 2.5, card: 2.8, ask: 4.3, fin: 5.9 });
function tPromptScreen(ctx, t, k = 0) {
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -60 * easeInOut(k));
  xPill(ctx, `BEAT THE CLOCK · ${TT.cd} SECONDS`, 300, GOLD_T, GOLD_INK, 30);
  drawPrompt(ctx, Q_HOOK, CREAM, t, TT.intro, 600);
  xClock(ctx, t, 0, TT.cd, 540, 1150, 170, 1, 160);
  ctx.font = '50px Fig800'; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
  ctx.fillText(t < TT.cd ? 'Name one before it hits 0' : 'Got one? Let’s see…', 540, 1420);
  ctx.restore();
}
const COMMONS = QC; // up to three Common picks, spread out (from the card)
const CAM_FIT = QCAM0, CAM_PUSH = QCAM1;
function camPush(u, rollT, revT) { const k = prog(u, rollT, revT - rollT + 0.15, easeInOut); const c = mix(CAM_FIT, CAM_PUSH, k); return { ...c, z: c.z * (1 + 0.03 * clamp(u / 6)) }; }
function commonsAndPick(ctx, u, cfg) { // the Common picks drop, then the Legendary one turns gold
  const c = camPush(u, cfg.roll, cfg.rev);
  const tints = COMMONS.map((q, i) => ({ name: q.name, color: TIER.c.tint, a: prog(u, cfg.pins[i] + cfg.fall, 0.3) }));
  tints.push({ name: pickName, color: GOLD_T, a: prog(u, cfg.rev, 0.3), flash: 1 - prog(u, cfg.rev, 0.6) });
  xMap(ctx, c, tints);
  const taken = [];
  COMMONS.forEach((q, i) => {
    const [x, gy] = toScreen(projection(q.ll), c);
    const fade = 1 - prog(u, cfg.rev - 0.1, 0.35) * 0.75;
    ctx.save(); ctx.globalAlpha = fade;
    qPin(ctx, u, cfg.pins[i], cfg.pins[i] + cfg.fall, x, gy);
    qTag(ctx, x, gy, tagLabel(q.name), prog(u, cfg.pins[i] + cfg.fall + 0.08, 0.2) * (1 - prog(u, cfg.rev - 0.1, 0.3)), false, 28, taken);
    ctx.restore();
  });
  const pa = prog(u, cfg.pins[0] + cfg.fall, 0.25) * (1 - prog(u, cfg.rev - 0.2, 0.3));
  xPill(ctx, cfg.commonPill, QL.mapTop + 56, LAND, NAVY, 28, pa);
  const [px, py] = toScreen(projection(Q_PICK_LL), c);
  xGlow(ctx, u, cfg.rev, px, py);
  qPin(ctx, u, cfg.rev - 0.45, cfg.rev, px, py, 1.25, NAVY);
  qTag(ctx, px, py - 6, tagLabel(pickName), prog(u, cfg.rev + 0.1, 0.2), true, 34);
  xCard(ctx, u, cfg.card, { tier: pickTier, head: PICK_HEAD, big: PICK_BIG, fact: PICK_FACT });
}
function tMain(ctx, u) {
  commonsAndPick(ctx, u, { ...TT, commonPill: `IF YOU SAID ONE OF THESE · +${TIER.c.pts}` });
  xAsk(ctx, 'What did you get? Comment it', 1282, prog(u, TT.ask, 0.3));
  xHdr(ctx, { eyebrow: 'RAREST FINDS · HOW DID YOU SCORE?', hook: Q_HOOK, sub: u < TT.rev ? 'If you said one of these…' : 'And if you said this…' });
  xCta(ctx, u, CTA_LABEL, CTA_URL, TT.rev + 0.9);
}
function drawT(ctx, t) { xIntro(ctx, t, TT.intro, TT.xf, tPromptScreen, tMain); }
const FIN_T = TT.intro + TT.fin;
function evT() {
  ev(0, 'open'); for (let i = 0; i < TT.cd; i++) ev(i, i === TT.cd - 1 ? 'beep2' : 'beep');
  QUIET.push([0, TT.intro]);
  ev(TT.cd, 'ding'); ev(TT.intro - 0.32, 'whoosh');
  TT.pins.slice(0, COMMONS.length).forEach((p, j) => ev(TT.intro + p + TT.fall, 'thunk', { n: j }));
  ev(TT.intro + TT.roll, 'roll', { d: TT.rev - TT.roll }); ev(TT.intro + TT.rev, 'reveal'); ev(TT.intro + TT.card, 'swish');
}

// ---------------------------------------------------------------- E · easy trivia (Dec 5, the default from Dec 6)
// Aman (Dec 5): lean into trivia. Only "Name a country with a Z" held viewers past 5 s, and every reveal so far
// landed after people had left. So: frame 1 is the question and a 3-second clock; the answers land at ~3.6 s,
// the Legendary one at ~4.3 s, and the whole thing loops at 7 s.
const TE = { cd: X.seconds ?? 3, xf: 0.3 };
TE.intro = TE.cd + 0.3;
Object.assign(TE, { pins: [0, 0.12, 0.24], fall: 0.3, roll: 0.6, rev: 0.95, card: 1.15, ask: 2.0, fin: 3.7 });
function ePromptScreen(ctx, t, k = 0) {
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -60 * easeInOut(k));
  xPill(ctx, X.eyebrowE || `${TE.cd} SECONDS · GO`, 300, GOLD_T, GOLD_INK, 30);
  drawPrompt(ctx, Q_HOOK, CREAM, t, TE.intro, 600);
  xClock(ctx, t, 0, TE.cd, 540, 1150, 170, 1, 160);
  ctx.font = '50px Fig800'; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
  ctx.fillText(t < TE.cd ? (X.nudge || 'Say one out loud') : 'Got one? Let’s see…', 540, 1420);
  ctx.restore();
}
function eMain(ctx, u) {
  commonsAndPick(ctx, u, { ...TE, commonPill: `MOST PEOPLE SAY · +${TIER.c.pts}` });
  xAsk(ctx, X.ask || 'Got a rarer one? Comment it', 1282, prog(u, TE.ask, 0.3));
  xHdr(ctx, { eyebrow: 'RAREST FINDS · DAILY MAP GAME', hook: Q_HOOK, sub: u < TE.rev ? 'Most people say…' : 'The rarest one…' });
  xCta(ctx, u, CTA_LABEL, CTA_URL, TE.rev + 0.9);
}
function drawE(ctx, t) { xIntro(ctx, t, TE.intro, TE.xf, ePromptScreen, eMain); }
const FIN_E = TE.intro + TE.fin;
function evE() {
  ev(0, 'open'); for (let i = 0; i < TE.cd; i++) ev(i, i === TE.cd - 1 ? 'beep2' : 'beep');
  QUIET.push([0, TE.intro]);
  ev(TE.cd, 'ding'); ev(TE.intro - 0.25, 'whoosh');
  TE.pins.slice(0, COMMONS.length).forEach((p, j) => ev(TE.intro + p + TE.fall, 'thunk', { n: j }));
  ev(TE.intro + TE.roll, 'roll', { d: TE.rev - TE.roll }); ev(TE.intro + TE.rev, 'reveal'); ev(TE.intro + TE.card, 'swish');
}

// ---------------------------------------------------------------- F · fail of the day
// Yellow drags the pin over the Legendary country, hovers… and locks in a Common one next door. Then the reveal.
const FT = { enter: 0.25, lock: 3.0, oops: 4.3, roll: 5.5, rev: 6.0, card: 6.3, ask: 7.7, fin: 10.0 };
const F_PATH = X.drag || []; // [{t, lon, lat}] the pin while Yellow drags it; the last point is where it locks (a Common answer)
const F_LOCK_NAME = X.lockName; // the Common country Yellow locks in
const F_LOCK_LL = F_PATH.length ? [F_PATH[F_PATH.length - 1].lon, F_PATH[F_PATH.length - 1].lat] : null;
function fDragLL(t) {
  if (!F_PATH.length) return null;
  if (t <= F_PATH[0].t) return [F_PATH[0].lon, F_PATH[0].lat];
  for (let i = 1; i < F_PATH.length; i++) {
    const a = F_PATH[i - 1], b = F_PATH[i];
    if (t <= b.t) { const k = easeInOut((t - a.t) / (b.t - a.t)); return [lerp(a.lon, b.lon, k), lerp(a.lat, b.lat, k)]; }
  }
  const l = F_PATH[F_PATH.length - 1]; return [l.lon, l.lat];
}
const F_CAM = (() => { // everything that matters sits below the result card (y 960–1300)
  const lls = [...F_PATH.map((p) => [p.lon, p.lat]), Q_PICK_LL, ...(X.frame || [])];
  const pts = lls.map((ll) => projection(ll)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const box = { x0: 170, x1: 900, y0: 975, y1: 1290 };
  const z = clamp(Math.min((box.x1 - box.x0) / Math.max(1, Math.max(...xs) - Math.min(...xs)), (box.y1 - box.y0) / Math.max(1, Math.max(...ys) - Math.min(...ys))), 0.6, 9);
  return { z, fx: (Math.max(...xs) + Math.min(...xs)) / 2, fy: (Math.max(...ys) + Math.min(...ys)) / 2, sx: (box.x0 + box.x1) / 2, sy: (box.y0 + box.y1) / 2 };
})();
function fHoverName(t) { const ll = fDragLL(t); return ll ? countryAt(ll[0], ll[1]) : null; }
function bubble(ctx, text, x, y, a, tailLeft = true) { // a small speech bubble above a character
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = '40px Fig800'; const w = ctx.measureText(text).width + 52, h = 74;
  const bx = tailLeft ? x - 30 : x - w + 30, by = y - h;
  ctx.fillStyle = '#FFFFFF'; rr(ctx, bx, by, w, h, 26); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 6, by + h - 2); ctx.lineTo(x + 14, by + h + 22); ctx.lineTo(x + 26, by + h - 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 3.5; rr(ctx, bx, by, w, h, 26); ctx.stroke();
  ctx.fillStyle = NAVY; ctx.textAlign = 'left'; ctx.fillText(text, bx + 26, by + 51);
  ctx.restore();
}
function hoverTag(ctx, x, y, label, a) { // the game's luggage tag under the dragged pin
  if (a <= 0 || !label) return;
  ctx.save(); ctx.globalAlpha = a;
  const fs = 30, w = measureJ(ctx, label, 700, fs, 0.1) + 60, h = 60, tx = clamp(x - w / 2, SAFE.l, SAFE.rBand - w), ty = y + 34;
  ctx.fillStyle = LAND; rr(ctx, tx, ty, w, h, 16); ctx.fill(); ctx.strokeStyle = NAVY; ctx.lineWidth = 3.5; rr(ctx, tx, ty, w, h, 16); ctx.stroke();
  spacedJ(ctx, label, tx + w / 2, ty + h / 2 + fs * 0.36, 700, fs, NAVY, 0.1);
  ctx.restore();
}
function lockBtn(ctx, t, tPress, a) {
  if (a <= 0) return;
  const w = 380, h = 92, x = 540 - w / 2, y = QL.mapBot - h - 34;
  const press = t > tPress && t < tPress + 0.18 ? 0.94 : 1;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(540, y + h / 2); ctx.scale(press, press); ctx.translate(-540, -(y + h / 2));
  ctx.fillStyle = BTN_RED; rr(ctx, x, y, w, h, 46); ctx.fill();
  ctx.font = '40px Fig800'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText('Lock in pin', 540, y + h / 2 + 14);
  ctx.restore();
}
function fMain(ctx, t) {
  const c = mix(F_CAM, { ...F_CAM, z: F_CAM.z * 1.08 }, prog(t, FT.roll, 0.6, easeInOut));
  const lockA = prog(t, FT.lock, 0.3);
  xMap(ctx, c, [
    { name: F_LOCK_NAME, color: TIER.c.tint, a: lockA * (1 - 0.6 * prog(t, FT.rev, 0.4)) },
    { name: pickName, color: GOLD_T, a: prog(t, FT.rev, 0.3), flash: 1 - prog(t, FT.rev, 0.6), ring: (t > FT.oops && t < FT.rev + 0.3) ? 0.55 + 0.45 * Math.sin((t - FT.oops) * 7) : 0 }
  ]);
  // Yellow, bottom left of the map
  const yx = 136, yy = 1446; // Yellow is drawn after the CTA band, beside the button
  // the dragged pin and its tag, then the lock
  const ll = t < FT.lock ? fDragLL(t) : F_LOCK_LL;
  if (ll && t >= FT.enter) {
    const [x, y] = toScreen(projection(ll), c);
    if (t < FT.lock) {
      const lift = 34, a = prog(t, FT.enter, 0.2);
      ctx.save(); ctx.globalAlpha = a * 0.2; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y + 6, 20, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.globalAlpha = a; qPin(ctx, 99, 0, 0.001, x, y - lift, 1.15, NAVY); ctx.restore();
      ctx.save(); ctx.globalAlpha = a * 0.7; ctx.strokeStyle = NAVY; ctx.lineWidth = 3; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(x, y - lift + 22); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
      hoverTag(ctx, x, y, labelFor(fHoverName(t)), a);
    } else {
      qPin(ctx, t, FT.lock - 0.01, FT.lock + 0.12, x, y, 1.15, NAVY);
      qTag(ctx, x, y, `${tagLabel(F_LOCK_NAME)} · +${TIER.c.pts}`, prog(t, FT.lock + 0.1, 0.2) * (1 - prog(t, FT.rev - 0.1, 0.3) * 0.6), false, 28);
    }
  }
  lockBtn(ctx, t, FT.lock - 0.12, (1 - prog(t, FT.lock + 0.25, 0.25)) * prog(t, 0.2, 0.3));
  xPill(ctx, `COMMON · +${TIER.c.pts}`, QL.mapTop + 56, TIER.c.body, TIER.c.ink, 28, prog(t, FT.lock + 0.15, 0.2) * (1 - prog(t, FT.oops, 0.3)));
  // the oops beat
  const oa = prog(t, FT.oops, 0.25) * (1 - prog(t, FT.rev - 0.15, 0.25));
  xDim(ctx, oa * 0.45);
  if (oa > 0) { ctx.save(); ctx.globalAlpha = oa; xBig(ctx, X.oops || `${displayName(pickName)} was RIGHT THERE.`, 540, 820, 86, '#FFFFFF', 760); ctx.restore(); }
  // the reveal
  const [px, py] = toScreen(projection(Q_PICK_LL), c);
  xGlow(ctx, t, FT.rev, px, py);
  qPin(ctx, t, FT.rev - 0.45, FT.rev, px, py, 1.25, NAVY);
  qTag(ctx, px, py - 6, tagLabel(pickName), prog(t, FT.rev + 0.1, 0.2), true, 34);
  xCard(ctx, t, FT.card, { tier: pickTier, head: PICK_HEAD, big: PICK_BIG, fact: PICK_FACT });
  xAsk(ctx, 'Would you have pinned it?', 1282, prog(t, FT.ask, 0.3));
  xHdr(ctx, { eyebrow: 'RAREST FINDS · FAIL OF THE DAY', hook: Q_HOOK, sub: X.sub || 'Yellow had one job…' });
  xCta(ctx, t, CTA_LABEL, CTA_URL, FT.rev + 0.9);
  const sad = t > FT.rev + 0.4 ? 0.12 : 0, hop = t > FT.lock && t < FT.lock + 0.5 ? Math.sin(Math.PI * (t - FT.lock) / 0.5) * 22 : 0;
  character(ctx, 'yellow', yx, yy - hop, 100, { squash: sad + (t > FT.lock && t < FT.lock + 0.12 ? 0.1 : 0) });
  spacedJ(ctx, 'YELLOW', yx, yy + 86, 700, 20, CREAM, 0.2);
  bubble(ctx, X.say1 || 'Easy.', yx + 10, yy - 70, prog(t, 0.5, 0.2) * (1 - prog(t, 1.9, 0.2)));
  bubble(ctx, X.say2 || 'Nailed it.', yx + 10, yy - 70, prog(t, FT.lock + 0.35, 0.2) * (1 - prog(t, FT.oops, 0.2)));
  bubble(ctx, X.say3 || '…oh.', yx + 10, yy - 70, prog(t, FT.rev + 0.6, 0.2));
}
function drawF(ctx, t) { fMain(ctx, t); }
const FIN_F = FT.fin;
function evF() {
  ev(0, 'open'); ev(0.5, 'pop');
  let prev = null;
  for (let t = FT.enter; t < FT.lock; t += 1 / FPS) { const n = fHoverName(t); if (prev !== null && n !== prev) ev(t, 'tick'); prev = n; }
  ev(FT.lock - 0.12, 'tick'); ev(FT.lock + 0.12, 'thunk', { n: 0 }); ev(FT.lock + 0.35, 'pop');
  ev(FT.oops - 0.2, 'whoosh'); QUIET.push([FT.oops, FT.rev]);
  ev(FT.roll, 'roll', { d: FT.rev - FT.roll }); ev(FT.rev, 'reveal'); ev(FT.card, 'swish'); ev(FT.rev + 0.6, 'pop');
}

// ---------------------------------------------------------------- U · the unfinished reveal
// The Common picks drop, then a gold card: the Legendary answer stays hidden, with one hint. Comment your guess.
const UT = { intro: 2.2, xf: 0.4, pins: [0.15, 0.55, 0.95], fall: 0.4, mys: 1.9, ask: 3.0, tmr: 3.7, fin: 7.6 };
function uMain(ctx, u) {
  const c = { ...CAM_FIT, z: CAM_FIT.z * (1 + 0.03 * clamp(u / 7)) };
  xMap(ctx, c, COMMONS.map((q, i) => ({ name: q.name, color: TIER.c.tint, a: prog(u, UT.pins[i] + UT.fall, 0.3) })));
  const taken = [];
  COMMONS.forEach((q, i) => {
    const [x, gy] = toScreen(projection(q.ll), c);
    qPin(ctx, u, UT.pins[i], UT.pins[i] + UT.fall, x, gy);
    qTag(ctx, x, gy, tagLabel(q.name), prog(u, UT.pins[i] + UT.fall + 0.08, 0.2), false, 28, taken);
  });
  xPill(ctx, `COMMON PICKS · +${TIER.c.pts}`, QL.mapTop + 56, LAND, NAVY, 28, prog(u, UT.pins[0] + UT.fall, 0.25) * (1 - prog(u, UT.mys - 0.1, 0.3)));
  // the mystery card
  const m = prog(u, UT.mys, 0.35, back);
  xDim(ctx, prog(u, UT.mys, 0.3) * 0.5);
  if (m > 0) {
    const w = 800, h = 330, x = 540 - w / 2, y = lerp(QL.mapTop - 340, QL.mapTop + 60, m);
    xGlow(ctx, u, UT.mys + 0.2, 540, y + 160, 1, false, 520);
    ctx.save();
    ctx.shadowColor = 'rgba(7,14,38,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
    ctx.fillStyle = LAND; rr(ctx, x, y, w, h, 34); ctx.fill(); ctx.restore();
    ctx.save(); rr(ctx, x, y, w, h, 34); ctx.clip(); ctx.fillStyle = GOLD_T; ctx.fillRect(x, y, w, 70); ctx.restore();
    ctx.strokeStyle = NAVY; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 34); ctx.stroke();
    spacedJ(ctx, `A LEGENDARY ONE · +${fmt(TIER.l.pts)}`, 540, y + 47, 700, 28, GOLD_INK, 0.16);
    const sh = 0.5 + 0.5 * Math.sin(u * 6);
    ctx.save(); ctx.font = '120px Fig900'; ctx.textAlign = 'center'; ctx.fillStyle = NAVY; ctx.globalAlpha = 0.85 + 0.15 * sh; ctx.fillText('? ? ?', 540, y + 196); ctx.restore();
    jost(ctx, 500, 32); ctx.fillStyle = NAVY; ctx.textAlign = 'center';
    wrap(ctx, 'Hint: ' + X.hint, w - 80).slice(0, 2).forEach((l, i) => ctx.fillText(l, 540, y + 262 + i * 38));
  }
  xAsk(ctx, 'Comment your guess', 1150, prog(u, UT.ask, 0.3));
  xPill(ctx, X.later || 'ANSWER TOMORROW · FOLLOW', 1262, GOLD_T, GOLD_INK, 26, prog(u, UT.tmr, 0.25, back));
  xHdr(ctx, { eyebrow: 'RAREST FINDS · CAN YOU FIND IT?', hook: Q_HOOK, sub: u < UT.mys ? 'Everyone says these…' : 'The Legendary one is still hiding…' });
  xCta(ctx, u, X.cta || 'Check yours in Past days · link in bio', CTA_URL, UT.tmr + 0.6);
}
function drawU(ctx, t) { xIntro(ctx, t, UT.intro, UT.xf, (g, tt, k) => qPrompt(g, tt, k), uMain); }
const FIN_U = UT.intro + UT.fin;
function evU() {
  ev(0, 'open'); ev(0.08, 'pop'); ev(UT.intro - 0.32, 'whoosh');
  UT.pins.slice(0, COMMONS.length).forEach((p, j) => ev(UT.intro + p + UT.fall, 'thunk', { n: j }));
  ev(UT.intro + UT.mys - 0.2, 'whoosh'); ev(UT.intro + UT.mys + 0.1, 'ding'); QUIET.push([UT.intro + UT.mys, UT.intro + UT.fin]);
  ev(UT.intro + UT.tmr, 'pop');
}

// ---------------------------------------------------------------- L · tier list
// Five rows, Common to Legendary. The answers slam into their rows; the Legendary row counts down, then the reveal.
const LT = { rows0: 0, chip0: 0.45, chipStep: 0.32, fin: 8.9 };
const L_ROWS = ['c', 'u', 'r', 'e', 'l'];
const L_PICKS = X.tiers || {}; // { c: [names], u: [...], r: [...], e: [...] } (map names)
const L_CHIPS = []; L_ROWS.slice(0, 4).forEach((k) => (L_PICKS[k] || []).forEach((n) => L_CHIPS.push({ k, n, t: LT.chip0 + L_CHIPS.length * LT.chipStep })));
Object.assign(LT, { cd0: LT.chip0 + L_CHIPS.length * LT.chipStep + 0.35 });
Object.assign(LT, { rev: LT.cd0 + 2.6, ask: LT.cd0 + 3.4 });
LT.fin = LT.ask + 2.2;
const LG = { x: 208, w: 664, top: 668, h: 104, gap: 12, lab: 196 };
function drawL(ctx, t) {
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
  xHdr(ctx, { eyebrow: 'RAREST FINDS · TIER LIST', hook: Q_HOOK, sub: '…ranked by how rare they are', bot: H, rule: false });
  const count = {};
  L_ROWS.forEach((k, i) => {
    const tier = TIER[k], y = LG.top + i * (LG.h + LG.gap), a = 1;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(246,233,215,0.08)'; rr(ctx, LG.x, y, LG.w, LG.h, 22); ctx.fill();
    ctx.save(); rr(ctx, LG.x, y, LG.w, LG.h, 22); ctx.clip(); ctx.fillStyle = tier.body; ctx.fillRect(LG.x, y, LG.lab, LG.h); ctx.restore();
    let ls = 26; while (ls > 18 && measureJ(ctx, tier.name.toUpperCase(), 700, ls, 0.12) > LG.lab - 24) ls--;
    spacedJ(ctx, tier.name.toUpperCase(), LG.x + LG.lab / 2, y + 46, 700, ls, tier.ink, 0.12);
    jost(ctx, 700, 30); ctx.fillStyle = tier.ink; ctx.textAlign = 'center'; ctx.fillText('+' + fmt(tier.pts), LG.x + LG.lab / 2, y + 82);
    ctx.restore();
    count[k] = { x: LG.x + LG.lab + 18, y };
  });
  // the chips
  const rowFont = {};
  for (const k of L_ROWS) { // the biggest chip size (up to 34 px) at which the row's chips fit
    const names = L_CHIPS.filter((c) => c.k === k).map((c) => showName(c.n));
    let f = 34; const room = LG.w - LG.lab - 34;
    while (f > 22) { ctx.font = `${f}px Fig800`; const tot = names.reduce((a, n) => a + ctx.measureText(n).width + 36 + 10, -10); if (tot <= room) break; f--; }
    rowFont[k] = f;
  }
  for (const ch of L_CHIPS) {
    const row = count[ch.k], label = showName(ch.n);
    const p = prog(t, ch.t, 0.3, back); if (p <= 0) continue;
    const f = rowFont[ch.k]; ctx.font = `${f}px Fig800`; const w = ctx.measureText(label).width + 36, h = 64;
    const x = row.x, y = row.y + (LG.h - h) / 2;
    row.x += w + 10;
    const fly = 1 - clamp((t - ch.t) / 0.3);
    ctx.save(); ctx.globalAlpha = clamp(p * 1.4);
    ctx.translate(x + w / 2 + fly * 420, y + h / 2 - fly * 60); ctx.rotate(fly * 0.25); const sc = p; ctx.scale(sc, sc);
    ctx.fillStyle = LAND; rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.fill();
    ctx.strokeStyle = TIER[ch.k].body; ctx.lineWidth = 5; rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.stroke();
    ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText(label, 0, f * 0.36);
    ctx.restore();
  }
  // the Legendary row: a ? chip that counts down, then the answer in gold
  const lr = count.l, lw = LG.w - LG.lab - 36, lh = 72, lx = lr.x, ly = lr.y + (LG.h - lh) / 2;
  const qa = prog(t, LT.cd0 - 0.3, 0.25);
  if (qa > 0 && t >= LT.rev) xGlow(ctx, t, LT.rev + 0.1, lx + lw / 2, ly + lh / 2, 1, false, 190);
  if (qa > 0) {
    const revd = t >= LT.rev, flip = revd ? clamp((t - LT.rev) / 0.25) : 0;
    ctx.save(); ctx.globalAlpha = qa;
    ctx.translate(lx + lw / 2, ly + lh / 2); ctx.scale(1, Math.max(0.02, flip < 0.5 ? Math.cos(Math.PI * flip) : -Math.cos(Math.PI * flip)));
    ctx.fillStyle = revd && flip >= 0.5 ? GOLD_T : 'rgba(246,196,83,0.18)'; rr(ctx, -lw / 2, -lh / 2, lw, lh, 20); ctx.fill();
    ctx.strokeStyle = GOLD_T; ctx.lineWidth = 4; ctx.setLineDash(revd && flip >= 0.5 ? [] : [10, 10]); rr(ctx, -lw / 2, -lh / 2, lw, lh, 20); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'center';
    if (revd && flip >= 0.5) { ctx.font = '40px Fig900'; ctx.fillStyle = GOLD_INK; let s = 40; while (s > 26 && ctx.measureText(showName(pickName)).width > lw - 30) { s--; ctx.font = `${s}px Fig900`; } ctx.fillText(showName(pickName), 0, s * 0.36); }
    else {
      const n = t < LT.cd0 ? null : Math.max(1, 3 - Math.floor((t - LT.cd0) / 0.8));
      ctx.font = '44px Fig900'; ctx.fillStyle = GOLD_T; ctx.fillText(n ? `? · ${n}` : '?', 0, 16);
    }
    ctx.restore();
  }
  if (t > LT.ask) { ctx.save(); ctx.globalAlpha = prog(t, LT.ask, 0.3); xBig(ctx, 'Which one’s in the wrong row?', 540, 1300, 46, '#FFFFFF', 760); ctx.restore(); }
  // the CTA (no top rule; the rows sit on the same navy)
  const { x, y, w, h } = QL.cta;
  const pulse = 1 + 0.045 * Math.sin(Math.PI * clamp((t - (LT.rev + 0.9)) / 0.5));
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.fillStyle = BTN_RED; rr(ctx, x, y, w, h, 32); ctx.fill();
  let fs = 44; ctx.font = `${fs}px Fig800`; while (fs > 30 && ctx.measureText(CTA_LABEL).width > w - 60) { fs--; ctx.font = `${fs}px Fig800`; }
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(CTA_LABEL, x + w / 2, y + h / 2 + fs * 0.36); ctx.restore();
  jost(ctx, 600, 32); ctx.fillStyle = SKY; ctx.textAlign = 'center'; ctx.fillText(CTA_URL, x + w / 2, QL.url);
}
const FIN_L = LT.fin;
function evL() {
  ev(0, 'open');
  L_CHIPS.forEach((ch, j) => ev(ch.t + 0.2, 'thunk', { n: j }));
  QUIET.push([LT.cd0, LT.rev]);
  [0, 0.8, 1.6].forEach((d, i) => ev(LT.cd0 + d, i === 2 ? 'beep2' : 'beep'));
  ev(LT.cd0 + 1.9, 'roll', { d: LT.rev - LT.cd0 - 1.9 }); ev(LT.rev, 'reveal'); ev(LT.ask, 'pop');
}

// ---------------------------------------------------------------- K · obvious answers lose (for Krillion players)
// Frame 1: "Obvious answers lose." over the question. The obvious picks stamp in and get crossed out, a 3-second clock, then the map shows the Legendary one.
const KT = { stamp0: 0.25, stampStep: 0.4, cd: 3 };
const K_OBVIOUS = (X.obvious || COMMONS.map((q) => q.name)).slice(0, 4);
KT.cd0 = KT.stamp0 + Math.max(1, K_OBVIOUS.length) * KT.stampStep + 0.75;
KT.intro = KT.cd0 + KT.cd + 0.5;
Object.assign(KT, { xf: 0.4, roll: 0.15, rev: 0.6, card: 0.9, ask: 2.5, fin: 4.6 });
function kPromptScreen(ctx, t, k = 0) {
  ctx.fillStyle = FOH; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, -60 * easeInOut(k));
  xPill(ctx, X.eyebrow || 'FOR KRILLION PLAYERS', 300, GOLD_T, GOLD_INK, 28);
  ctx.font = '104px Fig900'; ctx.fillStyle = CREAM; ctx.textAlign = 'center';
  ctx.fillText('Obvious answers', 540, 460); ctx.fillText('lose.', 540, 572);
  ctx.save(); ctx.font = '50px Fig700';
  const ql = qBalanced(ctx, Q_HOOK, 820, wrap(ctx, Q_HOOK, 820).length);
  ctx.fillStyle = SKY; ql.forEach((l, i) => ctx.fillText(l, 540, 672 + i * 60)); ctx.restore();
  const listTop = 900;
  const lstA = 1 - prog(t, KT.cd0 - 0.25, 0.3);
  if (lstA > 0) {
    ctx.save(); ctx.globalAlpha = lstA;
    xPill(ctx, `TOO OBVIOUS · +${TIER.c.pts}`, listTop, LAND, NAVY, 26, prog(t, KT.stamp0 - 0.15, 0.2));
    K_OBVIOUS.forEach((n, i) => {
      const ts = KT.stamp0 + i * KT.stampStep, p = prog(t, ts, 0.18), y = listTop + 118 + i * 118;
      if (p <= 0) return;
      const sc = lerp(1.6, 1, easeOut(clamp((t - ts) / 0.18)));
      ctx.save(); ctx.globalAlpha = lstA * clamp(p * 1.5); ctx.translate(540, y - 22); ctx.scale(sc, sc);
      ctx.font = '70px Fig900'; ctx.fillStyle = CREAM; ctx.textAlign = 'center'; const tw = ctx.measureText(showName(n)).width;
      ctx.fillText(showName(n), 0, 25);
      const sk = prog(t, ts + 0.16, 0.16);
      if (sk > 0) { ctx.strokeStyle = BTN_RED; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-tw / 2 - 18, 4); ctx.lineTo(-tw / 2 - 18 + (tw + 36) * sk, -2); ctx.stroke(); }
      ctx.restore();
    });
    ctx.restore();
  }
  const ca = prog(t, KT.cd0 - 0.2, 0.3);
  if (ca > 0) {
    xPill(ctx, 'NAME A RARER ONE', 1000, GOLD_T, GOLD_INK, 32, ca);
    xClock(ctx, t, KT.cd0, KT.cd, 540, 1215, 150, ca, 150);
    ctx.save(); ctx.globalAlpha = ca; ctx.font = '48px Fig800'; ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.fillText('Comment it before the reveal', 540, 1420); ctx.restore();
  }
  ctx.restore();
}
const K_CAM = (() => { const [px, py] = projection(Q_PICK_LL); return { z: X.zoom ?? 2.2, fx: px, fy: py, sx: 540, sy: 1105 }; })();
function kMain(ctx, u) {
  const c = { ...K_CAM, z: K_CAM.z * (0.82 + 0.18 * prog(u, 0, KT.rev + 0.2, easeInOut)) * (1 + 0.025 * clamp(u / 5)) };
  xMap(ctx, c, [{ name: pickName, color: GOLD_T, a: prog(u, KT.rev, 0.3), flash: 1 - prog(u, KT.rev, 0.6) }]);
  const [px, py] = toScreen(projection(Q_PICK_LL), c);
  xGlow(ctx, u, KT.rev, px, py);
  qPin(ctx, u, KT.rev - 0.45, KT.rev, px, py, 1.25, NAVY);
  qTag(ctx, px, py - 6, tagLabel(pickName), prog(u, KT.rev + 0.1, 0.2), true, 34);
  xCard(ctx, u, KT.card, { tier: pickTier, head: PICK_HEAD, big: PICK_BIG, fact: PICK_FACT });
  xAsk(ctx, 'What did you name? Comment it', 1282, prog(u, KT.ask, 0.3));
  xHdr(ctx, { eyebrow: 'RAREST FINDS · OBVIOUS ANSWERS LOSE', hook: Q_HOOK, sub: 'The rarest one:' });
  xCta(ctx, u, CTA_LABEL, CTA_URL, KT.rev + 0.9);
}
function drawK(ctx, t) { xIntro(ctx, t, KT.intro, KT.xf, kPromptScreen, kMain); }
const FIN_K = KT.intro + KT.fin;
function evK() {
  ev(0, 'open');
  K_OBVIOUS.forEach((n, i) => { const ts = KT.stamp0 + i * KT.stampStep; ev(ts, 'thunk', { n: i }); ev(ts + 0.18, 'tick'); });
  QUIET.push([KT.cd0 - 0.2, KT.intro + KT.rev]);
  for (let i = 0; i < KT.cd; i++) ev(KT.cd0 + i, i === KT.cd - 1 ? 'beep2' : 'beep');
  ev(KT.cd0 + KT.cd, 'ding'); ev(KT.intro - 0.32, 'whoosh');
  ev(KT.intro + KT.roll, 'roll', { d: KT.rev - KT.roll }); ev(KT.intro + KT.rev, 'reveal'); ev(KT.intro + KT.card, 'swish');
}

// ---------------------------------------------------------------- IG · Instagram carousel (5 slides, 1080 × 1350)
async function carousel(dir) {
  const CW = 1080, CH = 1350, cv = createCanvas(CW, CH), g = cv.getContext('2d');
  fs.mkdirSync(dir, { recursive: true });
  const save = (i) => fs.writeFileSync(path.join(dir, `slide-${i}.png`), cv.toBuffer('image/png'));
  const header = (eyebrow) => {
    g.save(); g.translate(0, -172); qPlatformHeader(g); g.restore(); // wordmark at y 120
    spacedJ(g, eyebrow, CW / 2, 196, 600, 24, SKY, 0.22);
  };
  const four = (cy, h = 120) => { [['pink', 300], ['yellow', 460], ['teal', 620], ['blue', 780]].forEach(([k, x], i) => character(g, k, x, cy + Math.sin(i) * 6, h)); };
  // 1 · the hook
  g.fillStyle = FOH; g.fillRect(0, 0, CW, CH);
  header('RAREST FINDS · A DAILY MAP GAME');
  { const P = fitPrompt(g, Q_HOOK, 520); g.font = `${Math.min(P.size, 116)}px Fig800`; const s = Math.min(P.size, 116), lh = Math.round(s * 1.08);
    const lines = (() => { const n = wrap(g, Q_HOOK, 900).length; return qBalanced(g, Q_HOOK, 900, n); })();
    const top = 520 - (lines.length * lh) / 2;
    g.fillStyle = CREAM; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, CW / 2, top + Math.round(s * 0.86) + i * lh)); }
  g.font = '68px Yellowtail'; g.fillStyle = GOLD_T; g.textAlign = 'center'; g.fillText('How rare is your answer?', CW / 2, 860);
  { const t2 = 'SWIPE  →', w2 = measureJ(g, t2, 700, 30, 0.2) + 64; g.fillStyle = BTN_RED; rr(g, CW / 2 - w2 / 2, 930, w2, 66, 33); g.fill(); spacedJ(g, t2, CW / 2, 974, 700, 30, '#FFFFFF', 0.2); }
  four(1180);
  save(1);
  // 2–4 · the map slides
  const mapSlide = (eyebrow, title, items, pickOn) => {
    const top = 330, saveQL = { mapTop: QL.mapTop, mapBot: QL.mapBot };
    QL.mapTop = top; QL.mapBot = CH;
    const lls = items.map((it) => it.ll).concat(pickOn ? [Q_PICK_LL] : []);
    const box = { x0: 150, x1: 930, y0: top + 160, y1: CH - 120 };
    const pts = lls.map((ll) => projection(ll)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const z = clamp(Math.min((box.x1 - box.x0) / Math.max(1, Math.max(...xs) - Math.min(...xs)), (box.y1 - box.y0) / Math.max(1, Math.max(...ys) - Math.min(...ys))), 0.9, 5);
    const c = { z, fx: (Math.max(...xs) + Math.min(...xs)) / 2, fy: (Math.max(...ys) + Math.min(...ys)) / 2, sx: CW / 2, sy: (box.y0 + box.y1) / 2 };
    const tints = items.map((it) => ({ name: it.name, color: TIER[it.k].tint, a: 1 }));
    if (pickOn) tints.push({ name: pickName, color: GOLD_T, a: 1 });
    xMap(g, c, tints);
    const taken = [];
    if (pickOn) { const [px, py] = toScreen(projection(Q_PICK_LL), c); xGlow(g, 9, 8, px, py); qPin(g, 9, 0, 0.5, px, py, 1.25, NAVY); qTag(g, px, py - 6, tagLabel(pickName), 1, true, 34, taken); }
    for (const it of items) { const [x, y] = toScreen(projection(it.ll), c); qPin(g, 9, 0, 0.5, x, y, 1, TIER[it.k].body === TIER.c.body ? NAVY : NAVY); qTag(g, x, y, `${tagLabel(it.name)} · +${TIER[it.k].pts}`, 1, false, 26, taken); }
    g.fillStyle = FOH; g.fillRect(0, 0, CW, top); g.fillStyle = '#30467A'; g.fillRect(0, top - 3, CW, 3);
    header(eyebrow);
    g.font = '76px Fig800'; g.fillStyle = CREAM; g.textAlign = 'center'; g.fillText(title, CW / 2, 292);
    QL.mapTop = saveQL.mapTop; QL.mapBot = saveQL.mapBot;
  };
  const S = X.slides || {};
  mapSlide('COMMON · +100 EACH', 'Most people say…', (S.common || []).map((n) => ({ name: n, ll: llOf(n), k: 'c' })), false); save(2);
  mapSlide('GETTING RARER', 'A little rarer…', (S.rarer || []).map((n) => ({ name: n, ll: llOf(n), k: tierOf(n).k })), false); save(3);
  mapSlide(`LEGENDARY · +${fmt(TIER.l.pts)}`, 'The rarest one:', [], true);
  { // the fact under the pick
    const w = 900, h = 120, x = CW / 2 - w / 2, y = CH - 170;
    g.fillStyle = LAND; rr(g, x, y, w, h, 26); g.fill(); g.strokeStyle = NAVY; g.lineWidth = 3.5; rr(g, x, y, w, h, 26); g.stroke();
    jost(g, 500, 32); g.fillStyle = NAVY; g.textAlign = 'center'; wrap(g, PICK_FACT, w - 60).slice(0, 2).forEach((l, i, a) => g.fillText(l, CW / 2, y + h / 2 + 11 - (a.length - 1) * 19 + i * 38));
  }
  save(4);
  // 5 · play
  g.fillStyle = FOH; g.fillRect(0, 0, CW, CH);
  header('RAREST FINDS');
  g.font = '104px Fig900'; g.fillStyle = CREAM; g.textAlign = 'center'; g.fillText('Today’s 5', CW / 2, 430); g.fillText('are live.', CW / 2, 548);
  g.font = '44px Fig700'; g.fillStyle = SKY; g.fillText('A free daily map game.', CW / 2, 650); g.fillText('The rarer your pick, the more you score.', CW / 2, 708);
  { const w2 = 700, h2 = 120, x2 = CW / 2 - w2 / 2, y2 = 790; g.fillStyle = BTN_RED; rr(g, x2, y2, w2, h2, 34); g.fill(); g.font = '48px Fig800'; g.fillStyle = '#FFFFFF'; g.fillText('Play free · link in bio', CW / 2, y2 + 76); }
  jost(g, 600, 34); g.fillStyle = SKY; g.fillText('gamenightroom.com/daily', CW / 2, 972);
  four(1170);
  save(5);
  console.log('carousel done', dir);
}

// ---------------------------------------------------------------- output (the new formats)
const PICKER = { T: [drawT, FIN_T, evT], E: [drawE, FIN_E, evE], F: [drawF, FIN_F, evF], U: [drawU, FIN_U, evU], L: [drawL, FIN_L, evL], K: [drawK, FIN_K, evK] };
if (POSTER) { await carousel(out); process.exit(0); }
if (!PICKER[STYLE]) { console.error('formats.mjs: --style must be T, E, F, U, L, K or IG'); process.exit(1); }
const [DRAW0, FIN] = PICKER[STYLE];
let _f0 = null;
function DRAW(ctx, t) { // the format, a 0.35 s fade back to frame 1 so it loops, grain, and the guides when asked
  DRAW0(ctx, t);
  const lf = prog(t, FIN - 0.35, 0.35, easeInOut);
  if (lf > 0) { if (!_f0) { _f0 = createCanvas(W, H); DRAW0(_f0.getContext('2d'), 0); } ctx.save(); ctx.globalAlpha = lf; ctx.drawImage(_f0, 0, 0); ctx.restore(); }
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.06; ctx.drawImage(grain, 0, 0); ctx.restore();
  if (argv.includes('--guides')) {
    ctx.save(); ctx.fillStyle = 'rgba(255,0,0,0.28)';
    ctx.fillRect(0, 0, W, 230); ctx.fillRect(0, 1620, W, H - 1620); ctx.fillRect(0, 230, SAFE.l, 1390); ctx.fillRect(SAFE.r, 230, W - SAFE.r, 670);
    ctx.fillRect(SAFE.rBand, 900, W - SAFE.rBand, 720); ctx.restore();
  }
}
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { DRAW(ctx, s); fs.writeFileSync(path.join(out, `${STYLE}-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done', STYLE, 'length', FIN.toFixed(2), 's');
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(FIN * FPS);
  for (let i = 0; i < frames; i++) { DRAW(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    if (argv.includes('--silent')) { fs.renameSync(tmp, out); console.log('rendered (silent)', out); return; }
    PICKER[STYLE][2]();
    const base = out.replace(/\.mp4$/, ''), evFile = base + '.events.json', wav = base + '.wav', tmp2 = base + '.mux.mp4';
    fs.writeFileSync(evFile, JSON.stringify({ v: 6, style: STYLE, duration: FIN, T: {}, events: EV.sort((a, b) => a.t - b.t), quiet: QUIET }));
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out);
    for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames', FIN.toFixed(2), 's, with sound');
  });
}
