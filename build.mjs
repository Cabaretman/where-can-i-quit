// Builds index.html by inlining the dataset and map into src/index.html.
import { readFileSync, writeFileSync } from 'node:fs';
import { countries, cities } from './data/places.mjs';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const data = JSON.stringify({ countries, cities });
const map = read('./data/map.json');
const html = read('./src/index.html')
  .replace('/*DATA*/null', () => data)
  .replace('/*MAP*/null', () => map);
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html: ${(html.length / 1024).toFixed(0)} KB, ${cities.length} cities, ${countries.length} countries`);
