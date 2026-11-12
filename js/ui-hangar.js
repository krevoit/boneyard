// Hangar: hands-on restoration mini-games (engines, gear, avionics, paint, cabin).
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI;

  const JOBS = [
    { id: 'engines', name: 'Engine overhaul', req: true, gain: 0.24, cost: 0.4, icon: '⚙', desc: 'Torque every fan-case bolt to spec. Hit the green band.' },
    { id: 'gear', name: 'Landing gear & brakes', req: true, gain: 0.12, cost: 0.15, icon: '◎', desc: 'Pump each strut to pressure and release in the band.' },
    { id: 'avionics', name: 'Avionics & cockpit', req: true, gain: 0.1, cost: 0.15, icon: '▦', desc: 'Repeat the power-up sequence on the overhead panel.' },
    { id: 'paint', name: 'Strip & repaint', req: false, gain: 0.04, cost: 0.12, icon: '✎', desc: 'Spray your livery over the old operator\'s paint.' },
    { id: 'cabin', name: 'Cabin refurbishment', req: false, gain: 0.04, cost: 0.18, icon: '▤', desc: 'Reupholster every worn seat in your colours.' },
  ];
  let H = null; // active hangar session
  let raf = 0;
  const stopLoop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

  const findAc = (id) => S.state.fleet.find((a) => a.id === id);
  function hstate(ac) {
    ac.hangar = ac.hangar || { done: {}, paid: {} };
    return ac.hangar;
  }
  function jobCost(ac, job) {
    const ty = M.type(ac);
    const base = Math.max(250000, ty.price * 1e6 * Math.max(0.12, C.restoreTarget - ac.cond + 0.08) * 0.11 + M.totalSeats(ac.cabin) * 900);
    return Math.round((base * job.cost) / 1000) * 1000;
  }
  function jobsFor(ac) {
    const hs = hstate(ac);
    return JOBS.filter((j) => !(j.id === 'paint' && ac.painted !== false && !hs.done.paint));
  }
  const engineCount = (ty) => (['A346', 'B744', 'B748', 'A388'].includes(ty.id) ? 4 : ty.id === 'MD11' ? 3 : 2);

  // ---------- Main hangar view ----------
  UI.openHangar = function (acId) {
    stopLoop();
    H = { acId, view: 'main' };
    render();
  };
  function close() { stopLoop(); H = null; UI.modalClose(); }
  UI.actions.hgClose = close;
  UI.actions.hgBack = () => { stopLoop(); H.view = 'main'; render(); };

  function render() {
    const ac = findAc(H.acId); if (!ac) return close();
    if (H.view !== 'main') return renderGame(ac);
    const st = S.state; const ty = M.type(ac); const hs = hstate(ac);
    const where = M.loc(ac.loc);
    const jobs = jobsFor(ac);
    const reqDone = JOBS.filter((j) => j.req).every((j) => hs.done[j.id]);
    const busy = ['flying', 'ferry', 'ordered'].includes(ac.status);
    const projected = Math.min(0.96, ac.cond + jobs.filter((j) => !hs.done[j.id]).reduce((s, j) => s + j.gain, 0));
    const cards = jobs.map((j) => {
      const done = hs.done[j.id], paid = hs.paid[j.id];
      const cost = jobCost(ac, j);
      return `<div class="job ${done ? 'done' : ''}">
        <div class="job-ic">${done ? '✓' : j.icon}</div>
        <div class="grow"><div class="row between gap"><b>${j.name}</b>${j.req ? '<span class="tag l2">REQUIRED</span>' : '<span class="tag">OPTIONAL</span>'}</div>
          <div class="small muted">${j.desc}</div>
          <div class="tiny" style="margin-top:4px">${done ? '<span class="pos">Complete</span>' : `+${Math.round(j.gain * 100)}% condition · ${paid ? '<span class="pos">parts paid</span>' : `parts ${U.money(cost)}`}`}</div></div>
        ${done ? '' : `<button class="btn sm ${j.req ? 'primary' : ''}" data-act="hgStart" data-arg="${j.id}" ${busy || (!paid && st.cash < cost) ? 'disabled' : ''}>${paid ? 'Resume' : 'Start'}</button>`}
      </div>`;
    }).join('');
    const stored = ac.status === 'stored';
    const q = S.restoreQuote(ac);
    const html = `
      <div class="modal-head"><div class="grow"><h2>Hangar · ${U.esc(where.city || where.name)}</h2><div class="sub">${ac.reg} · ${ty.maker} ${ty.name} · built ${ac.built}${ac.ops && ac.ops.length ? ` · ex-${U.esc(ac.ops[ac.ops.length - 1])}` : ''}</div></div><button class="icon-btn" data-act="hgClose">${UI.icon.close}</button></div>
      <div class="hangar-stage">${UI.viewer(ac)}</div>
      <div class="cap" style="margin:6px 0 14px">
        <div><div class="lbl"><span>Condition now</span><b>${U.pct(ac.cond)}</b></div>${UI.condBar(ac.cond)}</div>
        <div><div class="lbl"><span>After all jobs</span><b class="pos">${U.pct(projected)}</b></div>${UI.bar(projected, 'good')}</div>
      </div>
      ${busy ? '<div class="note warn" style="margin-bottom:10px">The aircraft is busy. Bring it in when it\'s on the ground.</div>' : ''}
      <div class="jobs">${cards}</div>
      <div class="modal-foot">
        <div class="grow small muted">${stored && !reqDone ? `Or hire contractors: ${U.money(q.cost)}, ${q.days} days, no paint or cabin work.` : reqDone && stored ? 'Airworthy. Ready to fly home.' : 'Work is done here, on the spot.'}</div>
        ${stored && !reqDone && ac.cond < C.restoreTarget ? `<button class="btn ghost" data-act="hgContract">Hire contractors</button>` : ''}
        ${stored && reqDone ? `<button class="btn primary" data-act="hgRelease">Release to service · fly to ${ac.routeId ? S.state.routes.find((r) => r.id === ac.routeId)?.a || st.airline.hub : st.airline.hub}</button>` : `<button class="btn" data-act="hgClose">Done</button>`}
      </div>`;
    const m = document.querySelector('.modal.hangar');
    if (m) m.innerHTML = html; else UI.modalOpen(html, 'hangar');
    UI.mountViewers(document.querySelector('.modal.hangar'));
  }

  UI.actions.hgStart = (jid) => {
    const ac = findAc(H.acId); const hs = hstate(ac); const job = JOBS.find((j) => j.id === jid);
    if (!hs.paid[jid]) {
      const cost = jobCost(ac, job);
      if (S.state.cash < cost) return UI.toast('Not enough cash for parts', 'bad');
      S.state.cash -= cost; S.state.week.capex += cost; hs.paid[jid] = true;
    }
    H.view = jid; H.game = null; render();
  };
  UI.actions.hgContract = () => { const ac = findAc(H.acId); const id = ac.id; close(); BY.UI.actions.acRestore(id); };
  UI.actions.hgRelease = () => {
    const ac = findAc(H.acId); const st = S.state;
    const dest = ac.routeId ? (st.routes.find((r) => r.id === ac.routeId) || {}).a || st.airline.hub : st.airline.hub;
    const r = S.ferryTo(ac.id, dest);
    if (UI.result(r, `${ac.reg} is airborne, ferrying to ${dest}`)) { S.news(`${ac.reg} rolls out of the hangar at ${M.loc(ac.loc).city} and takes to the sky again.`, 'good'); close(); }
  };

  function complete(jid) {
    stopLoop();
    const ac = findAc(H.acId); const hs = hstate(ac); const job = JOBS.find((j) => j.id === jid);
    if (!hs.done[jid]) {
      hs.done[jid] = true;
      ac.cond = Math.min(0.96, ac.cond + job.gain);
      if (jid === 'paint') ac.painted = true;
      if (jid === 'cabin') ac.refurb = S.state.time;
      ac.log.unshift({ t: S.state.time, text: `${job.name} completed in the hangar. Condition ${U.pct(ac.cond)}.` });
      S.emit('change');
    }
    UI.toast(`${job.name} done · condition ${U.pct(ac.cond)}`, 'good');
    H.view = 'main'; render();
  }

  // ---------- Mini-game shell ----------
  function renderGame(ac) {
    const job = JOBS.find((j) => j.id === H.view);
    const body = { engines: gameEngines, gear: gameGear, avionics: gameAvionics, paint: gamePaint, cabin: gameCabin }[H.view](ac);
    const html = `<div class="modal-head"><button class="icon-btn" data-act="hgBack">${UI.icon.back}</button><div class="grow"><h2>${job.name}</h2><div class="sub">${job.desc}</div></div><button class="icon-btn" data-act="hgClose">${UI.icon.close}</button></div>
      <div id="hg-game">${body.html}</div>`;
    const m = document.querySelector('.modal.hangar');
    if (m) m.innerHTML = html; else UI.modalOpen(html, 'hangar');
    stopLoop();
    if (body.start) body.start(document.getElementById('hg-game'));
  }

  // ---------- 1. Engines: torque timing ----------
  function gameEngines(ac) {
    const ty = M.type(ac); const n = engineCount(ty) * 6;
    const g = H.game || (H.game = { bolt: 0, total: n, misses: 0, t: 0 });
    return {
      html: `<div class="mg-wrap"><div class="row between small" style="margin-bottom:8px"><span>Engine <b id="eg-e">1</b> of ${engineCount(ty)}</span><span>Bolts <b id="eg-b">${g.bolt}</b>/${n}</span><span class="muted">Misses <b id="eg-m">${g.misses}</b></span></div>
        <div class="row gap" style="justify-content:center;align-items:center;gap:28px">
          <svg id="eg-fan" viewBox="-110 -110 220 220" width="230" height="230"></svg>
          <svg viewBox="-120 -120 240 150" width="300" height="190"><path id="eg-band" fill="rgba(74,222,128,.35)"/><path d="M-100,0 A100,100 0 0 1 100,0" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="16"/><line id="eg-needle" x1="0" y1="0" x2="0" y2="-92" stroke="#f5c35b" stroke-width="4" stroke-linecap="round"/><circle r="9" fill="#f5c35b"/><text y="24" text-anchor="middle" fill="#8c96a8" font-size="11">TORQUE · Nm</text></svg>
        </div>
        <div class="center" style="margin-top:12px"><button class="btn primary" id="eg-go" style="height:44px;padding:0 34px;font-size:15px">Torque bolt <span class="muted" style="font-weight:500">(Space)</span></button><div class="small muted" id="eg-msg" style="margin-top:8px">Click when the needle is in the green band.</div></div></div>`,
      start(el) {
        const fan = el.querySelector('#eg-fan'), needle = el.querySelector('#eg-needle'), band = el.querySelector('#eg-band');
        const per = 6;
        const drawFan = () => {
          const e = Math.floor(g.bolt / per), b = g.bolt % per;
          let s = `<circle r="100" fill="#141b29" stroke="#3a465a" stroke-width="4"/><circle r="78" fill="#1c2535"/>`;
          for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + g.t * 0.0; s += `<path d="M0,0 L${Math.cos(a) * 74},${Math.sin(a) * 74} L${Math.cos(a + 0.22) * 74},${Math.sin(a + 0.22) * 74} Z" fill="#596377" opacity=".7"/>`; }
          s += `<circle r="20" fill="#2d3646"/><circle r="8" fill="#8b95a4"/>`;
          for (let i = 0; i < per; i++) { const a = i / per * Math.PI * 2 - Math.PI / 2; const done = i < b; s += `<circle cx="${Math.cos(a) * 90}" cy="${Math.sin(a) * 90}" r="8" fill="${done ? '#4ade80' : i === b ? '#f5c35b' : '#5b6578'}" stroke="#0b1020" stroke-width="2"/>`; }
          fan.innerHTML = s;
          el.querySelector('#eg-e').textContent = Math.min(engineCount(ty), e + 1);
          el.querySelector('#eg-b').textContent = g.bolt;
          el.querySelector('#eg-m').textContent = g.misses;
        };
        const newBand = () => { g.center = -0.75 + Math.random() * 1.5; g.width = Math.max(0.16, 0.34 - g.bolt * 0.008); const a0 = g.center - g.width / 2 - Math.PI / 2, a1 = g.center + g.width / 2 - Math.PI / 2; band.setAttribute('d', `M0,0 L${Math.cos(a0) * 108},${Math.sin(a0) * 108} A108,108 0 0 1 ${Math.cos(a1) * 108},${Math.sin(a1) * 108} Z`); };
        newBand(); drawFan();
        let last = performance.now();
        const tick = (now) => {
          g.t += (now - last) / 1000 * (1.6 + g.bolt * 0.04); last = now;
          g.ang = Math.sin(g.t) * 1.45;
          needle.setAttribute('transform', `rotate(${g.ang * 180 / Math.PI})`);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        const hit = () => {
          if (!H || H.view !== 'engines') return;
          const msg = el.querySelector('#eg-msg');
          if (Math.abs(g.ang - g.center) <= g.width / 2) { g.bolt++; msg.innerHTML = '<span class="pos">Torqued to spec.</span>'; if (g.bolt >= g.total) return complete('engines'); newBand(); }
          else { g.misses++; msg.innerHTML = `<span class="neg">${g.ang > g.center ? 'Over' : 'Under'}-torqued. Try again.</span>`; }
          drawFan();
        };
        el.querySelector('#eg-go').addEventListener('click', hit);
        H.key = (e) => { if (e.code === 'Space') { e.preventDefault(); hit(); } };
      },
    };
  }

  // ---------- 2. Gear: hold to pump, release in band ----------
  function gameGear(ac) {
    const ty = M.type(ac); const legs = ty.aisles === 2 ? (ty.cat === 'jumbo' ? 5 : 3) : 3;
    const names = ['Nose gear', 'Left main', 'Right main', 'Left body', 'Right body'];
    const g = H.game || (H.game = { leg: 0, legs, p: 0, holding: false });
    return {
      html: `<div class="mg-wrap"><div class="row between small" style="margin-bottom:8px"><span id="gg-name">${names[g.leg]}</span><span>Strut <b id="gg-n">${g.leg + 1}</b> of ${legs}</span></div>
        <div class="row" style="justify-content:center;gap:40px;align-items:flex-end">
          <svg viewBox="0 0 120 220" width="120" height="220"><rect x="52" y="10" width="16" height="120" rx="4" fill="#8b95a4"/><rect id="gg-piston" x="56" y="120" width="8" height="40" fill="#cfd6df"/><circle cx="60" cy="180" r="30" fill="#1a1f28"/><circle cx="60" cy="180" r="13" fill="#6b7482"/></svg>
          <div style="width:70px"><div class="gauge-v"><div id="gg-band" class="band"></div><div id="gg-fill" class="fill"></div></div><div class="center tiny muted" style="margin-top:6px"><b id="gg-psi">0</b> psi</div></div>
        </div>
        <div class="center" style="margin-top:12px"><button class="btn primary" id="gg-go" style="height:44px;padding:0 30px;font-size:15px;user-select:none">Hold to pump</button><div class="small muted" id="gg-msg" style="margin-top:8px">Hold the button (or Space), release when pressure sits in the green band.</div></div></div>`,
      start(el) {
        const band = el.querySelector('#gg-band'), fill = el.querySelector('#gg-fill'), psi = el.querySelector('#gg-psi'), msg = el.querySelector('#gg-msg');
        const newBand = () => { g.lo = 0.55 + Math.random() * 0.25; g.hi = g.lo + 0.09; band.style.bottom = `${g.lo * 100}%`; band.style.height = `${(g.hi - g.lo) * 100}%`; };
        newBand();
        let last = performance.now();
        const tick = (now) => {
          const dt = (now - last) / 1000; last = now;
          if (g.holding) g.p = Math.min(1.05, g.p + dt * (0.22 + g.p * 0.55));
          else if (g.p > 0 && !g.locked) g.p = Math.max(0, g.p - dt * 0.03);
          fill.style.height = `${Math.min(100, g.p * 100)}%`;
          fill.classList.toggle('over', g.p > g.hi);
          psi.textContent = Math.round(g.p * 240);
          el.querySelector('#gg-piston').setAttribute('y', 120 - g.p * 30);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        const down = () => { g.holding = true; g.locked = false; };
        const up = () => {
          if (!g.holding) return; g.holding = false;
          if (g.p >= g.lo && g.p <= g.hi) {
            g.leg++; msg.innerHTML = '<span class="pos">Holding pressure. Strut serviced.</span>';
            if (g.leg >= g.legs) return complete('gear');
            g.p = 0; newBand(); el.querySelector('#gg-name').textContent = names[g.leg]; el.querySelector('#gg-n').textContent = g.leg + 1;
          } else if (g.p > g.hi) { msg.innerHTML = '<span class="neg">Overpressure. Bleeding the strut, try again.</span>'; g.p = 0; }
          else msg.innerHTML = '<span class="warn">Too low. Keep pumping.</span>';
        };
        const b = el.querySelector('#gg-go');
        b.addEventListener('mousedown', down); b.addEventListener('touchstart', (e) => { e.preventDefault(); down(); });
        window.addEventListener('mouseup', up); b.addEventListener('touchend', up);
        H.key = (e) => { if (e.code === 'Space') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) down(); if (e.type === 'keyup') up(); } };
      },
    };
  }

  // ---------- 3. Avionics: repeat the sequence ----------
  function gameAvionics() {
    const labels = ['BAT 1', 'BAT 2', 'EXT PWR', 'APU', 'GEN 1', 'GEN 2', 'FUEL L', 'FUEL R', 'HYD', 'NAV', 'BEACON', 'IRS'];
    const g = H.game || (H.game = { round: 0, rounds: 3, seq: [], input: [], showing: false });
    return {
      html: `<div class="mg-wrap"><div class="row between small" style="margin-bottom:10px"><span>Round <b id="av-r">${g.round + 1}</b> of ${g.rounds}</span><span class="muted" id="av-msg">Watch the panel…</span></div>
        <div class="overhead">${labels.map((l, i) => `<button class="sw" data-i="${i}"><i></i><span>${l}</span></button>`).join('')}</div></div>`,
      start(el) {
        const btns = [...el.querySelectorAll('.sw')];
        const msg = el.querySelector('#av-msg');
        const flash = (i, cls = 'lit', ms = 380) => { btns[i].classList.add(cls); setTimeout(() => btns[i].classList.remove(cls), ms); };
        const play = () => {
          g.input = []; g.showing = true; msg.textContent = 'Watch the panel…';
          const len = 4 + g.round;
          while (g.seq.length < len) g.seq.push(Math.floor(Math.random() * btns.length));
          g.seq.length = len;
          g.seq.forEach((i, k) => setTimeout(() => { if (H && H.view === 'avionics') flash(i); }, 600 + k * 520));
          setTimeout(() => { if (!H || H.view !== 'avionics') return; g.showing = false; msg.textContent = 'Your turn: repeat the sequence.'; }, 600 + len * 520);
        };
        btns.forEach((b, i) => b.addEventListener('click', () => {
          if (g.showing) return;
          flash(i, 'lit', 200);
          const k = g.input.length; g.input.push(i);
          if (g.seq[k] !== i) { msg.innerHTML = '<span class="neg">Fault light. Resetting the panel…</span>'; btns.forEach((x) => flash(btns.indexOf(x), 'fault', 500)); g.seq = []; setTimeout(play, 900); return; }
          if (g.input.length === g.seq.length) {
            g.round++;
            if (g.round >= g.rounds) { msg.innerHTML = '<span class="pos">All systems green.</span>'; btns.forEach((x, j) => setTimeout(() => x.classList.add('ok'), j * 40)); setTimeout(() => complete('avionics'), 900); return; }
            el.querySelector('#av-r').textContent = g.round + 1; msg.innerHTML = '<span class="pos">Systems check passed.</span>'; setTimeout(play, 900);
          }
        }));
        play();
      },
    };
  }

  // ---------- 4. Paint: spray the livery ----------
  function gamePaint(ac) {
    return {
      html: `<div class="mg-wrap"><div class="row between small" style="margin-bottom:8px"><span>Drag across the aircraft to spray your livery.</span><span>Coverage <b id="pt-c">0%</b></span></div>
        <div class="paint-stage"><canvas id="pt-cv"></canvas></div>
        <div class="row between" style="margin-top:10px"><div style="width:60%">${UI.bar(0, 'brand thick')}</div><span class="tiny muted">Finish at 95%</span></div></div>`,
      start(el) {
        const cv = el.querySelector('#pt-cv');
        const W = Math.min(900, el.clientWidth || 900);
        const ty = M.type(ac); const al = S.state.airline;
        const oldSvg = BY.ART.plane(ty, { color: al.color, color2: al.color2, name: al.name, code: al.code, reg: ac.reg, old: true, oldSeed: ac.msn, cond: Math.min(ac.cond, 0.5), shadow: false, px: W });
        const newSvg = BY.ART.plane(ty, { color: al.color, color2: al.color2, name: al.name, code: al.code, reg: ac.reg, cond: 1, shadow: false, px: W });
        const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = src; });
        const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        const base = { color: al.color, color2: al.color2, name: al.name, code: al.code, reg: ac.reg };
        const p3 = BY.P3 && [BY.P3.image(ty, Object.assign({}, base, { old: true, oldSeed: ac.msn, cond: Math.min(ac.cond, 0.5) }), 'side', W, Math.round(W * 0.36)), BY.P3.image(ty, Object.assign({}, base, { cond: 1 }), 'side', W, Math.round(W * 0.36))];
        Promise.all(p3 && p3[0] && p3[1] ? [load(p3[0]), load(p3[1])] : [load(svgUrl(oldSvg)), load(svgUrl(newSvg))]).then(([a, b]) => {
          if (!H || H.view !== 'paint') return;
          const w = a.width, h = a.height, dpr = Math.min(2, window.devicePixelRatio || 1);
          cv.width = w * dpr; cv.height = h * dpr; cv.style.width = '100%';
          const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
          const mask = document.createElement('canvas'); mask.width = w; mask.height = h; const mctx = mask.getContext('2d');
          const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const tctx = tmp.getContext('2d');
          // sample points on the airframe
          tctx.drawImage(b, 0, 0); const data = tctx.getImageData(0, 0, w, h).data;
          const pts = []; for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) if (data[(y * w + x) * 4 + 3] > 200) pts.push([x, y]);
          const hit = new Uint8Array(pts.length); let covered = 0;
          const draw = () => {
            ctx.clearRect(0, 0, w, h); ctx.drawImage(a, 0, 0);
            tctx.clearRect(0, 0, w, h); tctx.globalCompositeOperation = 'source-over'; tctx.drawImage(mask, 0, 0); tctx.globalCompositeOperation = 'source-in'; tctx.drawImage(b, 0, 0);
            ctx.drawImage(tmp, 0, 0);
          };
          draw();
          const R = Math.max(22, w * 0.035);
          let down = false, lastP = null;
          const spray = (x, y) => {
            const steps = lastP ? Math.ceil(Math.hypot(x - lastP[0], y - lastP[1]) / (R * 0.4)) : 1;
            for (let k = 1; k <= steps; k++) {
              const px = lastP ? U.lerp(lastP[0], x, k / steps) : x, py = lastP ? U.lerp(lastP[1], y, k / steps) : y;
              const gr = mctx.createRadialGradient(px, py, 0, px, py, R); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
              mctx.fillStyle = gr; mctx.beginPath(); mctx.arc(px, py, R, 0, Math.PI * 2); mctx.fill();
              for (let i = 0; i < pts.length; i++) if (!hit[i] && (pts[i][0] - px) ** 2 + (pts[i][1] - py) ** 2 < R * R * 0.6) { hit[i] = 1; covered++; }
            }
            lastP = [x, y];
            const pc = covered / pts.length;
            el.querySelector('#pt-c').textContent = U.pct(pc);
            el.querySelector('.bar i').style.width = `${pc * 100}%`;
            draw();
            if (pc >= 0.95) { down = false; mctx.fillStyle = '#000'; mctx.fillRect(0, 0, w, h); draw(); setTimeout(() => complete('paint'), 700); }
          };
          const pos = (e) => { const r = cv.getBoundingClientRect(); const t = e.touches ? e.touches[0] : e; return [(t.clientX - r.left) * w / r.width, (t.clientY - r.top) * h / r.height]; };
          cv.addEventListener('mousedown', (e) => { down = true; lastP = null; spray(...pos(e)); });
          cv.addEventListener('mousemove', (e) => { if (down) spray(...pos(e)); });
          window.addEventListener('mouseup', () => { down = false; lastP = null; });
          cv.addEventListener('touchstart', (e) => { e.preventDefault(); down = true; lastP = null; spray(...pos(e)); }, { passive: false });
          cv.addEventListener('touchmove', (e) => { e.preventDefault(); if (down) spray(...pos(e)); }, { passive: false });
          cv.addEventListener('touchend', () => { down = false; lastP = null; });
        });
      },
    };
  }

  // ---------- 5. Cabin: reupholster seats ----------
  function gameCabin(ac) {
    const ty = M.type(ac); const al = S.state.airline;
    const g = H.game || (H.game = (() => {
      const rows = [];
      for (const c of BY.CONFIG.classes) {
        const cab = ac.cabin[c]; if (!cab || !cab.n) continue;
        const ab = Math.min(10, M.PRODUCTS[cab.product].ab(ty));
        const r = Math.min(c === 'Y' ? 22 : 8, Math.ceil(cab.n / ab));
        for (let i = 0; i < r; i++) rows.push({ c, ab });
      }
      const seats = [];
      rows.forEach((row, ri) => { for (let k = 0; k < row.ab; k++) seats.push({ ri, k, c: row.c, ab: row.ab, worn: true, tear: Math.random() < 0.3 }); });
      return { seats, left: seats.length };
    })());
    const col = (c) => (c === 'F' || c === 'J' ? al.color : c === 'W' ? U.mapColor(al.color) : al.color);
    return {
      html: `<div class="mg-wrap"><div class="row between small" style="margin-bottom:8px"><span>Click or drag across worn seats to reupholster them.</span><span>Left <b id="cb-l">${g.left}</b></span></div>
        <div class="cabin-grid" id="cb-grid"></div></div>`,
      start(el) {
        const grid = el.querySelector('#cb-grid');
        const byRow = {};
        g.seats.forEach((s, i) => ((byRow[s.ri] = byRow[s.ri] || []).push([s, i])));
        grid.innerHTML = Object.values(byRow).map((row) => {
          const ab = row[0][0].ab; const half = Math.ceil(ab / (ty.aisles === 2 ? 3 : 2));
          return `<div class="cabin-row">${row.map(([s, i], k) => `${k > 0 && k % half === 0 && k < ab ? '<span class="aisle"></span>' : ''}<span class="seat ${s.worn ? 'worn' : ''} ${s.tear && s.worn ? 'tear' : ''} cls-${s.c}" data-i="${i}" style="${s.worn ? '' : `background:${col(s.c)}`}"></span>`).join('')}</div>`;
        }).join('');
        let down = false;
        const fix = (t) => {
          const i = t && t.dataset && t.dataset.i; if (i === undefined) return;
          const s = g.seats[i]; if (!s.worn) return;
          s.worn = false; g.left--; t.classList.remove('worn', 'tear'); t.style.background = col(s.c); t.classList.add('pop');
          el.querySelector('#cb-l').textContent = g.left;
          if (g.left <= 0) setTimeout(() => complete('cabin'), 500);
        };
        grid.addEventListener('mousedown', (e) => { down = true; fix(e.target); });
        grid.addEventListener('mouseover', (e) => { if (down) fix(e.target); });
        window.addEventListener('mouseup', () => (down = false));
        grid.addEventListener('touchmove', (e) => { e.preventDefault(); const t = e.touches[0]; fix(document.elementFromPoint(t.clientX, t.clientY)); }, { passive: false });
        grid.addEventListener('touchstart', (e) => fix(e.target));
      },
    };
  }

  document.addEventListener('keydown', (e) => { if (H && H.key && H.view !== 'main') H.key(e); });
  document.addEventListener('keyup', (e) => { if (H && H.key && H.view === 'gear') H.key(e); });
  const origClose = UI.modalClose;
  UI.modalClose = function () { stopLoop(); if (H) H = null; origClose(); };
})();
