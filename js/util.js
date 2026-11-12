// Geometry, formatting and small helpers.
(function () {
  const R = 6371;
  const rad = (d) => d * Math.PI / 180;
  const deg = (r) => r * 180 / Math.PI;

  const U = {
    rad, deg,
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,

    distKm(a, b) {
      const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    },

    // Point at fraction t along the great circle a→b. Returns [lon, lat].
    gcPoint(a, b, t) {
      const φ1 = rad(a.lat), λ1 = rad(a.lon), φ2 = rad(b.lat), λ2 = rad(b.lon);
      const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
      if (d < 1e-9) return [a.lon, a.lat];
      const A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d);
      const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
      const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
      const z = A * Math.sin(φ1) + B * Math.sin(φ2);
      return [deg(Math.atan2(y, x)), deg(Math.atan2(z, Math.sqrt(x * x + y * y)))];
    },

    // Great-circle polyline with continuous (unwrapped) longitudes.
    gcLine(a, b, n = 64) {
      const pts = [];
      let prev = null;
      for (let i = 0; i <= n; i++) {
        let [lon, lat] = U.gcPoint(a, b, i / n);
        if (prev !== null) {
          while (lon - prev > 180) lon -= 360;
          while (lon - prev < -180) lon += 360;
        }
        prev = lon;
        pts.push([lon, lat]);
      }
      return pts;
    },

    bearing(p1, p2) {
      const φ1 = rad(p1[1]), φ2 = rad(p2[1]), Δλ = rad(p2[0] - p1[0]);
      const y = Math.sin(Δλ) * Math.cos(φ2);
      const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
      return (deg(Math.atan2(y, x)) + 360) % 360;
    },

    // Sub-solar point for a UTC timestamp (ms). Returns {lat, lon}.
    subSolar(ms) {
      const d = new Date(ms);
      const start = Date.UTC(d.getUTCFullYear(), 0, 0);
      const doy = (ms - start) / 864e5;
      const decl = -23.44 * Math.cos(rad(360 / 365 * (doy + 10)));
      const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
      // Equation of time (minutes), small correction.
      const B = rad(360 / 365 * (doy - 81));
      const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
      const lon = -15 * (hours - 12 + eot / 60);
      return { lat: decl, lon: ((lon + 540) % 360) - 180 };
    },

    // Night bands as a MultiPolygon: vertical strips from the solar-elevation contour `elevDeg` to the dark pole.
    nightBands(ms, elevDeg = 0, step = 3) {
      const s = U.subSolar(ms);
      const d = rad(Math.abs(s.lat) < 0.05 ? 0.05 : s.lat);
      const sinE = Math.sin(rad(elevDeg));
      const pole = s.lat > 0 ? -85 : 85;
      const latAt = (lon) => {
        const ha = rad(lon - s.lon);
        const A = Math.sin(d), B = Math.cos(d) * Math.cos(ha);
        const Rr = Math.sqrt(A * A + B * B);
        const phi = Math.atan2(B, A);
        const x = U.clamp(sinE / Rr, -1, 1);
        const norm = (v) => Math.atan2(Math.sin(v), Math.cos(v));
        const c1 = norm(Math.asin(x) - phi), c2 = norm(Math.PI - Math.asin(x) - phi);
        const lat = Math.abs(c1) <= Math.PI / 2 ? c1 : c2;
        return U.clamp(deg(lat), -85, 85);
      };
      const polys = [];
      for (let lon = -180; lon < 180; lon += step) {
        const l2 = lon + step;
        const a = latAt(lon), b = latAt(l2);
        if ((pole < 0 && a <= -85 && b <= -85) || (pole > 0 && a >= 85 && b >= 85)) continue;
        polys.push([[[lon, a], [l2, b], [l2, pole], [lon, pole], [lon, a]]]);
      }
      return polys;
    },

    // Seeded RNG (mulberry32)
    rng(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    hash(str) {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    },
    pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; },
    uid(prefix = 'x') { return prefix + Math.random().toString(36).slice(2, 9); },

    money(v, opts = {}) {
      const neg = v < 0; const a = Math.abs(v);
      let s;
      if (a >= 1e9) s = (a / 1e9).toFixed(2) + 'B';
      else if (a >= 1e6) s = (a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2) + 'M';
      else if (a >= 1e4) s = (a / 1e3).toFixed(0) + 'k';
      else if (a >= 1e3) s = (a / 1e3).toFixed(1) + 'k';
      else s = a.toFixed(0);
      return (neg ? '−' : (opts.sign ? '+' : '')) + '$' + s;
    },
    moneyFull(v) { return (v < 0 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US'); },
    num(v) { return Math.round(v).toLocaleString('en-US'); },
    pct(v, d = 0) { return (v * 100).toFixed(d) + '%'; },
    km(v) { return Math.round(v).toLocaleString('en-US') + ' km'; },
    hrs(h) {
      const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
      return mm === 60 ? `${hh + 1}h 00m` : `${hh}h ${String(mm).padStart(2, '0')}m`;
    },
    esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },

    gameDate(hours) { return new Date(BY.CONFIG.startDate + hours * 3600e3); },
    fmtDate(hours, withTime = true) {
      const d = U.gameDate(hours);
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const base = `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      if (!withTime) return base;
      return `${base} · ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    },
    fmtDay(hours) {
      const d = U.gameDate(hours);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
    },
    gameYear(hours) { return U.gameDate(hours).getUTCFullYear() + (U.gameDate(hours).getUTCMonth() / 12); },

    stars(q) {
      // q ~ 0.5..1.6 → 0.5..5 stars, drawn as a clipped overlay so halves render cleanly.
      const v = U.clamp((q - 0.45) / 0.22 + 1, 0.5, 5);
      return `<span class="stars" title="Quality ${q.toFixed(2)} · ${v.toFixed(1)}/5"><span class="s-bg">★★★★★</span><span class="s-fg" style="width:${(v / 5) * 100}%">★★★★★</span></span>`;
    },
    starsNum(q) { return U.clamp((q - 0.45) / 0.22 + 1, 0.5, 5); },

    // Brighten dark colours so they read on satellite imagery.
    mapColor(h) {
      const [r, g, b] = U.hexToRgb(h);
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      if (lum > 0.55) return h;
      const t = U.clamp(0.62 - lum, 0.15, 0.55);
      const mix = (c) => Math.round(c + (255 - c) * t).toString(16).padStart(2, '0');
      return '#' + mix(r) + mix(g) + mix(b);
    },
    hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; },
  };

  BY.U = U;
})();
