// Terminal view: an animated cutaway of an airport you serve — check-in, security, lounge, gates, parked aircraft, departures board.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI;
  const W = 1200, Hc = 560;
  let T = null; // { iata, agents, raf, last, imgs }

  // ---------- Flights at an airport ----------
  function flightNo(st, route, fromIata) {
    const i = st.routes.indexOf(route);
    return `${st.airline.code} ${100 + i * 2 + (fromIata === route.a ? 1 : 2)}`;
  }
  UI.flightNo = flightNo;
  function departures(st, iata) {
    const out = [];
    for (const ac of st.fleet) {
      if (!ac.routeId) continue;
      const r = st.routes.find((x) => x.id === ac.routeId); if (!r) continue;
      if (r.a !== iata && r.b !== iata) continue;
      const to = r.a === iata ? r.b : r.a;
      const ty = M.type(ac);
      if ((ac.status === 'flying') && ac.flight.from === iata && st.time - ac.flight.dep < 0.75) out.push({ ac, r, to, dep: ac.flight.dep, status: 'Departed', cls: 'dep' });
      else if (ac.status === 'idle' && ac.loc === iata) {
        const dep = Math.max(st.time, ac.nextDep || st.time);
        const left = dep - st.time;
        out.push({ ac, r, to, dep, status: left < 0.12 ? 'Final call' : left < 0.6 ? 'Boarding' : 'On time', cls: left < 0.12 ? 'final' : left < 0.6 ? 'board' : 'ok', atGate: true });
      } else if (ac.status === 'flying' && ac.flight.to === iata) {
        const dep = ac.flight.arr + M.turnTime(ty);
        out.push({ ac, r, to, dep, status: `Inbound · lands ${hm(ac.flight.arr, M.airports[iata])}`, cls: 'in' });
      }
    }
    return out.sort((a, b) => a.dep - b.dep);
  }
  const tzOff = (ap) => Math.round(ap.lon / 15);
  function hm(t, ap) { const d = U.gameDate(t + (ap ? tzOff(ap) : 0)); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; }
  function sunElev(st, ap) {
    const ms = C.startDate + st.time * 3600e3; const s = U.subSolar(ms);
    const φ = U.rad(ap.lat), δ = U.rad(s.lat), ha = U.rad(ap.lon - s.lon);
    return U.deg(Math.asin(Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(ha)));
  }

  // ---------- Open / close ----------
  UI.openTerminal = function (iata) {
    const st = S.state;
    T && stop();
    T = { iata: iata || st.airline.hub, agents: [], last: performance.now(), imgs: {}, spawnT: 0, gateOf: {} };
    const served = [...new Set([st.airline.hub, ...st.routes.flatMap((r) => [r.a, r.b])])];
    const ap = M.airports[T.iata];
    UI.modalOpen(`
      <div class="modal-head"><div class="grow"><h2>${ap.iata} · ${U.esc(ap.name)}</h2><div class="sub" id="tm-sub"></div></div>
        <select class="input sm" style="width:auto" data-ch="tmAirport">${served.map((x) => `<option value="${x}" ${x === T.iata ? 'selected' : ''}>${x} · ${U.esc(M.airports[x].city)}</option>`).join('')}</select>
        <button class="icon-btn" data-act="modalClose">${UI.icon.close}</button></div>
      <div class="term-stage"><canvas id="tm-cv" width="${W}" height="${Hc}"></canvas><div class="term-tip" id="tm-tip"></div></div>
      <div class="term-bottom">
        <div class="board"><div class="board-h"><span>DEPARTURES</span><span id="tm-clock"></span></div><div id="tm-board"></div></div>
        <div class="term-side" id="tm-side"></div>
      </div>`, 'terminal');
    const cv = document.getElementById('tm-cv');
    cv.addEventListener('mousemove', (e) => hover(e, cv));
    cv.addEventListener('mouseleave', () => { const t = document.getElementById('tm-tip'); if (t) t.classList.remove('on'); });
    cv.addEventListener('click', (e) => clickScene(e, cv));
    T.raf = requestAnimationFrame(frame);
    side(); board();
  };
  function stop() { if (T && T.raf) cancelAnimationFrame(T.raf); T = null; }
  const origClose = UI.modalClose;
  UI.modalClose = function () { stop(); origClose(); };
  UI.inputs.tmAirport = (v) => UI.openTerminal(v);
  UI.actions.tmLounge = () => { const r = S.buildLounge(T.iata); if (UI.result(r)) side(); };

  // ---------- Layout ----------
  const Z = {
    entrance: [20, 100], checkin: [120, 310], security: [340, 480], shops: [500, 650], lounge: [670, 860], gates: [880, 1190],
  };
  const FLOOR = 522, CEIL = 262, GLASS_TOP = 18, APRON = 206;
  const gateXs = [905, 1150];

  function side() {
    const el = document.getElementById('tm-side'); if (!el || !T) return;
    const st = S.state; const ap = M.airports[T.iata];
    const lounge = st.lounges[T.iata];
    const deps = departures(st, T.iata);
    const pax = deps.filter((d) => d.atGate).reduce((s, d) => s + M.totalSeats(d.ac.cabin), 0);
    el.innerHTML = `
      <div class="kpis two">${UI.kpi('Local time', hm(st.time, ap), `${sunElev(st, ap) > 0 ? 'Daylight' : sunElev(st, ap) > -8 ? 'Dusk' : 'Night'}`)}${UI.kpi('At the gates', `${deps.filter((d) => d.atGate).length}`, `${U.num(pax)} seats boarding soon`)}</div>
      <div class="box" style="margin-top:8px">
        <div class="row between"><b>${lounge ? `${U.esc(st.airline.name)} Lounge` : 'Premium lounge'}</b>${lounge ? UI.chip('Open', 'good') : UI.chip('Not built', 'muted')}</div>
        <div class="small muted" style="margin:4px 0 8px">${lounge ? 'Business and first class passengers relax here before boarding. It lifts premium quality on every route touching this airport.' : 'Give premium passengers somewhere to wait. It lifts business and first class quality on routes touching this airport.'}</div>
        ${lounge ? `<div class="tiny muted">Upkeep ${U.money(C.loungeWeekly)}/week</div>` : `<button class="btn sm primary" data-act="tmLounge" ${st.cash < C.loungeCost ? 'disabled' : ''}>Build lounge · ${U.money(C.loungeCost)}</button>`}
      </div>
      <div class="tiny muted" style="margin-top:8px">Click a parked aircraft to open it. Passengers flow from check-in through security to the gates, and board when their flight is called.</div>`;
  }
  function board() {
    const el = document.getElementById('tm-board'); if (!el || !T) return;
    const st = S.state; const ap = M.airports[T.iata];
    const deps = departures(st, T.iata).slice(0, 8);
    document.getElementById('tm-clock').textContent = `LOCAL ${hm(st.time, ap)}`;
    document.getElementById('tm-sub').textContent = `${ap.city}, ${ap.country} · ${st.lounges[T.iata] ? 'lounge open · ' : ''}${deps.length} ${st.airline.name} flight${deps.length === 1 ? '' : 's'} on the board`;
    T.gateOf = {};
    let gi = 0;
    for (const d of deps) if (d.atGate && gi < gateXs.length) T.gateOf[d.ac.id] = gi++;
    el.innerHTML = deps.length ? deps.map((d) => {
      const g = T.gateOf[d.ac.id];
      return `<div class="brow ${d.cls}"><span>${hm(d.dep, ap)}</span><span>${flightNo(st, d.r, T.iata)}</span><span class="dest">${U.esc(M.airports[d.to].city)}</span><span>${g !== undefined ? `G${g + 1}` : '—'}</span><span class="st">${d.status}</span></div>`;
    }).join('') : `<div class="brow"><span></span><span></span><span class="dest">No ${U.esc(st.airline.name)} departures</span><span></span><span></span></div>`;
  }

  // ---------- Agents ----------
  const SHIRTS = ['#e76f51', '#2a9d8f', '#e9c46a', '#f4a261', '#8ab17d', '#6d597a', '#b56576', '#4d908e', '#577590', '#f28482', '#84a59d', '#d4a373', '#a3b18a', '#cdb4db'];
  function spawn(st, deps) {
    const boarding = deps.filter((d) => d.atGate);
    if (!boarding.length && T.agents.length > 10) return;
    const d = boarding.length ? boarding[Math.floor(Math.random() * boarding.length)] : null;
    const prem = d ? Math.random() < 0.14 : Math.random() < 0.08;
    T.agents.push({
      x: Z.entrance[0] + Math.random() * 30, y: FLOOR - 6 - Math.random() * 34, stage: 'walk', next: 'checkin', tx: Z.checkin[0] + 20 + Math.random() * 160,
      wait: 0, speed: 46 + Math.random() * 26, color: SHIRTS[Math.floor(Math.random() * SHIRTS.length)], skin: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'][Math.floor(Math.random() * 5)],
      bag: Math.random() < 0.6, prem, acId: d ? d.ac.id : null, phase: Math.random() * 6,
    });
  }
  function updateAgents(dt, st, deps) {
    const lounge = !!st.lounges[T.iata];
    const status = {}; for (const d of deps) status[d.ac.id] = d;
    for (const a of T.agents) {
      const fl = a.acId && status[a.acId];
      const gate = a.acId !== null && T.gateOf[a.acId] !== undefined ? gateXs[T.gateOf[a.acId]] : null;
      if (a.acId && (!fl || fl.status === 'Departed' || !fl.atGate) && a.stage !== 'board') { a.stage = 'leave'; }
      if (a.stage === 'walk') {
        const dx = a.tx - a.x;
        if (Math.abs(dx) < 2) { a.stage = 'wait'; a.wait = a.next === 'checkin' ? 1.2 + Math.random() * 2.2 : a.next === 'security' ? 1 + Math.random() * 1.8 : a.next === 'shops' ? 2 + Math.random() * 4 : 999; }
        else { a.x += Math.sign(dx) * Math.min(Math.abs(dx), a.speed * dt); a.phase += dt * 9; }
      } else if (a.stage === 'wait') {
        a.wait -= dt;
        if (fl && (fl.status === 'Boarding' || fl.status === 'Final call') && ['gate', 'lounge', 'shops'].includes(a.next) && gate !== null) { a.stage = 'walk'; a.next = 'board'; a.tx = gate - 4 + Math.random() * 8; continue; }
        if (a.next === 'board' && Math.abs(a.x - a.tx) < 3) { a.stage = 'board'; continue; }
        if (a.wait <= 0) {
          if (a.next === 'checkin') { a.next = 'security'; a.tx = Z.security[0] + 30 + Math.random() * 80; a.stage = 'walk'; }
          else if (a.next === 'security') {
            if (a.prem && lounge) { a.next = 'lounge'; a.tx = Z.lounge[0] + 26 + Math.random() * 140; a.y = FLOOR - 30 - Math.random() * 14; }
            else if (Math.random() < 0.45) { a.next = 'shops'; a.tx = Z.shops[0] + 10 + Math.random() * 130; }
            else { a.next = 'gate'; a.tx = (gate || gateXs[0]) - 70 + Math.random() * 120; }
            a.stage = 'walk';
          } else if (a.next === 'shops') { a.next = 'gate'; a.tx = (gate || gateXs[0]) - 70 + Math.random() * 120; a.stage = 'walk'; }
          else if (!a.acId) { a.stage = 'leave'; }
        }
      } else if (a.stage === 'board') {
        a.y -= dt * 40; a.x += dt * 4;
        if (a.y < CEIL - 10) a.gone = true;
      } else if (a.stage === 'leave') {
        a.x += a.speed * 1.2 * dt; a.phase += dt * 9;
        if (a.x > W + 10) a.gone = true;
      }
    }
    T.agents = T.agents.filter((a) => !a.gone);
  }

  // ---------- Drawing ----------
  function skyColors(el) {
    if (el > 12) return ['#3f86d6', '#8cc1ee', '#d6ecf9'];
    if (el > 2) return ['#4a7fc1', '#e7a86b', '#f7d9a6'];
    if (el > -6) return ['#2a3f6e', '#b5617b', '#f0956a'];
    if (el > -12) return ['#141f3d', '#2d3a66', '#4a4f7a'];
    return ['#060b19', '#0b1530', '#14213f'];
  }
  function planeImg(st, ac) {
    const key = ac.id + (ac.painted === false ? 'o' : 'n');
    if (T.imgs[key]) return T.imgs[key];
    const im = new Image();
    const url = BY.P3 && BY.P3.image(M.type(ac), BY.P3.forAircraft(ac, st.airline, { stored: false }), 'side', 720, 260);
    im.src = url || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BY.ART.forAircraft(ac, st.airline, { px: 360, shadow: false, stored: false }));
    T.imgs[key] = im;
    return im;
  }
  function person(ctx, a, t) {
    const x = a.x, y = a.y, sc = 0.8 + (a.y - (FLOOR - 40)) / 160;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    const step = Math.sin(a.phase) * (a.stage === 'walk' || a.stage === 'leave' ? 3 : 0);
    ctx.strokeStyle = '#2a2f3a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1.5, -9); ctx.lineTo(-1.5 + step, 0); ctx.moveTo(1.5, -9); ctx.lineTo(1.5 - step, 0); ctx.stroke();
    ctx.fillStyle = a.prem ? '#1c2230' : a.color; roundRect(ctx, -4.5, -21, 9, 13, 3); ctx.fill();
    if (a.prem) { ctx.fillStyle = '#f5c35b'; ctx.fillRect(-1, -20, 2, 6); }
    ctx.fillStyle = a.skin; ctx.beginPath(); ctx.arc(0, -25, 4, 0, Math.PI * 2); ctx.fill();
    if (a.bag && a.stage !== 'board') { ctx.fillStyle = '#39404f'; roundRect(ctx, 6, -10, 7, 10, 2); ctx.fill(); ctx.strokeStyle = '#596377'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(9.5, -10); ctx.lineTo(9.5, -15); ctx.stroke(); }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function sign(ctx, x, y, text, bg = '#0f1522', fg = '#f5c35b', w) {
    ctx.font = '700 11px "JetBrains Mono", monospace';
    const tw = w || ctx.measureText(text).width + 16;
    ctx.fillStyle = bg; roundRect(ctx, x - tw / 2, y - 9, tw, 18, 4); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5);
  }

  function draw(ctx, st, deps, now) {
    const ap = M.airports[T.iata]; const al = st.airline;
    const el = sunElev(st, ap); const [s0, s1, s2] = skyColors(el); const night = el < -6;
    // Sky
    let g = ctx.createLinearGradient(0, GLASS_TOP, 0, APRON); g.addColorStop(0, s0); g.addColorStop(0.6, s1); g.addColorStop(1, s2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, CEIL);
    if (night) { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 60; i++) { const sx = (i * 197) % W, sy = GLASS_TOP + ((i * 89) % 150); ctx.fillRect(sx, sy, 1.2, 1.2); } }
    // distant skyline & runway lights
    ctx.fillStyle = night ? '#0b1222' : 'rgba(60,72,92,.45)';
    for (let i = 0; i < 26; i++) { const bx = i * 47 + ((i * 13) % 20), bh = 10 + ((i * 37) % 30); ctx.fillRect(bx, APRON - 18 - bh, 30, bh + 18); }
    // apron
    g = ctx.createLinearGradient(0, APRON - 18, 0, CEIL); g.addColorStop(0, night ? '#1c2230' : '#7b8494'); g.addColorStop(1, night ? '#11151e' : '#4d5563');
    ctx.fillStyle = g; ctx.fillRect(0, APRON - 18, W, CEIL - APRON + 18);
    ctx.strokeStyle = '#e8c547'; ctx.lineWidth = 2; ctx.setLineDash([18, 14]); ctx.beginPath(); ctx.moveTo(0, APRON + 22); ctx.lineTo(W, APRON + 22); ctx.stroke(); ctx.setLineDash([]);
    if (night) for (let i = 0; i < 30; i++) { ctx.fillStyle = i % 2 ? '#4ade80' : '#7fb2ff'; ctx.fillRect(i * 41 + 5, APRON - 6, 2, 2); }
    // parked aircraft at gates (nose toward the terminal, facing right)
    for (const d of deps) {
      const gi = T.gateOf[d.ac.id]; if (gi === undefined) continue;
      const im = planeImg(st, d.ac); if (!im.complete || !im.naturalWidth) continue;
      const pw = 270, ph = pw * im.naturalHeight / im.naturalWidth;
      const nose = gateXs[gi] + 18, px = nose - pw, py = APRON + 40 - ph;
      ctx.save(); ctx.translate(nose, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, py, pw, ph); ctx.restore();
      T.hit.push({ x: px, y: py, w: pw, h: ph, acId: d.ac.id, label: `${d.ac.reg} · ${M.type(d.ac).name} · ${flightNo(st, d.r, T.iata)} to ${d.to}` });
      // jet bridge from the terminal down to the forward door
      const doorX = nose - pw * 0.13, by = APRON + 40 - ph * 0.62;
      ctx.fillStyle = '#c9ced8'; ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gateXs[gi] - 8, CEIL); ctx.lineTo(gateXs[gi] + 8, CEIL); ctx.lineTo(doorX + 7, by + 6); ctx.lineTo(doorX - 5, by - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#596377'; ctx.fillRect(doorX - 6, by - 8, 12, 16);
    }
    // glass facade
    ctx.fillStyle = night ? 'rgba(120,160,220,.06)' : 'rgba(255,255,255,.06)'; ctx.fillRect(0, GLASS_TOP, W, CEIL - GLASS_TOP);
    ctx.strokeStyle = 'rgba(20,28,42,.85)'; ctx.lineWidth = 5;
    for (let x = 0; x <= W; x += 100) { ctx.beginPath(); ctx.moveTo(x, GLASS_TOP); ctx.lineTo(x, CEIL); ctx.stroke(); }
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 120); ctx.lineTo(W, 120); ctx.stroke();
    ctx.fillStyle = '#121826'; ctx.fillRect(0, 0, W, GLASS_TOP);
    // interior
    g = ctx.createLinearGradient(0, CEIL, 0, Hc); g.addColorStop(0, '#2b3446'); g.addColorStop(0.55, '#222a39'); g.addColorStop(1, '#1a202c');
    ctx.fillStyle = g; ctx.fillRect(0, CEIL, W, Hc - CEIL);
    ctx.fillStyle = '#151b27'; ctx.fillRect(0, CEIL, W, 22);
    // ceiling lights
    for (let x = 30; x < W; x += 60) { ctx.fillStyle = 'rgba(255,236,190,.55)'; ctx.fillRect(x, CEIL + 22, 26, 2); const lg = ctx.createRadialGradient(x + 13, CEIL + 24, 0, x + 13, CEIL + 24, 70); lg.addColorStop(0, 'rgba(255,230,180,.10)'); lg.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = lg; ctx.fillRect(x - 60, CEIL + 22, 146, 120); }
    // floor
    g = ctx.createLinearGradient(0, FLOOR - 50, 0, Hc); g.addColorStop(0, '#2f3747'); g.addColorStop(1, '#3a4356'); ctx.fillStyle = g; ctx.fillRect(0, FLOOR - 50, W, Hc - FLOOR + 50);
    ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1; for (let x = -200; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, Hc); ctx.lineTo(x + 120, FLOOR - 50); ctx.stroke(); }
    // zone signs
    const zs = [['ENTRANCE', 60], ['CHECK-IN', 215], ['SECURITY', 410], ['SHOPS', 575], ['LOUNGE', 765], ['GATES G1–G2', 1035]];
    for (const [t, x] of zs) sign(ctx, x, CEIL + 11, t, 'rgba(0,0,0,.35)', '#e9eef6');
    // entrance doors
    ctx.fillStyle = 'rgba(160,190,230,.18)'; ctx.fillRect(14, FLOOR - 120, 70, 110); ctx.strokeStyle = '#5b6578'; ctx.strokeRect(14, FLOOR - 120, 70, 110); ctx.beginPath(); ctx.moveTo(49, FLOOR - 120); ctx.lineTo(49, FLOOR - 10); ctx.stroke();
    // check-in counters
    for (const cx of [160, 220, 280]) {
      ctx.fillStyle = '#3d4658'; roundRect(ctx, cx - 22, FLOOR - 58, 44, 34, 4); ctx.fill();
      ctx.fillStyle = al.color; ctx.fillRect(cx - 22, FLOOR - 58, 44, 6);
      ctx.fillStyle = '#5c6679'; ctx.fillRect(cx - 18, FLOOR - 26, 36, 8);
    }
    sign(ctx, 220, FLOOR - 120, `${al.code}  ${al.name.toUpperCase()}`.slice(0, 34), al.color, '#ffffff');
    // security
    for (const sx of [380, 445]) {
      ctx.strokeStyle = '#9aa4b2'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx - 12, FLOOR - 4); ctx.lineTo(sx - 12, FLOOR - 64); ctx.lineTo(sx + 12, FLOOR - 64); ctx.lineTo(sx + 12, FLOOR - 4); ctx.stroke();
      ctx.fillStyle = (Math.floor(now / 700) + sx) % 3 === 0 ? '#4ade80' : '#2b3446'; ctx.beginPath(); ctx.arc(sx, FLOOR - 70, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#4b5466'; ctx.fillRect(345, FLOOR - 34, 18, 26); ctx.fillRect(463, FLOOR - 34, 18, 26);
    // shops
    const shop = (x, w, name, col) => { ctx.fillStyle = '#1b2130'; ctx.fillRect(x, CEIL + 40, w, FLOOR - CEIL - 92); ctx.fillStyle = col; ctx.fillRect(x, CEIL + 40, w, 18); ctx.fillStyle = '#fff'; ctx.font = '700 11px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(name, x + w / 2, CEIL + 50); ctx.fillStyle = 'rgba(255,230,180,.12)'; ctx.fillRect(x + 6, CEIL + 64, w - 12, FLOOR - CEIL - 120); };
    shop(505, 66, 'DUTY FREE', '#7a3b8f'); shop(580, 66, 'CAFÉ', '#a0522d');
    // lounge
    const lounge = !!st.lounges[T.iata];
    ctx.fillStyle = lounge ? 'rgba(245,195,91,.08)' : 'rgba(255,255,255,.03)'; roundRect(ctx, Z.lounge[0], CEIL + 36, Z.lounge[1] - Z.lounge[0], FLOOR - CEIL - 40, 6); ctx.fill();
    ctx.strokeStyle = lounge ? 'rgba(245,195,91,.45)' : 'rgba(255,255,255,.12)'; ctx.lineWidth = 2; ctx.stroke();
    if (lounge) {
      for (let i = 0; i < 5; i++) { const lx = Z.lounge[0] + 26 + i * 36; ctx.fillStyle = al.color; roundRect(ctx, lx - 10, FLOOR - 50, 22, 14, 4); ctx.fill(); ctx.fillStyle = U.mapColor(al.color); roundRect(ctx, lx - 10, FLOOR - 62, 6, 26, 3); ctx.fill(); }
      ctx.fillStyle = '#6b4f2a'; ctx.fillRect(Z.lounge[1] - 46, FLOOR - 70, 34, 40); ctx.fillStyle = '#f5c35b'; for (let i = 0; i < 4; i++) ctx.fillRect(Z.lounge[1] - 42 + i * 8, FLOOR - 82, 3, 10);
      ctx.fillStyle = '#3f7d4a'; ctx.beginPath(); ctx.arc(Z.lounge[0] + 14, FLOOR - 44, 12, 0, Math.PI * 2); ctx.fill();
      sign(ctx, (Z.lounge[0] + Z.lounge[1]) / 2, CEIL + 52, `${al.name.toUpperCase()} LOUNGE`.slice(0, 26), '#1b2130', '#f5c35b');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = '600 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Lounge space available', (Z.lounge[0] + Z.lounge[1]) / 2, (CEIL + FLOOR) / 2); ctx.font = '11px Inter, sans-serif'; ctx.fillText('Build one from the panel on the right', (Z.lounge[0] + Z.lounge[1]) / 2, (CEIL + FLOOR) / 2 + 18);
    }
    // gates
    gateXs.forEach((gx, i) => {
      ctx.fillStyle = '#394255'; roundRect(ctx, gx - 18, FLOOR - 50, 36, 30, 4); ctx.fill();
      const d = deps.find((x) => T.gateOf[x.ac.id] === i);
      sign(ctx, gx, FLOOR - 110, `G${i + 1}${d ? `  ${flightNo(st, d.r, T.iata)} ${d.to}` : ''}`, '#0f1522', d && d.cls !== 'ok' ? '#4ade80' : '#f5c35b');
      if (d && d.cls !== 'ok') sign(ctx, gx, FLOOR - 88, d.status.toUpperCase(), d.cls === 'final' ? '#7f1d1d' : '#14532d', '#fff');
      ctx.fillStyle = '#2b3243'; for (let k = -3; k <= 3; k++) if (k) roundRect(ctx, gx + k * 20 - 7, FLOOR - 30, 14, 10, 3), ctx.fill();
      ctx.fillStyle = '#596377'; ctx.fillRect(gx - 7, CEIL + 4, 14, 22);
    });
    // agents (sorted by depth)
    const ag = T.agents.slice().sort((a, b) => a.y - b.y);
    for (const a of ag) person(ctx, a, now);
    // ambient floor reflection vignette
    g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(0.1, 'rgba(0,0,0,0)'); g.addColorStop(0.9, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hc);
  }

  let boardT = 0;
  function frame(now) {
    if (!T) return;
    const cv = document.getElementById('tm-cv'); if (!cv) { stop(); return; }
    const dt = Math.min(0.1, (now - T.last) / 1000); T.last = now;
    const st = S.state;
    const deps = departures(st, T.iata);
    if (now - boardT > 1000) { board(); side(); boardT = now; }
    const atGate = deps.filter((d) => d.atGate);
    const target = Math.min(70, 6 + atGate.reduce((s, d) => s + M.totalSeats(d.ac.cabin), 0) / 7);
    T.spawnT -= dt;
    if (T.agents.length < target && T.spawnT <= 0) { spawn(st, deps); T.spawnT = 0.35 + Math.random() * 0.5; }
    updateAgents(dt, st, deps);
    const ctx = cv.getContext('2d');
    T.hit = [];
    draw(ctx, st, deps, now);
    T.raf = requestAnimationFrame(frame);
  }
  function scenePos(e, cv) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * Hc / r.height]; }
  function hover(e, cv) {
    if (!T) return; const [x, y] = scenePos(e, cv); const tip = document.getElementById('tm-tip');
    const h = (T.hit || []).find((p) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h);
    cv.style.cursor = h ? 'pointer' : '';
    if (h) { tip.textContent = h.label; tip.style.left = `${e.clientX - cv.getBoundingClientRect().left}px`; tip.style.top = `${e.clientY - cv.getBoundingClientRect().top - 12}px`; tip.classList.add('on'); }
    else tip.classList.remove('on');
  }
  function clickScene(e, cv) {
    if (!T) return; const [x, y] = scenePos(e, cv);
    const h = (T.hit || []).find((p) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h);
    if (h) { UI.modalClose(); UI.open('fleet', h.acId); }
  }
})();
