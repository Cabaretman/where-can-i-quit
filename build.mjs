// Builds index.html by inlining the dataset into src/index.html.
import { readFileSync, writeFileSync } from 'node:fs';
import { countries, cities } from './data/places.mjs';

const data = JSON.stringify({ countries, cities });
const html = readFileSync(new URL('./src/index.html', import.meta.url), 'utf8')
  .replace('/*DATA*/null', () => data);
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html: ${(html.length / 1024).toFixed(0)} KB, ${cities.length} cities, ${countries.length} countries`);
