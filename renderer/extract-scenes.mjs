// Pull the scene art (sky, stars, Earth, clouds, sun) out of the Rarest Finds 2 boards, without the
// reveal's own text, plane, trail and header, and rasterize it at 1080 px wide.
import fs from 'fs';
import { Resvg } from '@resvg/resvg-js';
const [, , src, out, cutAt] = process.argv;
const h = fs.readFileSync(src, 'utf8');
const a = h.indexOf('<svg'), cut = h.indexOf(cutAt, a);
if (a < 0 || cut < 0) throw new Error('cut marker not found in ' + src);
let svg = h.slice(a, cut) + '</svg>';
if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1080 } }).render().asPng();
fs.writeFileSync(out, png);
console.log('scene', out, png.length, 'bytes');
