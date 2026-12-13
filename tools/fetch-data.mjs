// Collects every figure the page shows from published, openly licensed
// sources and writes data/data.json. Run with `node tools/fetch-data.mjs`
// (Node 18+, no dependencies). Downloads are cached in tools/.cache; pass
// --fresh to fetch them again.
//
// Sources
//   Nostos city dataset (CC BY 4.0), which compiles per-city figures from
//   named primary sources and records each one's source, date and level:
//   rent, air quality, homicide rate, climate, population, life
//   expectancy, UHC index and HDI.
//   World Bank World Development Indicators (CC BY 4.0): household price
//   level (PA.NUS.PRVT.PLI, US = 100) and private health spending per
//   person (SH.XPD.PVTD.PC.CD).
//
// Where a city has no published central one-bedroom rent, it is estimated
// and marked as such: from official rent statistics where they exist,
// otherwise from the country's price level and the city's population.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { countries, cities } from '../data/places.mjs';

const here = p => new URL(p, import.meta.url);
const CACHE = here('./.cache/');
const fresh = process.argv.includes('--fresh');
mkdirSync(CACHE, { recursive: true });

async function get(name, url) {
  const f = new URL(name, CACHE);
  if (!fresh && existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status + ' ' + url);
      const t = await r.text();
      writeFileSync(f, t);
      return JSON.parse(t);
    } catch (e) {
      if (i === 3) throw e;
      await new Promise(r => setTimeout(r, 2000 * (i + 1)));
    }
  }
}

const NOSTOS_URL = 'https://nostos.navoy.io/data/nomad-cities-2026.json';
const nostos = await get('nostos.json', NOSTOS_URL);
const wb = async id => {
  const j = await get(`wb-${id}.json`, `https://api.worldbank.org/v2/country/all/indicator/${id}?format=json&mrnev=1&per_page=400`);
  return Object.fromEntries(j[1].filter(x => x.value != null).map(x => [x.countryiso3code, [x.value, x.date]]));
};
const PLI = await wb('PA.NUS.PRVT.PLI');
const HEALTH = await wb('SH.XPD.PVTD.PC.CD');

// source registry
const sources = [];
const sid = {};
function source(key, s) {
  if (!(key in sid)) { sid[key] = sources.length; sources.push(s); }
  return sid[key];
}
const NS = Object.fromEntries(nostos.sources.map(s => [s.id, s]));
const fromNostos = id => {
  const s = NS[id];
  if (!s) throw new Error('unknown Nostos source ' + id);
  return source(id, { name: s.name, publisher: s.publisher, url: s.url, license: s.license && s.license.name, via: 'Nostos' });
};
const WB_LIC = 'CC BY 4.0';
const sPLI = source('wb-pli', { name: 'Price level index, household final consumption (US = 100)', publisher: 'World Bank, International Comparison Program', url: 'https://data.worldbank.org/indicator/PA.NUS.PRVT.PLI', license: WB_LIC });
const sHealth = source('wb-health', { name: 'Domestic private health expenditure per capita (current US$)', publisher: 'World Bank, from WHO Global Health Expenditure Database', url: 'https://data.worldbank.org/indicator/SH.XPD.PVTD.PC.CD', license: WB_LIC });
const sModel = source('model', { name: 'Estimated for this site; see the method in tools/fetch-data.mjs', publisher: 'Where can I quit', url: 'https://github.com/Cabaretman/where-can-i-quit/blob/main/tools/fetch-data.mjs', license: 'CC BY 4.0' });

