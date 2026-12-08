// The dining room from the DNA Test (Dec 7), shared by the family skits: window with rain, pendant lamp, front door,
// the table with a cloth, plates, candles and place cards. Options: envelope, pizza, phones, sunset.
import { W, H, rr, clamp, NAVY, CH, SQUARE } from './skitkit.mjs';
export const RAIN = Array.from({ length: 60 }, (_, i) => ({ x: (i * 97.3) % 290, s: 0.6 + ((i * 37) % 10) / 12, o: (i * 53) % 600 }));
export let CARDS = [['grandma', 'GRANDMA'], ['mom', 'MOM', 'Linda'], ['dad', 'DAD'], ['jake', 'SON', 'Jake']];
export const TABLE_Y = 1235; // back edge of the table top; everyone sits just behind it
export const SEAT = { grandma: [175, 250], mom: [400, 272], dad: [632, 345], jake: [852, 250] }; // x, height
export const baseOf = (k) => TABLE_Y + 12 + SEAT[k][1] * (177 - CH[k].bot) / 190;
export function room(ctx, t, o = {}) {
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
  if (o.sunset) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(240,140,60,${0.55 * o.sunset})`; ctx.fillRect(-1400, -1400, 4200, 4400); ctx.restore(); }
}
export function table(ctx, t, o = {}) {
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
  // pizza: an open box at the front with the slices left; o.pizza = { slices, last: {dx, dy, rot} } moves the last slice
  if (o.pizza) {
    const px = 516, py = ty + 128;
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(px - 128, py - 32, 262, 80);
    ctx.fillStyle = '#E8D5B0'; rr(ctx, px - 134, py - 40, 268, 76, 8); ctx.fill(); ctx.fillStyle = '#D9C196'; rr(ctx, px - 120, py - 32, 240, 60, 6); ctx.fill();
    ctx.fillStyle = '#B5523B'; ctx.font = '700 15px CourB'; ctx.textAlign = 'center'; ctx.fillText('PIZZA', px, py + 24);
    for (let i = 0; i < (o.pizza.crumbs ?? 6); i++) { ctx.fillStyle = 'rgba(160,110,60,0.5)'; ctx.beginPath(); ctx.arc(px - 90 + (i * 37) % 180, py - 14 + (i * 13) % 26, 3, 0, 7); ctx.fill(); }
    const L = o.pizza.last || {}; ctx.translate(px + (L.dx || 0), py - 4 + (L.dy || 0)); ctx.rotate(L.rot || 0); const s = L.s || 1; ctx.scale(s, s);
    if (o.pizza.slices > 0) {
      ctx.fillStyle = '#E9A84A'; ctx.beginPath(); ctx.moveTo(-58, -22); ctx.quadraticCurveTo(0, -36, 58, -22); ctx.lineTo(0, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#F6C760'; ctx.beginPath(); ctx.moveTo(-50, -16); ctx.quadraticCurveTo(0, -28, 50, -16); ctx.lineTo(0, 24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#C8452F'; [[-18, -10], [16, -12], [0, 6]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); });
      if (o.pizza.steam) { ctx.strokeStyle = `rgba(255,255,255,${0.35 * o.pizza.steam})`; ctx.lineWidth = 4; for (const sx of [-16, 10]) { ctx.beginPath(); ctx.moveTo(sx, -34); ctx.quadraticCurveTo(sx + 10, -50, sx, -64); ctx.quadraticCurveTo(sx - 10, -78, sx, -92); ctx.stroke(); } }
    }
    ctx.restore();
  }
  // phones on the table, one in front of each seat; o.phones = { glow: 0..1, flash: {who: 0..1}, label: {who: text} }
  if (o.phones) {
    for (const k of Object.keys(SEAT)) {
      const x = SEAT[k][0] + 92, y = ty + 22; const g = o.phones.glow || 0, f = (o.phones.flash || {})[k] || 0;
      ctx.fillStyle = '#1A1A1E'; rr(ctx, x - 24, y, 48, 82, 9); ctx.fill();
      ctx.fillStyle = f > 0 ? `rgba(255,255,255,${0.6 + 0.4 * f})` : `rgba(240,140,60,${0.35 + 0.55 * g})`; rr(ctx, x - 20, y + 4, 40, 74, 6); ctx.fill();
      if (g > 0.3) { ctx.fillStyle = 'rgba(60,25,10,0.8)'; ctx.beginPath(); ctx.arc(x, y + 41, 9, 0, 7); ctx.fill(); }
    }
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

