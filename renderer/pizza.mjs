// "The Last Slice" skit (Dec 8, 2026) · High Noon: the family duels for the last slice of pizza. READY… SET… DRAMA!
// (Mom lets go too soon), then DRAW!, and Grandma wins in 0.12 s. Same family and dining room as the DNA Test.
//   node pizza.mjs <out.mp4> [--voices dir] [--novox]
//   node pizza.mjs <outdir> --stills 1,5      node pizza.mjs x --timing
import { W, H, argv, opt, clamp, easeOut, easeInOut, back, lerp, NAVY, CREAM, rr, cast, drawChar, headTop, timeline, bubble, chip, cam, toScreen, endCard, render, timingJSON, voicePlan, spaced } from './skitkit.mjs';
import { room, table, TABLE_Y, SEAT, baseOf, CARDS } from './dining.mjs';

await cast({ mom: 0, jake: 1, grandma: 3, dad: 11 });
CARDS[2][2] = 'Greg';
const SCENES = [
  { id: 'deal', lines: [['jake', 'Last slice. High Noon. Winner takes it.', 0.5], ['dad', 'You’re on.', 0.3], ['grandma', 'Bring it.', 0.3]], tail: 0.25 },
  { id: 'standoff', lines: [['announcer', 'Ready…', 1.2], ['announcer', 'Set…', 0.55], ['announcer', 'DRAMA!', 0.95]], tail: 0.05 },
  { id: 'toosoon', lines: [], tail: 1.1 },
  { id: 'protest', lines: [['mom', 'It said drama! That counts!', 0.05], ['dad', 'It does not count, Linda.', 0.25]], tail: 0.2 },
  { id: 'draw', lines: [['announcer', 'DRAW!', 0.9]], tail: 2.1 },
  { id: 'jake', lines: [['jake', 'Point one two seconds?!', 0.1]], tail: 0.2 },
  { id: 'grandma', lines: [['grandma', 'I didn’t outlive three husbands to lose a pizza.', 0.2]], tail: 0.5 },
  { id: 'mom', lines: [['mom', '…Best of three?', 0.3]], tail: 1.3 },
  { id: 'end', lines: [], tail: 2.7 },
];
const PITCH = { mom: 300, jake: 430, grandma: 215, dad: 250, announcer: 150 };
const T = timeline(SCENES, PITCH, opt('--voices'));
if (argv.includes('--timing')) { console.log(timingJSON(SCENES, T)); process.exit(0); }
const S = Object.fromEntries(SCENES.map((s) => [s.id, s]));
const C = (x, z, ty = 1330) => ({ x, y: TABLE_Y - (ty - H / 2) / z, z });
const anchor = (c, k, dy = 14) => toScreen(c, SEAT[k][0], headTop(k, baseOf(k), SEAT[k][1]) - dy);

function family(ctx, t, m = {}) {
  for (const k of ['grandma', 'mom', 'dad', 'jake']) {
    const st = Object.assign({ face: { eyes: 'normal', mouth: 'flat' } }, m[k] || {}); st.talk = T.talking(k, t); st.t = t;
    drawChar(ctx, k, SEAT[k][0] + (st.dx || 0), baseOf(k), SEAT[k][1], st);
  }
}
// High Noon's call card: dark wood, cream Rye lettering, a hard pop in
function callCard(ctx, word, p, big = false) {
  if (p <= 0) return; const s = (big ? 1.25 : 1) * (0.7 + 0.3 * back(p));
  ctx.save(); ctx.translate(W / 2, 560); ctx.scale(s, s); ctx.globalAlpha = clamp(p * 3);
  ctx.font = '400 96px Rye'; const tw = ctx.measureText(word).width; const w = tw + 110, h = 170;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -w / 2 + 8, -h / 2 + 12, w, h, 18); ctx.fill();
  ctx.fillStyle = '#3A1F14'; rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#E8B86A'; ctx.stroke();
  ctx.fillStyle = '#FBEBD0'; ctx.textAlign = 'center'; ctx.fillText(word, 0, 34); ctx.restore();
}
function sunsetOver(ctx, a) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(245,150,70,${0.6 * a})`; ctx.fillRect(0, 0, W, H); ctx.restore(); ctx.save(); ctx.fillStyle = `rgba(255,190,110,${0.12 * a})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
function tumbleweed(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = '#8A5A2B'; ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) { const a = i * 2.39; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18, r * (0.6 + (i % 4) * 0.1), r * (0.35 + (i % 3) * 0.15), a, 0, 5.2); ctx.stroke(); }
  ctx.restore();
}
const weed = (ctx, t, t0, dur) => { const k = (t - t0) / dur; if (k < 0 || k > 1) return; const x = lerp(-160, 1240, k); tumbleweed(ctx, x, TABLE_Y + 150 - Math.abs(Math.sin(k * 14)) * 40, 52, k * 18); };
// times above heads after DRAW!
function timeTag(ctx, c, k, text, p, gold) {
  if (p <= 0) return; const [x, y] = toScreen(c, SEAT[k][0], headTop(k, baseOf(k), SEAT[k][1]) - 46);
  chip(ctx, text, x, y, c.z * 1.25 * (0.7 + 0.3 * back(p)), gold ? '#F6C453' : 'rgba(42,18,8,0.88)', gold ? '#3A1F14' : '#FBEBD0', 0, gold ? '400 40px Rye' : '900 34px Fig900');
}

