# Where can I quit

How many years your savings would last in 236 cities across 91 countries,
at local prices, in US dollars.

Live: https://cabaretman.github.io/where-can-i-quit/

- `data/places.mjs`: the dataset (rounded 2024–25 estimates). Edit it to
  add or correct cities and countries.
- `src/index.html`: the page template.
- `data/map.json`: country outlines, made by `tools/make-map.mjs`. Only
  re-run that if you change the map; adding a city doesn't need it.
- `node build.mjs` writes `index.html` with the data and map inlined. No
  dependencies.

GitHub Pages serves `index.html` from `main`.
