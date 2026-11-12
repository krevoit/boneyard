// MapLibre globe: satellite imagery, night shading, airports, routes, live aircraft.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M;
  const MP = { map: null, ready: false, follow: null, selectedPlane: null, ambient: [], handlers: {} };
  MP.on = (ev, fn) => ((MP.handlers[ev] = MP.handlers[ev] || []).push(fn));
  const emit = (ev, d) => (MP.handlers[ev] || []).forEach((fn) => fn(d));
  const empty = () => ({ type: 'FeatureCollection', features: [] });

  function planeIcon(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); const s = size / 64;
    g.fillStyle = '#fff'; g.beginPath();
    // Airliner silhouette pointing north.
    const P = [[32, 3], [35, 8], [35.6, 22], [58, 35], [58, 40], [35.6, 33.5], [34.6, 49], [42, 55], [42, 59], [32, 56.5], [22, 59], [22, 55], [29.4, 49], [28.4, 33.5], [6, 40], [6, 35], [28.4, 22], [29, 8]];
    P.forEach(([x, y], i) => (i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)));
    g.closePath(); g.fill();
    return g.getImageData(0, 0, size, size);
  }
  function yardIcon(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); const s = size / 32;
    g.strokeStyle = '#fff'; g.lineWidth = 2.6 * s; g.lineCap = 'round';
    g.beginPath(); g.arc(16 * s, 16 * s, 11 * s, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(10 * s, 10 * s); g.lineTo(22 * s, 22 * s); g.moveTo(22 * s, 10 * s); g.lineTo(10 * s, 22 * s); g.stroke();
    return g.getImageData(0, 0, size, size);
  }

  MP.init = function (el, center) {
    const map = new maplibregl.Map({
      container: el,
      attributionControl: false,
      style: {
        version: 8,
        projection: { type: 'globe' },
        glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
        sky: {
          'sky-color': '#0b1630', 'sky-horizon-blend': 0.6, 'horizon-color': '#3a6ea8', 'horizon-fog-blend': 0.6,
          'fog-color': '#0e1c34', 'fog-ground-blend': 0.6,
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
        },
        sources: {
          sat: { type: 'raster', tiles: [C.satellite], tileSize: 256, maxzoom: 18, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' },
          labels: { type: 'raster', tiles: [C.satelliteLabels], tileSize: 256, maxzoom: 13 },
        },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#050912' } },
          { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.12, 'raster-contrast': 0.06, 'raster-brightness-max': 0.92, 'raster-fade-duration': 200 } },
          { id: 'labels', type: 'raster', source: 'labels', paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.0, 3.5, 0.65, 8, 0.85] } },
        ],
      },
      center: center || [0, 25], zoom: 1.6, minZoom: 0.8, maxZoom: 14, renderWorldCopies: false, maxPitch: 60,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
    MP.map = map;
    map.on('load', () => {
      map.addImage('plane', planeIcon(128), { sdf: true, pixelRatio: 2 });
      map.addImage('yard', yardIcon(64), { sdf: true, pixelRatio: 2 });
      const add = (id) => map.addSource(id, { type: 'geojson', data: empty() });
      ['night', 'routes', 'plan', 'range', 'airports', 'yards', 'planes', 'ambient', 'sel'].forEach(add);

      map.addLayer({ id: 'night', type: 'fill', source: 'night', paint: { 'fill-color': '#020714', 'fill-opacity': ['get', 'o'], 'fill-antialias': false } });
      map.addLayer({ id: 'range', type: 'line', source: 'range', paint: { 'line-color': '#f5c35b', 'line-width': 1.2, 'line-opacity': 0.55, 'line-dasharray': [3, 3] } });
      map.addLayer({ id: 'route-glow', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 5, 6, 10], 'line-opacity': 0.18, 'line-blur': 4 } });
      map.addLayer({ id: 'route-line', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 6, 2.6], 'line-opacity': 0.9 } });
      map.addLayer({ id: 'plan-line', type: 'line', source: 'plan', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': 0.9, 'line-dasharray': [1.5, 1.5] } });

      map.addLayer({ id: 'ambient', type: 'symbol', source: 'ambient', layout: { 'icon-image': 'plane', 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.16, 6, 0.32], 'icon-rotate': ['get', 'brg'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-color': ['get', 'color'], 'icon-opacity': 0.55, 'icon-halo-color': 'rgba(0,0,0,0.6)', 'icon-halo-width': 1 } });

      map.addLayer({ id: 'ap-halo', type: 'circle', source: 'airports', filter: ['any', ['get', 'hub'], ['get', 'served']], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['case', ['get', 'hub'], 9, 6], 6, ['case', ['get', 'hub'], 18, 12]], 'circle-color': ['get', 'color'], 'circle-opacity': 0.18, 'circle-blur': 0.6 } });
      map.addLayer({ id: 'ap-dot', type: 'circle', source: 'airports', paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['+', 1.6, ['*', ['sqrt', ['get', 'traffic']], 0.32]], 6, ['+', 4, ['*', ['sqrt', ['get', 'traffic']], 0.8]]],
        'circle-color': ['case', ['get', 'hub'], '#f5c35b', ['get', 'served'], ['get', 'color'], '#e8edf5'],
        'circle-opacity': ['case', ['any', ['get', 'hub'], ['get', 'served']], 1, 0.78],
        'circle-stroke-color': 'rgba(5,9,18,0.85)', 'circle-stroke-width': 1.2,
      } });
      map.addLayer({ id: 'ap-label', type: 'symbol', source: 'airports', minzoom: 1.2,
        filter: ['any', ['get', 'hub'], ['get', 'served'], ['>=', ['get', 'traffic'], ['interpolate', ['linear'], ['zoom'], 1.2, 45, 3, 12, 4.5, 0]]],
        layout: { 'text-field': ['get', 'iata'], 'text-font': ['Noto Sans Medium'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9.5, 6, 13], 'text-offset': [0, 0.95], 'text-anchor': 'top', 'text-allow-overlap': false, 'text-letter-spacing': 0.06 },
        paint: { 'text-color': ['case', ['get', 'hub'], '#f5c35b', '#f1f4f9'], 'text-halo-color': 'rgba(4,8,16,0.9)', 'text-halo-width': 1.4 } });

      map.addLayer({ id: 'yard-icon', type: 'symbol', source: 'yards', layout: { 'icon-image': 'yard', 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.32, 6, 0.6], 'icon-allow-overlap': true }, paint: { 'icon-color': '#ffb35c', 'icon-halo-color': 'rgba(0,0,0,0.7)', 'icon-halo-width': 1.5 } });
      map.addLayer({ id: 'yard-label', type: 'symbol', source: 'yards', minzoom: 2.6, layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top' }, paint: { 'text-color': '#ffcf94', 'text-halo-color': 'rgba(4,8,16,0.9)', 'text-halo-width': 1.4 } });

      map.addLayer({ id: 'sel-ring', type: 'circle', source: 'sel', paint: { 'circle-radius': 16, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.9 } });
      map.addLayer({ id: 'planes', type: 'symbol', source: 'planes', layout: { 'icon-image': 'plane', 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, ['*', ['get', 'sz'], 0.3], 6, ['*', ['get', 'sz'], 0.62]], 'icon-rotate': ['get', 'brg'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-color': ['get', 'color'], 'icon-halo-color': 'rgba(4,8,16,0.95)', 'icon-halo-width': 1.6 } });
      map.addLayer({ id: 'plane-label', type: 'symbol', source: 'planes', minzoom: 3.2, layout: { 'text-field': ['get', 'reg'], 'text-font': ['Noto Sans Medium'], 'text-size': 10.5, 'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(4,8,16,0.9)', 'text-halo-width': 1.3 } });

      // Interaction
      const hoverPop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'hover-pop', offset: 12 });
      const pointer = (id) => {
        map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer'));
        map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; hoverPop.remove(); });
      };
      ['ap-dot', 'planes', 'route-line', 'yard-icon'].forEach(pointer);
      map.on('mousemove', 'ap-dot', (e) => {
        const p = e.features[0].properties;
        hoverPop.setLngLat(e.lngLat).setHTML(`<b>${p.iata}</b> · ${U.esc(p.city)}<span>${U.esc(p.name)}</span>`).addTo(map);
      });
      map.on('mousemove', 'yard-icon', (e) => {
        const p = e.features[0].properties;
        hoverPop.setLngLat(e.lngLat).setHTML(`<b>Boneyard</b> · ${U.esc(p.city)}<span>${U.esc(p.name)}</span>`).addTo(map);
      });
      map.on('click', (e) => {
        const f = map.queryRenderedFeatures(e.point, { layers: ['planes', 'ap-dot', 'yard-icon', 'route-line'] });
        if (!f.length) { emit('empty'); return; }
        const top = f[0];
        if (top.layer.id === 'planes') emit('plane', top.properties.id);
        else if (top.layer.id === 'ap-dot') emit('airport', top.properties.iata);
        else if (top.layer.id === 'yard-icon') emit('yard', top.properties.id);
        else if (top.layer.id === 'route-line') emit('route', top.properties.id);
      });
      map.on('dragstart', () => { if (MP.follow) { MP.follow = null; emit('unfollow'); } });

      MP.ready = true;
      MP.buildAmbient();
      emit('ready');
    });
  };

  // ---------- Static-ish layers ----------
  MP.updateAirports = function (st) {
    if (!MP.ready) return;
    const served = new Set();
    for (const r of st.routes) { served.add(r.a); served.add(r.b); }
    const col = U.mapColor(st.airline.color);
    MP.map.getSource('airports').setData({
      type: 'FeatureCollection',
      features: M.airportList.map((a) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
        properties: { iata: a.iata, name: a.name, city: a.city, traffic: a.traffic, hub: a.iata === st.airline.hub, served: served.has(a.iata), color: col } })),
    });
    MP.map.getSource('yards').setData({
      type: 'FeatureCollection',
      features: BY_DATA.boneyards.map((y) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [y.lon, y.lat] }, properties: { id: y.id, name: y.name, city: y.city, label: `${y.city.split(',')[0]} boneyard` } })),
    });
  };
  MP.updateRoutes = function (st) {
    if (!MP.ready) return;
    MP.map.getSource('routes').setData({
      type: 'FeatureCollection',
      features: st.routes.map((r) => {
        const a = M.airports[r.a], b = M.airports[r.b];
        return { type: 'Feature', geometry: { type: 'LineString', coordinates: U.gcLine(a, b, 80) }, properties: { id: r.id, color: U.mapColor(st.airline.color) } };
      }),
    });
  };
  MP.setPlan = function (aIata, bIata) {
    if (!MP.ready) return;
    const a = aIata && M.loc(aIata), b = bIata && M.loc(bIata);
    MP.map.getSource('plan').setData(a && b ? { type: 'Feature', geometry: { type: 'LineString', coordinates: U.gcLine(a, b, 80) } } : empty());
  };
  MP.setRange = function (iata, km) {
    if (!MP.ready) return;
    const c = iata && M.loc(iata);
    if (!c || !km) { MP.map.getSource('range').setData(empty()); return; }
    const pts = []; const R = 6371, d = km / R, φ1 = U.rad(c.lat), λ1 = U.rad(c.lon);
    let prev = null;
    for (let i = 0; i <= 180; i++) {
      const θ = (i / 180) * 2 * Math.PI;
      const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(θ));
      let λ2 = U.deg(λ1 + Math.atan2(Math.sin(θ) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2)));
      if (prev !== null) { while (λ2 - prev > 180) λ2 -= 360; while (λ2 - prev < -180) λ2 += 360; }
      prev = λ2; pts.push([λ2, U.deg(φ2)]);
    }
    MP.map.getSource('range').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: pts } });
  };

  // ---------- Ambient rival traffic ----------
  MP.buildAmbient = function () {
    const r = U.rng(7);
    const big = M.airportList.filter((a) => a.traffic > 6);
    MP.ambient = [];
    for (const al of BY_DATA.airlines) {
      for (const h of al.hubs.slice(0, 3)) {
        const hub = M.airports[h]; if (!hub) continue;
        const cands = big.filter((a) => a.iata !== h && U.distKm(hub, a) < al.maxKm && U.distKm(hub, a) > 300);
        for (let i = 0; i < 3 && cands.length; i++) {
          const w = cands.map((a) => a.traffic);
          let x = r() * w.reduce((s, v) => s + v, 0), dest = cands[0];
          for (let j = 0; j < cands.length; j++) { x -= w[j]; if (x <= 0) { dest = cands[j]; break; } }
          const d = U.distKm(hub, dest);
          const block = d / 840 + 0.4, turn = d > 4000 ? 2 : 0.9;
          const period = 2 * (block + turn) * (1 + r() * 0.4);
          MP.ambient.push({ a: hub, b: dest, block, turn, period, off: r() * period, color: al.color === '#1d1d1b' ? '#9aa3b2' : al.color, code: al.code, line: null });
        }
      }
    }
  };
  function ambientFeatures(t) {
    const out = [];
    for (const f of MP.ambient) {
      const c = (t + f.off) % f.period;
      let a, b, frac;
      if (c < f.block) { a = f.a; b = f.b; frac = c / f.block; }
      else if (c > f.block + f.turn && c < 2 * f.block + f.turn) { a = f.b; b = f.a; frac = (c - f.block - f.turn) / f.block; }
      else continue;
      const p = U.gcPoint(a, b, frac), q = U.gcPoint(a, b, Math.min(1, frac + 0.01));
      out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: p }, properties: { brg: U.bearing(p, q), color: f.color } });
    }
    return out;
  }

  // ---------- Per-frame updates ----------
  MP.planePos = function (st, ac) {
    const f = ac.flight; if (!f) return null;
    const a = M.loc(f.from), b = M.loc(f.to);
    const frac = U.clamp((st.time - f.dep) / (f.arr - f.dep), 0, 1);
    const p = U.gcPoint(a, b, frac), q = U.gcPoint(a, b, Math.min(1, frac + 0.005));
    const brg = frac >= 1 ? U.bearing(U.gcPoint(a, b, 0.995), p) : U.bearing(p, q);
    return { p, brg, frac, a, b };
  };
  let lastNight = -1e9;
  MP.frame = function (st) {
    if (!MP.ready || !st) return;
    const map = MP.map;
    const ms = C.startDate + st.time * 3600e3;
    if (Math.abs(st.time - lastNight) > 0.08) {
      lastNight = st.time;
      map.getSource('night').setData({ type: 'FeatureCollection', features: [[0, 0.2], [-4, 0.13], [-9, 0.11], [-14, 0.1]].map(([e, o]) => ({ type: 'Feature', properties: { o }, geometry: { type: 'MultiPolygon', coordinates: U.nightBands(ms, e) } })) });
    }
    const feats = []; let sel = null;
    const sz = { turboprop: 0.72, regional: 0.8, narrow: 0.92, wide: 1.12, jumbo: 1.25 };
    for (const ac of st.fleet) {
      if (ac.status !== 'flying' && ac.status !== 'ferry') continue;
      const pp = MP.planePos(st, ac); if (!pp) continue;
      feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: pp.p }, properties: { id: ac.id, reg: ac.reg, brg: pp.brg, color: ac.status === 'ferry' ? '#ffb35c' : U.mapColor(st.airline.color), sz: sz[M.type(ac).cat] } });
      if (ac.id === MP.selectedPlane) sel = pp.p;
    }
    map.getSource('planes').setData({ type: 'FeatureCollection', features: feats });
    map.getSource('sel').setData(sel ? { type: 'Feature', geometry: { type: 'Point', coordinates: sel } } : empty());
    map.getSource('ambient').setData({ type: 'FeatureCollection', features: st.settings.ambient ? ambientFeatures(st.time) : [] });
    if (MP.follow && sel) map.easeTo({ center: sel, duration: 240, easing: (x) => x });
  };

  MP.flyTo = function (lon, lat, zoom) { if (MP.map) MP.map.flyTo({ center: [lon, lat], zoom: zoom ?? Math.max(MP.map.getZoom(), 3.2), speed: 0.9, curve: 1.4, essential: true }); };
  MP.fitPair = function (a, b) {
    if (!MP.map) return;
    const mid = U.gcPoint(a, b, 0.5);
    const d = U.distKm(a, b);
    const panel = document.getElementById('panel');
    const left = panel && panel.classList.contains('open') && window.innerWidth > 720 ? panel.getBoundingClientRect().right + 20 : 40;
    const usable = Math.max(300, window.innerWidth - left - 60);
    const zoom = U.clamp(Math.log2((usable / 256) * 40075 / (d * 1.9 + 300)) - 0.2, 1.2, 6.5);
    MP.map.flyTo({ center: mid, zoom, padding: { left, right: 40, top: 80, bottom: 60 }, speed: 0.9, curve: 1.3, essential: true });
  };
  MP.select = function (id, follow) {
    MP.selectedPlane = id; MP.follow = follow ? id : null;
  };

  BY.MP = MP;
})();
