// "Couples Therapy" skit (Dec 8, 2026) · Top Five: Greg guesses how Linda ranks what she loves most (he puts himself
// first; she put him fifth, behind the dog), then Linda guesses his list perfectly (she's fifth too). "Perfect match."
//   node therapy.mjs <out.mp4> [--voices dir] [--novox]
//   node therapy.mjs <outdir> --stills 1,5      node therapy.mjs x --timing
import { W, H, argv, opt, clamp, easeOut, easeInOut, back, lerp, NAVY, CREAM, rr, cast, CH, drawChar, headTop, bottomPad, timeline, bubble, chip, cam, toScreen, endCard, render, timingJSON, voicePlan, spaced } from './skitkit.mjs';

await cast({ mom: 0, dad: 11, therapist: 10 });
const SCENES = [
  { id: 'intro', lines: [['therapist', 'So… why are we here?', 0.6]], tail: 0.2 },
  { id: 'complain', lines: [['mom', 'He doesn’t know me anymore.', 0.15], ['dad', 'What? I know you better than anyone!', 0.2]], tail: 0.2 },
  { id: 'setup', lines: [['therapist', 'Let’s find out. Top Five.', 0.2], ['therapist', 'Linda ranks what she loves most. Greg guesses her order.', 0.3]], tail: 0.1 },
  { id: 'guess', lines: [['dad', 'Easy. Me. Number one.', 0.6]], tail: 0.35 },
  { id: 'reveal1', lines: [], tail: 3.1 },
  { id: 'fifth', lines: [['dad', 'Fifth?! Behind the DOG?!', 0.05], ['mom', 'You made the list, didn’t you?', 0.3]], tail: 0.25 },
  { id: 'turn', lines: [['therapist', 'Okay. Linda, your turn.', 0.15]], tail: 0.2 },
  { id: 'reveal2', lines: [], tail: 3.4 },
  { id: 'how', lines: [['dad', '…How did you get every single one?', 0.2], ['mom', 'Twenty years, Greg.', 0.3]], tail: 0.2 },
  { id: 'match', lines: [['therapist', 'Honestly? Perfect match.', 0.2]], tail: 0.8 },
  { id: 'end', lines: [], tail: 2.7 },
];
const PITCH = { mom: 300, dad: 250, therapist: 270 };
const T = timeline(SCENES, PITCH, opt('--voices'));
if (argv.includes('--timing')) { console.log(timingJSON(SCENES, T)); process.exit(0); }
const S = Object.fromEntries(SCENES.map((s) => [s.id, s]));

