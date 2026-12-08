import fs from 'fs';
import { feature } from 'topojson-client';
import { geoArea, geoBounds } from 'd3-geo';
const W = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-10m.json','utf8'));
const S = JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json','utf8'));
const wc = feature(W, W.objects.countries).features, st = feature(S, S.objects.states).features;
const R = 6371.0088; const km2 = (f) => geoArea(f) * R * R;
const pick = (arr, name) => arr.find((f) => f.properties.name === name);
// keep only polygons whose centroid lon/lat falls in a box (France: mainland + Corsica)
function clip(f, [x0, y0, x1, y1]) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const keep = polys.filter((p) => { const r = p[0]; const cx = r.reduce((a, c) => a + c[0], 0) / r.length, cy = r.reduce((a, c) => a + c[1], 0) / r.length; return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1; });
  return { type: 'Feature', properties: f.properties, geometry: { type: 'MultiPolygon', coordinates: keep } };
}
const items = {
  Australia: clip(pick(wc,'Australia'),[112,-44,154,-10]), Greenland: pick(wc,'Greenland'), 'United Kingdom': clip(pick(wc,'United Kingdom'),[-9,49.8,2,61]), 'New Zealand': clip(pick(wc,'New Zealand'),[165,-48,179,-34]),
  France: clip(pick(wc,'France'),[-6,41,10,52]), Texas: pick(st,'Texas'), Spain: clip(pick(wc,'Spain'),[-10,35,5,44.5]), California: pick(st,'California'),
  Germany: pick(wc,'Germany'), Japan: clip(pick(wc,'Japan'),[128,30,146,46]), Italy: pick(wc,'Italy'), Arizona: pick(st,'Arizona'),
  // set 2
  India: pick(wc,'India'), Alaska: clip(pick(st,'Alaska'),[-180,50,-129,72]), Colorado: pick(st,'Colorado'), Chile: clip(pick(wc,'Chile'),[-76,-56,-66,-17]),
  Oregon: pick(st,'Oregon'), Sweden: pick(wc,'Sweden'), Montana: pick(st,'Montana'),
};
for (const [k, f] of Object.entries(items)) console.log(k.padEnd(15), f ? Math.round(km2(f)).toLocaleString() : 'MISSING', f ? geoBounds(f).map(p=>p.map(v=>v.toFixed(1))).join(' ') : '');
fs.writeFileSync('/home/claude/clipgen/assets/wib-shapes.json', JSON.stringify(Object.fromEntries(Object.entries(items).map(([k,f])=>[k,f]))));
