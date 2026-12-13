# Where can I quit

How many years your savings would last in 234 cities across 90 countries,
at local prices, in US dollars.

Live: https://cabaretman.github.io/where-can-i-quit/

## Data

Every figure comes from a published, openly licensed source, and the page
names the source of each one. Estimates are marked with ≈.

- City figures (rent, air quality, homicide rate, climate, population) and
  country health indicators come via the
  [Nostos city dataset](https://nostos.navoy.io/data) (CC BY 4.0), which
  records the original source, date and level of every value: national
  statistics offices, WHO, UNODC, NASA POWER and others.
- Price levels and private health spending come from the World Bank's
  World Development Indicators (CC BY 4.0).
- Central one-bedroom rents are published for 61 of the cities. The rest
  are estimated: from official typical rents where they exist, otherwise
  from the country's price level and the city's population. The method
  and its error are in `tools/fetch-data.mjs` and on the page.

`node tools/fetch-data.mjs` downloads the sources (cached in
`tools/.cache`, `--fresh` to refetch) and writes `data/data.json`.

## Files

- `data/places.mjs`: which cities and countries are on the map. Add a city
  here, then rerun the fetch script.
- `data/data.json`: the generated dataset.
- `data/map.json`: country outlines, made by `tools/make-map.mjs`.
- `src/index.html`: the page template.
- `node build.mjs` writes `index.html` with the data and map inlined. No
  dependencies.

GitHub Pages serves `index.html` from `main`.
