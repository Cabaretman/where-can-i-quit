// One-off: writes data/map.json (country outlines in Equal Earth projection).
// Run only when changing the map:
//   npm i --no-save d3-geo@3.1.1 topojson-client@3.1.0 world-atlas@2.0.2
//   node tools/make-map.mjs
// The page projects city coordinates itself using k, tx and ty, so adding a
// city to data/places.mjs does not require re-running this.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-110m.json')));
const fc = feature(topo, topo.objects.countries);
fc.features = fc.features.filter(f => f.id !== '010'); // no Antarctica

const W = 1000;
const proj = geoEqualEarth().fitWidth(W, fc);
const [[, y0], [, y1]] = geoPath(proj).bounds(fc);
proj.translate([proj.translate()[0], proj.translate()[1] - y0 + 2]);
const path = geoPath(proj).digits(1);

const land = fc.features.map(f => [f.id || '', path(f)]).filter(a => a[1]);
const [tx, ty] = proj.translate();
const out = { w: W, h: Math.ceil(y1 - y0 + 4), k: proj.scale(), tx, ty, land };
writeFileSync(new URL('../data/map.json', import.meta.url), JSON.stringify(out));

// Check the page's projection formula against d3 (Lisbon).
const eq = (lon, lat) => {
  const M = Math.sqrt(3) / 2, A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
  const lam = lon * Math.PI / 180, l = Math.asin(M * Math.sin(lat * Math.PI / 180)), l2 = l * l, l6 = l2 * l2 * l2;
  const X = lam * Math.cos(l) / (M * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2)));
  const Y = l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2));
  return [tx + out.k * X, ty - out.k * Y];
};
console.log('d3', proj([-9.14, 38.72]), 'page', eq(-9.14, 38.72));
console.log(`data/map.json: ${(JSON.stringify(out).length / 1024).toFixed(0)} KB, ${land.length} shapes`);
