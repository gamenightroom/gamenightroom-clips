// GameNightRoom · December reset formats (Dec 10, 2026): host listicles, the Imposter premise, a cousins' group chat, Mafia.
// Faceless: real game lids and screens, the four official characters, synthesized music (audio.py v6), -14 LUFS.
//   node holiday.mjs <out.mp4> --v xmas5|big12|imposter|chat|mafia
//   node holiday.mjs <outdir> --v xmas5 --stills 0.5,3,14
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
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
font('archivo-black/400Regular/ArchivoBlack_400Regular.ttf', 'Archivo');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 'Emoji');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0], V = opt('--v') || 'xmas5', stillsArg = opt('--stills');

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x) => Math.pow(clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.70158 * 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(easeOut((t - a) / fi), 1 - easeIn((t - (b - fo)) / fo));

const CREAM = '#FFF1DC', GOLD = '#F6C453', INK = '#14100C';
const THEMES = {
  pine: { bg: '#0F3B2C', stripe: '#0C3326', accent: GOLD, label: 'rgba(255,241,220,0.8)', snow: true },
  red: { bg: '#D8382C', stripe: '#C52F24', accent: '#FFD84A', label: 'rgba(255,241,220,0.85)', snow: false },
  navy: { bg: '#10163A', stripe: '#0C1130', accent: '#F25C8C', label: 'rgba(255,241,220,0.75)', snow: true },
  mafia: { bg: '#0E4D3A', stripe: '#0B4232', accent: '#E9C46A', label: 'rgba(255,241,220,0.8)', snow: false },
};

const AV = { ashlee: '00-pink-circle', kim: '01-yellow-square', leo: '02-mint-triangle', oliver: '03-blue-diamond' };
const img = {};
const loadAv = async () => { for (const [k, f] of Object.entries(AV)) img[k] = await loadImage(path.join(HERE, 'assets/avatars', f + '.png')); };
const loadLid = async (k) => { img['lid:' + k] = await loadImage(path.join(HERE, 'assets/lids', k + '.png')); };
const loadScr = async (k) => { img['scr:' + k] = await loadImage(path.join(HERE, 'assets/screens', k + '.png')); };

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function wrap(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

// ---------------------------------------------------------------- the room
function room(ctx, th, t, label) {
  ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.5);
  for (let x = -1500, i = 0; x < 1500; x += 70, i++) { if (i % 2) continue; ctx.fillStyle = th.stripe; ctx.fillRect(x, -1500, 34, 3000); }
  ctx.restore();
  if (th.snow) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 70; i++) {
      const sx = (i * 397) % W, sp = 40 + (i * 53) % 70, r = 2 + (i * 7) % 5;
      const y = ((i * 211) % H + t * sp) % H, x = sx + Math.sin(t * 0.9 + i) * 14;
      ctx.globalAlpha = 0.25 + (i % 5) * 0.1; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // the label sits just under the apps' own top bars
  ctx.save(); ctx.fillStyle = th.label; ctx.font = '800 30px Fig800'; ctx.textAlign = 'left';
  const chars = [...label]; const ws = chars.map((c) => ctx.measureText(c).width); const tot = ws.reduce((a, b) => a + b, 0) + 5 * (chars.length - 1);
  let x = W / 2 - tot / 2; chars.forEach((c, i) => { ctx.fillText(c, x, 268); x += ws[i] + 5; }); ctx.restore();
}

// big outlined text; *word* = accent color
function shout(ctx, raw, cx, cy, size, accent, maxW = 900, s = 1, a = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.font = `400 ${size}px Archivo, Emoji`;
  const lines = wrap(ctx, raw, maxW); const lh = size * 1.12; const y0 = -((lines.length - 1) * lh) / 2;
  let hot = false;
  lines.forEach((line, li) => {
    const parts = line.split('*'); const full = parts.join(''); let x = -ctx.measureText(full).width / 2; ctx.textAlign = 'left';
    parts.forEach((seg, j) => {
      if (j > 0) hot = !hot; if (!seg) return;
      ctx.lineWidth = size * 0.16; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.strokeText(seg, x, y0 + li * lh + size * 0.36);
      ctx.fillStyle = hot ? accent : CREAM; ctx.fillText(seg, x, y0 + li * lh + size * 0.36);
      x += ctx.measureText(seg).width;
    });
  });
  ctx.restore();
}

function pill(ctx, text, cx, cy, { size = 44, bg = CREAM, ink = INK, s = 1, a = 1, fam = 'Fig900' } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.font = `900 ${size}px ${fam}, Emoji`; const tw = ctx.measureText(text).width; const h = size * 1.7;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, -tw / 2 - size * 0.7, -h / 2 + 6, tw + size * 1.4, h, h / 2); ctx.fill();
  ctx.fillStyle = bg; rr(ctx, -tw / 2 - size * 0.7, -h / 2, tw + size * 1.4, h, h / 2); ctx.fill();
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function body(ctx, text, cx, cy, size, color, maxW, a = 1, fam = 'Fig800') {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px ${fam}, Emoji`; ctx.fillStyle = color; ctx.textAlign = 'center';
  const lines = wrap(ctx, text, maxW); const lh = size * 1.25; const y0 = cy - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, cx, y0 + i * lh + size * 0.35)); ctx.restore();
}

function avatar(ctx, key, x, y, size, { a = 1, s = 1, name = null, nameColor = CREAM } = {}) {
  if (a <= 0 || s <= 0) return; const im = img[key]; const w = size * s, h = w * im.height / im.width;
  ctx.save(); ctx.globalAlpha = a; ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
  if (name) { ctx.fillStyle = nameColor; ctx.font = '800 34px Fig800'; ctx.textAlign = 'center'; ctx.fillText(name, x, y + h / 2 + 34); }
  ctx.restore();
}

// a phone holding one real 804 × 1320 screen
function phone(ctx, key, cx, cy, w, { a = 1, s = 1, hl = null } = {}) {
  if (a <= 0 || s <= 0) return; const im = img['scr:' + key]; const h = w * im.height / im.width; const bz = w * 0.04;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -w / 2 - bz + 12, -h / 2 - bz + 26, w + 2 * bz, h + 2 * bz, w * 0.12); ctx.fill();
  ctx.fillStyle = '#4A4A50'; rr(ctx, -w / 2 - bz - 4, -h / 2 - bz - 4, w + 2 * bz + 8, h + 2 * bz + 8, w * 0.12 + 4); ctx.fill();
  ctx.fillStyle = '#060606'; rr(ctx, -w / 2 - bz, -h / 2 - bz, w + 2 * bz, h + 2 * bz, w * 0.12); ctx.fill();
  ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, w * 0.085); ctx.clip(); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
  if (hl && hl.p > 0) {
    const k = w / 804; const [x0, y0, x1, y1] = hl.box; const q = back(hl.p);
    ctx.save(); ctx.translate(-w / 2 + (x0 + x1) / 2 * k, -h / 2 + (y0 + y1) / 2 * k); ctx.scale(0.85 + 0.15 * q, 0.85 + 0.15 * q);
    ctx.globalAlpha = clamp(hl.p * 2); ctx.lineWidth = 9; ctx.strokeStyle = '#FFD84A'; rr(ctx, -(x1 - x0) * k / 2, -(y1 - y0) * k / 2, (x1 - x0) * k, (y1 - y0) * k, 16); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

function bubble(ctx, x, y, text, p, { size = 46, color = INK, below = false } = {}) {
  if (p <= 0) return; const s = 0.6 + 0.4 * back(p);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 2);
  ctx.font = `900 ${size}px Fig900, Emoji`; const tw = ctx.measureText(text).width; const bw = tw + 56, bh = size + 40;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, -bw / 2, -bh / 2 + 6, bw, bh, bh / 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fill();
  const ty = below ? -bh / 2 : bh / 2, dir = below ? -1 : 1;
  ctx.beginPath(); ctx.moveTo(-16, ty - dir * 2); ctx.lineTo(16, ty - dir * 2); ctx.lineTo(0, ty + dir * 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

// the ending every video shares: the four characters, the address, one action
function ending(ctx, t, t0, th, lines) {
  const p = (d) => clamp((t - t0 - d) / 0.35);
  if (p(0) <= 0) return;
  ctx.save(); ctx.globalAlpha = easeOut(p(0)); ctx.fillStyle = th.bg; ctx.fillRect(0, 300, W, H - 300); ctx.restore();
  shout(ctx, lines.head, 490, 520, 84, th.accent, 760, 0.7 + 0.3 * back(p(0)), clamp(p(0) * 2));
  ['ashlee', 'kim', 'leo', 'oliver'].forEach((k, i) => {
    const hop = Math.abs(Math.sin((t - t0) * 5 + i * 0.9)) * 22;
    avatar(ctx, k, 235 + i * 170, 800 - hop, 150, { s: back(p(0.15 + i * 0.07)) });
  });
  pill(ctx, 'gamenightroom.com', 490, 1010, { size: 52, s: back(p(0.45)), a: clamp(p(0.45) * 2) });
  body(ctx, lines.sub, 490, 1110, 42, CREAM, 720, clamp(p(0.65) * 2), 'Fig700');
  body(ctx, lines.cta, 490, 1255, 48, th.accent, 720, clamp(p(0.85) * 2));
}

// ---------------------------------------------------------------- the videos
const GAMES = {
  imposter: { name: 'Imposter', line: 'One secret word. Someone is bluffing.', chip: '3–8 players' },
  'opening-bid': { name: 'Opening Bid', line: 'Champagne taste. A $20 budget.', chip: '2–6 players' },
  'scribble-chain': { name: 'Scribble Chain', line: 'Draw it. Guess it. Ruin it.', chip: '3–12 players' },
  'poke-the-bear': { name: 'Poke the Bear', line: '20 sleeping bears. One bad mood.', chip: '2–8 players' },
  'mic-drop': { name: 'Mic Drop', line: 'Write it. Win the room. Drop the mic.', chip: '3–8 players' },
  'x-marks': { name: 'X Marks', line: 'Read the clue. Chart the route. Find the treasure.', chip: '4–12 players' },
  'dial-it-in': { name: 'Dial It In', line: 'Tune in. Read the room.', chip: '2–12 players' },
  'high-noon': { name: 'High Noon', line: 'Fastest finger in the West.', chip: '2–12 players' },
  mafia: { name: 'Mafia', line: 'Deal the cards. Find the Mafia.', chip: '6–12 players', screen: 'MS_07_mafia' },
};

function listicle(spec) {
  const HOOK = 1.7, D = 2.2, END = HOOK + spec.items.length * D;
  const DUR = END + 2.8;
  const th = THEMES[spec.theme];
  const draw = (ctx, t) => {
    room(ctx, th, t, spec.label);
    // the hook, then a small header that stays
    const hp = clamp(t / 0.3);
    const shrink = easeOut((t - HOOK + 0.25) / 0.35);
    shout(ctx, spec.hook, 540, 760 - shrink * 410, 104 - shrink * 50, th.accent, 900 + shrink * 80, 0.75 + 0.25 * back(hp), t < END ? 1 : 1 - clamp((t - END) / 0.3));
    if (t < HOOK - 0.3) {
      ['ashlee', 'kim', 'leo', 'oliver'].forEach((k, i) => avatar(ctx, k, 235 + i * 170, 1130 + Math.sin(t * 6 + i) * 10, 140, { s: back(clamp((t - 0.25 - i * 0.07) / 0.3)) }));
    }
    spec.items.forEach((key, i) => {
      const t0 = HOOK + i * D, t1 = t0 + D; if (t < t0 - 0.05 || t > t1 + 0.05) return;
      const g = GAMES[key]; const pin = easeOut((t - t0) / 0.35), pout = easeIn((t - (t1 - 0.25)) / 0.25);
      const dx = (1 - back(clamp((t - t0) / 0.4))) * 760 - pout * 900;
      ctx.save(); ctx.translate(dx, 0); ctx.globalAlpha = clamp(pin * 2) * (1 - pout);
      if (g.screen) {
        phone(ctx, g.screen, 490, 805, 260);
      } else {
        const lid = img['lid:' + key], lw = 740, lh = lw * lid.height / lid.width, lx = 490 - lw / 2, ly = 840 - lh / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, lx + 10, ly + 22, lw, lh, 30); ctx.fill();
        ctx.fillStyle = CREAM; rr(ctx, lx - 9, ly - 9, lw + 18, lh + 18, 36); ctx.fill();
        ctx.save(); rr(ctx, lx, ly, lw, lh, 28); ctx.clip(); ctx.drawImage(lid, lx, ly, lw, lh); ctx.restore();
      }
      // the number
      const nb = back(clamp((t - t0 - 0.15) / 0.3));
      ctx.save(); ctx.translate(150, 605); ctx.scale(nb, nb); ctx.rotate(-0.08);
      ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '400 72px Archivo'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), 0, 4); ctx.textBaseline = 'alphabetic'; ctx.restore();
      if (g.screen) shout(ctx, g.name.toUpperCase(), 490, 1120, 80, th.accent, 760);
      body(ctx, g.line, 490, g.screen ? 1215 : 1175, 50, CREAM, 720);
      pill(ctx, `${g.chip} · own phones`, 490, g.screen ? 1320 : 1290, { size: 34, bg: 'rgba(255,241,220,0.16)', ink: CREAM, fam: 'Fig800' });
      ctx.restore();
    });
    ending(ctx, t, END, th, spec.end);
  };
  const events = [{ t: 0, k: 'open' }, { t: 0.1, k: 'pop' }, { t: HOOK - 0.25, k: 'whoosh' },
    ...spec.items.flatMap((_, i) => [{ t: +(HOOK + i * D).toFixed(2), k: 'swish' }, { t: +(HOOK + i * D + 0.2).toFixed(2), k: 'thunk', n: i }]),
    { t: END, k: 'whoosh' }, { t: END + 0.45, k: 'ding' }];
  return { DUR, draw, events, assets: async () => { await loadAv(); for (const k of spec.items) { if (GAMES[k].screen) await loadScr(GAMES[k].screen); else await loadLid(k); } } };
}

function imposter() {
  const th = THEMES.red, DUR = 14.6, END = 11.6;
  const ring = { x: 490, y: 1000, r: 250 };
  const seat = { ashlee: [0, -1], kim: [1, 0], leo: [0, 1], oliver: [-1, 0] };
  const clues = [['oliver', 'Claws', 7.1], ['ashlee', 'Red', 7.8], ['kim', 'Maine', 8.5], ['leo', '…Popcorn?', 9.4]];
  const draw = (ctx, t) => {
    room(ctx, th, t, 'GAMENIGHTROOM · IMPOSTER');
    // hook
    const h1 = clamp(t / 0.25), h2 = clamp((t - 0.9) / 0.25), hA = 1 - clamp((t - 1.75) / 0.25);
    shout(ctx, "Everyone's word is *LOBSTER.*", 540, 640, 104, th.accent, 900, 0.75 + 0.25 * back(h1), hA);
    shout(ctx, 'Except *one* of you.', 540, 980, 104, th.accent, 900, 0.75 + 0.25 * back(h2), hA * clamp(h2 * 2));
    // the two phones
    const capA = (a, b) => win(t, a, b, 0.2, 0.2);
    if (t >= 1.8 && t < 6.7) {
      const scr = t < 4.25 ? 'im_word_ashlee' : 'im_imposter_leo';
      const k = t < 4.25 ? clamp((t - 1.8) / 0.35) : clamp((t - 4.25) / 0.3);
      const out = 1 - clamp((t - 6.45) / 0.25);
      phone(ctx, scr, 490, 1050, 500, { s: 0.8 + 0.2 * back(k), a: out, hl: t < 4.25 ? { box: [100, 300, 704, 470], p: clamp((t - 2.6) / 0.3) } : { box: [180, 500, 624, 560], p: clamp((t - 5.2) / 0.3) } });
      shout(ctx, 'Most phones say *LOBSTER*', 540, 470, 70, th.accent, 900, 1, capA(1.85, 4.25));
      shout(ctx, "Leo's says *IMPOSTER.* Hint: butter", 540, 470, 66, th.accent, 900, 1, capA(4.25, 6.7));
    }
    // the table
    if (t >= 6.6) {
      const a = clamp((t - 6.6) / 0.3) * (1 - clamp((t - END) / 0.3));
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#7A1F17'; ctx.beginPath(); ctx.arc(ring.x, ring.y, 150, 0, 7); ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = '#9C2B20'; ctx.stroke(); ctx.restore();
      Object.entries(seat).forEach(([k, [sx, sy]], i) => {
        const jit = k === 'leo' && t > 9.4 ? Math.sin(t * 44) * 5 : 0;
        avatar(ctx, k, ring.x + sx * ring.r + jit, ring.y + sy * ring.r, 150, { a, s: back(clamp((t - 6.6 - i * 0.06) / 0.3)), name: k[0].toUpperCase() + k.slice(1) });
      });
      clues.forEach(([k, w, ts]) => {
        const [sx, sy] = seat[k]; const bx = ring.x + sx * ring.r + (k === 'kim' ? -40 : k === 'leo' ? 150 : 0), by = ring.y + sy * ring.r - (k === 'leo' ? 150 : 140);
        bubble(ctx, bx, by, w, clamp((t - ts) / 0.3) * a, { size: k === 'leo' ? 44 : 48 });
      });
      shout(ctx, 'One word each…', 540, 470, 76, th.accent, 900, 1, win(t, 6.7, 10.3));
      shout(ctx, 'Would you catch *Leo?*', 540, 470, 82, th.accent, 900, 0.8 + 0.2 * back(clamp((t - 10.3) / 0.3)), win(t, 10.3, END + 0.3));
    }
    ending(ctx, t, END, th, { head: 'Play *Imposter* free tonight', sub: 'Own phones. No app. No TV.', cta: 'Send this to the friend who gets caught first' });
  };
  const events = [{ t: 0, k: 'open' }, { t: 0.1, k: 'pop' }, { t: 0.9, k: 'tick' }, { t: 1.8, k: 'swish' }, { t: 2.6, k: 'thunk', n: 0 },
    { t: 4.25, k: 'swish' }, { t: 5.2, k: 'thunk', n: 1 }, { t: 6.6, k: 'whoosh' },
    ...clues.map(([, , ts], i) => ({ t: ts, k: 'thunk', n: i })), { t: 10.3, k: 'pop' }, { t: END, k: 'whoosh' }, { t: END + 0.45, k: 'ding' }];
  return { DUR, draw, events, assets: async () => { await loadAv(); await loadScr('im_word_ashlee'); await loadScr('im_imposter_leo'); } };
}

function chat() {
  const th = THEMES.navy, DUR = 15.2, END = 12.4;
  const MSG = [
    ['kim', 'christmas eve at grandma’s again 🙃', 0.3],
    ['leo', 'pls not monopoly. last year took 4 hours', 1.6],
    ['oliver', 'and grandpa won’t give up the TV', 3.0],
    ['ashlee', 'i got this', 4.3],
    ['ashlee', 'gamenightroom.com. everyone joins on their own phone', 5.2],
    ['kim', 'no app??', 6.9],
    ['ashlee', 'no app. no TV. 27 games. free', 7.8],
    ['leo', 'grandma playing Imposter is gonna be elite 😭', 9.2],
    ['oliver', 'i’m in', 10.8],
  ];
  const NAME = { kim: 'Kim', leo: 'Leo', oliver: 'Oliver', ashlee: 'You' };
  const draw = (ctx, t) => {
    room(ctx, th, t, 'POV: THE COUSINS’ GROUP CHAT, DEC 23');
    // the thread's title bar
    ctx.save(); ctx.fillStyle = 'rgba(255,241,220,0.08)'; rr(ctx, 90, 310, 790, 120, 30); ctx.fill();
    ['kim', 'leo', 'oliver', 'ashlee'].forEach((k, i) => avatar(ctx, k, 160 + i * 50, 370, 70));
    ctx.fillStyle = CREAM; ctx.font = '900 46px Fig900, Emoji'; ctx.textAlign = 'left'; ctx.fillText('cousins 🎄', 400, 386); ctx.restore();
    // lay the messages out from the top, then scroll so the newest stays in view
    ctx.save(); rr(ctx, 60, 450, 840, 1150, 0); ctx.clip();
    const rows = []; let y = 0;
    for (const [who, text, ts] of MSG) {
      if (t < ts - 0.6) break;
      const mine = who === 'ashlee'; ctx.font = '700 44px Fig700, Emoji';
      const lines = wrap(ctx, text, 520); const bh = lines.length * 56 + 40; const shown = t >= ts;
      rows.push({ who, lines, ts, mine, y, bh, shown }); y += (shown ? bh : 90) + (mine ? 22 : 64);
    }
    const scroll = Math.max(0, y - 1080);
    rows.forEach((r) => {
      const top = 470 + r.y - scroll + (r.mine ? 0 : 40);
      if (!r.shown) { // typing dots
        if (r.mine) return;
        ctx.fillStyle = 'rgba(255,241,220,0.14)'; rr(ctx, 200, top, 150, 76, 38); ctx.fill();
        for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(255,241,220,${0.4 + 0.5 * Math.max(0, Math.sin(t * 9 - i))})`; ctx.beginPath(); ctx.arc(240 + i * 35, top + 38, 9, 0, 7); ctx.fill(); }
        avatar(ctx, r.who, 135, top + 38, 74); return;
      }
      const p = clamp((t - r.ts) / 0.22); const s = 0.85 + 0.15 * back(p);
      ctx.font = '700 44px Fig700, Emoji'; const bw = Math.max(...r.lines.map((l) => ctx.measureText(l).width)) + 56;
      const bx = r.mine ? 860 - bw : 200;
      ctx.save(); ctx.globalAlpha = clamp(p * 2); ctx.translate(r.mine ? 860 : 200, top + r.bh / 2); ctx.scale(s, s); ctx.translate(-(r.mine ? 860 : 200), -(top + r.bh / 2));
      if (!r.mine) { ctx.fillStyle = 'rgba(255,241,220,0.6)'; ctx.font = '800 30px Fig800'; ctx.textAlign = 'left'; ctx.fillText(NAME[r.who], 214, top - 12); avatar(ctx, r.who, 135, top + r.bh - 38, 74); }
      ctx.fillStyle = r.mine ? th.accent : 'rgba(255,241,220,0.14)'; rr(ctx, bx, top, bw, r.bh, 34); ctx.fill();
      ctx.fillStyle = r.mine ? INK : CREAM; ctx.font = '700 44px Fig700, Emoji'; ctx.textAlign = 'left';
      r.lines.forEach((l, i) => ctx.fillText(l, bx + 28, top + 64 + i * 56));
      ctx.restore();
    });
    ctx.restore();
    ending(ctx, t, END, th, { head: 'The new *Christmas Eve* tradition', sub: '27 games. Join with a code.', cta: 'Send this to your family group chat' });
  };
  const events = [{ t: 0, k: 'open' }, ...MSG.map(([who, , ts], i) => ({ t: ts, k: who === 'ashlee' ? 'pop' : 'tick' })), { t: 5.2, k: 'thunk', n: 0 }, { t: END, k: 'whoosh' }, { t: END + 0.45, k: 'ding' }];
  return { DUR, draw, events, assets: loadAv };
}

