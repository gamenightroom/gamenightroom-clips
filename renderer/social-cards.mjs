// Validates the social-only cards and writes cards/social/<id>.json with a pin path inside each pick.
// node social-cards.mjs <cards_pre.json> <outdir>
import fs from 'fs';
import { feature, neighbors } from 'topojson-client';
import { geoCentroid, geoArea, geoContains } from 'd3-geo';
const [inp, outdir] = process.argv.slice(2);
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const geoms = topo.objects.countries.geometries, nb = neighbors(geoms);
const world = feature(topo, topo.objects.countries);
const byName = new Map(world.features.map((f, i) => [f.properties.name, { f, i }]));
function mainPoint(f) {
  if (f.geometry.type !== 'MultiPolygon') return geoCentroid(f);
  let best = null, ba = -1;
  for (const coords of f.geometry.coordinates) { const g = { type: 'Polygon', coordinates: coords }; const a = geoArea(g); if (a > ba) { ba = a; best = g; } }
  return geoCentroid(best);
}
const cards = JSON.parse(fs.readFileSync(inp, 'utf8')); let bad = 0;
fs.mkdirSync(outdir, { recursive: true });
for (const c of cards) {
  for (const a of c.answers) if (!byName.get(a.map)) { console.log('NO SHAPE', c.id, a.map); bad++; }
  const P = byName.get(c.clip.pick);
  let ll = c.clip.path ? c.clip.path : mainPoint(P.f);
  if (!geoContains(P.f, ll)) { console.log('PATH OUTSIDE PICK', c.id, c.clip.pick, ll); bad++; }
  if (c.fail) {
    const [rare, lock] = c.fail, ri = byName.get(rare).i, li = byName.get(lock).i;
    const touch = nb[ri].includes(li);
    const lt = c.answers.find((a) => a.map === lock)?.tier;
    if (!touch || lt !== 'c') { console.log('FAIL PAIR', c.id, rare, lock, 'touch', touch, 'lock tier', lt); }
  }
  const out = { ...c, clip: { hook: c.clip.hook, pick: c.clip.pick, path: [{ t: 0, lon: +ll[0].toFixed(2), lat: +ll[1].toFixed(2) }] } };
  if (c.fail) out.failReady = { pick: c.fail[0], lockName: c.fail[1] };
  delete out.fail;
  fs.writeFileSync(`${outdir}/${c.id}.json`, JSON.stringify(out, null, 1));
}
console.log(cards.length, 'cards checked,', bad, 'problems');
