// Panels: HQ, Fleet, Aircraft, Market, Routes, Slots, Rivals, Finance, Settings. Plus map cards.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI;
  const V = UI.views, A = UI.actions, IN = UI.inputs;
  const typeLabel = { turboprop: 'Turboprop', regional: 'Regional jet', narrow: 'Narrowbody', wide: 'Widebody', jumbo: 'Jumbo' };
  const alType = { fsc: 'Full service', lcc: 'Low cost', ulcc: 'Ultra low cost', hybrid: 'Hybrid' };
  const findAc = (id) => S.state.fleet.find((a) => a.id === id);
  const findRoute = (id) => S.state.routes.find((r) => r.id === id);
  const locLabel = (id) => { const l = M.loc(id); return l ? (l.iata ? `${l.iata} · ${l.city}` : `${l.city} boneyard`) : id; };

  // ---------- Charts ----------
  function profitChart(hist, h = 120) {
    if (!hist.length) return `<div class="muted small center" style="padding:24px 0">Your first weekly results will appear here.</div>`;
    const data = hist.slice(-26);
    const W = 400, H = h, pad = 2;
    const mx = Math.max(1, ...data.map((d) => d.profit)), mn = Math.min(0, ...data.map((d) => d.profit));
    const rg = mx - mn || 1, zero = H - ((0 - mn) / rg) * H;
    const bw = W / Math.max(data.length, 8);
    const bars = data.map((d, i) => {
      const y = H - ((Math.max(d.profit, 0) - mn) / rg) * H, y2 = H - ((Math.min(d.profit, 0) - mn) / rg) * H;
      const tip = `Week ${d.idx + 1}<br><b>${U.money(d.profit, { sign: true })}</b> result<br>${U.money(d.revenue)} revenue · ${U.num(d.pax)} pax`;
      return `<g data-tip="${U.esc(tip)}"><rect x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/><rect x="${i * bw + pad}" y="${y}" width="${Math.max(2, bw - pad * 2)}" height="${Math.max(1.5, y2 - y)}" rx="3" fill="${d.profit >= 0 ? 'var(--good)' : 'var(--bad)'}"/></g>`;
    }).join('');
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H + 16}"><line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="rgba(255,255,255,.2)"/>${bars}
      <text x="0" y="${H + 13}" fill="var(--muted)" font-size="10">Week ${data[0].idx + 1}</text><text x="${W}" y="${H + 13}" fill="var(--muted)" font-size="10" text-anchor="end">Week ${data[data.length - 1].idx + 1}</text></svg><div class="tip"></div></div>`;
  }
  function cashChart(hist, h = 100) {
    if (hist.length < 2) return `<div class="muted small center" style="padding:18px 0">Not enough history yet.</div>`;
    const data = hist.slice(-52);
    const W = 400, H = h;
    const vals = data.map((d) => d.cash);
    const mx = Math.max(...vals), mn = Math.min(0, ...vals), rg = mx - mn || 1;
    const x = (i) => (i / (data.length - 1)) * W, y = (v) => H - ((v - mn) / rg) * (H - 6) - 3;
    const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.cash).toFixed(1)}`).join('');
    const hits = data.map((d, i) => `<rect data-tip="${U.esc(`Week ${d.idx + 1}<br><b>${U.money(d.cash)}</b> cash`)}" x="${x(i) - W / data.length / 2}" y="0" width="${W / data.length}" height="${H}" fill="transparent"/>`).join('');
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H + 16}">
      <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".28"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>
      ${mn < 0 ? `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="rgba(255,255,255,.2)" stroke-dasharray="3 3"/>` : ''}
      <path d="${path}L${W},${H}L0,${H}Z" fill="url(#cg)"/><path d="${path}" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${x(data.length - 1)}" cy="${y(vals[vals.length - 1])}" r="4" fill="var(--gold)" stroke="#0c111d" stroke-width="2"/>${hits}
      <text x="0" y="${H + 13}" fill="var(--muted)" font-size="10">Week ${data[0].idx + 1}</text><text x="${W}" y="${H + 13}" fill="var(--muted)" font-size="10" text-anchor="end">${U.money(vals[vals.length - 1])}</text></svg><div class="tip"></div></div>`;
  }
  UI.bindCharts = function () {
    document.querySelectorAll('#panel-body .chart, .modal .chart').forEach((ch) => {
      const tip = ch.querySelector('.tip');
      ch.addEventListener('mousemove', (e) => {
        const g = e.target.closest('[data-tip]');
        if (!g) { tip.classList.remove('on'); return; }
        const r = ch.getBoundingClientRect();
        tip.innerHTML = g.dataset.tip; tip.style.left = `${U.clamp(e.clientX - r.left, 60, r.width - 60)}px`; tip.style.top = `${e.clientY - r.top - 6}px`;
        tip.classList.add('on'); UI._hoverHold = true;
      });
      ch.addEventListener('mouseleave', () => { tip.classList.remove('on'); UI._hoverHold = false; });
    });
  };

  // ---------- HQ ----------
  function checklist(st) {
    const has = st.fleet.length > 0;
    const ready = st.fleet.some((a) => ['idle', 'flying', 'retrofit', 'maint'].includes(a.status) && M.airports[a.loc]);
    const cabin = st.tutorial.cabin || st.fleet.some((a) => a.log.some((l) => l.text.startsWith('Cabin')));
    const route = st.fleet.some((a) => a.routeId);
    const prof = st.history.some((w) => w.profit > 0);
    const items = [
      [has, 'Acquire your first aircraft', 'Market → Boneyard for cheap used jets (they need restoring), or lease one new.', 'market'],
      [ready, `Get it to ${st.airline.hub}`, 'Restored jets ferry home on their own. New and leased aircraft are delivered to your hub.', 'fleet'],
      [cabin, 'Fit out the cabin', 'Pick classes, seat pitch, meals, Wi-Fi and IFE. Premium seats earn more but take more space.', 'fleet'],
      [route, 'Launch a route', 'Routes → Plan new route. Check demand, rivals and slots, set fares, assign the aircraft.', 'planner'],
      [prof, 'Finish a profitable week', 'Speed up time (keys 1–4) and watch the money come in. Tune fares if load factors are low.', 'finance'],
    ];
    if (items.every((i) => i[0])) return '';
    const next = items.findIndex((i) => !i[0]);
    return `<h4>Getting started</h4><div class="box">${items.map(([d, t, s, go], i) => `<div class="check ${d ? 'done' : ''} ${i === next ? 'next' : ''}"><div class="cb">${d ? '✓' : i + 1}</div><div class="tx grow"><b>${t}</b>${d ? '' : `<small>${s}</small>`}</div>${i === next ? `<button class="btn sm" data-act="go" data-arg="${go}">Go</button>` : ''}</div>`).join('')}</div>`;
  }
  A.go = (p) => (p === 'planner' ? UI.openPlanner() : UI.open(p));
  V.hq = {
    live: true,
    render(st) {
      const al = st.airline;
      const last = st.history[st.history.length - 1];
      const active = st.fleet.filter((a) => a.routeId).length;
      const flagship = st.fleet.filter((a) => a.status !== 'ordered').sort((a, b) => M.types[b.typeId].units - M.types[a.typeId].units)[0];
      const ty = flagship ? M.type(flagship) : M.types.A20N;
      const html = `
        <div class="hero">
          <div class="row between top"><div><div class="name">${U.esc(al.name)}</div><div class="sub"><span class="iata">${al.code}</span> · Founded ${U.fmtDay(al.founded)} ${U.gameDate(al.founded).getUTCFullYear()} · Hub ${al.hub}, ${U.esc(M.airports[al.hub].city)}</div></div>${UI.tail(al.color, al.color2, al.code, 44)}</div>
          ${flagship ? UI.acProfile(flagship, { stored: false }) : UI.typeImage(ty, { reg: al.code + '-001' }, 'hero', 1100, 520)}
        </div>
        <div class="kpis" style="margin-top:10px">
          ${UI.kpi('Cash', UI.money(st.cash), `Net worth ${U.money(M.netWorth(st))}`)}
          ${UI.kpi('Last week', last ? UI.money(last.profit, true) : '—', last ? `${U.money(last.revenue)} revenue` : 'No results yet')}
          ${UI.kpi('Reputation', `${Math.round(st.reputation)}<small style="display:inline;font-size:11px;color:var(--muted)"> /100</small>`, UI.bar(st.reputation / 100, 'rep'))}
          ${UI.kpi('Fleet', `${st.fleet.length}`, `${active} flying routes`)}
          ${UI.kpi('Routes', `${st.routes.length}`, `${new Set(st.routes.flatMap((r) => [r.a, r.b])).size} airports`)}
          ${UI.kpi('Passengers', U.num(st.stats.pax), `${U.num(st.stats.flights)} flights all-time`)}
        </div>
        ${checklist(st)}
        <h4>Weekly result</h4>${profitChart(st.history)}
        <h4>Newsroom</h4>
        <div class="news">${st.news.slice(0, 14).map((n) => `<div class="n ${n.kind}"><span class="d">${U.fmtDay(n.t)}</span><span>${n.text}</span></div>`).join('')}</div>`;
      return { title: 'Headquarters', html };
    },
    after: () => UI.bindCharts(),
  };

  // ---------- Fleet ----------
  function acLine(st, ac) {
    const ty = M.type(ac);
    const r = ac.routeId && findRoute(ac.routeId);
    let where;
    if (ac.status === 'ordered') where = `Arrives ${U.fmtDay(ac.readyAt)} at ${st.airline.hub}`;
    else if (ac.status === 'flying' || ac.status === 'ferry') where = `${ac.flight.from} → ${ac.flight.to} · lands ${U.hrs(Math.max(0, ac.flight.arr - st.time))}`;
    else if (ac.status === 'restoring' || ac.status === 'retrofit' || ac.status === 'maint') where = `${locLabel(ac.loc)} · ready ${U.fmtDay(ac.readyAt)}`;
    else where = locLabel(ac.loc);
    return `<button class="item" data-act="openAc" data-arg="${ac.id}">
      <div class="row gap">${UI.tail(st.airline.color, st.airline.color2, st.airline.code, 34)}
        <div class="grow">
          <div class="row between gap"><div class="t1 nowrap" style="overflow:hidden;text-overflow:ellipsis">${UI.acName(ac)} <span class="muted" style="font-weight:500">${ty.name}</span></div>${UI.statusChip(ac)}</div>
          <div class="t2 row between gap"><span class="nowrap" style="overflow:hidden;text-overflow:ellipsis">${r ? `<span class="iata">${r.a}↔${r.b}</span> ${ac.freq}×/wk · ` : ''}${where}</span><span class="mono nowrap">${S.cabinString(ac.cabin)}</span></div>
          <div class="row gap" style="margin-top:6px"><div class="grow">${UI.condBar(ac.cond)}</div><span class="tiny muted nowrap">${U.pct(ac.cond)} · ${Math.round(M.age(ac, st.time))} yrs${ac.lease ? ' · leased' : ''}</span></div>
        </div></div></button>`;
  }
  V.fleet = {
    live: (sub) => !sub,
    render(st, sub) {
      if (sub) return V.aircraft.render(st, sub);
      const groups = [['Flying', (a) => a.status === 'flying' || (a.routeId && a.status === 'idle')], ['On the ground', (a) => !a.routeId && a.status === 'idle'], ['In the workshop', (a) => ['restoring', 'retrofit', 'maint', 'ferry'].includes(a.status)], ['In storage', (a) => a.status === 'stored'], ['On order', (a) => a.status === 'ordered']];
      let html = `<div class="row gap" style="margin-bottom:10px"><button class="btn primary" data-act="go" data-arg="market">${UI.icon.plus} Acquire aircraft</button><span class="muted small">${st.fleet.length} aircraft · ${U.money(st.fleet.filter((a) => !a.lease && a.status !== 'ordered').reduce((s, a) => s + M.value(a, st.time), 0))} owned value</span></div>`;
      if (!st.fleet.length) html += `<div class="note">You don't own any aircraft yet. The boneyards are full of retired jets waiting for a second life.</div>`;
      const seen = new Set();
      for (const [name, fn] of groups) {
        const list = st.fleet.filter((a) => !seen.has(a.id) && fn(a)); list.forEach((a) => seen.add(a.id));
        if (list.length) html += `<h4>${name} · ${list.length}</h4><div class="list">${list.map((a) => acLine(st, a)).join('')}</div>`;
      }
      return { title: 'Fleet', html };
    },
    after: () => UI.bindCharts(),
  };
  A.openAc = (id) => UI.open('fleet', id);

  // ---------- Aircraft detail ----------
  V.aircraft = {
    render(st, id) {
      const ac = findAc(id);
      if (!ac) return { title: 'Aircraft', html: '<div class="muted">This aircraft has left the fleet.</div>', back: 'fleet' };
      const ty = M.type(ac); const al = st.airline;
      const route = ac.routeId && findRoute(ac.routeId);
      const dist = route ? U.distKm(M.airports[route.a], M.airports[route.b]) : 1500;
      const val = M.value(ac, st.time);
      const can = (s) => s.includes(ac.status);
      let status = '';
      if (ac.status === 'stored') status = ac.cond < 0.5
        ? `<div class="note warn">Parked at ${locLabel(ac.loc)} and <b>not airworthy</b> (${U.pct(ac.cond)}). Open the hangar and get your hands dirty, or hire contractors and wait.</div>`
        : `<div class="note">Parked at ${locLabel(ac.loc)}. It's airworthy, so it can fly home now or be restored further first.</div>`;
      else if (ac.status === 'restoring') status = `<div class="note">Engineers are bringing this airframe back to life at ${locLabel(ac.loc)}. Ready ${U.fmtDate(ac.readyAt)}, then it ferries to ${route ? route.a : al.hub}.</div>`;
      else if (ac.status === 'ordered') status = `<div class="note">${ac.lease ? 'Lease delivery' : `New from ${ty.maker}`} arrives ${U.fmtDate(ac.readyAt)}${ac.balanceDue ? ` · ${U.money(ac.balanceDue)} due on delivery` : ''}.</div>`;
      else if (ac.status === 'flying' || ac.status === 'ferry') {
        const f = ac.flight; const frac = U.clamp((st.time - f.dep) / (f.arr - f.dep), 0, 1);
        const pax = f.pax ? C.classes.reduce((s, c) => s + (f.pax[c] || 0), 0) : 0;
        status = `<div class="box"><div class="fl"><div class="ap">${f.from}<small>${U.esc(M.loc(f.from).city)}</small></div><div class="prog"><i style="width:${frac * 100}%"></i></div><div class="ap r">${f.to}<small>${U.esc(M.loc(f.to).city)}</small></div></div>
          <div class="row between small"><span class="muted">${f.ferry ? 'Ferry flight' : `${pax} passengers · ${U.money(f.rev)} tickets`}</span><span>Lands in ${U.hrs(Math.max(0, f.arr - st.time))}</span></div></div>`;
      } else if (ac.status === 'maint' || ac.status === 'retrofit') status = `<div class="note">${ac.status === 'maint' ? 'Heavy maintenance check' : 'Cabin retrofit'} at ${ac.loc}, back in service ${U.fmtDate(ac.readyAt)}.</div>`;
      else if (!ac.routeId) status = `<div class="note">Sitting at ${locLabel(ac.loc)} with nothing to do. Assign it to a route below.</div>`;
      else status = `<div class="note good">On the ground at ${ac.loc}. Next departure ${ac.nextDep > st.time ? `in ${U.hrs(ac.nextDep - st.time)}` : 'now'}.</div>`;

      const restoreQ = S.restoreQuote(ac);
      const buttons = [
        can(['stored', 'idle']) ? `<button class="btn ${ac.status === 'stored' ? 'primary' : ''}" data-act="acHangar" data-arg="${ac.id}">${UI.icon.wrench} ${ac.status === 'stored' && ac.cond < 0.5 ? 'Restore in the hangar' : ac.painted === false ? 'Hangar · repaint' : 'Hangar'}</button>` : '',
        can(['stored']) && ac.cond < C.restoreTarget - 0.02 ? `<button class="btn ghost" data-act="acRestore" data-arg="${ac.id}">Hire contractors · ${U.money(restoreQ.cost)} · ${restoreQ.days}d</button>` : '',
        can(['stored']) && ac.cond >= 0.5 ? `<button class="btn" data-act="acFerry" data-arg="${ac.id}">Fly to ${al.hub}</button>` : '',
        `<button class="btn" data-act="acCabin" data-arg="${ac.id}">${UI.icon.seat} Cabin & service</button>`,
        can(['idle', 'stored']) && ac.cond < 0.92 && M.airports[ac.loc] ? `<button class="btn" data-act="acMaint" data-arg="${ac.id}">Heavy check · ${U.money(ty.price * 1e6 * C.maintCheckCostPct)}</button>` : '',
        can(['flying', 'ferry']) ? `<button class="btn" data-act="acFollow" data-arg="${ac.id}">${UI.icon.target} Follow</button>` : '',
        `<button class="btn ghost" data-act="acRename" data-arg="${ac.id}">Rename</button>`,
        can(['idle', 'stored', 'maint', 'retrofit', 'restoring']) ? `<button class="btn ghost danger" data-act="acSell" data-arg="${ac.id}">${ac.lease ? 'Return lease' : `Sell · ${U.money(val * C.sellFactor * (ac.status === 'stored' ? 0.8 : 1))}`}</button>` : '',
      ].filter(Boolean).join('');

      // Route assignment
      const d = UI.assignDraft && UI.assignDraft.acId === ac.id ? UI.assignDraft : (UI.assignDraft = { acId: ac.id, routeId: ac.routeId || '', freq: ac.freq || 0 });
      const rSel = d.routeId && findRoute(d.routeId);
      const maxF = rSel ? M.maxFreq(ty, U.distKm(M.airports[rSel.a], M.airports[rSel.b])) : 0;
      if (rSel && (!d.freq || d.freq > maxF)) d.freq = Math.max(1, Math.min(maxF, d.freq || Math.min(maxF, 7)));
      const routeOpts = st.routes.map((r) => { const chk = M.canFly(ty, M.airports[r.a], M.airports[r.b]); return `<option value="${r.id}" ${d.routeId === r.id ? 'selected' : ''} ${chk.ok ? '' : 'disabled'}>${r.a} ↔ ${r.b}${chk.ok ? '' : ` (${chk.why.split('(')[0].trim()})`}</option>`; }).join('');
      const assign = can(['ordered']) ? '' : `
        <h4>Route assignment</h4>
        <div class="box">
          ${st.routes.length ? `<div class="row gap"><select class="input sm grow" data-ch="asRoute"><option value="">Not assigned</option>${routeOpts}</select></div>
          ${rSel ? `<div style="margin-top:10px"><div class="row between small"><span>Frequency</span><b id="as-f">${d.freq}× weekly (${(d.freq / 7).toFixed(1)}/day)</b></div><input type="range" min="1" max="${Math.max(1, maxF)}" value="${d.freq}" data-in="asFreq"><div class="row between tiny muted"><span>1</span><span>max ${maxF} (aircraft utilisation)</span></div></div>` : ''}
          <div class="row end gap" style="margin-top:10px">${d.routeId !== (ac.routeId || '') || (rSel && d.freq !== ac.freq) ? `<button class="btn primary sm" data-act="asSave" data-arg="${ac.id}">Save assignment</button>` : '<span class="muted tiny">Up to date</span>'}</div>`
          : `<div class="row between gap"><span class="muted small">No routes yet.</span><button class="btn sm primary" data-act="go" data-arg="planner">Plan a route</button></div>`}
        </div>`;

      const cabinRows = C.classes.filter((c) => ac.cabin[c] && ac.cabin[c].n).map((c) => {
        const p = M.PRODUCTS[ac.cabin[c].product]; const q = M.classQuality(st, ac, c, dist, route ? [route.a, route.b] : []);
        return `<tr><td><span class="swatch" style="background:${C.classColor[c]}"></span>${C.className[c]}</td><td class="r mono">${ac.cabin[c].n}</td><td>${p.short}</td><td class="r">${U.stars(q)}</td></tr>`;
      }).join('');
      const am = ac.amen;
      const html = `
        <div class="hero" style="padding:12px 14px">
          <div class="row between top"><div><div class="name" style="font-size:20px">${UI.acName(ac)}</div><div class="sub">${ty.maker} ${ty.name} · ${typeLabel[ty.cat]} · MSN ${ac.msn}</div></div>${UI.statusChip(ac)}</div>
          ${UI.viewer(ac)}
        </div>
        <div style="margin-top:10px">${status}</div>
        <div class="row gap wrap" style="margin-top:10px">${buttons}</div>
        <h4>Airframe</h4>
        <div class="kpis">
          ${UI.kpi('Built', ac.built, `${M.age(ac, st.time).toFixed(1)} years old`)}
          ${UI.kpi('Condition', U.pct(ac.cond), UI.condBar(ac.cond))}
          ${UI.kpi(ac.lease ? 'Lease' : 'Value', ac.lease ? `${U.money(ac.lease)}/mo` : U.money(val), ac.lease ? 'monthly' : `paid ${U.money(ac.purchase || 0)}`)}
          ${UI.kpi('Hours', U.num(ac.hours), `${U.num(ac.cycles)} cycles`)}
          ${UI.kpi('Range', U.km(ty.range), `${ty.speed} km/h cruise`)}
          ${UI.kpi('Runway', `${U.num(ty.runway)} m`, `${U.num(ty.fuel)} kg/h fuel`)}
        </div>
        ${ac.ops.length ? `<div class="ops" style="margin-top:8px">Previously flew for ${ac.ops.map((o) => `<b>${U.esc(o)}</b>`).join(' → ')} → <b style="color:var(--gold)">${U.esc(al.name)}</b></div>` : ''}
        ${assign}
        <h4>Cabin · ${M.totalSeats(ac.cabin)} seats</h4>
        <div class="box"><table class="t"><tr><th>Class</th><th class="r">Seats</th><th>Seat</th><th class="r">Quality${route ? '' : ' (1,500 km)'}</th></tr>${cabinRows}</table>
          <div class="tiny muted" style="margin-top:8px">${M.IFE[am.ife].name} · ${M.WIFI[am.wifi].name} · ${am.power ? 'Power outlets' : 'No power'} · Bags ${am.bags === 'incl' ? 'included' : 'paid'}</div></div>
        <h4>With ${U.esc(al.name)}</h4>
        <div class="kpis">${UI.kpi('Flights', U.num(ac.stats.flights))}${UI.kpi('Passengers', U.num(ac.stats.pax))}${UI.kpi('Flight profit', UI.money(ac.stats.profit, true), 'before fixed costs')}</div>
        <h4>Logbook</h4>
        <div class="news">${ac.log.map((l) => `<div class="n"><span class="d">${U.fmtDay(l.t)}</span><span>${l.text}</span></div>`).join('')}</div>`;
      return { title: `${ac.reg} <small>${ty.name}</small>`, html, back: 'fleet' };
    },
  };
  IN.asRoute = (v) => { UI.assignDraft.routeId = v; UI.assignDraft.freq = 0; UI.render(); };
  IN.asFreq = (v) => { UI.assignDraft.freq = +v; const el = document.getElementById('as-f'); if (el) el.textContent = `${v}× weekly (${(v / 7).toFixed(1)}/day)`; const btn = document.querySelector('[data-act=asSave]'); if (!btn) { const box = el.closest('.box'); const end = box.querySelector('.row.end'); end.innerHTML = `<button class="btn primary sm" data-act="asSave" data-arg="${UI.assignDraft.acId}">Save assignment</button>`; } };
  A.asSave = (id) => { const d = UI.assignDraft; const res = S.assign(id, d.routeId, d.freq); if (UI.result(res, d.routeId ? 'Assignment saved' : 'Unassigned')) UI.assignDraft = null; UI.render(); };
  A.acRestore = (id) => { const ac = findAc(id); const q = S.restoreQuote(ac); UI.confirm('Restore aircraft', `Engineers at ${locLabel(ac.loc)} will overhaul ${ac.reg}: engines, gear, systems and interior. ${U.money(q.cost)}, ${q.days} days. When it's done it flies to your hub automatically.`, 'Start restoration', () => UI.result(S.restore(id), 'Restoration started')); };
  A.acFerry = (id) => UI.result(S.ferryTo(id, S.state.airline.hub), 'Ferry flight departing');
  A.acMaint = (id) => UI.result(S.maintenance(id), 'Sent for heavy check');
  A.acFollow = (id) => { BY.MP.select(id, true); UI.showCard('plane', id); };
  A.acSell = (id) => { const ac = findAc(id); UI.confirm(ac.lease ? 'Return to lessor' : 'Sell aircraft', ac.lease ? `Return ${ac.reg}. You'll pay a fee of two months' rent (${U.money(ac.lease * 2)}).` : `Sell ${ac.reg} on the open market. It's gone for good.`, ac.lease ? 'Return' : 'Sell', () => { UI.result(S.sell(id)); UI.open('fleet'); }, true); };
  A.acRename = (id) => {
    const ac = findAc(id);
    UI.modalOpen(`<h3>Name this aircraft</h3><p class="muted small">Airlines love naming their jets. Give ${ac.reg} a name.</p><input class="input" id="nick" maxlength="28" value="${U.esc(ac.nick || '')}" placeholder="e.g. Spirit of the Desert"><div class="row end gap" style="margin-top:14px"><button class="btn ghost" data-act="modalClose">Cancel</button><button class="btn primary" data-act="acRenameOk" data-arg="${id}">Save</button></div>`, 'small');
    setTimeout(() => document.getElementById('nick').focus(), 50);
  };
  A.acRenameOk = (id) => { S.rename(id, document.getElementById('nick').value.trim()); UI.modalClose(); };
  A.acCabin = (id) => UI.openCabin(id);
  A.acHangar = (id) => UI.openHangar(id);

  // ---------- Market ----------
  UI.mk = { tab: 'used', cat: 'all', sort: 'price', yard: '' };
  function listingCard(st, l) {
    const ty = M.types[l.typeId]; const yard = M.yards[l.yard];
    const age = U.gameDate(st.time).getUTCFullYear() - l.built;
    const airworthy = l.cond >= 0.5;
    return `<div class="item static listing">
      <div class="thumb">${UI.typeImage(ty, { old: true, oldSeed: l.msn, reg: '', name: '', cond: l.cond, stored: l.cond < 0.5 }, 'hero', 560, 250)}</div>
      <div class="row between gap"><div class="t1">${ty.name} <span class="muted" style="font-weight:500">· ${l.built}</span></div><div class="price">${U.money(l.price)}</div></div>
      <div class="t2">${typeLabel[ty.cat]} · parked at <b style="color:var(--amber)">${U.esc(yard.city)}</b> · ${age} yrs · ${U.num(l.hours)} h · ${U.num(l.cycles)} cycles</div>
      <div class="ops" style="margin:5px 0">${l.ops.map((o) => `ex-<b>${U.esc(o)}</b>`).join(' · ')}</div>
      <div class="row gap"><div class="grow">${UI.condBar(l.cond)}</div><span class="tiny ${airworthy ? 'muted' : ''}" style="${airworthy ? '' : 'color:var(--amber)'}">${U.pct(l.cond)} · ${airworthy ? 'airworthy' : 'not airworthy'}</span></div>
      <div class="row between gap" style="margin-top:8px">
        <span class="tiny muted">Cabin ${S.cabinString(l.cabin)} · restore ≈ ${U.money(l.restoreCost)} / ${l.restoreDays}d · ${U.km(ty.range)} range</span>
        <span class="row gap-s"><button class="btn sm ghost" data-act="mkView" data-arg="${l.yard}" title="Show on map">${UI.icon.globe}</button><button class="btn sm primary" data-act="mkBuy" data-arg="${l.id}" ${st.cash < l.price ? 'disabled' : ''}>Buy</button></span>
      </div></div>`;
  }
  function newCard(st, ty) {
    const price = ty.price * 1e6, lease = Math.round(price * C.leaseMonthlyPct / 1000) * 1000;
    const fuelSeat = ty.fuel / ty.units;
    return `<div class="item static">
      <div class="thumb">${UI.typeImage(ty, { reg: '' }, 'hero', 560, 250)}</div>
      <div class="row between gap"><div><div class="t1">${ty.maker} ${ty.name}</div><div class="t2">${typeLabel[ty.cat]} · ${ty.units}–${ty.maxSeats} seats · ${U.km(ty.range)}</div></div><div class="right"><div class="price" style="font:700 15px var(--font)">${U.money(price)}</div><div class="tiny muted">or ${U.money(lease)}/mo</div></div></div>
      <div class="facts" style="grid-template-columns:repeat(4,1fr)"><div><label>Cruise</label><b>${ty.speed}</b></div><div><label>Fuel/seat·h</label><b>${fuelSeat.toFixed(1)}kg</b></div><div><label>Runway</label><b>${U.num(ty.runway)}m</b></div><div><label>Delivery</label><b>${S.deliveryDays(ty)}d</b></div></div>
      <div class="row end gap"><button class="btn sm" data-act="mkLease" data-arg="${ty.id}" ${st.cash < lease ? 'disabled' : ''}>Lease · arrives in ${Math.round(C.leaseDeliveryDays * 24)}h</button><button class="btn sm primary" data-act="mkOrder" data-arg="${ty.id}" ${st.cash < price * C.orderDepositPct ? 'disabled' : ''}>Order · ${U.money(price * C.orderDepositPct)} deposit</button></div></div>`;
  }
  V.market = {
    live: false, wide: false,
    render(st) {
      const mk = UI.mk;
      const tabs = `<div class="seg" style="margin-bottom:10px"><button class="${mk.tab === 'used' ? 'on' : ''}" data-act="mkTab" data-arg="used">Boneyard · used</button><button class="${mk.tab === 'new' ? 'on' : ''}" data-act="mkTab" data-arg="new">New & lease</button></div>`;
      const cats = `<div class="seg" style="margin-bottom:10px">${['all', 'turboprop', 'regional', 'narrow', 'wide', 'jumbo'].map((c) => `<button class="${mk.cat === c ? 'on' : ''}" data-act="mkCat" data-arg="${c}">${c === 'all' ? 'All' : typeLabel[c].replace(' jet', '')}</button>`).join('')}</div>`;
      let html = tabs;
      if (mk.tab === 'used') {
        let list = st.listings.filter((l) => mk.cat === 'all' || M.types[l.typeId].cat === mk.cat).filter((l) => !mk.yard || l.yard === mk.yard);
        const sorts = { price: (a, b) => a.price - b.price, age: (a, b) => b.built - a.built, cond: (a, b) => b.cond - a.cond, size: (a, b) => M.types[b.typeId].units - M.types[a.typeId].units };
        list.sort(sorts[mk.sort]);
        html += `<div class="note" style="margin-bottom:10px">Retired airliners parked in desert storage. They're cheap, but most need restoring before they can fly, and older types burn more fuel. Stock changes over time.</div>${cats}
          <div class="row between gap" style="margin-bottom:8px"><select class="input sm" style="width:auto" data-ch="mkYard"><option value="">All storage yards</option>${BY_DATA.boneyards.map((y) => `<option value="${y.id}" ${mk.yard === y.id ? 'selected' : ''}>${U.esc(y.city)}</option>`).join('')}</select>
          <select class="input sm" style="width:auto" data-ch="mkSort">${[['price', 'Cheapest'], ['age', 'Newest'], ['cond', 'Best condition'], ['size', 'Largest']].map(([k, v]) => `<option value="${k}" ${mk.sort === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          <div class="list">${list.map((l) => listingCard(st, l)).join('') || '<div class="muted small">Nothing matching right now. Check back in a few days.</div>'}</div>`;
      } else {
        const list = BY_DATA.aircraft.filter((t) => t.newAvail && (mk.cat === 'all' || t.cat === mk.cat));
        html += `<div class="note" style="margin-bottom:10px">Factory-fresh aircraft: efficient and reliable, but expensive. Leasing gets you flying in a week with no big upfront cost. Ordering needs a 25% deposit; the rest is due on delivery.</div>${cats}<div class="list">${list.map((t) => newCard(st, t)).join('')}</div>`;
      }
      return { title: 'Aircraft market', html };
    },
  };
  A.mkTab = (t) => { UI.mk.tab = t; UI.render(); };
  A.mkCat = (c) => { UI.mk.cat = c; UI.render(); };
  IN.mkSort = (v) => { UI.mk.sort = v; UI.render(); };
  IN.mkYard = (v) => { UI.mk.yard = v; UI.render(); if (v) { const y = M.yards[v]; BY.MP.flyTo(y.lon, y.lat, 6); } };
  A.mkView = (y) => { const yard = M.yards[y]; BY.MP.flyTo(yard.lon, yard.lat, 12.5); UI.showCard('yard', y); };
  A.mkBuy = (id) => {
    const l = S.state.listings.find((x) => x.id === id); if (!l) return;
    const ty = M.types[l.typeId];
    UI.confirm(`Buy ${ty.name}`, `${l.built} ${ty.name}, ex-${l.ops[l.ops.length - 1]}, parked at ${M.yards[l.yard].city}. Price ${U.money(l.price)}. ${l.cond < 0.5 ? `It isn't airworthy yet: restore it yourself in the hangar, or hire contractors (about ${U.money(l.restoreCost)}, ${l.restoreDays} days).` : 'It can fly out right away, though restoring it first improves reliability and costs.'}`, `Buy for ${U.money(l.price)}`, () => { const r = S.buyUsed(id); if (UI.result(r)) { UI.open('fleet', r.ac.id); setTimeout(() => UI.openHangar(r.ac.id), 400); } });
  };
  A.mkLease = (id) => { const ty = M.types[id]; const lease = Math.round(ty.price * 1e6 * C.leaseMonthlyPct / 1000) * 1000; UI.confirm(`Lease a ${ty.name}`, `${U.money(lease)} per month, starting now. It's delivered to ${S.state.airline.hub} in ${Math.round(C.leaseDeliveryDays * 24)} hours. You can return it any time for a two-month fee.`, 'Sign lease', () => UI.result(S.orderNew(id, true))); };
  A.mkOrder = (id) => { const ty = M.types[id]; UI.confirm(`Order a ${ty.name}`, `Buy new from ${ty.maker} for ${U.money(ty.price * 1e6)}. ${U.money(ty.price * 1e6 * C.orderDepositPct)} deposit now, the rest on delivery in ${S.deliveryDays(ty)} days.`, 'Place order', () => UI.result(S.orderNew(id, false))); };

  // ---------- Routes ----------
  V.routes = {
    live: true,
    render(st, sub) {
      if (sub) return V.route.render(st, sub);
      let html = `<div class="row gap" style="margin-bottom:10px"><button class="btn primary" data-act="go" data-arg="planner">${UI.icon.plus} Plan new route</button><span class="muted small">${st.routes.length} routes</span></div>`;
      if (!st.routes.length) html += `<div class="note">No routes yet. Plan one to see demand, competition and projected profit before you commit.</div>`;
      html += `<div class="list">${st.routes.map((r) => {
        const a = M.airports[r.a], b = M.airports[r.b];
        const acs = st.fleet.filter((x) => x.routeId === r.id);
        const freq = acs.reduce((s, x) => s + x.freq, 0);
        const lf = r.last ? r.last.lf : 0;
        return `<button class="item" data-act="openRoute" data-arg="${r.id}">
          <div class="row between gap"><div class="t1"><span class="iata">${r.a}</span> <span class="muted">↔</span> <span class="iata">${r.b}</span> <span class="muted" style="font-weight:500">${U.esc(a.city)} – ${U.esc(b.city)}</span></div>${UI.spark(r.history, 64, 20)}</div>
          <div class="t2 row between gap"><span>${U.km(U.distKm(a, b))} · ${acs.length} aircraft · ${freq}×/wk</span><span>${r.last ? `${UI.money(r.last.profit, true)} last wk` : 'no results yet'}</span></div>
          <div class="row gap" style="margin-top:6px"><div class="grow">${UI.bar(lf, lf > 0.8 ? 'good' : lf > 0.6 ? 'warn' : 'bad')}</div><span class="tiny muted">${r.last ? `${U.pct(lf)} load` : ''}</span></div></button>`;
      }).join('')}</div>`;
      return { title: 'Routes', html };
    },
  };
  A.openRoute = (id) => { UI.open('routes', id); const r = findRoute(id); if (r) BY.MP.fitPair(M.airports[r.a], M.airports[r.b]); };

  V.route = {
    render(st, id) {
      const r = findRoute(id);
      if (!r) return { title: 'Route', html: '<div class="muted">Route closed.</div>', back: 'routes' };
      const a = M.airports[r.a], b = M.airports[r.b];
      const offer = M.routeOffer(st, r);
      const mk = M.market(st, r.a, r.b, offer, r.prices);
      const d = mk.dist;
      const acs = offer.acs;
      const cls = C.classes.filter((c) => offer.seats[c] > 0);
      const rows = C.classes.filter((c) => mk.demand[c] > 1 || offer.seats[c]).map((c) => {
        const k = mk.cls[c];
        return `<tr><td><span class="swatch" style="background:${C.classColor[c]}"></span>${C.classShort[c]}</td><td class="r">${U.num(mk.demand[c])}</td><td class="r">${U.num(k.seats)}</td><td class="r">${k.seats ? U.pct(k.share) : '—'}</td><td class="r">${k.seats ? U.num(k.pax) : '—'}</td><td class="r">${k.seats ? `${U.pct(k.pax / k.seats)}` : '—'}</td></tr>`;
      }).join('');
      const rivals = mk.rivals.map((rv) => {
        const sh = mk.cls.Y.rivalShares.find((x) => x.code === rv.code);
        return `<tr><td><span class="swatch" style="background:${rv.color}"></span>${U.esc(rv.name)}</td><td class="r">${rv.freq}</td><td class="r">$${Math.round(mk.cls.Y.ref * rv.priceIdx)}</td><td class="r">${U.stars(rv.q.Y)}</td><td class="r">${sh ? U.pct(sh.share) : '—'}</td></tr>`;
      }).join('');
      const youY = `<tr class="you"><td><span class="swatch" style="background:var(--brand)"></span><b>${U.esc(st.airline.name)}</b></td><td class="r">${offer.freq}</td><td class="r">$${Math.round(r.prices.Y || mk.cls.Y.ref)}</td><td class="r">${offer.seats.Y ? U.stars(offer.q.Y) : '—'}</td><td class="r">${offer.seats.Y ? U.pct(mk.cls.Y.share) : '—'}</td></tr>`;
      const fares = cls.map((c) => {
        const ref = Math.round(mk.cls[c].ref);
        return `<div class="row between gap" style="padding:5px 0"><span class="small"><span class="swatch" style="background:${C.classColor[c]}"></span>${C.className[c]}</span><span class="row gap-s"><span class="tiny muted">market $${ref}</span><input class="input sm mono" style="width:92px;text-align:right" type="number" min="1" step="1" value="${Math.round(r.prices[c] || ref)}" data-ch="routeFare" data-arg="${r.id}:${c}"></span></div>`;
      }).join('');
      const slots = [r.a, r.b].filter((x) => M.airports[x].slot > 0).map((x) => `<div class="row between small" style="padding:3px 0"><span><span class="iata">${x}</span> <span class="tag l${M.airports[x].slot}">SLOT ${M.airports[x].slot}</span></span><span>${M.slotsNeeded(st, x)} used / ${M.slotsOwned(st, x)} owned</span></div>`).join('') || '<div class="muted small">Neither airport needs slots.</div>';
      const free = st.fleet.filter((x) => !x.routeId && x.status !== 'ordered' && M.canFly(M.type(x), a, b).ok);
      const html = `
        <div class="hero" style="padding:14px">
          <div class="fl" style="margin:2px 0 6px"><div class="ap">${r.a}<small>${U.esc(a.city)}</small></div><div class="prog"><i style="width:100%;opacity:.5"></i></div><div class="ap r">${r.b}<small>${U.esc(b.city)}</small></div></div>
          <div class="row between small"><span class="muted">${U.km(d)} · ~${U.hrs(M.blockTime(M.types.A20N, d))} block</span><span>${UI.spark(r.history, 120, 22)}</span></div>
        </div>
        <div class="kpis four" style="margin-top:10px">
          ${UI.kpi('Last week', r.last ? UI.money(r.last.profit, true) : '—')}${UI.kpi('Load', r.last ? U.pct(r.last.lf) : '—')}${UI.kpi('Pax', r.last ? U.num(r.last.pax) : '—')}${UI.kpi('Flights', `${offer.freq * 2}`, 'per week')}
        </div>
        <h4>Market · weekly, each direction</h4>
        <div class="box"><table class="t"><tr><th>Class</th><th class="r">Demand</th><th class="r">Your seats</th><th class="r">Share</th><th class="r">Pax</th><th class="r">Load</th></tr>${rows}</table></div>
        <h4>Competition in economy</h4>
        <div class="box">${mk.rivals.length ? `<table class="t"><tr><th>Airline</th><th class="r">Flights/wk</th><th class="r">Fare</th><th class="r">Product</th><th class="r">Share</th></tr>${youY}${rivals}</table>` : '<div class="small">No competition. You have this market to yourself.</div>'}</div>
        ${cls.length ? `<h4>Fares · one way</h4><div class="box">${fares}<div class="row end gap" style="margin-top:6px"><button class="btn sm ghost" data-act="routeAuto" data-arg="${r.id}:0.9">Undercut</button><button class="btn sm ghost" data-act="routeAuto" data-arg="${r.id}:1">Match market</button><button class="btn sm ghost" data-act="routeAuto" data-arg="${r.id}:1.12">Premium</button></div></div>` : ''}
        <h4>Aircraft on this route</h4>
        <div class="list">${acs.map((x) => `<button class="item" data-act="openAc" data-arg="${x.id}"><div class="row between gap"><span>${UI.acName(x)} <span class="muted">${M.type(x).name}</span></span><span class="row gap-s">${UI.statusChip(x)}<span class="mono small">${x.freq}×/wk</span></span></div><div class="t2">${S.cabinString(x.cabin)}</div></button>`).join('') || '<div class="muted small">No aircraft assigned. This route is dormant.</div>'}</div>
        ${free.length ? `<div class="row gap" style="margin-top:8px"><select class="input sm grow" id="addac">${free.map((x) => `<option value="${x.id}">${x.reg} · ${M.type(x).name} · max ${M.maxFreq(M.type(x), d)}×/wk</option>`).join('')}</select><button class="btn sm" data-act="routeAddAc" data-arg="${r.id}">Add aircraft</button></div>` : ''}
        <h4>Slots</h4><div class="box">${slots}</div>
        <div class="row end" style="margin-top:16px"><button class="btn danger sm" data-act="routeClose" data-arg="${r.id}">Close route</button></div>`;
      return { title: `${r.a} ↔ ${r.b}`, html, back: 'routes' };
    },
  };
  IN.routeFare = (v, el) => { const [id, c] = el.dataset.arg.split(':'); const p = {}; p[c] = Math.max(1, +v); S.setPrices(id, p); };
  A.routeAuto = (arg) => {
    const [id, f] = arg.split(':'); const r = findRoute(id); const st = S.state;
    const a = M.airports[r.a], b = M.airports[r.b]; const d = U.distKm(a, b);
    const rv = M.rivalsFor(st, a, b); const p = {};
    for (const c of C.classes) { const rc = rv.filter((x) => x.classes.includes(c)); const idx = rc.length ? rc.reduce((s, x) => s + x.priceIdx, 0) / rc.length : 1; p[c] = Math.round(M.refFare(c, d) * idx * +f); }
    S.setPrices(id, p); UI.toast('Fares updated', 'good');
  };
  A.routeAddAc = (rid) => {
    const sel = document.getElementById('addac'); const ac = findAc(sel.value); const r = findRoute(rid);
    const max = M.maxFreq(M.type(ac), U.distKm(M.airports[r.a], M.airports[r.b]));
    const st = S.state;
    let f = max;
    for (const e of [r.a, r.b]) { const ap = M.airports[e]; if (ap.slot > 0) f = Math.min(f, M.slotsOwned(st, e) - M.slotsNeeded(st, e)); }
    if (f < 1) return UI.toast(`No free slots. Buy more in the Slots panel.`, 'bad');
    UI.result(S.assign(ac.id, rid, f), `${ac.reg} assigned at ${f}× weekly`);
  };
  A.routeClose = (id) => { const r = findRoute(id); UI.confirm('Close route', `Stop flying ${r.a} ↔ ${r.b}? The aircraft will be unassigned. You keep your slots.`, 'Close route', () => { S.deleteRoute(id); UI.open('routes'); }, true); };

  // ---------- Slots & lounges ----------
  V.airports = {
    live: false,
    render(st) {
      const set = new Set([st.airline.hub, ...Object.keys(st.slots), ...st.routes.flatMap((r) => [r.a, r.b]), ...Object.keys(st.lounges)]);
      const list = [...set].map((x) => M.airports[x]).filter(Boolean).sort((a, b) => (b.iata === st.airline.hub) - (a.iata === st.airline.hub) || b.slot - a.slot || b.traffic - a.traffic);
      const html = `<div class="note" style="margin-bottom:12px">Busy airports ration take-off and landing rights. Every weekly round trip uses one slot at each slot-controlled end. Level 0 airports are free to use. Lounges lift business and first class quality on routes that touch them.</div>
        <div class="list">${list.map((a) => {
          const owned = M.slotsOwned(st, a.iata), used = M.slotsNeeded(st, a.iata), pool = M.slotPool(st, a.iata), price = M.slotPrice(a.iata);
          return `<div class="item static"><div class="row between gap"><div class="t1"><span class="iata">${a.iata}</span> ${U.esc(a.city)} ${a.iata === st.airline.hub ? UI.chip('Hub', 'amber') : ''}</div><span class="tag l${a.slot}">SLOT ${a.slot}</span></div>
            <div class="t2">${U.esc(a.name)} · ${a.traffic.toFixed(1)}M pax/yr</div>
            ${a.slot > 0 ? `<div class="row between gap" style="margin-top:8px"><div class="small">${used} used of <b>${owned}</b> owned · ${pool === Infinity ? '' : `${pool} on offer · `}${U.money(price)} each</div>
              <span class="row gap-s"><button class="btn sm ghost" data-act="slotSell" data-arg="${a.iata}" ${owned - used < 7 ? 'disabled' : ''}>−7</button><button class="btn sm" data-act="slotBuy" data-arg="${a.iata}:7" ${st.cash < price * 7 || pool < 7 ? 'disabled' : ''}>+7</button><button class="btn sm" data-act="slotBuy" data-arg="${a.iata}:14" ${st.cash < price * 14 || pool < 14 ? 'disabled' : ''}>+14</button></span></div>
              <div style="margin-top:6px">${UI.bar(owned ? used / owned : 0, used >= owned ? 'warn' : 'brand')}</div>` : '<div class="small muted" style="margin-top:6px">No slot restrictions.</div>'}
            <div class="row between gap" style="margin-top:8px"><span class="small">${st.lounges[a.iata] ? `${UI.icon.star.replace('<svg', '<svg style="width:13px;height:13px;display:inline;vertical-align:-2px;color:var(--gold)"')} Lounge open · ${U.money(C.loungeWeekly)}/wk` : '<span class="muted">No lounge</span>'}</span>
              ${st.lounges[a.iata] ? `<button class="btn sm ghost" data-act="loungeClose" data-arg="${a.iata}">Close</button>` : `<button class="btn sm ghost" data-act="loungeBuild" data-arg="${a.iata}" ${st.cash < C.loungeCost ? 'disabled' : ''}>Build lounge · ${U.money(C.loungeCost)}</button>`}</div></div>`;
        }).join('')}</div>`;
      return { title: 'Slots & lounges', html };
    },
  };
  A.slotBuy = (arg) => { const [x, n] = arg.split(':'); UI.result(S.buySlots(x, +n)); };
  A.slotSell = (x) => UI.result(S.sellSlots(x, 7), 'Sold 7 slots');
  A.loungeBuild = (x) => UI.confirm(`Lounge at ${x}`, `Build a premium lounge for ${U.money(C.loungeCost)} plus ${U.money(C.loungeWeekly)} a week. Business and first class passengers on routes touching ${x} rate you higher.`, 'Build lounge', () => UI.result(S.buildLounge(x)));
  A.loungeClose = (x) => UI.confirm(`Close lounge at ${x}`, 'The build cost is not refunded.', 'Close', () => S.closeLounge(x), true);

  // ---------- Rivals ----------
  V.rivals = {
    live: false,
    render(st) {
      const agg = {};
      for (const r of st.routes) {
        const off = M.routeOffer(st, r);
        const mk = M.market(st, r.a, r.b, off, r.prices);
        for (const rv of mk.rivals) {
          const g = agg[rv.code] = agg[rv.code] || { rv, routes: [], freq: 0, share: 0 };
          g.routes.push(`${r.a}–${r.b}`); g.freq += rv.freq;
          const sh = mk.cls.Y.rivalShares.find((x) => x.code === rv.code); g.share += sh ? sh.share : 0;
        }
      }
      const list = Object.values(agg).sort((a, b) => b.routes.length - a.routes.length || b.freq - a.freq);
      const moves = st.news.filter((n) => n.kind === 'warn').slice(0, 8);
      const hubRivals = BY_DATA.airlines.filter((a) => a.hubs.includes(st.airline.hub));
      let html = '';
      if (!list.length) html += `<div class="note" style="margin-bottom:10px">Once you fly routes, the airlines you compete with show up here, along with how they react to you.</div>`;
      if (hubRivals.length) html += `<h4>Home-hub incumbents</h4><div class="box small">${hubRivals.map((a) => `<div class="row between" style="padding:3px 0"><span><span class="swatch" style="background:${a.color}"></span>${U.esc(a.name)}</span><span class="muted">${alType[a.type]}</span></div>`).join('')}</div>`;
      if (list.length) html += `<h4>Head to head</h4><div class="list">${list.map((g) => {
        const rv = g.rv; const al = M.airlines[rv.code];
        return `<div class="item static"><div class="row between gap"><div class="t1"><span class="swatch" style="background:${rv.color}"></span>${U.esc(rv.name)}</div>${UI.chip(alType[rv.type] || 'Carrier', rv.type === 'fsc' ? 'blue' : rv.type === 'hybrid' ? '' : 'amber')}</div>
          <div class="t2">${al ? `Hubs ${al.hubs.slice(0, 5).join(', ')}` : 'Various carriers'} · fares ×${rv.priceIdx.toFixed(2)}</div>
          <div class="row between small" style="margin-top:6px"><span>Economy ${U.stars(rv.q.Y)}</span><span>${rv.q.J ? `Business ${U.stars(rv.q.J)}` : '<span class="muted">No business class</span>'}</span></div>
          <div class="tiny muted" style="margin-top:6px">Meets you on ${g.routes.length} route${g.routes.length > 1 ? 's' : ''}: <span class="mono">${g.routes.slice(0, 6).join(' · ')}</span> · ${g.freq} flights/wk</div></div>`;
      }).join('')}</div>`;
      if (moves.length) html += `<h4>Recent moves</h4><div class="news">${moves.map((n) => `<div class="n warn"><span class="d">${U.fmtDay(n.t)}</span><span>${n.text}</span></div>`).join('')}</div>`;
      return { title: 'Rivals', html };
    },
  };

  // ---------- Finance ----------
  V.finance = {
    live: true,
    render(st) {
      const last = st.history[st.history.length - 1];
      const lim = M.creditLimit(st), rate = M.loanRate(st);
      const debt = st.loans.reduce((s, l) => s + l.balance, 0);
      let breakdown = '<div class="muted small">Your first weekly results will appear here.</div>';
      if (last) {
        const revs = [['Tickets', last.rev.tickets], ['Ancillary', last.rev.ancillary]];
        const costs = [['Fuel', last.costs.fuel], ['Crew', last.costs.crew], ['Maintenance', last.costs.maint], ['Airport & nav fees', last.costs.fees], ['Catering & Wi-Fi', last.costs.service], ['Sales & distribution', last.costs.distribution], ['Leases', last.costs.leases], ['Fleet overhead', last.costs.fleet], ['Head office', last.costs.hq], ['Lounges', last.costs.lounges], ['Interest', last.costs.interest], ['Incidents', last.costs.incidents]].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
        const mx = Math.max(...revs.map((x) => x[1]), ...costs.map((x) => x[1]), 1);
        const line = (n, v, col) => `<div class="hbar"><span>${n}</span><div class="track"><i style="width:${(v / mx) * 100}%;background:${col}"></i></div><span class="v">${U.money(v)}</span></div>`;
        breakdown = `<div class="box">${revs.map(([n, v]) => line(n, v, 'var(--good)')).join('')}<div class="sep" style="margin:8px 0"></div>${costs.map(([n, v]) => line(n, v, 'var(--bad)')).join('')}
          <div class="sep" style="margin:8px 0"></div><div class="row between"><b>Operating result</b><b class="${last.profit >= 0 ? 'pos' : 'neg'}">${U.money(last.profit, { sign: true })}</b></div>
          ${last.capex ? `<div class="row between small muted" style="margin-top:4px"><span>Investment (aircraft, slots, cabins)</span><span>${U.money(last.capex)}</span></div>` : ''}</div>`;
      }
      const html = `
        <div class="kpis">${UI.kpi('Cash', UI.money(st.cash))}${UI.kpi('Net worth', U.money(M.netWorth(st)))}${UI.kpi('Debt', U.money(debt), `${st.loans.length} loan${st.loans.length === 1 ? '' : 's'}`)}</div>
        <h4>Weekly operating result</h4>${profitChart(st.history, 130)}
        <h4>Cash balance</h4>${cashChart(st.history)}
        <h4>Last week${last ? ` · week ${last.idx + 1}` : ''}</h4>${breakdown}
        <h4>Bank</h4>
        <div class="box">
          <div class="row between small"><span>Credit available</span><b>${U.money(lim)}</b></div>
          <div class="row between small" style="margin-top:2px"><span>Interest rate</span><b>${(rate * 100).toFixed(2)}%</b></div>
          <div class="tiny muted" style="margin:6px 0 10px">Five-year loans, repaid weekly. Your rate improves with reputation, and your limit grows with fleet value and profit.</div>
          <div class="row gap wrap">${[5e6, 10e6, 25e6, 50e6, 100e6].map((v) => `<button class="btn sm" data-act="loanTake" data-arg="${v}" ${v > lim ? 'disabled' : ''}>+${U.money(v)}</button>`).join('')}</div>
          ${st.loans.length ? `<table class="t" style="margin-top:12px"><tr><th>Loan</th><th class="r">Balance</th><th class="r">Rate</th><th class="r">Weekly</th><th></th></tr>${st.loans.map((l) => `<tr><td>${U.money(l.principal)}</td><td class="r">${U.money(l.balance)}</td><td class="r">${(l.rate * 100).toFixed(1)}%</td><td class="r">${U.money(l.payment)}</td><td class="r"><button class="btn sm ghost" data-act="loanRepay" data-arg="${l.id}" ${st.cash < l.balance ? 'disabled' : ''}>Repay</button></td></tr>`).join('')}</table>` : ''}
        </div>`;
      return { title: 'Finance', html };
    },
    after: () => UI.bindCharts(),
  };
  A.loanTake = (v) => UI.result(S.takeLoan(+v));
  A.loanRepay = (id) => UI.result(S.repayLoan(id));

  // ---------- Settings ----------
  V.settings = {
    render(st) {
      const t = (key, label, desc) => `<label class="toggle"><span><b style="font-weight:600">${label}</b><br><span class="muted small">${desc}</span></span><input type="checkbox" data-ch="setToggle" data-arg="${key}" ${st.settings[key] ? 'checked' : ''}></label>`;
      const html = `
        ${t('autoMaint', 'Automatic heavy checks', 'Pull worn aircraft from service for maintenance before they get unreliable.')}
        ${t('ambient', 'Show rival traffic', "Draw other airlines' flights on the globe.")}
        ${t('runAway', 'Keep flying while away', 'When you come back, catch up on the time you missed (up to two game weeks).')}
        <h4>Save game</h4>
        <div class="row gap wrap"><button class="btn sm" data-act="saveExport">Export save</button><button class="btn sm" data-act="saveImport">Import save</button><button class="btn sm" data-act="saveNow">Save now</button></div>
        <h4>Danger zone</h4>
        <button class="btn danger sm" data-act="newGame">Start a new airline</button>
        <h4>Controls</h4>
        <div class="small muted">Space: pause / resume · 1–4: game speed · Esc: close · Click airports, planes and boneyards on the globe for details.</div>
        <h4>About</h4>
        <div class="small muted">Boneyard is a fan-made airline management game. Airline names are used for flavour only. Satellite imagery © Esri, Maxar, Earthstar Geographics.</div>
        <h4>3D aircraft</h4>
        <div class="small muted">Aircraft models by car66254, AF267 (jsong.js.us), Dave Love (Tyler_Dave) and mudkipz321 on Sketchfab, licensed CC BY 4.0, repainted at runtime. Full list in <a href="CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a>.</div>`;
      return { title: 'Settings', html };
    },
  };
  IN.setToggle = (v, el) => { S.state.settings[el.dataset.arg] = v; S.save(); };
  A.saveNow = () => { S.save(); UI.toast('Saved', 'good'); };
  A.saveExport = () => {
    UI.modalOpen(`<h3>Export save</h3><p class="muted small">Copy this text somewhere safe. Paste it into Import on any browser to continue.</p><textarea class="input" style="height:180px;padding:10px;font:11px var(--mono)" readonly onclick="this.select()">${U.esc(S.exportSave())}</textarea><div class="row end" style="margin-top:12px"><button class="btn" data-act="modalClose">Done</button></div>`);
  };
  A.saveImport = () => {
    UI.modalOpen(`<h3>Import save</h3><p class="muted small">Paste an exported save. Your current airline will be replaced.</p><textarea class="input" id="imp" style="height:180px;padding:10px;font:11px var(--mono)"></textarea><div class="row end gap" style="margin-top:12px"><button class="btn ghost" data-act="modalClose">Cancel</button><button class="btn primary" data-act="saveImportOk">Import</button></div>`);
  };
  A.saveImportOk = () => { try { S.importSave(document.getElementById('imp').value); location.reload(); } catch (e) { UI.toast('That doesn\'t look like a Boneyard save', 'bad'); } };
  A.newGame = () => UI.confirm('Start over?', 'Your current airline, fleet and money will be gone for good.', 'Start a new airline', () => { S.reset(); location.reload(); }, true);

  // ---------- Map cards ----------
  UI.onAirport = function (iata) {
    if (UI.panel === 'planner' && UI.plannerPick) { UI.plannerPick(iata); return; }
    UI.showCard('airport', iata);
  };
  UI.cards.airport = function (st, iata) {
    const ap = M.airports[iata]; if (!ap) return '';
    const hub = M.airports[st.airline.hub];
    const isHub = iata === st.airline.hub;
    const d = isHub ? 0 : U.distKm(hub, ap);
    const dem = isHub ? null : M.demand(st, hub, ap);
    const based = BY_DATA.airlines.filter((a) => a.hubs.includes(iata));
    const routes = st.routes.filter((r) => r.a === iata || r.b === iata);
    const existing = !isHub && st.routes.find((r) => M.pairKey(r.a, r.b) === M.pairKey(hub.iata, iata));
    return `<div class="big">${ap.iata}</div><div class="cap-line">${U.esc(ap.name)}<br><span class="muted">${U.esc(ap.city)}, ${ap.country}</span></div>
      <div class="facts"><div><label>Traffic</label><b>${ap.traffic.toFixed(1)}M</b></div><div><label>Runway</label><b>${U.num(ap.runway)}m</b></div><div><label>Slots</label><b>L${ap.slot}${ap.slot ? ` · ${M.slotsOwned(st, iata)}` : ''}</b></div></div>
      ${dem ? `<div class="small row between"><span class="muted">From ${hub.iata}</span><span>${U.km(d)} · <b>${U.num(dem.total)}</b> pax/wk each way</span></div>` : '<div class="small muted">This is your hub.</div>'}
      ${based.length ? `<div class="tiny muted" style="margin-top:6px">Based here: ${based.map((a) => `<span class="swatch" style="background:${a.color}"></span>${U.esc(a.name)}`).join(', ')}</div>` : ''}
      ${routes.length ? `<div class="tiny" style="margin-top:6px">Your routes: <span class="mono">${routes.map((r) => `${r.a}–${r.b}`).join(' · ')}</span></div>` : ''}
      <div class="row gap wrap" style="margin-top:12px">
        ${existing ? `<button class="btn sm" data-act="openRoute" data-arg="${existing.id}">View ${hub.iata}–${iata}</button>` : !isHub ? `<button class="btn sm primary" data-act="planFromCard" data-arg="${hub.iata}:${iata}">Plan ${hub.iata} → ${iata}</button>` : `<button class="btn sm primary" data-act="planFromCard" data-arg="${iata}:">Plan route from hub</button>`}
        ${!isHub && routes.length ? `<button class="btn sm" data-act="planFromCard" data-arg="${iata}:">Plan from ${iata}</button>` : ''}
        ${isHub || routes.length ? `<button class="btn sm" data-act="cardTerminal" data-arg="${iata}">Walk the terminal</button>` : ''}
      </div>`;
  };
  A.cardTerminal = (x) => { UI.hideCard(); UI.openTerminal(x); };
  A.planFromCard = (arg) => { const [a, b] = arg.split(':'); UI.hideCard(); UI.openPlanner(a, b || null); };
  UI.cards.plane = function (st, id) {
    const ac = findAc(id); if (!ac) return '';
    const ty = M.type(ac);
    if (!ac.flight) {
      return `<div class="big" style="font-size:22px">${ac.reg}</div><div class="cap-line">${ty.name} · on the ground at ${ac.loc}</div><div class="row gap" style="margin-top:12px"><button class="btn sm" data-act="cardAc" data-arg="${ac.id}">Aircraft details</button></div>`;
    }
    const f = ac.flight, frac = U.clamp((st.time - f.dep) / (f.arr - f.dep), 0, 1);
    const cruise = ty.cat === 'turboprop' ? 25000 : ty.aisles === 2 ? 37000 : 35000;
    const alt = frac < 0.07 ? cruise * frac / 0.07 : frac > 0.93 ? cruise * (1 - frac) / 0.07 : cruise;
    const gs = frac < 0.07 || frac > 0.93 ? Math.round(ty.speed * 0.62) : Math.round(ty.speed * (0.98 + 0.04 * Math.sin(st.time)));
    const pax = f.pax ? C.classes.filter((c) => f.pax[c]).map((c) => `${f.pax[c]}${c}`).join(' · ') : '';
    const following = BY.MP.follow === id;
    return `<div class="row gap">${UI.tail(st.airline.color, st.airline.color2, st.airline.code, 38)}<div><div class="big" style="font-size:22px">${ac.reg}</div><div class="cap-line" style="margin:0">${ty.name}${ac.nick ? ` · “${U.esc(ac.nick)}”` : ''}</div></div></div>
      <div class="fl"><div class="ap">${f.from}<small>${U.esc(M.loc(f.from).city)}</small></div><div class="prog"><i style="width:${frac * 100}%"></i>${UI.icon.fleet.replace('<svg', `<svg style="left:${frac * 100}%"`)}</div><div class="ap r">${f.to}<small>${U.esc(M.loc(f.to).city)}</small></div></div>
      <div class="facts"><div><label>Altitude</label><b>${alt > 18000 ? `FL${Math.round(alt / 1000) * 10}` : `${U.num(Math.round(alt / 100) * 100)} ft`}</b></div><div><label>Speed</label><b>${gs} km/h</b></div><div><label>Arrives</label><b>${U.hrs(Math.max(0, f.arr - st.time))}</b></div></div>
      <div class="small row between"><span class="muted">${f.ferry ? 'Ferry flight, no passengers' : `${pax}`}</span><span>${f.ferry ? '' : `${U.money(f.rev)} tickets`}</span></div>
      <div class="row gap" style="margin-top:12px"><button class="btn sm ${following ? 'primary' : ''}" data-act="cardFollow" data-arg="${ac.id}">${UI.icon.target} ${following ? 'Following' : 'Follow'}</button><button class="btn sm" data-act="cardAc" data-arg="${ac.id}">Aircraft details</button></div>`;
  };
  A.cardFollow = (id) => { const on = BY.MP.follow === id; BY.MP.select(id, !on); if (!on) { const ac = findAc(id); const pp = BY.MP.planePos(S.state, ac); if (pp) BY.MP.map.flyTo({ center: pp.p, zoom: Math.max(5, BY.MP.map.getZoom()), duration: 900 }); } UI.renderCard(); };
  A.cardAc = (id) => UI.open('fleet', id);
  UI.cards.yard = function (st, id) {
    const y = M.yards[id]; const here = st.listings.filter((l) => l.yard === id);
    const mine = st.fleet.filter((a) => a.loc === id && ['stored', 'restoring'].includes(a.status));
    return `<div class="big" style="font-size:20px;color:var(--amber)">BONEYARD</div><div class="cap-line">${U.esc(y.name)}<br><span class="muted">${U.esc(y.city)} · ${y.climate}</span></div>
      <div class="small" style="margin-top:10px">${here.length} airframe${here.length === 1 ? '' : 's'} for sale${mine.length ? ` · ${mine.length} of yours parked here` : ''}</div>
      <div class="list" style="margin-top:8px">${here.slice(0, 4).map((l) => `<div class="row between small"><span>${M.types[l.typeId].name} <span class="muted">${l.built}</span></span><b>${U.money(l.price)}</b></div>`).join('')}</div>
      <div class="row gap" style="margin-top:12px"><button class="btn sm primary" data-act="yardBrowse" data-arg="${id}">Browse listings</button></div>`;
  };
  A.yardBrowse = (id) => { UI.mk.tab = 'used'; UI.mk.yard = id; UI.hideCard(); UI.open('market'); };

  UI.welcomeBack = function (away) {
    const h = away.hours;
    UI.modalOpen(`<div class="modal-head"><div><h2>Welcome back</h2><div class="sub">While you were away, ${U.hrs(h).replace(/ 0?0m$/, 'h').replace('h h', 'h')} of game time passed (${(h / 24).toFixed(1)} days).</div></div></div>
      <div class="kpis">${UI.kpi('Cash change', UI.money(away.cash, true))}${UI.kpi('Flights flown', U.num(away.flights))}${UI.kpi('Passengers', U.num(away.pax))}</div>
      <div class="modal-foot"><span class="muted small grow">Check the newsroom in HQ for what happened.</span><button class="btn primary" data-act="modalClose">Back to work</button></div>`, 'small');
  };
})();
