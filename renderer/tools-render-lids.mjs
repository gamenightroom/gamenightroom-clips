import { Resvg } from '@resvg/resvg-js';
import fs from 'fs';
import path from 'path';
import { LIDS } from './lids.mjs';
const F = 'node_modules/@expo-google-fonts';
const fontFiles = [];
for (const d of fs.readdirSync(F)) for (const w of fs.readdirSync(path.join(F, d))) { const p = path.join(F, d, w); if (fs.statSync(p).isDirectory() && !/Italic/.test(w)) for (const f of fs.readdirSync(p)) if (f.endsWith('.ttf')) fontFiles.push(path.join(p, f)); }
for (const [k, l] of Object.entries(LIDS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 166 110" width="166" height="110">${l.svg()}</svg>`;
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: 1328 }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Figtree' } });
  fs.writeFileSync(`assets/lids/${k}.png`, r.render().asPng());
}
console.log('lids', Object.keys(LIDS).length, 'fonts', fontFiles.length);
