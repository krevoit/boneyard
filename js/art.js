// Aircraft side-profile renderer. Parametric per type family, drawn to scale in metres, output as SVG.
(function () {
  const U = BY.U;
  const ART = {};
  let uid = 0;

  // Per-family geometry. D: fuselage diameter (m). H: profile height (defaults to D).
  // engD: nacelle diameter as fraction of H. fin: fin height as fraction of H. finRoot: fin root chord / L.
  const CAT = {
    turboprop: { fin: 1.5, finRoot: 0.19, gear: 0.42, wingX: 0.38, wingChord: 0.11, tailLen: 3.3 },
    regional: { fin: 1.6, finRoot: 0.16, gear: 0.42, wingX: 0.38, wingChord: 0.16, tailLen: 2.9 },
    narrow: { fin: 1.55, finRoot: 0.165, gear: 0.5, wingX: 0.365, wingChord: 0.17, tailLen: 2.8 },
    wide: { fin: 1.45, finRoot: 0.15, gear: 0.48, wingX: 0.37, wingChord: 0.165, tailLen: 2.5 },
    jumbo: { fin: 1.42, finRoot: 0.15, gear: 0.45, wingX: 0.36, wingChord: 0.17, tailLen: 2.4 },
  };
  const FAM = {
    AT76: { D: 2.57, nose: 'prop', wing: 'high', eng: 'prop', engD: 0.42, tail: 'T', propR: 1.96, sponson: true },
    DH8D: { D: 2.7, nose: 'prop', wing: 'high', eng: 'prop', engD: 0.44, tail: 'T', propR: 2.05, gear: 0.8, gearInNacelle: true },
    CRJ9: { D: 2.69, nose: 'pointy', eng: 'rear', engD: 0.5, tail: 'T', winglet: 'small', wingX: 0.43, gear: 0.4 },
    E175: { D: 3.0, nose: 'emb', engD: 0.52, winglet: 'small' },
    E295: { D: 3.0, nose: 'emb', engD: 0.64, winglet: 'none', chevrons: false },
    BCS3: { D: 3.7, nose: 'a220', engD: 0.62, winglet: 'small' },
    B712: { D: 3.34, nose: 'boeing', eng: 'rear', engD: 0.48, tail: 'T', wingX: 0.4 },
    A320: { D: 3.95, nose: 'airbus', engD: 0.5, winglet: 'fence' },
    A20N: { D: 3.95, nose: 'airbus', engD: 0.6, winglet: 'sharklet' },
    A21N: { D: 3.95, nose: 'airbus', engD: 0.6, winglet: 'sharklet', wingX: 0.38 },
    A21X: { D: 3.95, nose: 'airbus', engD: 0.6, winglet: 'sharklet', wingX: 0.38 },
    B738: { D: 3.76, nose: 'boeing', engD: 0.48, winglet: 'blended', dorsal: true, flatEngine: true },
    B38M: { D: 3.76, nose: 'boeing', engD: 0.55, winglet: 'split', dorsal: true, chevrons: true },
    B752: { D: 3.76, nose: 'boeing', engD: 0.56, winglet: 'blended', gear: 0.62 },
    B763: { D: 5.03, nose: 'boeing', engD: 0.54, winglet: 'blended' },
    A333: { D: 5.64, nose: 'airbus', engD: 0.5, winglet: 'airbus', mainWheels: 2 },
    A339: { D: 5.64, nose: 'airbus', engD: 0.6, winglet: 'sharklet', mainWheels: 2 },
    A346: { D: 5.64, nose: 'airbus', eng: 'wing4', engD: 0.44, winglet: 'airbus', mainWheels: 2 },
    B789: { D: 5.77, nose: '787', engD: 0.6, winglet: 'raked', chevrons: true, mainWheels: 2 },
    B78X: { D: 5.77, nose: '787', engD: 0.6, winglet: 'raked', chevrons: true, mainWheels: 2 },
    A359: { D: 5.96, nose: 'a350', engD: 0.6, winglet: 'curved', mask: true, mainWheels: 2 },
    A35K: { D: 5.96, nose: 'a350', engD: 0.62, winglet: 'curved', mask: true, mainWheels: 3 },
    B77W: { D: 6.19, nose: 'boeing', engD: 0.68, winglet: 'raked', mainWheels: 3 },
    B779: { D: 6.19, nose: '787', engD: 0.74, winglet: 'raked', mainWheels: 3 },
    MD11: { D: 6.02, nose: 'boeing', eng: 'tri', engD: 0.46, winglet: 'md', mainWheels: 2 },
    B744: { D: 6.5, nose: 'boeing', eng: 'wing4', engD: 0.42, hump: 0.3, winglet: 'blended', mainWheels: 2 },
    B748: { D: 6.5, nose: 'boeing', eng: 'wing4', engD: 0.47, hump: 0.35, winglet: 'raked', chevrons: true, mainWheels: 2 },
    A388: { D: 7.14, H: 8.4, nose: 'airbus', eng: 'wing4', engD: 0.42, winglet: 'fence', double: true, mainWheels: 3, fin: 1.22 },
  };
  const NOSE = {
    airbus: { len: 1.32, p: 2.35, tip: 0.07 }, boeing: { len: 1.5, p: 1.95, tip: 0.1 }, '787': { len: 1.72, p: 1.6, tip: 0.15 },
    a350: { len: 1.62, p: 1.85, tip: 0.12 }, a220: { len: 1.6, p: 1.8, tip: 0.1 }, emb: { len: 1.55, p: 1.85, tip: 0.1 },
    pointy: { len: 1.95, p: 1.65, tip: 0.12 }, prop: { len: 1.4, p: 2.0, tip: 0.1 },
  };

  ART.NOSE = NOSE;
  ART.family = function (type) {
    const f = Object.assign({ eng: 'wing2', wing: 'low', tail: 'std', winglet: 'none', mainWheels: 1, engD: 0.55 }, CAT[type.cat], FAM[type.id] || { D: type.aisles === 2 ? 5.8 : 3.9, nose: 'boeing' });
    f.H = f.H || f.D;
    return f;
  };

  // Faded colours for a previous operator's livery.
  const OLD = ['#8a3b3b', '#2f4f7a', '#3d6b55', '#9a6a2c', '#5b3f78', '#2d6f80', '#7a2f52', '#4a5a2a'];
  ART.oldColors = (seed) => { const h = U.hash(String(seed)); return [OLD[h % OLD.length], OLD[(h >> 4) % OLD.length]]; };

  const smooth = (t) => t * t * (3 - 2 * t);
  const fmt = (v) => (Math.round(v * 10) / 10).toString();

  /**
   * opts: { color, color2, name, code, reg, old (bool: previous operator livery), oldSeed, cond (0..1), stored (bool),
   *         width (px hint), shadow (bool), titles (bool) }
   */
  ART.plane = function (type, o = {}) {
    const f = ART.family(type);
    const L = type.length, H = f.H, h = H / 2;
    const nose = NOSE[f.nose] || NOSE.boeing;
    const nl = nose.len * f.D, tipY = nose.tip * H;
    const tailLen = f.tailLen * f.D, tS = L - tailLen;
    const id = 'p' + (++uid);
    const old = !!o.old;
    const [oc1, oc2] = ART.oldColors(o.oldSeed || o.reg || 'x');
    const C1 = old ? oc1 : (o.color || '#1d4ed8');
    const C2 = old ? oc2 : (o.color2 || '#f5c35b');
    const bodyTop = old ? '#e9e6dc' : '#ffffff';
    const bodyMid = old ? '#d9d5c8' : '#f1f4f8';
    const bodyLow = old ? '#b9b3a3' : '#cfd6e0';

    // ---------- Fuselage outline functions (metres, y down, centreline 0) ----------
    const humpH = f.hump ? 1.9 : 0;
    const humpEnd = f.hump ? L * f.hump : 0;
    function top(x) {
      let y;
      if (x <= nl) { const t = U.clamp(x / nl, 0, 1); y = tipY - (tipY + h) * Math.pow(1 - Math.pow(1 - t, nose.p), 1 / nose.p); }
      else y = -h;
      if (x > tS) { const t = (x - tS) / tailLen; y = -h + 0.18 * H * Math.pow(t, 2.1); }
      if (humpH) {
        const r0 = nl * 0.42, r1 = nl * 1.75;
        if (x > r0 && x < humpEnd + L * 0.09) {
          let k;
          if (x < r1) { const t = (x - r0) / (r1 - r0); k = Math.pow(1 - Math.pow(1 - t, 2.2), 1 / 2.2); }
          else if (x < humpEnd) k = 1;
          else k = 1 - smooth((x - humpEnd) / (L * 0.09));
          y = Math.min(y, -h - humpH * k + (x < nl ? 0 : 0));
          if (x < r1) y = Math.min(y, tipY - (tipY + h + humpH * k) * Math.pow(1 - Math.pow(1 - U.clamp(x / r1, 0, 1), 2.0), 1 / 2.0));
        }
      }
      return y;
    }
    const tailBot0 = tS - tailLen * 0.12;
    function bottom(x) {
      let y;
      const nb = nl * 0.85;
      if (x <= nb) { const t = U.clamp(x / nb, 0, 1); y = tipY + (h - tipY) * Math.pow(1 - Math.pow(1 - t, 2.6), 1 / 2.6); }
      else y = h;
      if (x > tailBot0) { const t = (x - tailBot0) / (L - tailBot0); y = h - (2 * h - 0.36 * H) * Math.pow(t, 1.35); }
      return y;
    }

    // ---------- Layout ----------
    const finH = f.fin * H, finRoot = f.finRoot * L;
    const finRootLE = L - finRoot - 0.35;
    const finSweep = type.cat === 'turboprop' ? 0.62 : 0.85;
    const finTipLE = finRootLE + finH * finSweep, finTipChord = finRoot * (f.tail === 'T' ? 0.62 : 0.36);
    const finBaseY = (x) => top(x) + 0.05;
    const finTopY = top(finRootLE + finRoot * 0.5) - finH;
    const gearLen = f.gear * H;
    const groundY = h + gearLen;
    const minY = Math.min(finTopY - 0.6, -h - humpH - 0.5, f.eng === 'prop' ? -h - f.propR - 0.3 : 0);
    const maxY = groundY + 0.45;
    const propExtra = f.eng === 'prop' ? 0 : 0;
    const Wpx = 1000, pad = 22;
    const s = (Wpx - pad * 2) / (L + 1.2 + propExtra);
    const Hpx = (maxY - minY) * s + pad * 1.4;
    const X = (m) => fmt(pad + (m + 0.6) * s);
    const Y = (m) => fmt(pad * 0.7 + (m - minY) * s);
    const S = (m) => fmt(m * s);

    // Sampled outline
    const N = 160;
    const topPts = [], botPts = [];
    for (let i = 0; i <= N; i++) { const x = (i / N) * L; topPts.push([x, top(x)]); botPts.push([x, bottom(x)]); }
    const outline = 'M' + topPts.map(([x, y]) => `${X(x)},${Y(y)}`).join('L') + 'L' + botPts.reverse().map(([x, y]) => `${X(x)},${Y(y)}`).join('L') + 'Z';
    botPts.reverse();

    // ---------- Defs ----------
    const defs = `<defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bodyTop}"/><stop offset=".42" stop-color="${bodyMid}"/><stop offset=".82" stop-color="${bodyLow}"/><stop offset="1" stop-color="${old ? '#9c9685' : '#a9b3c1'}"/></linearGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
      <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e8ef"/><stop offset=".5" stop-color="#c3cbd6"/><stop offset="1" stop-color="#8e99a9"/></linearGradient>
      <linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c2ce"/><stop offset=".55" stop-color="#8994a4"/><stop offset="1" stop-color="#5f6a7a"/></linearGradient>
      <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b7896"/><stop offset=".45" stop-color="#1b2a40"/><stop offset="1" stop-color="#0d1522"/></linearGradient>
      <radialGradient id="${id}p" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#cfd6df" stop-opacity=".12"/><stop offset=".8" stop-color="#cfd6df" stop-opacity=".38"/><stop offset="1" stop-color="#cfd6df" stop-opacity=".08"/></radialGradient>
      <clipPath id="${id}c"><path d="${outline}"/></clipPath>
      <filter id="${id}d" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.06" numOctaves="3" seed="${U.hash(o.reg || 'x') % 97}"/><feColorMatrix values="0 0 0 0 .32  0 0 0 0 .27  0 0 0 0 .2  0 0 0 -2.2 1.25"/></filter>
      <filter id="${id}sh" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="${fmt(s * 0.35)}"/></filter>
    </defs>`;

    const out = [];
    const shapeShade = (d) => `<path d="${d}" fill="url(#${id}s)"/>`;

    // ---------- Shadow ----------
    if (o.shadow !== false) out.push(`<ellipse cx="${X(L * 0.5)}" cy="${Y(groundY + 0.1)}" rx="${S(L * 0.47)}" ry="${S(0.42)}" fill="#000" opacity=".38" filter="url(#${id}sh)"/>`);

    // ---------- Engines helpers ----------
    function nacelle(xf, cy, dia, len, opt = {}) {
      const r = dia / 2;
      const xr = xf + len;
      const shrink = opt.flat ? 0.86 : 0.8;
      const body = `M${X(xf)},${Y(cy - r)} C${X(xf + len * 0.35)},${Y(cy - r * 1.04)} ${X(xf + len * 0.7)},${Y(cy - r * 0.96)} ${X(xr)},${Y(cy - r * shrink)} L${X(xr)},${Y(cy + r * shrink)} C${X(xf + len * 0.7)},${Y(cy + r * (opt.flat ? 0.86 : 0.96))} ${X(xf + len * 0.35)},${Y(cy + r * (opt.flat ? 0.88 : 1.04))} ${X(xf)},${Y(cy + r * (opt.flat ? 0.82 : 1))} Z`;
      const cowl = opt.cowl || C1;
      let g = `<path d="${body}" fill="${cowl}"/>`;
      g += `<path d="M${X(xf + len * 0.52)},${Y(cy - r * 0.99)} L${X(xf + len * 0.6)},${Y(cy - r * 0.97)} L${X(xf + len * 0.6)},${Y(cy + r * 0.97)} L${X(xf + len * 0.52)},${Y(cy + r * 0.99)} Z" fill="${opt.stripe || C2}" opacity=".95"/>`;
      g += shapeShade(body);
      // exhaust & cone
      const cr = r * 0.48;
      g += `<path d="M${X(xr)},${Y(cy - r * shrink)} L${X(xr + len * 0.1)},${Y(cy - cr)} L${X(xr + len * 0.1)},${Y(cy + cr)} L${X(xr)},${Y(cy + r * shrink)} Z" fill="#9aa4b2"/>`;
      g += `<path d="M${X(xr + len * 0.1)},${Y(cy - cr)} Q${X(xr + len * 0.28)},${Y(cy)} ${X(xr + len * 0.1)},${Y(cy + cr)} Z" fill="#5d6675"/>`;
      if (opt.chevrons) { let z = ''; const n = 6; for (let i = 0; i < n; i++) { const y0 = cy - r * shrink + (i / n) * 2 * r * shrink, y1 = y0 + 2 * r * shrink / n; z += `L${X(xr + len * 0.045)},${Y((y0 + y1) / 2)}L${X(xr)},${Y(y1)}`; } g += `<path d="M${X(xr)},${Y(cy - r * shrink)}${z}" fill="${cowl}" stroke="rgba(0,0,0,.25)" stroke-width=".6"/>`; }
      // inlet
      g += `<ellipse cx="${X(xf + 0.02)}" cy="${Y(cy)}" rx="${S(r * 0.2)}" ry="${S(r * (opt.flat ? 0.9 : 0.98))}" fill="#d5dbe3"/>`;
      g += `<ellipse cx="${X(xf + 0.06)}" cy="${Y(cy)}" rx="${S(r * 0.14)}" ry="${S(r * 0.8)}" fill="#202a38"/>`;
      if (o.stored) g += `<ellipse cx="${X(xf + 0.02)}" cy="${Y(cy)}" rx="${S(r * 0.22)}" ry="${S(r * 0.98)}" fill="#c9302c"/><rect x="${X(xf - 0.2)}" y="${Y(cy + r * 0.2)}" width="${S(0.18)}" height="${S(r * 1.4)}" fill="#c9302c"/>`;
      return g;
    }
    function pylon(x0, y0, x1, y1, w) {
      return `<path d="M${X(x0)},${Y(y0)} L${X(x0 + w)},${Y(y0)} L${X(x1 + w * 0.6)},${Y(y1)} L${X(x1 - w * 0.2)},${Y(y1)} Z" fill="url(#${id}w)"/>`;
    }

    // ---------- Wing geometry ----------
    const wx = f.wingX * L, wc = f.wingChord * L;
    let wingSvg = '', wingletSvg = '';
    let tipLE, wTipY;
    if (f.wing === 'high') {
      tipLE = wx + wc * 0.55; wTipY = -h - 0.25 * H;
      const d = `M${X(wx - 0.3)},${Y(-h + 0.05)} L${X(tipLE)},${Y(wTipY)} L${X(tipLE + wc * 0.62)},${Y(wTipY + 0.06)} L${X(wx + wc)},${Y(-h + 0.12)} Z`;
      wingSvg = `<path d="${d}" fill="url(#${id}w)" stroke="rgba(0,0,0,.18)" stroke-width=".6"/>`;
    } else {
      const rootY = h * 0.55;
      tipLE = wx + wc * 0.78; wTipY = h * 0.36;
      const tipTE = tipLE + wc * 0.32;
      const d = `M${X(wx)},${Y(rootY)} L${X(tipLE)},${Y(wTipY)} L${X(tipTE)},${Y(wTipY + 0.05)} L${X(wx + wc)},${Y(h * 0.78)} L${X(wx + wc * 0.1)},${Y(h * 0.86)} Z`;
      wingSvg = `<path d="${d}" fill="url(#${id}k)" stroke="rgba(0,0,0,.25)" stroke-width=".6"/><path d="M${X(wx)},${Y(rootY)} L${X(tipLE)},${Y(wTipY)}" stroke="#e8edf3" stroke-width="${fmt(Math.max(1, s * 0.07))}" opacity=".85"/>`;
      // flap track fairings
      for (let i = 1; i <= 3; i++) { const t = i / 4.2; const fx = U.lerp(wx + wc * 0.85, tipTE, t), fy = U.lerp(h * 0.8, wTipY + 0.05, t); wingSvg += `<path d="M${X(fx - 0.5)},${Y(fy)} L${X(fx + 0.9)},${Y(fy + 0.05)} L${X(fx - 0.3)},${Y(fy + 0.32)} Z" fill="#aab3c0"/>`; }
      const wl = f.winglet, wt = (pts) => `<path d="${pts}" fill="${old ? oc1 : C1}" stroke="rgba(0,0,0,.2)" stroke-width=".5"/>`;
      if (wl === 'sharklet' || wl === 'curved') wingletSvg = wt(`M${X(tipLE - 0.2)},${Y(wTipY)} Q${X(tipLE + wc * 0.15)},${Y(wTipY - 0.05)} ${X(tipLE + wc * 0.32)},${Y(wTipY - (wl === 'curved' ? 0.4 : 0.36) * H)} L${X(tipLE + wc * 0.44)},${Y(wTipY - 0.36 * H)} Q${X(tipLE + wc * 0.38)},${Y(wTipY - 0.05)} ${X(tipLE + wc * 0.3)},${Y(wTipY + 0.04)} Z`);
      else if (wl === 'blended') wingletSvg = wt(`M${X(tipLE)},${Y(wTipY)} L${X(tipLE + wc * 0.22)},${Y(wTipY - 0.42 * H)} L${X(tipLE + wc * 0.36)},${Y(wTipY - 0.42 * H)} L${X(tipLE + wc * 0.3)},${Y(wTipY + 0.04)} Z`);
      else if (wl === 'split') wingletSvg = wt(`M${X(tipLE)},${Y(wTipY)} L${X(tipLE + wc * 0.24)},${Y(wTipY - 0.4 * H)} L${X(tipLE + wc * 0.36)},${Y(wTipY - 0.4 * H)} L${X(tipLE + wc * 0.3)},${Y(wTipY + 0.02)} L${X(tipLE + wc * 0.33)},${Y(wTipY + 0.28 * H)} L${X(tipLE + wc * 0.24)},${Y(wTipY + 0.28 * H)} Z`);
      else if (wl === 'airbus' || wl === 'md') wingletSvg = wt(`M${X(tipLE + wc * 0.05)},${Y(wTipY)} L${X(tipLE + wc * 0.2)},${Y(wTipY - 0.32 * H)} L${X(tipLE + wc * 0.32)},${Y(wTipY - 0.32 * H)} L${X(tipLE + wc * 0.3)},${Y(wTipY + 0.05)} Z`) + (wl === 'md' ? wt(`M${X(tipLE + wc * 0.12)},${Y(wTipY + 0.05)} L${X(tipLE + wc * 0.2)},${Y(wTipY + 0.18 * H)} L${X(tipLE + wc * 0.28)},${Y(wTipY + 0.18 * H)} L${X(tipLE + wc * 0.28)},${Y(wTipY + 0.05)} Z`) : '');
      else if (wl === 'fence') wingletSvg = wt(`M${X(tipLE + wc * 0.05)},${Y(wTipY - 0.22 * H)} L${X(tipLE + wc * 0.3)},${Y(wTipY - 0.22 * H)} L${X(tipLE + wc * 0.32)},${Y(wTipY + 0.2 * H)} L${X(tipLE + wc * 0.12)},${Y(wTipY + 0.2 * H)} Z`);
      else if (wl === 'small') wingletSvg = wt(`M${X(tipLE)},${Y(wTipY)} L${X(tipLE + wc * 0.2)},${Y(wTipY - 0.36 * H)} L${X(tipLE + wc * 0.32)},${Y(wTipY - 0.36 * H)} L${X(tipLE + wc * 0.3)},${Y(wTipY + 0.04)} Z`);
    }

    // ---------- Engines ----------
    const engD = f.engD * H;
    let engBack = '', engFront = '', engAfter = '';
    if (f.eng === 'wing2' || f.eng === 'tri' || f.eng === 'wing4') {
      const len = engD * (f.engD > 0.62 ? 1.75 : 1.95);
      let cy = h * 0.55 + engD * 0.62;
      if (cy + engD / 2 > groundY - 0.35) cy = groundY - 0.35 - engD / 2;
      const xf = wx - len * 0.5;
      engFront += pylon(xf + len * 0.35, cy - engD * 0.42, wx + wc * 0.15, h * 0.62, len * 0.45);
      engFront += nacelle(xf, cy, engD, len, { chevrons: f.chevrons, flat: f.flatEngine });
      if (f.eng === 'wing4') {
        const d2 = engD * 0.9, l2 = len * 0.92;
        const cy2 = h * 0.22 + d2 * 0.45, xf2 = wx + wc * 0.62 - l2 * 0.5;
        engBack += pylon(xf2 + l2 * 0.35, cy2 - d2 * 0.42, wx + wc * 0.85, h * 0.3, l2 * 0.4);
        engBack += nacelle(xf2, cy2, d2, l2, { chevrons: f.chevrons });
      }
    }
    if (f.eng === 'rear') {
      const len = engD * 2.3, cy = -h * 0.38, xf = tS - len * 0.15;
      engAfter += `<path d="M${X(xf + len * 0.3)},${Y(cy + engD * 0.3)} L${X(xf + len * 0.75)},${Y(cy + engD * 0.3)} L${X(xf + len * 0.7)},${Y(-h * 0.05)} L${X(xf + len * 0.35)},${Y(-h * 0.05)} Z" fill="url(#${id}w)"/>`;
      engAfter += nacelle(xf, cy, engD, len, {});
    }
    if (f.eng === 'tri') {
      const d3 = engD * 0.92, len = d3 * 2.0, xf = finRootLE - len * 0.05, cy = top(xf + len * 0.4) - d3 * 0.35;
      engAfter += nacelle(xf, cy, d3, len, { cowl: C1 });
    }
    let props = '';
    if (f.eng === 'prop') {
      const len = L * 0.32, d = engD, cy = -h + d * 0.15, xf = wx - 1.6;
      engAfter += `<path d="M${X(xf)},${Y(cy - d / 2)} C${X(xf + len * 0.3)},${Y(cy - d * 0.6)} ${X(xf + len * 0.75)},${Y(cy - d * 0.4)} ${X(xf + len)},${Y(cy - d * 0.1)} L${X(xf + len)},${Y(cy + d * 0.15)} C${X(xf + len * 0.6)},${Y(cy + d * 0.55)} ${X(xf + len * 0.2)},${Y(cy + d * 0.55)} ${X(xf)},${Y(cy + d / 2)} Z" fill="${old ? '#d9d5c8' : '#f3f5f8'}" stroke="rgba(0,0,0,.15)" stroke-width=".6"/>`;
      engAfter += `<path d="M${X(xf + len * 0.05)},${Y(cy - d * 0.52)} L${X(xf + len * 0.28)},${Y(cy - d * 0.56)} L${X(xf + len * 0.28)},${Y(cy + d * 0.52)} L${X(xf + len * 0.05)},${Y(cy + d * 0.5)} Z" fill="${C1}"/>`;
      if (f.gearInNacelle) engAfter += `<path d="M${X(xf + len * 0.6)},${Y(cy + d * 0.4)} L${X(xf + len * 0.63)},${Y(groundY - 0.5)} L${X(xf + len * 0.66)},${Y(groundY - 0.5)} L${X(xf + len * 0.66)},${Y(cy + d * 0.38)} Z" fill="#7d8796"/>`;
      // spinner + blurred propeller disc
      props += `<ellipse cx="${X(xf - 0.25)}" cy="${Y(cy)}" rx="${S(0.34)}" ry="${S(f.propR)}" fill="url(#${id}p)" stroke="rgba(220,226,234,.35)" stroke-width="1"/>`;
      for (const a of [-0.8, 0.15, 0.95]) props += `<path d="M${X(xf - 0.25)},${Y(cy)} L${X(xf - 0.12)},${Y(cy + a * f.propR)} L${X(xf - 0.38)},${Y(cy + a * f.propR)} Z" fill="#3a414c" opacity=".22"/>`;
      props += `<path d="M${X(xf)},${Y(cy - d * 0.32)} Q${X(xf - 0.9)},${Y(cy)} ${X(xf)},${Y(cy + d * 0.32)} Z" fill="${C2}"/>`;
      if (o.stored) props += `<rect x="${X(xf - 0.35)}" y="${Y(cy - f.propR * 0.9)}" width="${S(0.16)}" height="${S(f.propR * 1.8)}" fill="#4a505a"/>`;
    }

    // ---------- Livery: belly sweep ----------
    const bandTop = (x) => {
      if (x < nl * 0.55) return bottom(x);
      const t = U.clamp((x - nl * 0.55) / (tS - nl * 0.55), 0, 1);
      const yb = U.lerp(h * 0.62, -h * 0.05, Math.pow(t, 1.6));
      if (x >= tS) { const t2 = U.clamp((x - tS) / (tailLen * 0.55), 0, 1); return Math.max(top(x), U.lerp(yb, top(x), smooth(t2))); }
      return Math.max(top(x), Math.min(yb, bottom(x)));
    };
    let band = 'M';
    const bandXs = [];
    for (let i = 0; i <= N; i++) bandXs.push((i / N) * L);
    band += bandXs.map((x) => `${X(x)},${Y(bandTop(x))}`).join('L');
    band += 'L' + bandXs.slice().reverse().map((x) => `${X(x)},${Y(bottom(x) + 0.05)}`).join('L') + 'Z';
    const accent = 'M' + bandXs.filter((x) => x > nl * 0.7).map((x) => `${X(x)},${Y(bandTop(x) - 0.12)}`).join('L');

    // ---------- Windows & doors ----------
    const winY = f.double ? null : (type.aisles === 2 ? -0.13 * H : -0.12 * H);
    const rows = f.double ? [-0.27 * H, 0.1 * H] : [winY];
    const doorH = Math.min(1.95, H * 0.46), doorW = 0.95;
    let doors = type.aisles === 2
      ? [nl + 0.5, L * 0.27, L * 0.5, tS - 1.6]
      : type.cat === 'turboprop' ? [nl + 0.2, tS - 1.4] : [nl + 0.4, tS - 1.3];
    if (type.cat === 'jumbo') doors = [nl + 0.5, L * 0.22, L * 0.36, L * 0.52, tS - 1.6];
    if (type.aisles === 2 && L > 66 && type.cat !== 'jumbo') doors = [nl + 0.5, L * 0.26, L * 0.47, L * 0.62, tS - 1.6];
    const exits = type.aisles === 1 && type.cat !== 'turboprop' ? [L * 0.43, L * 0.46] : [];
    let windows = '', doorSvg = '';
    const winW = 0.26, winHgt = 0.36;
    for (const ry of rows) {
      const x0 = nl + 1.5, x1 = f.eng === 'rear' ? tS - engD * 0.5 : tS - 0.2;
      for (let x = x0; x < x1; x += 0.53) {
        if (doors.some((d) => x > d - 0.45 && x < d + doorW + 0.3)) continue;
        if (exits.some((d) => x > d - 0.2 && x < d + 0.65)) continue;
        if (top(x) > ry - 0.3) continue;
        windows += `<rect x="${X(x)}" y="${Y(ry - winHgt / 2)}" width="${S(winW)}" height="${S(winHgt)}" rx="${S(0.1)}" fill="${o.stored ? '#bfae86' : '#22324a'}"/>`;
      }
      for (const d of doors) {
        if (top(d) > ry - 0.4) continue;
        doorSvg += `<rect x="${X(d)}" y="${Y(ry - 0.5)}" width="${S(doorW)}" height="${S(doorH)}" rx="${S(0.22)}" fill="none" stroke="rgba(30,40,55,.32)" stroke-width="${fmt(Math.max(0.6, s * 0.035))}"/>`;
        windows += `<rect x="${X(d + doorW * 0.36)}" y="${Y(ry - 0.32)}" width="${S(0.24)}" height="${S(0.3)}" rx="${S(0.08)}" fill="${o.stored ? '#bfae86' : '#22324a'}"/>`;
      }
    }
    for (const d of exits) doorSvg += `<rect x="${X(d)}" y="${Y(winY - 0.42)}" width="${S(0.55)}" height="${S(0.95)}" rx="${S(0.12)}" fill="none" stroke="rgba(30,40,55,.3)" stroke-width="${fmt(Math.max(0.6, s * 0.03))}"/>`;

    // ---------- Cockpit ----------
    const cxa = humpH ? nl * 0.95 : nl * 0.42, cxb = humpH ? nl * 1.45 : nl * 0.86;
    let cockpit = '';
    if (f.mask) {
      const pts = [];
      for (let i = 0; i <= 12; i++) { const x = U.lerp(cxa - 0.15, cxb + f.D * 0.3, i / 12); pts.push([x, top(x) + 0.045 * H]); }
      const low = pts.map(([x, y]) => [x, y + 0.24 * H]).reverse();
      cockpit += `<path d="M${pts.map(([x, y]) => `${X(x)},${Y(y)}`).join('L')}L${low.map(([x, y]) => `${X(x)},${Y(y)}`).join('L')}Z" fill="#14171c"/>`;
    }
    {
      const pts = [], low = [];
      for (let i = 0; i <= 14; i++) {
        const x = U.lerp(cxa, cxb, i / 14), t = i / 14;
        const yt = top(x) + 0.075 * H;
        pts.push([x, yt]); low.push([x, yt + 0.12 * H * U.clamp(t / 0.22, 0.35, 1)]);
      }
      const d = `M${pts.map(([x, y]) => `${X(x)},${Y(y)}`).join('L')}L${low.reverse().map(([x, y]) => `${X(x)},${Y(y)}`).join('L')}Z`;
      cockpit += `<path d="${d}" fill="url(#${id}g)"/>`;
      for (const t of [0.36, 0.68]) { const x = U.lerp(cxa, cxb, t); cockpit += `<line x1="${X(x)}" y1="${Y(top(x) + 0.06 * H)}" x2="${X(x)}" y2="${Y(top(x) + 0.21 * H)}" stroke="${old ? '#d9d5c8' : '#f4f6f9'}" stroke-width="${fmt(Math.max(0.8, s * 0.05))}"/>`; }
    }

    // ---------- Fin & stabilisers ----------
    const finRootTE = L - 0.35;
    const dorsalX = finRootLE - (f.dorsal ? L * 0.06 : L * 0.02);
    const finPath = `M${X(dorsalX)},${Y(finBaseY(dorsalX))} Q${X(finRootLE)},${Y(finBaseY(finRootLE) - 0.25)} ${X(finRootLE + 0.6)},${Y(finBaseY(finRootLE + 0.6) - 0.9)} L${X(finTipLE)},${Y(finTopY)} L${X(finTipLE + finTipChord)},${Y(finTopY)} L${X(finRootTE)},${Y(finBaseY(finRootTE))} Z`;
    const finFill = C1;
    const finCx = (finRootLE * 0.9 + finTipLE * 1.1 + (finTipLE + finTipChord) * 0.8 + finRootTE * 1.2) / 4 - finRoot * 0.12, finCy = (finTopY + finBaseY(finRootLE + finRoot * 0.5)) / 2 + finH * 0.04;
    const logoSize = finH * 0.36;
    const finSkew = -Math.atan(finSweep * 0.7) * 180 / Math.PI * 0.6;
    const code = (o.code || '').slice(0, 2);
    let finSvg = `<path d="${finPath}" fill="${finFill}"/>`;
    finSvg += `<path d="M${X(finRootLE + finRoot * 0.12 + finH * finSweep * 0.55)},${Y(finTopY + finH * 0.45)} L${X(finTipLE + finTipChord * 0.15)},${Y(finTopY + 0.15)} L${X(finTipLE + finTipChord)},${Y(finTopY)} L${X(finRootTE)},${Y(finBaseY(finRootTE))} L${X(finRootTE - finRoot * 0.3)},${Y(finBaseY(finRootTE - finRoot * 0.3))} Z" fill="${C2}" opacity="${old ? 0.5 : 0.92}"/>`;
    if (!old && code) finSvg += `<g transform="translate(${X(finCx)},${Y(finCy)}) skewX(${fmt(finSkew)})"><text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="'Space Grotesk','Inter',sans-serif" font-weight="700" font-size="${S(logoSize)}" fill="#fff" letter-spacing="${S(-logoSize * 0.04)}">${U.esc(code)}</text></g>`;
    if (old) finSvg += `<path d="${finPath}" fill="#e8e3d4" opacity=".28"/>`;
    finSvg += shapeShade(finPath);
    finSvg += `<path d="M${X(finTipLE + finTipChord * 0.62)},${Y(finTopY + 0.1)} L${X(finRootTE - finRoot * 0.3)},${Y(finBaseY(finRootTE - finRoot * 0.3) - 0.1)}" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>`;
    let stab = '';
    if (f.tail === 'T') {
      const sy = finTopY + 0.08, sx = finTipLE - 0.6, ch = finTipChord * 1.15;
      stab = `<path d="M${X(sx)},${Y(sy)} L${X(sx + ch * 0.9)},${Y(sy - 0.35)} L${X(sx + ch * 1.35)},${Y(sy - 0.32)} L${X(sx + ch * 1.25)},${Y(sy + 0.32)} L${X(sx + ch * 0.2)},${Y(sy + 0.35)} Z" fill="url(#${id}w)" stroke="rgba(0,0,0,.2)" stroke-width=".5"/>`;
    } else {
      const sx = L - finRoot * 1.05, sy = (top(sx) + bottom(sx)) / 2 - 0.1 * H, ch = finRoot * 0.85;
      stab = `<path d="M${X(sx)},${Y(sy)} L${X(sx + ch * 1.05)},${Y(sy - 0.32 * H)} L${X(sx + ch * 1.4)},${Y(sy - 0.3 * H)} L${X(sx + ch * 1.1)},${Y(sy + 0.1 * H)} L${X(sx + ch * 0.15)},${Y(sy + 0.16 * H)} Z" fill="url(#${id}w)" stroke="rgba(0,0,0,.2)" stroke-width=".5"/>`;
    }

    // ---------- Gear ----------
    let gear = '';
    const wheel = (x, r) => `<circle cx="${X(x)}" cy="${Y(groundY - r)}" r="${S(r)}" fill="#1a1f28"/><circle cx="${X(x)}" cy="${Y(groundY - r)}" r="${S(r * 0.45)}" fill="#6b7482"/>`;
    const strut = (x, y0, y1, w) => `<rect x="${X(x - w / 2)}" y="${Y(y0)}" width="${S(w)}" height="${S(y1 - y0)}" fill="#8b95a4"/>`;
    const nr = type.cat === 'jumbo' || type.aisles === 2 ? 0.62 : 0.44;
    const nx = humpH ? nl * 0.8 : nl * 0.9;
    gear += strut(nx, bottom(nx) - 0.1, groundY - nr, 0.26) + wheel(nx, nr);
    if (!f.gearInNacelle) {
      const mr = type.aisles === 2 || type.cat === 'jumbo' ? 0.72 : 0.6;
      const mx = f.wing === 'high' ? L * 0.47 : wx + wc * 0.62;
      const n = f.mainWheels;
      const span = (n - 1) * mr * 2.25;
      gear += strut(mx + span / 2, f.wing === 'high' ? h * 0.7 : h * 0.72, groundY - mr, 0.42);
      if (n > 1) gear += `<rect x="${X(mx - 0.1)}" y="${Y(groundY - mr - 0.15)}" width="${S(span + 0.2)}" height="${S(0.3)}" rx="${S(0.1)}" fill="#6f7987"/>`;
      for (let i = 0; i < n; i++) gear += wheel(mx + i * mr * 2.25, mr);
      if (type.cat === 'jumbo' && type.id !== 'A388') gear += strut(mx - mr * 3.4, h * 0.85, groundY - mr, 0.26) + wheel(mx - mr * 3.4, mr) + wheel(mx - mr * 1.15, mr);
      if (type.id === 'A388') gear += strut(mx - mr * 3, h * 0.85, groundY - mr, 0.26) + wheel(mx - mr * 4.1, mr) + wheel(mx - mr * 1.85, mr);
      if (f.sponson) gear = gear + `<path d="M${X(mx - L * 0.07)},${Y(h * 0.85)} Q${X(mx)},${Y(h + 0.5)} ${X(mx + L * 0.07)},${Y(h * 0.85)} Z" fill="url(#${id}b)"/>`;
    } else {
      const mr = 0.5, mx = wx - 1.6 + L * 0.32 * 0.645;
      gear += wheel(mx, mr);
    }

    // ---------- Belly fairing ----------
    const fairing = f.wing === 'high' ? '' : `<path d="M${X(wx - wc * 0.35)},${Y(h * 0.96)} Q${X(wx + wc * 0.45)},${Y(h + 0.13 * H)} ${X(wx + wc * 1.3)},${Y(h * 0.96)} Z" fill="${old ? '#b9b3a3' : '#c9d0da'}"/>`;

    // ---------- Titles & registration ----------
    let titles = '';
    if (!old && o.titles !== false && o.name) {
      const fs = Math.min(H * 0.17, 1.15);
      const ty = (rows[0]) - 0.42 - (f.double ? 0 : 0.05);
      const tx = nl + (humpH ? 4.5 : 1.6);
      const maxLen = Math.min(L * 0.5, (tS - tx) * 0.75);
      const estLen = o.name.length * fs * 0.62;
      const tl = estLen > maxLen ? ` textLength="${S(maxLen)}" lengthAdjust="spacingAndGlyphs"` : '';
      const lum = (() => { const [r, g, b] = U.hexToRgb(C1); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; })();
      titles = `<text x="${X(tx)}" y="${Y(ty)}" font-family="'Space Grotesk','Inter',sans-serif" font-weight="700" font-size="${S(fs)}" fill="${lum > 0.75 ? C2 : C1}" letter-spacing="${S(fs * 0.02)}"${tl}>${U.esc(o.name)}</text>`;
    }
    const regTxt = o.reg ? `<text x="${X(tS - 0.6)}" y="${Y(h * 0.42)}" text-anchor="end" font-family="'JetBrains Mono',monospace" font-weight="700" font-size="${S(Math.min(0.42, H * 0.08))}" fill="rgba(255,255,255,.9)">${U.esc(o.reg)}</text>` : '';

    // ---------- Grime ----------
    const cond = o.cond ?? 1;
    const grime = cond < 0.95 ? `<g clip-path="url(#${id}c)"><rect x="0" y="0" width="${Wpx}" height="${fmt(Hpx)}" filter="url(#${id}d)" opacity="${fmt(U.clamp((0.95 - cond) * 1.4, 0, 0.95))}"/></g>` : '';

    // ---------- Assemble ----------
    out.push(engBack);
    if (f.wing !== 'high') out.push(stab.replace('fill="url', 'opacity=".6" fill="url'));
    out.push(`<path d="${outline}" fill="url(#${id}b)"/>`);
    out.push(`<g clip-path="url(#${id}c)"><path d="${band}" fill="${C1}" opacity="${old ? 0.55 : 1}"/><path d="${accent}" fill="none" stroke="${C2}" stroke-width="${S(0.14)}" opacity="${old ? 0.5 : 1}"/></g>`);
    out.push(fairing);
    out.push(shapeShade(outline));
    out.push(`<path d="M${topPts.filter(([x]) => x > nl * 0.9 && x < tS + tailLen * 0.4).map(([x, y]) => `${X(x)},${Y(y + 0.14 * H)}`).join('L')}" stroke="#fff" stroke-opacity="${old ? 0.25 : 0.65}" stroke-width="${S(0.08)}" fill="none"/>`);
    out.push(windows, doorSvg, cockpit, titles, regTxt);
    out.push(grime);
    out.push(`<path d="${outline}" fill="none" stroke="rgba(20,30,45,.35)" stroke-width="${fmt(Math.max(0.7, s * 0.03))}"/>`);
    out.push(finSvg);
    if (f.wing === 'high' || f.tail === 'T') out.push(stab);
    out.push(engAfter);
    out.push(gear);
    out.push(wingSvg, wingletSvg);
    out.push(engFront);
    out.push(props);

    const size = o.px ? `width="${o.px}" height="${fmt(o.px * Hpx / Wpx)}"` : 'width="100%"';
    return `<svg xmlns="http://www.w3.org/2000/svg" class="plane-art" viewBox="0 0 ${Wpx} ${fmt(Hpx)}" ${size} preserveAspectRatio="xMidYMid meet" role="img" aria-label="${U.esc(type.name)}">${defs}${out.join('')}</svg>`;
  };

  // Convenience: render an owned aircraft in its current state.
  ART.forAircraft = function (ac, airline, extra = {}) {
    const type = BY.M.type(ac);
    return ART.plane(type, Object.assign({
      color: airline.color, color2: airline.color2, name: airline.name, code: airline.code, reg: ac.reg,
      old: ac.painted === false, oldSeed: ac.msn, cond: ac.cond, stored: ac.status === 'stored' && ac.cond < 0.5,
    }, extra));
  };

  BY.ART = ART;
})();
