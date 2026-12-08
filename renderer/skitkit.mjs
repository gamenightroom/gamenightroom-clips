// Skit kit (Dec 8, 2026): the shared parts of the family-cartoon skits (DNA Test, Last Slice, Couples Therapy).
// GameNightRoom's own characters (official artwork, no arms) with faces drawn live, typewriter speech bubbles, a timeline
// built from the script (or from real voice files: each line then lasts exactly as long as its file and the mouths
// follow its loudness), the dining room, and the render + sound + loudness pipeline.
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

export { createCanvas, loadImage, Path2D };
export const W = 1080, H = 1920, FPS = 30;
export const HERE = path.dirname(new URL(import.meta.url).pathname);
const F = path.join(HERE, 'node_modules/@expo-google-fonts');
const font = (file, name) => GlobalFonts.registerFromPath(`${F}/${file}`, name);
font('figtree/700Bold/Figtree_700Bold.ttf', 'Fig700');
font('figtree/800ExtraBold/Figtree_800ExtraBold.ttf', 'Fig800');
font('figtree/900Black/Figtree_900Black.ttf', 'Fig900');
font('courier-prime/700Bold/CourierPrime_700Bold.ttf', 'CourB');
font('rye/400Regular/Rye_400Regular.ttf', 'Rye'); // High Noon's display face
GlobalFonts.registerFromPath(path.join(HERE, 'assets/fonts/Anton-Regular.ttf'), 'Anton');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

export const argv = process.argv.slice(2);
export const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const back = (x) => { x = clamp(x); const c = 1.70158 * 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const NAVY = '#010E43', CREAM = '#FFF8EC';
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export function wrap(ctx, text, maxW) { const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); return lines; }
export function spaced(c, s, x, y, sp) { const chars = [...s]; let w = 0; for (const ch of chars) w += c.measureText(ch).width + sp; w -= sp; let cx = x - w / 2; c.textAlign = 'left'; for (const ch of chars) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + sp; } }

