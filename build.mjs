// Builds index.html by inlining the dataset and map into src/index.html.
// The dataset is made by tools/fetch-data.mjs.
import { readFileSync, writeFileSync } from 'node:fs';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const data = read('./data/data.json');
const { cities, countries, sources } = JSON.parse(data);
const html = read('./src/index.html')
  .replace('/*DATA*/null', () => data)
  .replace('/*MAP*/null', () => read('./data/map.json'));
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html: ${(html.length / 1024).toFixed(0)} KB, ${cities.length} cities, ${countries.length} countries, ${sources.length} sources`);