function mafia() {
  const th = THEMES.mafia, DUR = 14.8, END = 12.0;
  const S = [['MS_07_mafia', 1.9, 'Everyone gets a *secret card*'], ['MS_11_narrator', 4.4, 'The narrator gets *every card* and the script'],
    ['MS_12_phonedown', 7.0, 'Phones down. *Night falls.*'], ['MS_13_whowon', 9.5, 'Town or Mafia: *who won?*']];
  const draw = (ctx, t) => {
    room(ctx, th, t, 'GAMENIGHTROOM · MAFIA');
    const h1 = clamp(t / 0.25), h2 = clamp((t - 0.8) / 0.25), hA = 1 - clamp((t - 1.65) / 0.25);
    shout(ctx, 'Mafia for the *whole family*', 540, 660, 100, th.accent, 900, 0.75 + 0.25 * back(h1), hA);
    shout(ctx, 'The phone runs the game', 540, 1010, 84, th.accent, 900, 0.75 + 0.25 * back(h2), hA * clamp(h2 * 2));
    S.forEach(([scr, ts, cap], i) => {
      const te = i < S.length - 1 ? S[i + 1][1] : END; if (t < ts || t >= te + 0.05) return;
      const k = clamp((t - ts) / 0.3); const outp = i === S.length - 1 ? clamp((t - END + 0.2) / 0.25) : 0;
      phone(ctx, scr, 490, 1060, 470, { s: 0.85 + 0.15 * back(k), a: 1 - outp });
      shout(ctx, cap, 540, 470, 70, th.accent, 900, 1, win(t, ts, te + 0.05, 0.2, 0.15));
    });
    ending(ctx, t, END, th, { head: '*Mafia* for 6 to 12 players', sub: 'Free. No cards to print. No app.', cta: 'Save this for Christmas night' });
  };
  const events = [{ t: 0, k: 'open' }, { t: 0.1, k: 'pop' }, { t: 0.8, k: 'tick' }, ...S.map(([, ts], i) => ({ t: ts, k: i === 2 ? 'whoosh' : 'swish' })), { t: 9.5, k: 'thunk', n: 2 }, { t: END, k: 'whoosh' }, { t: END + 0.45, k: 'ding' }];
  return { DUR, draw, events, assets: async () => { await loadAv(); for (const [s] of S) await loadScr(s); } };
}

