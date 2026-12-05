import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
const a = JSON.parse(fs.readFileSync('assets/avatars/player-avatar-artwork.json', 'utf8'));
const ids = ['pink-circle','yellow-square','mint-triangle','blue-diamond','yellow-star','purple-hexagon','coral-pentagon','sky-capsule','pink-heart','green-clover','orange-rectangle','purple-dome'];
const svg = (s, privateEyes = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 190" width="800" height="950"><defs><radialGradient id="g" cx=".3" cy=".2" r=".9"><stop stop-color="${s.light}"/><stop offset=".53" stop-color="${s.color}"/><stop offset="1" stop-color="${s.deep}"/></radialGradient></defs><g><ellipse cx="80" cy="177" rx="48" ry="9" fill="${s.color}" opacity=".16"/></g><g><path d="${s.path}" fill="url(#g)"/></g><g transform="translate(0 ${s.faceY})" fill="${a.navy}" color="${a.navy}">${privateEyes ? a.faces['private-closed'] : a.faces[s.expression]}</g></svg>`;
const sheet = createCanvas(12 * 170, 210), g = sheet.getContext('2d'); g.fillStyle = '#1B2621'; g.fillRect(0, 0, sheet.width, sheet.height);
for (let i = 0; i < 12; i++) {
  const s = a.shapes[i], text = svg(s);
  fs.writeFileSync(`assets/avatars/${String(i).padStart(2,'0')}-${ids[i]}.svg`, text);
  const img = await loadImage(Buffer.from(text));
  const c = createCanvas(800, 950); c.getContext('2d').drawImage(img, 0, 0, 800, 950);
  fs.writeFileSync(`assets/avatars/${String(i).padStart(2,'0')}-${ids[i]}.png`, c.toBuffer('image/png'));
  g.drawImage(img, i * 170 + 5, 10, 160, 190);
}
fs.writeFileSync('/tmp/avatars.png', sheet.toBuffer('image/png'));
console.log('ok');