// ---------- the office (world space)
const SEAT_Y = 1300;
const POS = { therapist: [190, 250], mom: [500, 268], dad: [745, 330] }; // x, height
const baseOf = (k) => SEAT_Y + bottomPad(k, POS[k][1]) - 6;
function office(ctx, t) {
  const X0 = -1200, XW = 3500;
  ctx.fillStyle = '#D6CBB6'; ctx.fillRect(X0, -1400, XW, 2600); // wall
  ctx.fillStyle = 'rgba(120,100,70,0.06)'; for (let x = X0; x < X0 + XW; x += 90) ctx.fillRect(x, -1400, 3, 2600);
  ctx.fillStyle = '#B9A98D'; ctx.fillRect(X0, 1180, XW, 30); // baseboard
  ctx.fillStyle = '#8A6446'; ctx.fillRect(X0, 1210, XW, 1500); // floor
  ctx.fillStyle = 'rgba(0,0,0,0.07)'; for (let y = 1250; y < 2700; y += 60) ctx.fillRect(X0, y, XW, 4);
  ctx.fillStyle = '#5E7A6B'; rr(ctx, 60, 1380, 960, 240, 40); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, 90, 1405, 900, 190, 30); ctx.fill(); // rug
  // window with blinds (day)
  const wx = 330, wy = 300, ww = 300, wh = 420;
  ctx.fillStyle = '#6E5440'; rr(ctx, wx - 16, wy - 16, ww + 32, wh + 32, 8); ctx.fill();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, '#9FD0EE'); sky.addColorStop(1, '#DDEFF8'); ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = 'rgba(245,240,228,0.92)'; for (let y = wy; y < wy + wh * 0.62; y += 22) ctx.fillRect(wx, y, ww, 15);
  ctx.strokeStyle = '#B9A98D'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx + 30, wy); ctx.lineTo(wx + 30, wy + wh * 0.66); ctx.stroke();
  // diplomas
  [[690, 330, 'PhD'], [850, 360, 'MFT']].forEach(([x, y, txt]) => { ctx.fillStyle = '#3E2C20'; ctx.fillRect(x - 8, y - 8, 136, 106); ctx.fillStyle = '#FBF6EA'; ctx.fillRect(x, y, 120, 90); ctx.fillStyle = '#B08A3C'; ctx.beginPath(); ctx.arc(x + 96, y + 66, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#4A3A2A'; ctx.font = '700 22px CourB'; ctx.textAlign = 'center'; ctx.fillText(txt, x + 50, y + 42); ctx.fillRect(x + 20, y + 54, 50, 3); });
  // bookshelf (left) and a plant (right)
  ctx.fillStyle = '#6E5440'; ctx.fillRect(-40, 360, 220, 820); ctx.fillStyle = '#5A4434'; for (let y = 420; y < 1180; y += 150) ctx.fillRect(-40, y, 220, 14);
  const BK = ['#B5523B', '#3E6E8E', '#D9A441', '#5E7A6B', '#8E5A8A', '#C2B280'];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) { ctx.fillStyle = BK[(r * 2 + i) % 6]; const h = 90 + ((r * 7 + i * 13) % 30); ctx.fillRect(-30 + i * 32, 420 + r * 150 - h, 26, h); }
  ctx.fillStyle = '#A0583C'; rr(ctx, 935, 1080, 110, 110, 12); ctx.fill();
  ctx.fillStyle = '#4E8A5A'; for (let i = 0; i < 7; i++) { ctx.save(); ctx.translate(990, 1085); ctx.rotate(-1.2 + i * 0.4); ctx.beginPath(); ctx.ellipse(0, -90, 26, 95, 0, 0, 7); ctx.fill(); ctx.restore(); }
  // the therapist's armchair (left) and the couple's couch (right)
  ctx.fillStyle = '#7A4A3A'; rr(ctx, 70, 1150, 240, 230, 40); ctx.fill(); ctx.fillStyle = '#8C5646'; rr(ctx, 90, 1280, 200, 70, 24); ctx.fill();
  ctx.fillStyle = '#C98F3C'; rr(ctx, 360, 1110, 540, 220, 44); ctx.fill(); // couch back
  ctx.fillStyle = '#D9A04A'; rr(ctx, 380, 1280, 500, 80, 26); ctx.fill(); // seat
}
function officeFront(ctx) { // armrests and the couch front, drawn over the characters' bottoms
  ctx.fillStyle = '#B87E30'; rr(ctx, 330, 1200, 80, 200, 30); ctx.fill(); rr(ctx, 850, 1200, 80, 200, 30); ctx.fill();
  ctx.fillStyle = '#C98F3C'; rr(ctx, 360, 1322, 540, 70, 22); ctx.fill();
  ctx.fillStyle = '#6A3E30'; rr(ctx, 50, 1220, 60, 170, 24); ctx.fill(); rr(ctx, 270, 1220, 60, 170, 24); ctx.fill(); rr(ctx, 80, 1330, 220, 56, 20); ctx.fill();
  ctx.fillStyle = '#4A3326'; [[390, 1392], [860, 1392], [95, 1386], [275, 1386]].forEach(([x, y]) => ctx.fillRect(x, y, 16, 30));
}
const LABELS = { therapist: ['THERAPIST'], mom: ['MOM', 'Linda'], dad: ['DAD', 'Greg'] };
function labels(ctx) {
  for (const k of Object.keys(POS)) { const [x] = POS[k]; const [a, b] = LABELS[k]; ctx.font = '900 30px Fig900'; const w = Math.max(110, ctx.measureText(a).width + 34), h = b ? 66 : 46, y = k === 'therapist' ? 1340 : 1336;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; rr(ctx, x - w / 2 + 3, y + 5, w, h, 8); ctx.fill(); ctx.fillStyle = '#FFFFFF'; rr(ctx, x - w / 2, y, w, h, 8); ctx.fill();
    ctx.fillStyle = NAVY; ctx.textAlign = 'center'; ctx.fillText(a, x, y + 33); if (b) { ctx.font = '700 22px Fig700'; ctx.fillStyle = '#6B6F86'; ctx.fillText(b, x, y + 56); } }
}
function people(ctx, t, m = {}) {
  for (const k of ['therapist', 'mom', 'dad']) {
    const st = Object.assign({ face: { eyes: 'normal', mouth: 'flat' } }, m[k] || {}); st.talk = T.talking(k, t); st.t = t;
    if (k === 'therapist') st.face = Object.assign({ glasses: true }, st.face);
    drawChar(ctx, k, POS[k][0] + (st.dx || 0), baseOf(k), POS[k][1], st);
  }
}
function scene(ctx, t, c, m, opts = {}) { cam(ctx, c, () => { office(ctx, t); people(ctx, t, m); officeFront(ctx); labels(ctx); }); }
const anchor = (c, k, dy = 14) => toScreen(c, POS[k][0], headTop(k, baseOf(k), POS[k][1]) - dy);
const C = (x, z, sy = 1330) => ({ x, y: SEAT_Y - (sy - H / 2) / z, z }); // the seat line at screen y sy

// ---------- the Top Five card (screen space), in the game's deep purple
const TF = { bg: '#1A1030', panel: '#2A1D4A', lav: '#B9A6FF', pill: '#F2EDFF', ink: '#1A1030', ok: '#2BAE66', no: '#D63A3A', gold: '#F6C453' };
function topFive(ctx, a, title, rows, opts = {}) {
  if (a <= 0) return; const x = 90, y = 300, w = 900, rowH = 112, h = 170 + rows.length * rowH + 20;
  ctx.save(); ctx.globalAlpha = clamp(a * 1.5); ctx.translate(0, (1 - easeOut(a)) * -60);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, x + 8, y + 14, w, h, 34); ctx.fill(); ctx.fillStyle = TF.bg; rr(ctx, x, y, w, h, 34); ctx.fill();
  ctx.fillStyle = TF.lav; ctx.font = '800 24px Fig800'; spaced(ctx, 'GAMENIGHTROOM · TOP FIVE', W / 2, y + 52, 5);
  ctx.fillStyle = '#FFFFFF'; ctx.font = '900 54px Fig900'; ctx.textAlign = 'center'; ctx.fillText(title, W / 2, y + 122);
  rows.forEach((r, i) => { // the slots (rank numbers) stay put
    const sy = y + 160 + i * rowH;
    ctx.fillStyle = TF.panel; rr(ctx, x + 30, sy, w - 60, rowH - 16, 22); ctx.fill();
    ctx.fillStyle = TF.lav; ctx.beginPath(); ctx.arc(x + 84, sy + (rowH - 16) / 2, 30, 0, 7); ctx.fill(); ctx.fillStyle = TF.ink; ctx.font = '900 34px Fig900'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), x + 84, sy + (rowH - 16) / 2 + 12);
  });
  const orderIdx = rows.map((r, i) => i).sort((a, b) => (rows[a].hot ? 1 : 0) - (rows[b].hot ? 1 : 0)); // the moving pill on top
  orderIdx.forEach((i) => { const r = rows[i];
    const sy = y + 160 + i * rowH, ry = sy + (r.dy || 0); const p = r.p ?? 1;
    if (p <= 0) return;
    ctx.save(); ctx.globalAlpha *= clamp(p * 2);
    const s = r.flip !== undefined ? Math.abs(Math.cos(Math.PI * clamp(r.flip))) : 1; const txt = r.flip !== undefined && r.flip > 0.5 ? r.after : r.text;
    ctx.save(); ctx.translate(x + 300, ry + (rowH - 16) / 2); ctx.scale(1, Math.max(0.05, s));
    ctx.fillStyle = r.hot ? TF.gold : TF.pill; rr(ctx, -160, -34, 420, 68, 34); ctx.fill(); ctx.fillStyle = TF.ink; ctx.font = '800 36px Fig800'; ctx.fillText(txt, 50, 12); ctx.restore();
    if (r.mark) { const mp = back(r.markP ?? 1); ctx.save(); ctx.translate(x + w - 100, ry + (rowH - 16) / 2); ctx.scale(mp, mp); ctx.fillStyle = r.mark === 'ok' ? TF.ok : TF.no; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); if (r.mark === 'ok') { ctx.moveTo(-12, 0); ctx.lineTo(-3, 10); ctx.lineTo(14, -10); } else { ctx.moveTo(-10, -10); ctx.lineTo(10, 10); ctx.moveTo(10, -10); ctx.lineTo(-10, 10); } ctx.stroke(); ctx.restore(); }
    ctx.restore();
  });
  if (opts.score) { const sp = back(opts.scoreP ?? 1); ctx.save(); ctx.translate(W / 2, y + h + 6); ctx.scale(sp, sp); chip(ctx, opts.score, 0, 0, 1.3, opts.gold ? TF.gold : '#FFFFFF', TF.ink); ctx.restore(); }
  ctx.restore();
}
const GUESS = ['Greg', 'The kids', 'The dog', 'Wine', 'Silence'];          // Greg's guess of Linda's order
const LINDA = ['Silence', 'Wine', 'The dog', 'The kids', 'Greg'];          // Linda's real order
const GREG = ['Fantasy football', 'His grill', 'Naps', 'The dog', 'Linda']; // Greg's order, and Linda's guess

