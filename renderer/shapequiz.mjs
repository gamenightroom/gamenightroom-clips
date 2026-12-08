// "Name the country from its shape" (TikTok recovery week, Dec 7, 2026). Eight rounds, Very Easy → Impossible:
// the outline alone with a timer bar, then the name, its flag and where it sits on a small world map. Viewers keep score.
// Light "chart paper" look so it never resembles the dark Which-is-bigger quiz posted the same day.
//   node shapequiz.mjs <out.mp4> [--set 1]      picture + music/sfx
//   node shapequiz.mjs <outdir> --stills 1,3 [--set 1]
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { feature } from 'topojson-client';
import { geoAzimuthalEqualArea, geoCentroid, geoEquirectangular, geoPath } from 'd3-geo';

const W = 1080, H = 1920, FPS = 30;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/PlayfairDisplay-900-lnum.ttf'), 'PF900');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const PAPER = '#F4ECDF', NAVY = '#1B3A5C', CORAL = '#E8604C', GOLD = '#D9A23A', MUTED = '#8A97A6', LAND = '#C9D3DC';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], stillsArg = opt('--stills'), SET = opt('--set') || '1';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// [atlas name, shown name, flag, level, keep-box (mainland only) or null]
const SETS = {
  1: [
    ['Mexico', 'Mexico', '🇲🇽', 'VERY EASY', null],
    ['India', 'India', '🇮🇳', 'EASY', [67, 5, 98, 37]],
    ['Chile', 'Chile', '🇨🇱', 'EASY', [-76, -56, -66, -17]],
    ['Brazil', 'Brazil', '🇧🇷', 'MEDIUM', [-75, -34, -34, 6]],
    ['Cuba', 'Cuba', '🇨🇺', 'MEDIUM', null],
    ['Egypt', 'Egypt', '🇪🇬', 'HARD', null],
    ['Iceland', 'Iceland', '🇮🇸', 'HARD', null],
    ['South Korea', 'South Korea', '🇰🇷', 'IMPOSSIBLE', null],
  ],
  2: [
    ['Italy', 'Italy', '🇮🇹', 'VERY EASY', null],
    ['Japan', 'Japan', '🇯🇵', 'EASY', [128, 30, 146, 46]],
    ['United Kingdom', 'UK', '🇬🇧', 'EASY', [-9, 49.8, 2, 61]],
    ['Argentina', 'Argentina', '🇦🇷', 'MEDIUM', [-74, -56, -53, -21]],
    ['Vietnam', 'Vietnam', '🇻🇳', 'MEDIUM', [102, 8, 110, 24]],
    ['Norway', 'Norway', '🇳🇴', 'HARD', [4, 57, 32, 72]],
    ['Turkey', 'Turkey', '🇹🇷', 'HARD', null],
    ['Philippines', 'Philippines', '🇵🇭', 'IMPOSSIBLE', null],
  ],
};
const ROUNDS = SETS[SET];
const RT = 3.6, Q = 2.4, OUTRO = 3.2, DUR = ROUNDS.length * RT + OUTRO;