// ---------- characters
const ART = JSON.parse(fs.readFileSync(path.join(HERE, 'assets/avatars/player-avatar-artwork.json'), 'utf8'));
const BOUNDS = { 0: [18, 154], 1: [16, 151], 3: [3, 173], 10: [43, 155], 11: [61, 157] }; // art-space top and bottom of each shape
async function body(i) {
  const s = ART.shapes[i];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 190" width="800" height="950"><defs><radialGradient id="g" cx=".3" cy=".2" r=".9"><stop stop-color="${s.light}"/><stop offset=".53" stop-color="${s.color}"/><stop offset="1" stop-color="${s.deep}"/></radialGradient></defs><ellipse cx="80" cy="177" rx="48" ry="9" fill="${s.color}" opacity=".16"/><path d="${s.path}" fill="url(#g)"/></svg>`;
  return { img: await loadImage(Buffer.from(svg)), faceY: s.faceY, color: s.color, top: BOUNDS[i][0], bot: BOUNDS[i][1] };
}
export const CH = {};
export async function cast(map) { for (const [k, i] of Object.entries(map)) CH[k] = await body(i); return CH; }
const P2 = (d) => new Path2D(d);
export const SQUARE = P2(ART.shapes[1].path);
const FACE = {
  mouthOpen: P2('M63 94H97Q101 94 99 101Q94 116 80 116Q66 116 61 101Q59 94 63 94Z'),
  mouthHalf: P2('M67 96H93Q96 96 94 101Q90 109 80 109Q70 109 66 101Q64 96 67 96Z'),
  smile: P2('M68 99Q80 112 92 99'), flat: P2('M70 104L90 104'), frown: P2('M68 110Q80 98 92 110'), smirk: P2('M70 105Q84 110 94 98'),
  grit: P2('M66 98H94V108H66Z'), wink: P2('M107 69L95 76L107 81'), closed: P2('M49 83Q60 61 71 83M89 83Q100 61 111 83'),
  browsAngry: P2('M47 58L71 66M113 58L89 66'), browsUp: P2('M48 58Q60 50 72 56M88 56Q100 50 112 58'), browsSad: P2('M48 64L70 58M112 64L90 58'),
};
// face = { eyes: normal|wink|wide|narrow|closed|down|side|squint, mouth: smile|open|o|flat|frown|smirk|grit|chew, brows: none|angry|up|sad }
function face(ctx, f, talk, t) {
  ctx.fillStyle = NAVY; ctx.strokeStyle = NAVY; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const e = f.eyes || 'normal';
  const ell = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  if (e === 'normal') { ell(60, 76, 6.5, 10.5); ell(100, 76, 6.5, 10.5); }
  else if (e === 'down') { ell(60, 80, 6.5, 8); ell(100, 80, 6.5, 8); }
  else if (e === 'wide') { ell(60, 75, 8.5, 13.5); ell(100, 75, 8.5, 13.5); ctx.fillStyle = '#FFFFFF'; ell(62.5, 70, 2.6, 3.6); ell(102.5, 70, 2.6, 3.6); ctx.fillStyle = NAVY; }
  else if (e === 'narrow') { ell(60, 78, 7, 4.6); ell(100, 78, 7, 4.6); }
  else if (e === 'squint') { ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(50, 78); ctx.lineTo(70, 78); ctx.moveTo(90, 78); ctx.lineTo(110, 78); ctx.stroke(); }
  else if (e === 'side') { ell(53, 78, 6.5, 8.5); ell(93, 78, 6.5, 8.5); }
  else if (e === 'wink') { ell(60, 76, 6.5, 10.5); ctx.lineWidth = 6; ctx.stroke(FACE.wink); }
  else if (e === 'closed') { ctx.lineWidth = 6.5; ctx.stroke(FACE.closed); }
  if (f.brows && f.brows !== 'none') { ctx.lineWidth = 5.5; ctx.stroke(f.brows === 'angry' ? FACE.browsAngry : f.brows === 'up' ? FACE.browsUp : FACE.browsSad); }
  if (f.glasses) { ctx.save(); ctx.lineWidth = 4.5; ctx.strokeStyle = '#2A1D14'; ctx.beginPath(); ctx.arc(60, 77, 17, 0, 7); ctx.moveTo(117, 77); ctx.arc(100, 77, 17, 0, 7); ctx.moveTo(77, 75); ctx.quadraticCurveTo(80, 71, 83, 75); ctx.stroke(); ctx.restore(); }
  let m = talk === 2 ? 'open' : talk === 1 ? 'half' : (f.mouth || 'smile');
  if (m === 'chew') m = Math.sin((t || 0) * 18) > 0 ? 'half' : 'flat';
  if (m === 'open') ctx.fill(FACE.mouthOpen); else if (m === 'half') ctx.fill(FACE.mouthHalf);
  else if (m === 'o') ell(80, 104, 7.5, 9.5);
  else if (m === 'grit') { ctx.fillStyle = '#FFFFFF'; ctx.fill(FACE.grit); ctx.lineWidth = 4.5; ctx.stroke(FACE.grit); ctx.beginPath(); ctx.moveTo(73, 98); ctx.lineTo(73, 108); ctx.moveTo(80, 98); ctx.lineTo(80, 108); ctx.moveTo(87, 98); ctx.lineTo(87, 108); ctx.lineWidth = 3; ctx.stroke(); }
  else { ctx.lineWidth = 7; ctx.stroke(FACE[m] || FACE.smile); }
}
// a character standing on (x, base); h = drawn height
export function drawChar(ctx, key, x, base, h, st = {}) {
  const c = CH[key]; const w = h * 800 / 950; const sx = st.sx || 1, sy = st.sy || 1;
  ctx.save(); ctx.translate(x, base - (st.hop || 0)); ctx.rotate(st.tilt || 0); ctx.scale(sx, sy); ctx.translate(-w / 2, -h * (177 / 190));
  ctx.drawImage(c.img, 0, 0, w, h);
  if (st.shine) { const k = st.shine; ctx.save(); ctx.translate(w * 0.74, h * ((c.top + 30) / 190)); ctx.scale(k, k); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 30; const a = i * Math.PI / 4 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); }
  ctx.translate(0, (c.faceY + (st.lookY || 0)) * h / 190); ctx.translate((st.lookX || 0) * h / 190, 0); ctx.scale(w / 160, h / 190);
  face(ctx, st.face || {}, st.talk || 0, st.t);
  if (st.sweat) { ctx.fillStyle = '#7CC8FF'; ctx.beginPath(); ctx.moveTo(140, 28); ctx.quadraticCurveTo(150, 46, 140, 52); ctx.quadraticCurveTo(130, 46, 140, 28); ctx.fill(); if (st.sweat > 1) { ctx.beginPath(); ctx.moveTo(22, 40); ctx.quadraticCurveTo(30, 56, 22, 61); ctx.quadraticCurveTo(14, 56, 22, 40); ctx.fill(); } }
  ctx.restore();
}
export const headTop = (key, base, h) => base - h * (177 - CH[key].top) / 190;
export const bottomPad = (key, h) => h * (177 - CH[key].bot) / 190; // how far below the shape the base point sits