// helpers
const val = m => m && m.value != null ? m : null;
const rnd = (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
const field = (m, d = 0, note) => [rnd(m.value, d), fromNostos(m.sourceId), String(m.asOf).slice(0, 4), ...(m.level === 'country' ? ['country'] : note ? [note] : [])];
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const iso3 = n => n.country.iso3;
const pliFor = n => PLI[iso3(n)] ? PLI[iso3(n)][0] : val(n.metrics.cost.countryCostIndex)?.value;

// rent model, fitted on every Nostos city with a published central rent
const withRent = nostos.cities.filter(n => val(n.metrics.cost.rent1brUsd));
const both = withRent.filter(n => val(n.metrics.cost.rentTypical1brUsd));
const typicalRatio = median(both.map(n => n.metrics.cost.rent1brUsd.value / n.metrics.cost.rentTypical1brUsd.value));
// least squares: log rent = a + b log PLI + c log population
const rows = withRent.map(n => [pliFor(n), n.population && n.population.value, n.metrics.cost.rent1brUsd.value]).filter(r => r[0] && r[1]);
function ols(X, y) {
  const k = X[0].length, A = Array.from({ length: k }, () => Array(k + 1).fill(0));
  X.forEach((x, i) => { for (let r = 0; r < k; r++) { for (let c = 0; c < k; c++) A[r][c] += x[r] * x[c]; A[r][k] += x[r] * y[i]; } });
  for (let p = 0; p < k; p++) { for (let r = p + 1; r < k; r++) { const f = A[r][p] / A[p][p]; for (let c = p; c <= k; c++) A[r][c] -= f * A[p][c]; } }
  const b = Array(k).fill(0);
  for (let r = k - 1; r >= 0; r--) { let s = A[r][k]; for (let c = r + 1; c < k; c++) s -= A[r][c] * b[c]; b[r] = s / A[r][r]; }
  return b;
}
const X = rows.map(r => [1, Math.log(r[0]), Math.log(r[1])]), Y = rows.map(r => Math.log(r[2]));
const beta = ols(X, Y);
const pred = x => beta.reduce((s, b, i) => s + b * x[i], 0);
const resid = Y.map((y, i) => y - pred(X[i]));
const r2 = 1 - resid.reduce((s, e) => s + e * e, 0) / Y.reduce((s, y, _, a) => s + (y - a.reduce((p, q) => p + q, 0) / a.length) ** 2, 0);
const medErr = median(resid.map(e => Math.abs(Math.exp(e) - 1)));
console.log(`rent model: ${rows.length} cities, R² ${r2.toFixed(2)}, median error ${(medErr * 100).toFixed(0)}%; typical→central ratio ${typicalRatio.toFixed(2)} from ${both.length} cities`);

// match places to Nostos cities
const byCC = {};
nostos.cities.forEach(n => (byCC[n.country.iso2] ||= []).push(n));
const C = {}, out = [];
const counts = { rent: {}, missing: [] };
for (const [name, cc, lat, lon] of cities) {
  let best = null, bd = 1e9;
  for (const n of byCC[cc] || []) { const d = Math.hypot(n.lat - lat, n.lng - lon); if (d < bd) { bd = d; best = n; } }
  if (!best || bd > 0.6) { counts.missing.push(name); continue; }
  const m = best.metrics, pop = val(best.population), pli = pliFor(best);
  let rent;
  if (val(m.cost.rent1brUsd)) rent = field(m.cost.rent1brUsd);
  else if (val(m.cost.rentTypical1brUsd)) { const t = m.cost.rentTypical1brUsd; rent = [rnd(t.value * typicalRatio), fromNostos(t.sourceId), String(t.asOf).slice(0, 4), 'est-typical']; }
  else rent = [rnd(Math.exp(pred([1, Math.log(pli), Math.log(pop ? pop.value : 1e6)]))), sModel, '2026', 'est-model'];
  counts.rent[rent[3] || 'published'] = (counts.rent[rent[3] || 'published'] || 0) + 1;
  const cl = m.climate;
  out.push({
    name, cc, lat, lon,
    pop: pop ? [pop.value, fromNostos(pop.sourceId), String(pop.asOf).slice(0, 4)] : null,
    rent,
    pm: field(m.air.pm25, 1),
    hom: field(m.safety.homicideRate, 1),
    t: cl.monthly.map(x => rnd(x.meanTempC, 1)),
    rain: [rnd(cl.monthly.reduce((s, x) => s + x.precipMm, 0), -1), fromNostos(cl.sourceId), '2001–20'],
  });
  if (!C[cc]) {
    const q = m.healthcare, h = HEALTH[iso3(best)];
    C[cc] = {
      pli: PLI[iso3(best)] ? [rnd(PLI[iso3(best)][0], 1), sPLI, PLI[iso3(best)][1]] : field(m.cost.countryCostIndex, 1),
      health: h ? [rnd(h[0] / 12), sHealth, h[1]] : null,
      life: field(q.lifeExpectancy, 1),
      uhc: val(q.uhcIndex) ? field(q.uhcIndex) : null,
      hdi: field(m.qualityOfLife.hdi, 3),
    };
  }
}
// countries with no World Bank health figure: scale the median share of
// private health spending in the price level
const share = median(Object.values(C).filter(c => c.health).map(c => c.health[0] / c.pli[0]));
for (const c of Object.values(C)) if (!c.health) c.health = [rnd(share * c.pli[0]), sModel, '2026', 'est-model'];

const data = {
  built: new Date().toISOString().slice(0, 10),
  compiled: { name: 'Nostos: digital nomad city dataset', version: nostos.version, url: NOSTOS_URL, license: 'CC BY 4.0' },
  method: { rentR2: rnd(r2, 2), rentMedianError: rnd(medErr, 2), rentFitCities: rows.length, typicalRatio: rnd(typicalRatio, 2), typicalRatioCities: both.length },
  sources,
  countries: countries.filter(c => C[c[0]]).map(([cc, name, num, region]) => ({ cc, name, num, region, ...C[cc] })),
  cities: out,
};
writeFileSync(here('../data/data.json'), JSON.stringify(data));
console.log(`${out.length} cities, ${data.countries.length} countries, ${sources.length} sources; rent:`, counts.rent, counts.missing.length ? 'unmatched: ' + counts.missing.join(', ') : '');