const topo = JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules/world-atlas/countries-10m.json'), 'utf8'));
const countries = feature(topo, topo.objects.countries).features;
const topo50 = JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules/world-atlas/countries-50m.json'), 'utf8'));
const world50 = feature(topo50, topo50.objects.countries);
function clip(f, box) {
  if (!box) return f; const [x0, y0, x1, y1] = box;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const keep = polys.filter((p) => { const r = p[0]; const cx = r.reduce((a, c) => a + c[0], 0) / r.length, cy = r.reduce((a, c) => a + c[1], 0) / r.length; return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1; });
  return { type: 'Feature', properties: f.properties, geometry: { type: 'MultiPolygon', coordinates: keep } };
}
// big outline: equal-area projection centred on the country, fit into its box
const BIG = { x: 540, y: 860, w: 640, h: 560 };
// mini map: equirectangular world (no Antarctica) in a 560×280 card
const MINI = { x: 260, y: 1350, w: 560, h: 280 };
const LANDS = { type: 'FeatureCollection', features: world50.features.filter((f) => f.properties.name !== 'Antarctica') };
const miniProj = geoEquirectangular().fitExtent([[MINI.x + 20, MINI.y + 20], [MINI.x + MINI.w - 20, MINI.y + MINI.h - 20]], LANDS); // same margin all round
const miniPath = geoPath(miniProj);
const worldPath = new Path2D(miniPath(LANDS));
const R = ROUNDS.map(([atlas, name, flag, level, box]) => {
  const f0 = countries.find((c) => c.properties.name === atlas); if (!f0) throw new Error('missing ' + atlas);
  const f = clip(f0, box); const c = geoCentroid(f);
  const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).scale(1).translate([0, 0]).precision(0.0001);
  const gp = geoPath(proj); const [[x0, y0], [x1, y1]] = gp.bounds(f);
  const s = Math.min(BIG.w / (x1 - x0), BIG.h / (y1 - y0));
  return { name, flag, level, big: new Path2D(gp(f)), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s, mini: new Path2D(miniPath(f0)), pin: miniProj(c) };
});

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function spaced(ctx, text, x, y, px) { const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + px * (ch.length - 1); let cx = x - tot / 2; ctx.textAlign = 'left'; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + px; }); }
function fitText(ctx, text, weight, family, size, maxW) { ctx.font = `${weight} ${size}px ${family}`; const w = ctx.measureText(text).width; if (w > maxW) { size = Math.floor(size * maxW / w); ctx.font = `${weight} ${size}px ${family}`; } return size; }

function paper(ctx) {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(27,58,92,0.10)'; // dotted chart grid
  for (let y = 40; y < H; y += 60) for (let x = 30; x < W; x += 60) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
  ctx.fillStyle = NAVY; ctx.font = '800 28px Fig800'; spaced(ctx, 'GAMENIGHTROOM · MAP QUIZ', W / 2, 262, 5);
}

function round(ctx, tq, i) {
  const r = R[i]; const inA = easeOut(tq / 0.22); const outA = 1 - clamp((tq - (RT - 0.15)) / 0.15); const rev = clamp((tq - Q) / 0.25);
  ctx.save(); ctx.globalAlpha = outA;
  // title + chip
  ctx.textAlign = 'center'; ctx.fillStyle = NAVY; fitText(ctx, 'NAME THE COUNTRY', 900, 'PF900', 100, 880); ctx.fillText('NAME THE COUNTRY', W / 2, 392);
  ctx.font = '800 26px Fig800'; const chip = `ROUND ${i + 1} OF ${R.length}  ·  ${r.level}`; const cw = ctx.measureText(chip).width + 60 + 4 * chip.length;
  const hard = r.level === 'IMPOSSIBLE'; ctx.fillStyle = hard ? CORAL : 'rgba(27,58,92,0.10)'; rr(ctx, W / 2 - cw / 2, 426, cw, 46, 23); ctx.fill();
  ctx.fillStyle = hard ? '#FFFFFF' : NAVY; spaced(ctx, chip, W / 2, 458, 4);
  // the outline (navy while you guess, coral once named), with a soft drop shadow
  const pop = 0.88 + 0.12 * back(inA); const s = r.s * pop;
  ctx.save(); ctx.translate(BIG.x, BIG.y); ctx.scale(s, s); ctx.translate(-r.cx, -r.cy);
  ctx.save(); ctx.translate(6 / s, 10 / s); ctx.fillStyle = 'rgba(27,58,92,0.18)'; ctx.fill(r.big); ctx.restore();
  ctx.fillStyle = rev > 0 ? mix(NAVY, CORAL, rev) : NAVY; ctx.fill(r.big); ctx.lineWidth = 3 / s; ctx.lineJoin = 'round'; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(r.big);
  ctx.restore();
  // timer bar (empties over Q)
  const ta = inA * (1 - rev);
  if (ta > 0) {
    ctx.save(); ctx.globalAlpha *= ta; const bw = 520, bx = W / 2 - bw / 2, by = 1196;
    ctx.fillStyle = 'rgba(27,58,92,0.12)'; rr(ctx, bx, by, bw, 18, 9); ctx.fill();
    const k = 1 - clamp(tq / Q); ctx.fillStyle = k < 0.34 ? CORAL : NAVY; rr(ctx, bx, by, Math.max(18, bw * k), 18, 9); ctx.fill();
    ctx.fillStyle = MUTED; ctx.font = '700 30px Fig700'; ctx.textAlign = 'center'; ctx.fillText('Say it out loud', W / 2, 1268); ctx.restore();
  }
  // reveal: name + flag, then where it is
  if (rev > 0) {
    ctx.save(); ctx.globalAlpha *= rev; const sc = 0.85 + 0.15 * back(rev); ctx.translate(W / 2, 1262); ctx.scale(sc, sc);
    const size = fitText(ctx, r.name.toUpperCase(), 900, 'PF900', 96, 700); const tw = ctx.measureText(r.name.toUpperCase()).width;
    ctx.font = `${Math.round(size * 0.78)}px Emoji`; const fw = ctx.measureText(r.flag).width; const gap = 22; const tot = fw + gap + tw;
    ctx.textAlign = 'left'; ctx.fillText(r.flag, -tot / 2, 0); ctx.font = `900 ${size}px PF900`; ctx.fillStyle = NAVY; ctx.fillText(r.name.toUpperCase(), -tot / 2 + fw + gap, 0);
    ctx.restore();
    const ma = clamp((tq - Q - 0.12) / 0.25);
    if (ma > 0) {
      ctx.save(); ctx.globalAlpha *= ma; ctx.fillStyle = '#FFFFFF'; rr(ctx, MINI.x, MINI.y, MINI.w, MINI.h, 22); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(27,58,92,0.15)'; ctx.stroke();
      ctx.save(); rr(ctx, MINI.x, MINI.y, MINI.w, MINI.h, 22); ctx.clip(); ctx.fillStyle = LAND; ctx.fill(worldPath); ctx.fillStyle = CORAL; ctx.fill(r.mini);
      const [px, py] = r.pin; const d = 1 - easeOut((tq - Q - 0.2) / 0.3); // pin drops in
      ctx.translate(px, py - 30 * d); ctx.fillStyle = CORAL; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -26, 13, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, -26, 5, 0, 7); ctx.fill();
      ctx.restore(); ctx.restore();
    }
  }
  ctx.restore();
}