// ---------- timeline from the script, or from real voice files (L01.mp3 …)
const CPS = 0.064;
export function sayTime(text) { let t = 0; for (const c of text) t += c === '…' ? 0.5 : c === ',' ? 0.18 : '.!?'.includes(c) ? 0.22 : CPS; return t; }
export function timeline(SCENES, PITCH, voiceDir) {
  const VOICE = {};
  if (voiceDir) for (const f of fs.readdirSync(voiceDir)) {
    const m = f.match(/^(L\d\d)\.(mp3|wav|m4a)$/i); if (!m) continue; const p = path.join(voiceDir, f);
    // trim the silence at the start, as add_voices.py does, so the line starts on its word
    const trimmed = path.join('/tmp', 'skit-' + path.basename(voiceDir) + '-' + m[1] + '.wav');
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', p, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse', '-ac', '1', '-ar', '44100', trimmed]);
    const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', trimmed]);
    const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', trimmed, '-ac', '1', '-ar', '1000', '-f', 's16le', '-'], { maxBuffer: 1 << 26 }).stdout;
    const s = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 2)); const env = [];
    for (let i = 0; i < s.length; i += 33) { let m2 = 0; for (let j = i; j < Math.min(s.length, i + 33); j++) m2 = Math.max(m2, Math.abs(s[j])); env.push(m2 / 32768); }
    const peak = Math.max(...env, 1e-6); VOICE[m[1]] = { file: trimmed, dur: parseFloat(pr.stdout.toString()), env: env.map((v) => v / peak) };
  }
  let clock = 0, n = 0; const LINES = [];
  for (const sc of SCENES) {
    sc.t0 = clock; let t = clock;
    for (const [who, text, gap] of sc.lines) {
      const id = 'L' + String(++n).padStart(2, '0'); t += gap; const v = VOICE[id]; const d = v ? v.dur : sayTime(text);
      LINES.push({ id, scene: sc.id, who, text, t0: t, t1: t + d }); t += d + (v ? 0.28 : 0.42);
    }
    sc.t1 = t + sc.tail; clock = sc.t1;
  }
  const BLIPS = [];
  for (const l of LINES) {
    if (VOICE[l.id]) continue; let t = l.t0, k = 0;
    for (const c of l.text) {
      const d = c === '…' ? 0.5 : c === ',' ? 0.18 : '.!?'.includes(c) ? 0.22 : CPS;
      if (/[a-z0-9$]/i.test(c) && k % 3 === 0) BLIPS.push({ who: l.who, t, d: 0.095, p: (PITCH[l.who] || 260) * (0.9 + ((k * 7919) % 23) / 100) });
      if (/[a-z0-9$]/i.test(c)) k++; t += d;
    }
  }
  const talking = (who, t) => {
    const l = LINES.find((x) => x.who === who && t >= x.t0 && t < x.t1); if (!l) return 0;
    const v = VOICE[l.id];
    if (v) { const e = v.env[Math.floor((t - l.t0) * 30)] || 0; return e > 0.45 ? 2 : e > 0.15 ? 1 : 0; }
    const b = BLIPS.find((b) => b.who === who && t >= b.t && t < b.t + b.d); return b ? ((t - b.t) / b.d < 0.6 ? 2 : 1) : 0;
  };
  const scene = (t) => SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];
  const lineAt = (sc, t) => LINES.filter((l) => l.scene === sc && t >= l.t0 - 0.05).pop();
  const L = (id) => LINES.find((l) => l.id === id);
  return { LINES, DUR: clock, BLIPS, VOICE, talking, scene, lineAt, L };
}