function sceneDraw(ctx, t) {
  const sc = T.scene(t); const lt = t - sc.t0; const l = T.lineAt(sc.id, t);
  const CARD = C(520, 1.18, 1520); // the couple low in frame, under the card
  if (sc.id === 'intro') {
    const c = C(lerp(500, 470, easeInOut(lt / 2.5)), lerp(1.25, 1.38, easeInOut(lt / 2.5)), 1400);
    scene(ctx, t, c, { therapist: { face: { eyes: 'normal', mouth: 'smile' } }, mom: { face: { eyes: 'narrow', brows: 'angry', mouth: 'flat' }, lookX: 7, dx: -14 }, dad: { face: { eyes: 'side', mouth: 'flat' }, lookX: -5, dx: 14 } });
    const [x, y] = anchor(c, 'therapist'); bubble(ctx, l, t, x, y, { maxW: 640, minY: 300, left: 60 });
  } else if (sc.id === 'complain') {
    const second = l && l.id === 'L03'; const c = C(620, 1.55, 1380);
    scene(ctx, t, c, { mom: { face: second ? { eyes: 'narrow', brows: 'angry', mouth: 'flat' } : { eyes: 'down', brows: 'sad', mouth: 'frown' }, dx: -14 }, dad: { face: second ? { eyes: 'wide', brows: 'up', mouth: 'open' } : { eyes: 'wide', brows: 'up', mouth: 'o' }, lookX: -6, dx: 14 } });
    const [x, y] = anchor(c, l ? l.who : 'mom'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300 });
  } else if (sc.id === 'setup') {
    const l2 = T.L('L05'); const card = t >= l2.t0 - 0.1;
    const c = card ? CARD : C(240, 1.75, 1380);
    scene(ctx, t, c, { therapist: { face: { eyes: 'narrow', mouth: 'smirk' } }, mom: { face: { eyes: 'narrow', mouth: 'smirk' }, dx: -14 }, dad: { face: { eyes: 'normal', brows: 'up', mouth: 'smile' }, lookX: -5, dx: 14 } });
    if (card) topFive(ctx, clamp((t - l2.t0 + 0.1) / 0.35), 'What Linda loves most', [...GUESS.slice(1), 'Greg'].map((x) => ({ text: x })));
    const [x, y] = anchor(c, 'therapist'); bubble(ctx, l, t, x, y, { maxW: 620, minY: card ? 1110 : 300, left: 60, size: card ? 46 : 60 });
  } else if (sc.id === 'guess') {
    // Greg drags himself from #5 to #1
    const g = T.L('L06'); const k = easeInOut((t - g.t0 - 0.2) / 0.7); const order = [...GUESS.slice(1), 'Greg'];
    const rows = order.map((x, i) => ({ text: x, dy: x === 'Greg' ? -4 * 112 * k : 112 * k, hot: x === 'Greg' && k > 0 && k < 1 }));
    scene(ctx, t, CARD, { mom: { face: { eyes: 'narrow', mouth: 'flat' }, lookX: 7, dx: -14 }, dad: { face: { eyes: 'normal', brows: 'up', mouth: 'smile' }, dx: 14 } });
    topFive(ctx, 1, 'What Linda loves most', rows.map((r, i) => r)); const [x, y] = anchor(CARD, 'dad'); bubble(ctx, l, t, x, y, { maxW: 560, minY: 1110, size: 50 });
  } else if (sc.id === 'reveal1') {
    const rows = GUESS.map((g, i) => { const f = clamp((lt - 0.3 - i * 0.42) / 0.3); const ok = LINDA[i] === g; return { text: g, after: LINDA[i], flip: f, mark: f >= 1 ? (ok ? 'ok' : 'no') : null, markP: clamp((lt - 0.6 - i * 0.42) / 0.2), note: f >= 1 && !ok ? `guessed: ${g}` : null, hot: f >= 1 && LINDA[i] === 'Greg' }; });
    const sad = lt > 2.2;
    scene(ctx, t, CARD, { mom: { face: { eyes: 'closed', mouth: 'smile' }, dx: -14 }, dad: { face: sad ? { eyes: 'wide', brows: 'sad', mouth: 'o' } : { eyes: 'normal', mouth: 'smile' }, sweat: sad ? 2 : 0, dx: 14 } });
    topFive(ctx, 1, 'Linda’s real order', rows, { score: 'Greg got 1 / 5', scoreP: clamp((lt - 2.6) / 0.25) });
  } else if (sc.id === 'fifth') {
    const second = l && l.id === 'L08';
    const rows = LINDA.map((x, i) => ({ text: x, mark: LINDA[i] === GUESS[i] ? 'ok' : 'no', hot: x === 'Greg' || (x === 'The dog' && !second) }));
    scene(ctx, t, CARD, { mom: { face: second ? { eyes: 'narrow', brows: 'up', mouth: 'smirk' } : { eyes: 'closed', mouth: 'smile' }, dx: -14 }, dad: { face: { eyes: 'wide', brows: 'up', mouth: 'open' }, sweat: 2, dx: 14, hop: second ? 0 : 10 * Math.abs(Math.sin(lt * 9)) } });
    topFive(ctx, 1, 'Linda’s real order', rows, { score: 'Greg got 1 / 5' });
    const [x, y] = anchor(CARD, l ? l.who : 'dad'); bubble(ctx, l, t, x, y, { maxW: 580, minY: 1110, size: 50 });
  } else if (sc.id === 'turn') {
    const c = C(240, 1.75, 1380);
    scene(ctx, t, c, { therapist: { face: { eyes: 'normal', mouth: 'flat' } }, mom: { face: { eyes: 'narrow', mouth: 'smirk' }, dx: -14 } });
    const [x, y] = anchor(c, 'therapist'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300, left: 60 });
  } else if (sc.id === 'reveal2') {
    const rows = GREG.map((g, i) => ({ text: g, p: clamp((lt - 0.2 - i * 0.18) / 0.25), mark: lt > 1.3 + i * 0.32 ? 'ok' : null, markP: clamp((lt - 1.3 - i * 0.32) / 0.2) }));
    const done = lt > 3.0;
    scene(ctx, t, CARD, { mom: { face: { eyes: 'narrow', mouth: 'smirk' }, dx: -14 }, dad: { face: done ? { eyes: 'wide', brows: 'up', mouth: 'o' } : { eyes: 'normal', brows: 'up', mouth: 'flat' }, dx: 14 } });
    topFive(ctx, clamp(lt / 0.3), 'What Greg loves most', rows, { score: '5 / 5 · PERFECT', scoreP: clamp((lt - 2.95) / 0.25), gold: true });
  } else if (sc.id === 'how') {
    const second = l && l.id === 'L11'; const c = C(620, 1.55, 1380);
    scene(ctx, t, c, { mom: { face: second ? { eyes: 'narrow', mouth: 'smirk' } : { eyes: 'closed', mouth: 'smile' }, dx: -14 }, dad: { face: { eyes: 'wide', brows: 'up', mouth: 'o' }, lookX: -6, dx: 14 } });
    const [x, y] = anchor(c, l ? l.who : 'dad'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300 });
  } else if (sc.id === 'match') {
    const c = C(lerp(240, 400, easeInOut(lt / 2)), lerp(1.75, 1.2, easeInOut(lt / 2)), 1380);
    scene(ctx, t, c, { therapist: { face: { eyes: 'closed', mouth: 'smile' }, tilt: 0.04 }, mom: { face: { eyes: 'normal', mouth: 'smile' }, dx: -14 }, dad: { face: { eyes: 'down', brows: 'sad', mouth: 'smile' }, dx: 14 } });
    const [x, y] = anchor(c, 'therapist'); bubble(ctx, l, t, x, y, { maxW: 600, minY: 300, left: 60 });
  } else {
    endCard(ctx, lt, [['mom', 240, { eyes: 'narrow', mouth: 'smirk' }], ['therapist', 230, { eyes: 'normal', mouth: 'open', glasses: true }], ['dad', 290, { eyes: 'down', brows: 'sad', mouth: 'smile' }]], 'TOP FIVE · RANK IT. READ YOUR FRIENDS.', 'Free party games on everyone’s phone', 'Nothing to download');
  }
}

const s0 = Object.fromEntries(SCENES.map((s) => [s.id, s.t0]));
const r1 = s0.reveal1, r2 = s0.reveal2;
await render(argv[0], sceneDraw, T.DUR, {
  ...voicePlan(T),
  pad: [[0, T.DUR - 2.7, 'light'], [s0.end, T.DUR, 'end']],
  swish: [T.L('L05').t0 - 0.1, s0.reveal2, s0.end], pops: [T.L('L06').t0 + 0.2],
  thunks: [0, 1, 2, 3, 4].map((i) => r1 + 0.45 + i * 0.42), buzz: [r1 + 0.62, r1 + 1.04, r1 + 1.88, r1 + 2.3], ding: [r1 + 1.46, ...[0, 1, 2, 3, 4].map((i) => r2 + 1.3 + i * 0.32)],
  stings: [[r1 + 2.6, 4]], glints: [r2 + 2.95], trombone: [r1 + 2.62], end: s0.end,
}, opt('--stills'));