function mix(a, b, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; }

function outro(ctx, t) {
  const a = easeOut(t / 0.3), s = 0.85 + 0.15 * back(t / 0.35);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 800); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.fillStyle = NAVY;
  fitText(ctx, 'HOW MANY', 900, 'PF900', 120, 860); ctx.fillText('HOW MANY', 0, 0);
  fitText(ctx, 'DID YOU GET?', 900, 'PF900', 120, 860); ctx.fillText('DID YOU GET?', 0, 130);
  ctx.fillStyle = CORAL; ctx.font = `900 150px PF900`; ctx.fillText(`?/${R.length}`, 0, 330);
  ctx.fillStyle = NAVY; ctx.font = '800 44px Fig800'; ctx.fillText('Comment your score 👇', 0, 440);
  ctx.restore();
  const b = clamp((t - 0.6) / 0.3); if (b > 0) { ctx.save(); ctx.globalAlpha = b; ctx.fillStyle = MUTED; ctx.font = '700 32px Fig700'; ctx.textAlign = 'center'; ctx.fillText('More map games on GameNightRoom', W / 2, 1420); ctx.restore(); }
}

function draw(ctx, t) { paper(ctx); const i = Math.floor(t / RT); if (i < R.length) round(ctx, t - i * RT, i); else outro(ctx, t - R.length * RT); }

function events() {
  const ev = [{ t: 0, k: 'open' }];
  R.forEach((r, i) => { const b = i * RT; ev.push({ t: b + 0.02, k: 'pop' }, { t: b + 0.8, k: 'tick' }, { t: b + 1.6, k: 'tick' }, { t: b + Q, k: i === R.length - 1 ? 'reveal' : 'ding' }); });
  ev.push({ t: R.length * RT, k: 'swish' }, { t: R.length * RT + 0.3, k: 'crown' });
  return ev;
}

const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { draw(ctx, s); fs.writeFileSync(path.join(out, `sq-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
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