// ---------- speech bubble (screen space) with typewriter text
export function bubble(ctx, l, t, ax, ay, opts = {}) {
  if (!l) return; const p = clamp((t - l.t0 + 0.12) / 0.18); if (p <= 0) return;
  const shown = Math.ceil(l.text.length * clamp((t - l.t0) / Math.max(0.2, (l.t1 - l.t0) * 0.9)));
  const size = opts.size || 60; ctx.font = `900 ${size}px ${opts.font || 'Fig900'}`; const maxW = opts.maxW || 700;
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
export function chip(ctx, text, x, y, s = 1, bg = NAVY, fg = '#FFFFFF', rot = 0, fontName = '900 34px Fig900') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.font = fontName; const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(ctx, -w / 2 + 4, -26 + 6, w, 52, 26); ctx.fill(); ctx.fillStyle = bg; rr(ctx, -w / 2, -26, w, 52, 26); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.restore();
}
export function emoji(ctx, ch, x, y, s, a = 1) { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); ctx.font = '110px Emoji'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 0); ctx.restore(); }
export function cam(ctx, c, fn) { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y); fn(); ctx.restore(); }
export const toScreen = (c, x, y) => [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2];

// ---------- end card
export function endCard(ctx, lt, who, title, line1, line2) {
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H); const p = easeOut(lt / 0.5);
  const xs = who.length === 4 ? [225, 435, 645, 855] : who.length === 3 ? [300, 540, 780] : [400, 680];
  who.forEach(([k, h, f], i) => { const pop = back(clamp((lt - i * 0.08) / 0.4)); const hop = Math.abs(Math.sin((lt + i * 0.3) * 4)) * 16 * (lt < 1.4 ? 1 : 0); drawChar(ctx, k, xs[i], 900, h * (0.8 + 0.2 * pop), { hop, face: f || { eyes: 'normal', mouth: 'open' } }); });
  ctx.save(); ctx.globalAlpha = p; ctx.textAlign = 'center';
  if (title) { ctx.fillStyle = '#8A6A2C'; ctx.font = '800 34px Fig800'; spaced(ctx, title, W / 2, 1000, 5); }
  ctx.fillStyle = NAVY; ctx.font = '900 104px Fig900'; ctx.textAlign = 'center'; ctx.fillText('GameNightRoom', W / 2, 1110);
  ctx.font = '800 44px Fig800'; ctx.fillStyle = '#3A4466'; ctx.fillText(line1, W / 2, 1196); if (line2) ctx.fillText(line2, W / 2, 1258); ctx.restore();
}

// ---------- render: frames → H.264, then the sound (skit_audio.py), then two-pass loudness to about -14 LUFS
export async function render(out, draw, DUR, plan, stillsArg) {
  const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  if (stillsArg) {
    fs.mkdirSync(out, { recursive: true });
    for (const s of stillsArg.split(',').map(Number)) { ctx.save(); draw(ctx, s); ctx.restore(); fs.writeFileSync(path.join(out, `s-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
    console.log('stills done', DUR.toFixed(2)); return;
  }
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) { ctx.save(); draw(ctx, i / FPS); ctx.restore(); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  await new Promise((res) => ff.on('close', (code) => { if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); } res(); }));
  const b = out.replace(/\.mp4$/, ''); const planF = b + '.plan.json', wav = b + '.wav', tmp2 = b + '.mux.mp4', ln = b + '.ln.mp4';
  fs.writeFileSync(planF, JSON.stringify({ duration: DUR, ...plan }));
  if (spawnSync('python3', [path.join(HERE, 'skit_audio.py'), planF, wav], { stdio: 'inherit' }).status !== 0) process.exit(1);
  if (spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' }).status !== 0) process.exit(1);
  const meas = spawnSync('ffmpeg', ['-hide_banner', '-i', tmp2, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const j = JSON.parse(meas.slice(meas.lastIndexOf('{'), meas.lastIndexOf('}') + 1));
  if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp2, '-c:v', 'copy', '-af', `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`, '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart', ln], { stdio: 'inherit' }).status !== 0) process.exit(1);
  fs.renameSync(ln, out); for (const f of [tmp, tmp2, wav, planF]) fs.rmSync(f, { force: true });
  console.log('rendered', out, frames, 'frames', DUR.toFixed(2), 's');
}
export function timingJSON(SCENES, T) { return JSON.stringify({ duration: +T.DUR.toFixed(2), scenes: SCENES.map((s) => [s.id, +s.t0.toFixed(2)]), lines: T.LINES.map((l) => [l.id, l.who, +l.t0.toFixed(2), +(l.t1 - l.t0).toFixed(2), l.text]) }); }
export function voicePlan(T) { return { blips: argv.includes('--novox') ? [] : T.BLIPS, voices: T.LINES.filter((l) => T.VOICE[l.id]).map((l) => ({ t: l.t0, file: T.VOICE[l.id].file })) }; }