function sceneDraw(ctx, t) {
  const sc = T.scene(t); const lt = t - sc.t0; const l = T.lineAt(sc.id, t);
  const pizza = { slices: 1, steam: 1 };
  if (sc.id === 'deal') {
    const i = l ? ['L01', 'L02', 'L03'].indexOf(l.id) : 0;
    const shots = [C(lerp(515, 600, easeInOut(lt / 2.5)), lerp(1.0, 1.15, easeInOut(lt / 2.5)), 1300), C(632, 1.7), C(260, 1.7)];
    const c = shots[Math.max(0, i)];
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      jake: { face: { eyes: 'narrow', brows: 'angry', mouth: 'smirk' }, lookX: -6 }, dad: { face: { eyes: 'narrow', mouth: 'smirk' }, lookX: 6 },
      grandma: { face: { eyes: 'narrow', brows: 'angry', mouth: 'flat' }, lookX: 8 }, mom: { face: { eyes: 'normal', mouth: 'smile' }, lookX: 6 } }); table(ctx, t, { envelope: false, pizza, phones: { glow: 0 } }); });
    const who = l ? l.who : 'jake'; const [x, y] = anchor(c, who); bubble(ctx, l, t, x, y, { maxW: 660, minY: 300 });
  } else if (sc.id === 'standoff') {
    // sunset, whistle, a tumbleweed across the table, then extreme close-ups on the eyes
    const sun = easeOut(lt / 0.6); const r1 = T.L('L04'), r2 = T.L('L05'), r3 = T.L('L06');
    const eyes = ['grandma', 'dad', 'jake', 'mom']; const step = (r3.t0 - r1.t0 + 0.3) / 4; const ei = clamp(Math.floor((t - r1.t0 + 0.3) / step), 0, 3);
    const close = t >= r1.t0 - 0.3 && t < r3.t0 - 0.05;
    const k = eyes[ei]; const c = close ? { x: SEAT[k][0], y: headTop(k, baseOf(k), SEAT[k][1]) + SEAT[k][1] * ((CH_FACE[k]) / 190), z: 3.4 } : C(515, 1.0 + 0.06 * easeOut(lt / 2), 1300);
    const fire = t >= r3.t0 ? clamp((t - r3.t0 - 0.12) / 0.2) : 0;
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      grandma: { face: { eyes: 'squint', brows: 'angry', mouth: 'flat' } }, dad: { face: { eyes: 'squint', brows: 'angry', mouth: 'grit' }, sweat: 1 },
      jake: { face: { eyes: 'squint', brows: 'angry', mouth: 'flat' } }, mom: fire ? { face: { eyes: 'wide', brows: 'up', mouth: 'o' }, hop: 30 * Math.sin(fire * Math.PI) } : { face: { eyes: 'squint', brows: 'angry', mouth: 'flat' } } });
      table(ctx, t, { envelope: false, pizza, phones: { glow: sun, flash: { mom: fire } } }); weed(ctx, t, sc.t0 + 0.1, 1.6); });
    sunsetOver(ctx, sun);
    callCard(ctx, 'READY…', t >= r1.t0 && t < r2.t0 - 0.05 ? clamp((t - r1.t0) / 0.15) : 0);
    callCard(ctx, 'SET…', t >= r2.t0 && t < r3.t0 - 0.05 ? clamp((t - r2.t0) / 0.15) : 0);
    callCard(ctx, 'DRAMA!', t >= r3.t0 ? clamp((t - r3.t0) / 0.12) : 0);
  } else if (sc.id === 'toosoon') {
    const c = C(515, 1.0, 1300); const st = back(clamp(lt / 0.25));
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      mom: { face: { eyes: 'wide', brows: 'up', mouth: 'grit' }, sweat: 2 }, dad: { face: { eyes: 'narrow', brows: 'angry', mouth: 'flat' }, lookX: -9 },
      jake: { face: { eyes: 'narrow', brows: 'angry', mouth: 'flat' }, lookX: -10 }, grandma: { face: { eyes: 'narrow', brows: 'angry', mouth: 'flat' }, lookX: 9 } });
      table(ctx, t, { envelope: false, pizza, phones: { glow: 1, flash: { mom: 1 - clamp(lt / 0.4) } } }); });
    sunsetOver(ctx, 1); callCard(ctx, 'DRAMA!', 1 - clamp(lt / 0.2));
    const [x, y] = anchor(c, 'mom', 40); chip(ctx, 'TOO SOON', x, y, 1.9 * st, '#C8352B', '#FFFFFF', -0.12, '400 46px Rye');
  } else if (sc.id === 'protest') {
    const second = l && l.id === 'L08'; const c = second ? C(632, 1.75) : C(400, 1.85);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      mom: { face: second ? { eyes: 'down', brows: 'sad', mouth: 'frown' } : { eyes: 'wide', brows: 'up', mouth: 'open' }, sweat: 1 },
      dad: { face: { eyes: 'closed', brows: 'angry', mouth: 'flat' }, lookX: -6 } }); table(ctx, t, { envelope: false, pizza, phones: { glow: 1 } }); });
    sunsetOver(ctx, 1); const [x, y] = anchor(c, l ? l.who : 'mom'); bubble(ctx, l, t, x, y, { maxW: 640, minY: 300 });
  } else if (sc.id === 'draw') {
    const d = T.L('L09'); const fired = t >= d.t0 + 0.08; const fl = fired ? Math.max(0, 1 - (t - d.t0 - 0.08) / 0.25) : 0;
    const c = C(515, fired ? 1.0 : 1.0 + 0.08 * easeInOut(lt / Math.max(0.1, d.t0 - sc.t0)), 1300);
    const sl = clamp((t - d.t0 - 1.2) / 0.5); const slice = { dx: lerp(0, SEAT.grandma[0] - 516, easeInOut(sl)), dy: lerp(0, -84, easeInOut(sl)) - Math.sin(sl * Math.PI) * 90, rot: -0.5 * sl, s: 1 - 0.15 * sl };
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, {
      grandma: { face: fired ? { eyes: 'narrow', mouth: 'smirk' } : { eyes: 'squint', brows: 'angry', mouth: 'flat' } },
      dad: { face: fired ? { eyes: 'wide', brows: 'up', mouth: 'o' } : { eyes: 'squint', brows: 'angry', mouth: 'grit' }, sweat: 1 },
      jake: { face: fired ? { eyes: 'wide', brows: 'up', mouth: 'o' } : { eyes: 'squint', brows: 'angry', mouth: 'flat' } },
      mom: { face: { eyes: 'down', brows: 'sad', mouth: 'frown' } } });
      table(ctx, t, { envelope: false, pizza: { slices: 1, steam: 1, last: slice }, phones: { glow: 1, flash: fired ? { grandma: fl, jake: Math.max(0, 1 - (t - d.t0 - 0.29) / 0.25) * (t > d.t0 + 0.29 ? 1 : 0), dad: Math.max(0, 1 - (t - d.t0 - 0.37) / 0.25) * (t > d.t0 + 0.37 ? 1 : 0) } : {} } }); });
    sunsetOver(ctx, 1);
    callCard(ctx, 'DRAW!', t >= d.t0 ? clamp((t - d.t0) / 0.1) * (1 - clamp((t - d.t0 - 0.9) / 0.2)) : 0, true);
    if (fl > 0) { ctx.fillStyle = `rgba(255,250,235,${0.7 * fl})`; ctx.fillRect(0, 0, W, H); }
    timeTag(ctx, c, 'grandma', '0.12s', clamp((t - d.t0 - 0.35) / 0.25), true);
    timeTag(ctx, c, 'jake', '0.33s', clamp((t - d.t0 - 0.55) / 0.25));
    timeTag(ctx, c, 'dad', '0.41s', clamp((t - d.t0 - 0.7) / 0.25));
    timeTag(ctx, c, 'mom', 'TOO SOON', clamp((t - d.t0 - 0.85) / 0.25));
  } else if (sc.id === 'jake') {
    const c = C(800, 1.75, 1360);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, { jake: { face: { eyes: 'wide', brows: 'up', mouth: 'o' }, lookX: -8 }, dad: { face: { eyes: 'wide', mouth: 'o' }, lookX: -8 } }); table(ctx, t, { envelope: false, pizza: { slices: 0 }, phones: { glow: 1 } }); });
    sunsetOver(ctx, 1); const [x, y] = anchor(c, 'jake'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300 });
  } else if (sc.id === 'grandma') {
    const c = C(290, 1.8, 1380); const talkingNow = l && t < l.t1;
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, { grandma: { face: talkingNow ? { eyes: 'narrow', mouth: 'smirk' } : { eyes: 'closed', mouth: 'chew' }, tilt: -0.05 }, mom: { face: { eyes: 'down', brows: 'sad', mouth: 'frown' } } }); table(ctx, t, { envelope: false, pizza: { slices: 0 }, phones: { glow: 1 } });
      // the slice, on Grandma's plate
      ctx.save(); ctx.translate(SEAT.grandma[0], TABLE_Y + 38); ctx.rotate(-0.5); ctx.scale(0.85, 0.85); ctx.fillStyle = '#E9A84A'; ctx.beginPath(); ctx.moveTo(-58, -22); ctx.quadraticCurveTo(0, -36, 58, -22); ctx.lineTo(0, 30); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#F6C760'; ctx.beginPath(); ctx.moveTo(-50, -16); ctx.quadraticCurveTo(0, -28, 50, -16); ctx.lineTo(0, 24); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#C8452F'; [[-18, -10], [16, -12]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); }); ctx.restore(); });
    sunsetOver(ctx, 1 - clamp((t - (l ? l.t1 : t + 1)) / 0.6) * 0.6); const [x, y] = anchor(c, 'grandma'); bubble(ctx, l, t, x, y, { maxW: 640, minY: 300, left: 60 });
  } else if (sc.id === 'mom') {
    const c = C(420, 1.9, 1380);
    cam(ctx, c, () => { room(ctx, t, {}); family(ctx, t, { mom: { face: { eyes: 'down', brows: 'sad', mouth: 'smile' }, sweat: 1, lookX: 4 } }); table(ctx, t, { envelope: false, pizza: { slices: 0 }, phones: { glow: 0.3 } }); weed(ctx, t, l ? l.t1 + 0.1 : t + 9, 1.5); });
    sunsetOver(ctx, 0.4); const [x, y] = anchor(c, 'mom'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300 });
  } else {
    endCard(ctx, lt, [['mom', 230, { eyes: 'down', brows: 'sad', mouth: 'frown' }], ['dad', 280], ['jake', 220], ['grandma', 230, { eyes: 'narrow', mouth: 'smirk' }]], 'HIGH NOON · FASTEST FINGER IN THE WEST', 'Free party games on everyone’s phone', 'Nothing to download');
  }
}
// where each face sits, in art units below the head top (eyes ≈ faceY + 76)
const CH_FACE = { grandma: 70, dad: 55, jake: 58, mom: 58 };

const s0 = Object.fromEntries(SCENES.map((s) => [s.id, s.t0])); const dl = T.L('L09');
await render(argv[0], sceneDraw, T.DUR, {
  ...voicePlan(T),
  pad: [[0, s0.standoff, 'light'], [s0.standoff, s0.jake, 'western'], [s0.jake, s0.mom, 'western'], [s0.end, T.DUR, 'end']],
  whistle: [s0.standoff + 0.05], wind: [[s0.standoff + 0.1, s0.standoff + 1.8], [T.L('L12').t1 + 0.1, T.L('L12').t1 + 1.6]],
  buzz: [T.L('L06').t0 + 0.15], bang: [dl.t0 + 0.08], ding: [dl.t0 + 0.35], pops: [dl.t0 + 0.55, dl.t0 + 0.7, dl.t0 + 0.85, s0.toosoon], swish: [dl.t0 + 1.2, s0.end],
  stings: [[T.L('L04').t0, 4], [T.L('L05').t0, 4]], trombone: [T.L('L12').t1 + 0.05], end: s0.end,
}, opt('--stills'));