const VIDEOS = {
  xmas5: () => listicle({ theme: 'pine', label: 'GAMENIGHTROOM · CHRISTMAS EVE', hook: '5 games for Christmas Eve that *aren’t Monopoly*',
    items: ['imposter', 'opening-bid', 'scribble-chain', 'poke-the-bear', 'mic-drop'],
    end: { head: 'All free. *No app. No TV.*', sub: 'Everyone plays on their own phone.', cta: 'Save this for Christmas Eve 🎄' } }),
  big12: () => listicle({ theme: 'pine', label: 'GAMENIGHTROOM · BIG FAMILY CHRISTMAS', hook: 'Big family? 5 games that fit *12 people*',
    items: ['mafia', 'x-marks', 'scribble-chain', 'dial-it-in', 'high-noon'],
    end: { head: 'Up to 12 players. *All free.*', sub: 'Join with a code on your phone.', cta: 'Send this to whoever is hosting 🎄' } }),
  imposter, chat, mafia,
};

const vid = VIDEOS[V](); await vid.assets();
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
if (stillsArg) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of stillsArg.split(',').map(Number)) { vid.draw(ctx, s); fs.writeFileSync(path.join(out, `${V}-${String(s).replace('.', '_')}.png`), canvas.toBuffer('image/png')); }
  console.log('stills done');
} else {
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'ignore', 'ignore'] });
  const frames = Math.round(vid.DUR * FPS);
  for (let i = 0; i < frames; i++) { vid.draw(ctx, i / FPS); if (!ff.stdin.write(Buffer.from(canvas.data()))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end();
  ff.on('close', (code) => {
    if (code !== 0) { console.error('ffmpeg failed', code); process.exit(1); }
    const b = out.replace(/\.mp4$/, ''), evFile = b + '.events.json', wav = b + '.wav', tmp2 = b + '.mux.mp4';
    fs.writeFileSync(evFile, JSON.stringify({ v: 6, duration: vid.DUR, events: vid.events, quiet: [], T: {} }));
    const a = spawnSync('python3', [path.join(HERE, 'audio.py'), evFile, wav], { stdio: 'inherit' });
    if (a.status !== 0) { console.error('audio failed'); process.exit(1); }
    // two-pass loudness to -14 LUFS, true peak -1.5
    const m1 = spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
    const js = JSON.parse(m1.stderr.slice(m1.stderr.lastIndexOf('{')));
    const ln = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true`;
    const m = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', ln, '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', tmp2], { stdio: 'inherit' });
    if (m.status !== 0) { console.error('mux failed'); process.exit(1); }
    fs.renameSync(tmp2, out); for (const f of [tmp, wav, evFile]) fs.rmSync(f, { force: true });
    console.log('rendered', out, frames, 'frames');
  });
}
