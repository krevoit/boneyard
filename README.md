# Boneyard

A browser airline-management game on a real satellite globe.

Found an airline with some seed money, then pull retired airliners out of real desert storage yards
(Victorville, Mojave, Marana, Teruel, Alice Springs…) or lease and order new ones. Fit out each cabin
(classes, seat products, pitch, meals, Wi-Fi, IFE, bag fees), buy slots at congested airports, set fares,
and compete with real-world carriers on real routes. Flights run in real time on the globe, with a live
day/night terminator. The game keeps flying while you're away.

## Play

Open `index.html` through any static web server:

```bash
python3 -m http.server 8642
```

Then visit http://localhost:8642. Saves live in your browser's local storage (export/import in Settings).

## Structure

```
index.html            page shell
css/style.css         all styling
js/config.js          tunables: economy, speeds, costs, tile sources
js/util.js            geodesy, formatting, RNG
js/data/              aircraft types, storage yards, rival airlines, airports
js/model.js           cabin products, quality, demand, competition, costs (pure functions)
js/sim.js             game state, player actions, flight scheduling, weekly settlement, events, saves
js/map.js             MapLibre globe: imagery, night shading, airports, routes, aircraft
js/ui*.js             shell, panels, route planner, cabin configurator, founding screen
js/main.js            boot + main loop
```

Satellite imagery © Esri, Maxar, Earthstar Geographics. Airline names are used for flavour in a fan-made game.
