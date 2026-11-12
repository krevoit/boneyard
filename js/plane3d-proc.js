// Real-time 3D airliners (three.js). Geometry is generated per type from real dimensions; livery is painted onto canvas textures.
(function () {
  const U = BY.U, ART = BY.ART;
  const P3 = { cache: {}, mounts: [] };
  if (!window.THREE) { BY.P3PROC = null; return; }
  const T3 = window.THREE;
  if (T3.ColorManagement) T3.ColorManagement.legacyMode = false;

  const SWEEP = { turboprop: 3, regional: 24, narrow: 25, wide: 31, jumbo: 35 };
  const SWEEP_ID = { B744: 37.5, B748: 37.5, A388: 33.5, MD11: 35, B752: 25, B763: 31.5, A359: 31.9, A35K: 31.9, BCS3: 25 };

  // ---------- Geometry functions (metres; x from nose 0 to tail L; y DOWN like art.js) ----------
  function geom(type) {
    const f = ART.family(type);
    const L = type.length, H = f.H, h = H / 2, D = f.D;
    const nose = ART.NOSE[f.nose] || ART.NOSE.boeing;
    const nl = nose.len * D, tipY = nose.tip * H;
    const tailLen = f.tailLen * D, tS = L - tailLen;
    const humpH = f.hump ? 1.9 : 0, humpEnd = f.hump ? L * f.hump : 0;
    const smooth = (t) => t * t * (3 - 2 * t);
    function topNH(x) {
      let y;
      if (x <= nl) { const t = U.clamp(x / nl, 0, 1); y = tipY - (tipY + h) * Math.pow(1 - Math.pow(1 - t, nose.p), 1 / nose.p); } else y = -h;
      if (x > tS) { const t = (x - tS) / tailLen; y = -h + 0.18 * H * Math.pow(t, 2.1); }
      return y;
    }
    function top(x) {
      let y = topNH(x);
      if (humpH) {
        const r0 = nl * 0.42, r1 = nl * 1.75;
        if (x > r0 && x < humpEnd + L * 0.09) {
          let k;
          if (x < r1) { const t = (x - r0) / (r1 - r0); k = Math.pow(1 - Math.pow(1 - t, 2.2), 1 / 2.2); } else if (x < humpEnd) k = 1; else k = 1 - smooth((x - humpEnd) / (L * 0.09));
          y = Math.min(y, -h - humpH * k);
          if (x < r1) y = Math.min(y, tipY - (tipY + h + humpH * k) * Math.pow(1 - Math.pow(1 - U.clamp(x / r1, 0, 1), 2.0), 1 / 2.0));
        }
      }
      return y;
    }
    const tailBot0 = tS - tailLen * 0.12;
    function bottom(x) {
      let y; const nb = nl * 0.85;
      if (x <= nb) { const t = U.clamp(x / nb, 0, 1); y = tipY + (h - tipY) * Math.pow(1 - Math.pow(1 - t, 2.6), 1 / 2.6); } else y = h;
      if (x > tailBot0) { const t = (x - tailBot0) / (L - tailBot0); y = h - (2 * h - 0.36 * H) * Math.pow(t, 1.35); }
      return y;
    }
    function halfW(x) { const r = U.clamp((bottom(x) - topNH(x)) / H, 0, 1); return (D / 2) * Math.pow(r, 0.8); }
    const span = type.span || L;
    const sweep = (SWEEP_ID[type.id] ?? SWEEP[type.cat]) * Math.PI / 180;
    return { f, L, H, h, D, nl, tipY, tailLen, tS, top, bottom, halfW, span, sweep, humpH };
  }

  // ---------- Livery texture ----------
  function bodyTexture(type, g, o) {
    const Wc = 4096, Hc = 1024;
    const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc;
    const ctx = cv.getContext('2d');
    const { L, H, h, nl, tS, top, bottom } = g;
    const old = !!o.old;
    const [oc1, oc2] = ART.oldColors(o.oldSeed || o.reg || 'x');
    const C1 = old ? oc1 : o.color, C2 = old ? oc2 : o.color2;
    const X = (x) => (x / L) * Wc;
    const ryAt = (x) => Math.max(0.05, (bottom(x) - top(x)) / 2);
    const cyAt = (x) => (top(x) + bottom(x)) / 2;
    // θ measured from top (0) clockwise toward +z side; canvas y = θ/2π * Hc
    const thFor = (x, yDown, side) => { const c = U.clamp((cyAt(x) - yDown) / ryAt(x), -1, 1); const th = Math.acos(c); return side > 0 ? th : 2 * Math.PI - th; };
    const Y = (th) => (th / (2 * Math.PI)) * Hc;
    // base
    ctx.fillStyle = old ? '#e2ddcf' : '#f7f8fa'; ctx.fillRect(0, 0, Wc, Hc);
    // belly band around the bottom (θ = π), widening toward the tail
    ctx.fillStyle = C1; ctx.globalAlpha = old ? 0.6 : 1;
    ctx.beginPath();
    const steps = 200, bandEdge = [];
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * L;
      const t0 = U.clamp((x - nl * 0.5) / (nl * 0.8), 0, 1);
      const sweepStart = L * 0.6;
      const t1 = U.clamp((x - sweepStart) / (L - sweepStart), 0, 1);
      let a = x < nl * 0.5 ? 0 : Math.PI * (0.43 * (t0 * t0 * (3 - 2 * t0)) + 0.57 * Math.pow(t1, 1.4));
      a = Math.min(Math.PI, a);
      bandEdge.push([X(x), a]);
    }
    bandEdge.forEach(([x, a], i) => (i ? ctx.lineTo(x, Y(Math.PI - a)) : ctx.moveTo(x, Y(Math.PI - a))));
    for (let i = bandEdge.length - 1; i >= 0; i--) ctx.lineTo(bandEdge[i][0], Y(Math.PI + bandEdge[i][1]));
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    // accent lines along both band edges
    ctx.strokeStyle = C2; ctx.lineWidth = 9; ctx.globalAlpha = old ? 0.45 : 1;
    for (const sgn of [-1, 1]) { ctx.beginPath(); bandEdge.forEach(([x, a], i) => { if (a <= 0) return; const yy = Y(Math.PI + sgn * (a + 0.05)); i && bandEdge[i - 1][1] > 0 ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // windows + doors on both sides
    const f = g.f;
    const rows = f.double ? [-0.27 * H, 0.1 * H] : [type.aisles === 2 ? -0.13 * H : -0.12 * H];
    let doors = type.aisles === 2 ? [nl + 0.5, L * 0.27, L * 0.5, tS - 1.6] : type.cat === 'turboprop' ? [nl + 0.2, tS - 1.4] : [nl + 0.4, tS - 1.3];
    if (type.cat === 'jumbo') doors = [nl + 0.5, L * 0.22, L * 0.36, L * 0.52, tS - 1.6];
    const exits = type.aisles === 1 && type.cat !== 'turboprop' ? [L * 0.43, L * 0.46] : [];
    const winCol = o.stored ? '#c7b48a' : '#1d2a3e';
    for (const side of [1, -1]) {
      for (const ry of rows) {
        for (let x = nl + 1.5; x < tS - (f.eng === 'rear' ? 2.5 : 0.2); x += 0.53) {
          if (doors.some((d) => x > d - 0.45 && x < d + 1.25)) continue;
          if (exits.some((d) => x > d - 0.2 && x < d + 0.65)) continue;
          if (top(x) > ry - 0.3) continue;
          const t0 = thFor(x, ry - 0.18, side), t1 = thFor(x, ry + 0.18, side);
          const y0 = Math.min(Y(t0), Y(t1)), hh = Math.abs(Y(t1) - Y(t0));
          ctx.fillStyle = winCol; roundRect(ctx, X(x), y0, X(0.26), hh, 5); ctx.fill();
        }
        for (const d of doors) {
          if (top(d) > ry - 0.4) continue;
          const t0 = thFor(d, ry - 0.5, side), t1 = thFor(d, ry + 1.4, side);
          ctx.strokeStyle = 'rgba(40,52,70,.45)'; ctx.lineWidth = 3; roundRect(ctx, X(d), Math.min(Y(t0), Y(t1)), X(0.95), Math.abs(Y(t1) - Y(t0)), 10); ctx.stroke();
          const w0 = thFor(d, ry - 0.3, side), w1 = thFor(d, ry, side);
          ctx.fillStyle = winCol; roundRect(ctx, X(d + 0.35), Math.min(Y(w0), Y(w1)), X(0.24), Math.abs(Y(w1) - Y(w0)), 4); ctx.fill();
        }
      }
      for (const d of exits) { const t0 = thFor(d, rows[0] - 0.42, side), t1 = thFor(d, rows[0] + 0.55, side); ctx.strokeStyle = 'rgba(40,52,70,.4)'; ctx.lineWidth = 3; roundRect(ctx, X(d), Math.min(Y(t0), Y(t1)), X(0.55), Math.abs(Y(t1) - Y(t0)), 6); ctx.stroke(); }
      // cockpit windows
      const cxa = g.humpH ? nl * 1.0 : nl * 0.5, cxb = g.humpH ? nl * 1.38 : nl * 0.84;
      ctx.fillStyle = '#121b2b'; ctx.beginPath();
      const pts = [];
      for (let i = 0; i <= 12; i++) { const x = U.lerp(cxa, cxb, i / 12); pts.push([X(x), Y(side > 0 ? 0.74 : 2 * Math.PI - 0.74)]); }
      for (let i = 12; i >= 0; i--) { const x = U.lerp(cxa, cxb, i / 12); const tt = i / 12; pts.push([X(x), Y(side > 0 ? 0.74 + 0.17 * U.clamp(tt / 0.25, 0.45, 1) : 2 * Math.PI - 0.74 - 0.17 * U.clamp(tt / 0.25, 0.45, 1))]); }
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      if (f.mask) { ctx.fillStyle = '#16191f'; ctx.fillRect(X(cxa - 0.1), Y(side > 0 ? 0.66 : 2 * Math.PI - 1.0), X(cxb - cxa + g.D * 0.18), Y(0.34)); }
    }
    // windscreen across the top front
    ctx.fillStyle = '#121b2b'; const cxa = g.humpH ? nl * 1.15 : nl * 0.64, cxb = g.humpH ? nl * 1.28 : nl * 0.72;
    ctx.fillRect(X(cxa), Y(2 * Math.PI - 0.92), X(cxb - cxa), Y(0.2)); ctx.fillRect(X(cxa), Y(0.72), X(cxb - cxa), Y(0.2));
    // titles & registration
    if (!old && o.name) {
      const ryMid = ryAt(L * 0.4);
      const pxPerM_v = Hc / (2 * Math.PI * ryMid), pxPerM_u = Wc / L;
      const fsM = Math.min(H * 0.16, 1.15);
      const font = `700 ${Math.round(fsM * pxPerM_v)}px "Space Grotesk", "Inter", sans-serif`;
      const lum = (() => { const [r, gg, b] = U.hexToRgb(C1); return (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255; })();
      ctx.fillStyle = lum > 0.75 ? C2 : C1; ctx.font = font; ctx.textBaseline = 'alphabetic';
      const tx = nl + (g.humpH ? 4.5 : 1.6);
      const yT = rows[0] - 0.5;
      const maxW = Math.min(L * 0.5, (tS - tx) * 0.75) * pxPerM_u;
      for (const side of [1, -1]) {
        const th = thFor(tx, yT, side);
        ctx.save();
        const sx = pxPerM_u / pxPerM_v;
        if (side > 0) { ctx.translate(X(tx), Y(th)); ctx.scale(sx, 1); const w = ctx.measureText(o.name).width * sx; if (w > maxW) ctx.scale(maxW / w, 1); ctx.fillText(o.name, 0, 0); }
        else { ctx.translate(X(tx), Y(th)); ctx.scale(sx, -1); const w = ctx.measureText(o.name).width * sx; if (w > maxW) ctx.scale(maxW / w, 1); ctx.fillText(o.name, 0, 0); }
        ctx.restore();
      }
    }
    if (o.reg) {
      ctx.font = `700 34px "JetBrains Mono", monospace`; ctx.fillStyle = 'rgba(255,255,255,.92)';
      const sx = (Wc / L) / (Hc / (2 * Math.PI * ryAt(tS - 1)));
      for (const side of [1, -1]) { const th = thFor(tS - 3, h * 0.42, side); ctx.save(); ctx.translate(X(tS - 3), Y(th)); ctx.scale(sx * 0.7, side > 0 ? 1 : -1); ctx.fillText(o.reg, 0, 0); ctx.restore(); }
    }
    // panel lines
    ctx.strokeStyle = 'rgba(0,0,0,.05)'; ctx.lineWidth = 2;
    for (let x = nl; x < L; x += 2.6) { ctx.beginPath(); ctx.moveTo(X(x), 0); ctx.lineTo(X(x), Hc); ctx.stroke(); }
    grime(ctx, Wc, Hc, o.cond ?? 1, o.reg || 'x');
    return cv;
  }
  function grime(ctx, w, h, cond, seed) {
    const k = U.clamp((0.95 - cond) * 1.3, 0, 0.9); if (k <= 0.02) return;
    const r = U.rng(U.hash(seed));
    for (let i = 0; i < 900 * k; i++) {
      const x = r() * w, y = r() * h, rr = 8 + r() * 60;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, rr);
      const a = 0.04 + r() * 0.12 * k;
      gr.addColorStop(0, `rgba(${90 + r() * 30},${70 + r() * 20},${45},${a})`); gr.addColorStop(1, 'rgba(80,60,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    ctx.fillStyle = `rgba(110,90,60,${0.18 * k})`; ctx.fillRect(0, h * 0.42, w, h * 0.16);
  }
  function roundRect(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function finTexture(o) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');
    const old = !!o.old; const [oc1, oc2] = ART.oldColors(o.oldSeed || o.reg || 'x');
    const C1 = old ? oc1 : o.color, C2 = old ? oc2 : o.color2;
    ctx.fillStyle = C1; ctx.fillRect(0, 0, 1024, 1024);
    ctx.fillStyle = C2; ctx.globalAlpha = old ? 0.5 : 0.95;
    ctx.beginPath(); ctx.moveTo(1024, 1024); ctx.lineTo(1024, 0); ctx.lineTo(760, 0); ctx.quadraticCurveTo(650, 520, 300, 1024); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    if (!old && o.code) {
      ctx.save(); ctx.translate(470, 470); ctx.transform(1, 0, -0.32, 1, 0, 0);
      ctx.font = '700 330px "Space Grotesk", "Inter", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(o.code.slice(0, 2), 0, 0); ctx.restore();
    }
    grime(ctx, 1024, 1024, o.cond ?? 1, (o.reg || 'x') + 'f');
    return cv;
  }

  // ---------- Mesh builders ----------
  function fuselage(g, mat) {
    const { L, nl, tS, top, bottom, halfW } = g;
    const xs = [];
    for (let k = 0; k <= 36; k++) xs.push(nl * 1.15 * (1 - Math.cos((Math.PI / 2) * (k / 36))));
    for (let x = nl * 1.15 + 0.5; x < tS - 0.5; x += 0.5) xs.push(x);
    for (let k = 0; k <= 40; k++) xs.push(tS - 0.5 + (L - tS + 0.5) * (k / 40));
    const NT = 64;
    const pos = [], uv = [], idx = [];
    xs.forEach((x, i) => {
      const t = top(x), b = bottom(x); const cy = -(t + b) / 2; const ry = Math.max(0.004, (b - t) / 2); const rz = Math.max(0.004, halfW(x));
      for (let j = 0; j <= NT; j++) {
        const th = (j / NT) * Math.PI * 2;
        pos.push(x - L / 2, cy + ry * Math.cos(th), rz * Math.sin(th));
        uv.push(x / L, 1 - j / NT);
      }
      if (i > 0) for (let j = 0; j < NT; j++) { const a = (i - 1) * (NT + 1) + j, b2 = i * (NT + 1) + j; idx.push(a, a + 1, b2, b2, a + 1, b2 + 1); }
    });
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return new T3.Mesh(geo, mat);
  }
  // Lifting surface between two sections. Points given in three.js space. thick axis: 'y' (wings) or 'z' (fins).
  function surface(rootLE, rc, rt, tipLE, tc, tt, axis, mat, uvMode) {
    const prof = [[0, 0], [0.04, 0.55], [0.15, 0.95], [0.35, 1], [0.6, 0.75], [1, 0.05], [0.6, -0.45], [0.35, -0.6], [0.15, -0.55], [0.04, -0.32]];
    const sec = (le, c, th) => prof.map(([s, k]) => { const p = [le[0] + s * c, le[1], le[2]]; if (axis === 'y') p[1] += k * th / 2; else p[2] += k * th / 2; return p; });
    const A = sec(rootLE, rc, rt), B = sec(tipLE, tc, tt);
    const pos = [], uv = [], idx = [];
    const n = prof.length;
    [A, B].forEach((S, si) => S.forEach((p, k) => { pos.push(...p); uv.push(uvMode ? 0 : prof[k][0], si); }));
    for (let k = 0; k < n; k++) { const a = k, b = (k + 1) % n; idx.push(a, b, n + a, b, n + b, n + a); }
    const cA = pos.length / 3; pos.push(...rootLE.map((v, i) => v + (i === 0 ? rc * 0.4 : 0))); uv.push(0.4, 0);
    const cB = pos.length / 3; pos.push(...tipLE.map((v, i) => v + (i === 0 ? tc * 0.4 : 0))); uv.push(0.4, 1);
    for (let k = 0; k < n; k++) { idx.push(cA, (k + 1) % n, k); idx.push(cB, n + k, n + (k + 1) % n); }
    const geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    if (uvMode === 'fin') { // planar UV over x/y extents
      geo.computeBoundingBox(); const bb = geo.boundingBox; const p = geo.attributes.position, u = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
    }
    geo.computeVertexNormals();
    return new T3.Mesh(geo, mat);
  }
  function nacelle(len, r, mats, opts = {}) {
    const grp = new T3.Group();
    const pts = [[r * 0.86, 0], [r * 0.97, len * 0.03], [r, len * 0.12], [r * 0.99, len * 0.45], [r * 0.9, len * 0.8], [r * 0.8, len]].map(([a, b]) => new T3.Vector2(a, b));
    const body = new T3.Mesh(new T3.LatheGeometry(pts, 40), mats.cowl); body.rotation.z = -Math.PI / 2; grp.add(body);
    const ring = new T3.Mesh(new T3.CylinderGeometry(r * 1.004, r * 1.004, len * 0.07, 40, 1, true), mats.stripe); ring.rotation.z = -Math.PI / 2; ring.position.x = len * 0.55; grp.add(ring);
    const lip = new T3.Mesh(new T3.TorusGeometry(r * 0.9, r * 0.06, 10, 40), mats.lip); lip.rotation.y = Math.PI / 2; grp.add(lip);
    const fan = new T3.Mesh(new T3.CircleGeometry(r * 0.86, 40), opts.covered ? mats.cover : mats.fan); fan.rotation.y = -Math.PI / 2; fan.position.x = len * 0.06; grp.add(fan);
    const spin = new T3.Mesh(new T3.ConeGeometry(r * 0.22, r * 0.5, 24), mats.metal); spin.rotation.z = Math.PI / 2; spin.position.x = len * 0.06 - r * 0.12; grp.add(spin);
    const core = new T3.Mesh(new T3.CylinderGeometry(r * 0.5, r * 0.62, len * 0.14, 32), mats.metal); core.rotation.z = -Math.PI / 2; core.position.x = len * 1.06; grp.add(core);
    const cone = new T3.Mesh(new T3.ConeGeometry(r * 0.32, len * 0.22, 24), mats.dark); cone.rotation.z = -Math.PI / 2; cone.position.x = len * 1.24; grp.add(cone);
    return grp;
  }

  // ---------- Build a full aircraft group ----------
  function build(type, o) {
    const g = geom(type); const f = g.f;
    const { L, H, h, D, span, sweep } = g;
    const grp = new T3.Group();
    const tex = new T3.CanvasTexture(bodyTexture(type, g, o)); tex.encoding = T3.sRGBEncoding; tex.anisotropy = 8;
    const finTex = new T3.CanvasTexture(finTexture(o)); finTex.encoding = T3.sRGBEncoding;
    const old = !!o.old; const [oc1, oc2] = ART.oldColors(o.oldSeed || o.reg || 'x');
    const C1 = old ? oc1 : o.color, C2 = old ? oc2 : o.color2;
    const M = {
      body: new T3.MeshStandardMaterial({ map: tex, roughness: old ? 0.75 : 0.32, metalness: 0.12 }),
      fin: new T3.MeshStandardMaterial({ map: finTex, roughness: old ? 0.75 : 0.32, metalness: 0.1, side: T3.DoubleSide }),
      wing: new T3.MeshStandardMaterial({ color: old ? 0xb8b6ae : 0xd3d8df, roughness: 0.38, metalness: 0.35, side: T3.DoubleSide }),
      belly: new T3.MeshStandardMaterial({ color: new T3.Color(C1), roughness: 0.32, metalness: 0.1 }),
      cowl: new T3.MeshStandardMaterial({ color: new T3.Color(C1), roughness: 0.3, metalness: 0.2, side: T3.DoubleSide }),
      stripe: new T3.MeshStandardMaterial({ color: new T3.Color(C2), roughness: 0.35, metalness: 0.2 }),
      lip: new T3.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.2, metalness: 0.9 }),
      fan: new T3.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.5, metalness: 0.6 }),
      cover: new T3.MeshStandardMaterial({ color: 0xc0262d, roughness: 0.7 }),
      metal: new T3.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.35, metalness: 0.85 }),
      dark: new T3.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.5 }),
      tyre: new T3.MeshStandardMaterial({ color: 0x15171b, roughness: 0.9 }),
      prop: new T3.MeshBasicMaterial({ color: 0xcfd6df, transparent: true, opacity: 0.22, side: T3.DoubleSide, depthWrite: false }),
    };
    const up = (yDown) => -yDown; // convert art y (down) to three y (up)
    const X = (x) => x - L / 2;
    grp.add(fuselage(g, M.body));

    // Wings
    const high = f.wing === 'high';
    const wx = f.wingX * L, wc = f.wingChord * L * 1.25;
    const semi = span / 2;
    const rootY = high ? up(-h + 0.15) : up(h * 0.62);
    const dihedral = high ? -0.5 : 5.5;
    const tipChord = wc * (type.cat === 'turboprop' ? 0.55 : 0.26);
    const rootZ = D * 0.42;
    const tipLEx = wx + (semi - rootZ) * Math.tan(sweep);
    const tipY = rootY + (semi - rootZ) * Math.tan(dihedral * Math.PI / 180);
    for (const s of [1, -1]) {
      const w = surface([X(wx), rootY, s * rootZ], wc, wc * 0.13, [X(tipLEx), tipY, s * semi], tipChord, tipChord * 0.1, 'y', M.wing);
      grp.add(w);
      // winglets
      const wl = f.winglet;
      const wlH = { sharklet: 2.4, curved: 2.6, blended: 2.4, split: 2.0, airbus: 2.0, md: 2.2, small: 1.2, fence: 1.2 }[wl] * (type.cat === 'jumbo' ? 1.3 : type.aisles === 2 ? 1.15 : 1);
      if (wlH) {
        const base = [X(tipLEx + tipChord * 0.05), tipY, s * semi];
        grp.add(surface(base, tipChord * 0.9, tipChord * 0.08, [X(tipLEx + tipChord * 0.05 + wlH * 0.65), tipY + wlH, s * (semi + wlH * 0.18)], tipChord * 0.35, tipChord * 0.05, 'z', wl === 'curved' || wl === 'sharklet' ? M.cowl : M.cowl));
        if (wl === 'split' || wl === 'fence' || wl === 'md') grp.add(surface(base, tipChord * 0.7, tipChord * 0.06, [X(tipLEx + tipChord * 0.3), tipY - wlH * 0.45, s * (semi + 0.2)], tipChord * 0.3, tipChord * 0.04, 'z', M.cowl));
      }
      // wing-root fairing
      if (!high) { const fair = new T3.Mesh(new T3.SphereGeometry(1, 32, 16), M.belly); fair.scale.set(wc * 0.72, H * 0.12, D * 0.46); fair.position.set(X(wx + wc * 0.45), up(h * 0.86), 0); grp.add(fair); }
    }

    // Engines
    const engD = f.engD * H;
    const wingAt = (z) => { const k = (z - rootZ) / (semi - rootZ); return { x: wx + (tipLEx - wx) * k, y: rootY + (tipY - rootY) * k, c: wc + (tipChord - wc) * k }; };
    const addWingEngine = (zFrac, scale = 1) => {
      for (const s of [1, -1]) {
        const z = rootZ + (semi - rootZ) * zFrac;
        const wa = wingAt(z); const d = engD * scale; const len = d * (f.engD > 0.62 ? 1.75 : 1.95);
        const n = nacelle(len, d / 2, M, { covered: o.stored });
        const ny = wa.y - d * 0.55 - 0.25;
        n.position.set(X(wa.x - len * 0.55), Math.max(ny, -(h + f.gear * H) + d / 2 + 0.35), s * z);
        grp.add(n);
        const py = new T3.Mesh(new T3.BoxGeometry(len * 0.55, Math.max(0.3, wa.y - n.position.y - d * 0.35), d * 0.14), M.wing);
        py.position.set(X(wa.x - len * 0.05), (wa.y + n.position.y + d * 0.42) / 2, s * z); grp.add(py);
      }
    };
    if (f.eng === 'wing2' || f.eng === 'tri') addWingEngine(type.aisles === 2 ? 0.3 : 0.28);
    if (f.eng === 'wing4') { addWingEngine(0.3); addWingEngine(0.62, 0.95); }
    if (f.eng === 'rear') {
      for (const s of [1, -1]) {
        const len = engD * 2.3; const n = nacelle(len, engD / 2, M, { covered: o.stored });
        n.position.set(X(g.tS - len * 0.2), up(-h * 0.3), s * (D / 2 + engD * 0.55)); grp.add(n);
        const py = new T3.Mesh(new T3.BoxGeometry(len * 0.5, engD * 0.25, engD * 0.7), M.wing); py.position.set(X(g.tS + len * 0.25), up(-h * 0.3), s * (D / 2 + engD * 0.1)); grp.add(py);
      }
    }
    if (f.eng === 'tri') {
      const d = engD * 0.92, len = d * 2;
      const finRootLE = L - f.finRoot * L - 0.35;
      const n = nacelle(len, d / 2, M, { covered: o.stored }); n.position.set(X(finRootLE - len * 0.05), up(g.top(finRootLE + len * 0.4) - d * 0.38), 0); grp.add(n);
    }
    if (f.eng === 'prop') {
      for (const s of [1, -1]) {
        const z = rootZ + (semi - rootZ) * 0.3; const wa = wingAt(z);
        const len = L * 0.3, r = engD / 2;
        const pts = [[r * 0.3, 0], [r * 0.85, len * 0.05], [r, len * 0.2], [r * 0.95, len * 0.6], [r * 0.4, len]].map(([a, b]) => new T3.Vector2(a, b));
        const nac = new T3.Mesh(new T3.LatheGeometry(pts, 32), M.body.clone()); nac.material.map = null; nac.material.color = new T3.Color(old ? 0xe2ddcf : 0xf3f5f8);
        nac.rotation.z = -Math.PI / 2; nac.position.set(X(wa.x - 1.6), wa.y - r * 0.6, s * z); grp.add(nac);
        const band = new T3.Mesh(new T3.CylinderGeometry(r * 1.01, r * 1.01, len * 0.12, 32, 1, true), M.cowl); band.rotation.z = -Math.PI / 2; band.position.set(X(wa.x - 1.6 + len * 0.15), wa.y - r * 0.6, s * z); grp.add(band);
        const disc = new T3.Mesh(new T3.CircleGeometry(f.propR, 48), M.prop); disc.rotation.y = Math.PI / 2; disc.position.set(X(wa.x - 1.75), wa.y - r * 0.6, s * z); grp.add(disc);
        const hub = new T3.Mesh(new T3.ConeGeometry(r * 0.35, 0.9, 24), M.stripe); hub.rotation.z = Math.PI / 2; hub.position.set(X(wa.x - 2.05), wa.y - r * 0.6, s * z); grp.add(hub);
        if (o.stored) for (let b = 0; b < 6; b++) { const bl = new T3.Mesh(new T3.BoxGeometry(0.06, f.propR, 0.22), M.dark); bl.position.set(X(wa.x - 1.78), wa.y - r * 0.6, s * z); bl.rotation.x = b * Math.PI / 3; bl.translateY(f.propR / 2); grp.add(bl); }
      }
    }

    // Tail
    const finH = f.fin * H, finRoot = f.finRoot * L * 1.05;
    const finRootLE = L - finRoot - 0.35;
    const finSweepK = type.cat === 'turboprop' ? 0.62 : 0.85;
    const finTipChord = finRoot * (f.tail === 'T' ? 0.62 : 0.36);
    const finBaseY = up(g.top(finRootLE + finRoot * 0.5)) - 0.15;
    const fin = surface([X(finRootLE), finBaseY, 0], finRoot, finRoot * 0.11, [X(finRootLE + finH * finSweepK), finBaseY + finH, 0], finTipChord, finTipChord * 0.1, 'z', M.fin, 'fin');
    grp.add(fin);
    const stabSpan = span * (type.cat === 'turboprop' ? 0.28 : 0.34) / 2;
    const stabRoot = f.tail === 'T' ? finTipChord * 1.1 : finRoot * 0.85;
    const stabX = f.tail === 'T' ? finRootLE + finH * finSweepK - 0.3 : L - finRoot * 1.08;
    const stabY = f.tail === 'T' ? finBaseY + finH - 0.15 : up((g.top(stabX) + g.bottom(stabX)) / 2) + 0.15;
    for (const s of [1, -1]) grp.add(surface([X(stabX), stabY, s * (f.tail === 'T' ? 0.1 : g.halfW(stabX + 1) * 0.7)], stabRoot, stabRoot * 0.1, [X(stabX + stabSpan * Math.tan(sweep + 0.1)), stabY + stabSpan * 0.08, s * stabSpan], stabRoot * 0.38, stabRoot * 0.04, 'y', M.wing));

    // Landing gear
    const groundY = -(h + f.gear * H);
    const wheel = (x, z, r, w) => { const m = new T3.Mesh(new T3.CylinderGeometry(r, r, w, 28), M.tyre); m.rotation.x = Math.PI / 2; m.position.set(X(x), groundY + r, z); grp.add(m); const hub = new T3.Mesh(new T3.CylinderGeometry(r * 0.5, r * 0.5, w * 1.02, 20), M.metal); hub.rotation.x = Math.PI / 2; hub.position.copy(m.position); grp.add(hub); };
    const strut = (x, z, y0, y1, r) => { const m = new T3.Mesh(new T3.CylinderGeometry(r, r, Math.abs(y0 - y1), 12), M.metal); m.position.set(X(x), (y0 + y1) / 2, z); grp.add(m); };
    const wide = type.aisles === 2 || type.cat === 'jumbo';
    const nr = wide ? 0.62 : 0.42, nx = g.humpH ? g.nl * 0.8 : g.nl * 0.9;
    strut(nx, 0, up(g.bottom(nx)), groundY + nr, 0.12); wheel(nx, 0.28, nr, 0.32); wheel(nx, -0.28, nr, 0.32);
    const mr = wide ? 0.68 : 0.58, mx = high ? L * 0.47 : wx + wc * 0.62;
    const n = f.mainWheels; const gz = high ? D * 0.45 : Math.min(semi * 0.22, D * 0.75 + 0.6);
    for (const s of [1, -1]) {
      strut(mx + (n - 1) * mr, s * gz, high ? up(h * 0.6) : rootY, groundY + mr, 0.2);
      for (let i = 0; i < n; i++) for (const dz of [-0.45, 0.45]) wheel(mx + i * mr * 2.2, s * gz + dz, mr, 0.4);
    }
    if (type.cat === 'jumbo') for (const s of [1, -1]) { strut(mx - mr * 2.2, s * D * 0.25, up(h * 0.9), groundY + mr, 0.18); for (const dz of [-0.45, 0.45]) { wheel(mx - mr * 3.4, s * D * 0.25 + dz, mr, 0.4); wheel(mx - mr * 1.2, s * D * 0.25 + dz, mr, 0.4); } }

    grp.userData = { groundY, L, H, span };
    return grp;
  }

  // ---------- Renderer & scene ----------
  let R = null;
  function renderer() {
    if (R) return R;
    const r = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 0.9;
    r.setPixelRatio(1);
    const env = envMap(r);
    R = { r, env };
    return R;
  }
  function envMap(r) {
    const pm = new T3.PMREMGenerator(r);
    const sc = new T3.Scene();
    const geo = new T3.SphereGeometry(50, 32, 16);
    const cols = []; const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 50; const c = new T3.Color();
      if (y > 0.05) c.setRGB(U.lerp(0.85, 0.42, y), U.lerp(0.9, 0.62, y), U.lerp(0.96, 0.92, y)); else c.setRGB(0.32 + y, 0.3 + y, 0.28 + y);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T3.Float32BufferAttribute(cols, 3));
    sc.add(new T3.Mesh(geo, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.BackSide })));
    const sun = new T3.Mesh(new T3.SphereGeometry(4, 16, 8), new T3.MeshBasicMaterial({ color: 0xffffff })); sun.position.set(-20, 30, 25); sc.add(sun);
    return pm.fromScene(sc, 0.03).texture;
  }
  function stage(grp, env, view) {
    const sc = new T3.Scene(); sc.environment = env;
    sc.add(new T3.HemisphereLight(0xdfe9ff, 0x3a3328, 0.4));
    const key = new T3.DirectionalLight(0xfff6e8, 1.8); key.position.set(-30, 50, 40); sc.add(key);
    const rim = new T3.DirectionalLight(0x9fc4ff, 0.6); rim.position.set(40, 10, -40); sc.add(rim);
    sc.add(grp);
    // contact shadow
    const { groundY, L, span } = grp.userData;
    const sh = document.createElement('canvas'); sh.width = sh.height = 256; const c = sh.getContext('2d');
    const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
    const plane = new T3.Mesh(new T3.PlaneGeometry(L * 1.15, span * 1.1), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(sh), transparent: true, depthWrite: false }));
    plane.rotation.x = -Math.PI / 2; plane.position.y = groundY + 0.02; sc.add(plane);
    return sc;
  }
  function camFor(grp, view, aspect) {
    const { L, H, span } = grp.userData;
    const cam = new T3.PerspectiveCamera(view === 'side' ? 12 : 26, aspect, 0.5, 2000);
    if (view === 'side') {
      const d = (L * 0.56) / Math.tan((12 * Math.PI / 180) / 2) / aspect;
      cam.position.set(0, H * 0.25, d); cam.lookAt(0, H * 0.25, 0);
    } else {
      const R = Math.max(L, span) * 1.16;
      cam.position.set(-R * 0.58, R * 0.32, R * 0.78); cam.lookAt(-L * 0.04, -H * 0.3, 0);
    }
    return cam;
  }
  function disposeGroup(grp) { grp.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }

  // Static image (data URL), cached.
  P3.image = function (type, o = {}, view = 'hero', w = 1200, h = 560) {
    const key = [type.id, o.color, o.color2, o.name, o.code, o.reg, !!o.old, Math.round((o.cond ?? 1) * 20), !!o.stored, view, w, h].join('|');
    if (P3.cache[key]) return P3.cache[key];
    try {
      const { r, env } = renderer();
      r.setSize(w, h, false); r.setClearColor(0x000000, 0);
      const grp = build(type, o);
      if (view === 'side') grp.rotation.y = 0;
      const sc = stage(grp, env, view);
      r.render(sc, camFor(grp, view, w / h));
      const url = r.domElement.toDataURL('image/png');
      disposeGroup(grp);
      P3.cache[key] = url;
      const keys = Object.keys(P3.cache); if (keys.length > 60) delete P3.cache[keys[0]];
      return url;
    } catch (e) { console.warn('3D render failed', e); return null; }
  };
  P3.forAircraft = (ac, al, extra = {}) => Object.assign({ color: al.color, color2: al.color2, name: al.name, code: al.code, reg: ac.reg, old: ac.painted === false, oldSeed: ac.msn, cond: ac.cond, stored: ac.status === 'stored' && ac.cond < 0.5 }, extra);

  // Interactive viewer: drag to rotate, slow auto-spin.
  P3.mount = function (el, type, o) {
    const w = el.clientWidth || 600, h = el.clientHeight || 300;
    const r = new T3.WebGLRenderer({ antialias: true, alpha: true });
    r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(w, h); r.setClearColor(0, 0);
    el.innerHTML = ''; el.appendChild(r.domElement);
    const env = envMap(r);
    const grp = build(type, o); const sc = stage(grp, env);
    const cam = camFor(grp, 'hero', w / h);
    let yaw = 0, pitch = 0, drag = null, last = performance.now(), idle = 0, alive = true;
    const pivot = new T3.Group(); sc.remove(grp); pivot.add(grp); sc.add(pivot);
    el.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * 0.008; pitch = U.clamp(drag[3] + (e.clientY - drag[1]) * 0.004, -0.25, 0.5); idle = 0; });
    el.addEventListener('pointerup', () => (drag = null));
    const loop = (now) => {
      if (!alive) return;
      if (!document.body.contains(el)) { dispose(); return; }
      const dt = (now - last) / 1000; last = now; idle += dt;
      if (!drag && idle > 2.5) yaw += dt * 0.18;
      pivot.rotation.y = yaw; pivot.rotation.x = pitch;
      r.render(sc, cam);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    function dispose() { alive = false; disposeGroup(grp); r.dispose(); try { r.forceContextLoss(); } catch (e) {} }
    return dispose;
  };

  BY.P3PROC = P3;
})();
