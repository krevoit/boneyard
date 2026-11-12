// Route planner: pick a pair, see demand & rivals, choose aircraft, fares and slots, project the economics.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI, MP = BY.MP;
  const pl = UI.pl = { a: null, b: null, acId: null, freq: 7, prices: {}, q: '' };

  UI.openPlanner = function (a, b) {
    const st = S.state;
    pl.a = a || st.airline.hub; pl.b = b || null; pl.q = ''; pl.acId = null; pl.prices = {}; pl.freq = 7;
    UI.open('planner');
    syncMap(true);
  };
  UI.plannerPick = function (iata) {
    if (iata === pl.a) return;
    pl.b = iata; pl.prices = {}; pl.q = '';
    UI.render(); syncMap(true);
  };

  function eligible(st) {
    return st.fleet.filter((ac) => !ac.routeId).map((ac) => {
      const ty = M.type(ac);
      const chk = pl.b ? M.canFly(ty, M.airports[pl.a], M.airports[pl.b]) : { ok: true };
      return { ac, ty, chk };
    });
  }
  function pickDefault(st) {
    if (pl.acId && st.fleet.find((a) => a.id === pl.acId && !a.routeId)) return;
    const el = eligible(st).filter((x) => x.chk.ok);
    const best = el.find((x) => x.ac.status === 'idle') || el[0];
    pl.acId = best ? best.ac.id : null;
  }
  function syncMap(fit) {
    const st = S.state;
    MP.setPlan(pl.a, pl.b);
    const ac = pl.acId && st.fleet.find((x) => x.id === pl.acId);
    MP.setRange(pl.a, ac ? M.type(ac).range : 0);
    if (fit && pl.a && pl.b) MP.fitPair(M.airports[pl.a], M.airports[pl.b]);
    else if (fit && pl.a) { const a = M.airports[pl.a]; MP.flyTo(a.lon, a.lat, 2.6); }
  }

  function suggestions(st) {
    const a = M.airports[pl.a];
    const ac = pl.acId && st.fleet.find((x) => x.id === pl.acId);
    const ty = ac ? M.type(ac) : null;
    const flown = new Set(st.routes.filter((r) => r.a === pl.a || r.b === pl.a).map((r) => (r.a === pl.a ? r.b : r.a)));
    const out = [];
    for (const b of M.airportList) {
      if (b.iata === pl.a || flown.has(b.iata)) continue;
      const d = U.distKm(a, b);
      if (d < 250) continue;
      if (ty && !M.canFly(ty, a, b).ok) continue;
      if (!ty && d > 7000) continue;
      const dem = M.demand(st, a, b);
      const rv = M.rivalsFor(st, a, b);
      const rf = rv.reduce((s, r) => s + r.freq, 0);
      const score = dem.total / (1 + rf / 8) * (1 + (b.slot === 0 ? 0.2 : 0));
      out.push({ b, d, dem, rv, rf, score });
    }
    return out.sort((x, y) => y.score - x.score).slice(0, 10);
  }

  function results(st) {
    const ac = pl.acId && st.fleet.find((x) => x.id === pl.acId);
    if (!ac) return '<div class="note warn">Pick an aircraft above to see projected economics. Need one? Visit the Market.</div>';
    const ty = M.type(ac);
    const a = M.airports[pl.a], b = M.airports[pl.b];
    const d = U.distKm(a, b);
    const max = M.maxFreq(ty, d);
    pl.freq = U.clamp(pl.freq, 1, Math.max(1, max));
    const pr = M.project(st, pl.a, pl.b, [{ ac, freq: pl.freq }], pl.prices);
    // Slots
    let slotCost = 0, slotOk = true;
    const slotRows = [pl.a, pl.b].map((x) => {
      const ap = M.airports[x];
      if (!ap.slot) return '';
      const need = M.slotsNeeded(st, x) + pl.freq, own = M.slotsOwned(st, x), buy = Math.max(0, need - own), pool = M.slotPool(st, x);
      const cost = buy * M.slotPrice(x); slotCost += cost; if (buy > pool) slotOk = false;
      return `<div class="row between small" style="padding:3px 0"><span><span class="iata">${x}</span> <span class="tag l${ap.slot}">SLOT ${ap.slot}</span></span><span>${buy ? `buy <b>${buy}</b> × ${U.money(M.slotPrice(x))} = <b>${U.money(cost)}</b>${buy > pool ? ` <span class="neg">(only ${pool} available)</span>` : ''}` : `<span class="pos">covered</span> (${own} owned)`}</span></div>`;
    }).join('');
    const cls = C.classes.filter((c) => ac.cabin[c] && ac.cabin[c].n);
    const rows = cls.map((c) => {
      const k = pr.market.cls[c];
      const seats = ac.cabin[c].n * pl.freq;
      return `<tr><td><span class="swatch" style="background:${C.classColor[c]}"></span>${C.classShort[c]}</td><td class="r">${U.num(k.demand)}</td><td class="r">${U.pct(k.share)}</td><td class="r">${U.num(Math.min(k.captured, seats))}/${U.num(seats)}</td><td class="r ${k.captured / seats > 0.98 ? 'pos' : ''}">${U.pct(Math.min(1, k.captured / seats))}</td></tr>`;
    }).join('');
    const totalCost = slotCost;
    const affordable = st.cash >= totalCost;
    const status = ac.status === 'idle' ? '' : ac.status === 'stored' && ac.cond < 0.5 ? '<div class="note warn" style="margin-top:8px">This aircraft is still in the boneyard and not airworthy. It starts flying once it\'s restored and ferried in.</div>' : ac.status === 'ordered' ? `<div class="note" style="margin-top:8px">Starts once it's delivered (${U.fmtDay(ac.readyAt)}).</div>` : ['stored', 'restoring'].includes(ac.status) ? '<div class="note" style="margin-top:8px">It ferries over from storage as soon as it can.</div>' : '';
    return `
      <div class="row between small"><span>Frequency</span><b id="pl-fv">${pl.freq}× weekly · ${(pl.freq / 7).toFixed(1)} per day</b></div>
      <input type="range" min="1" max="${Math.max(1, max)}" value="${pl.freq}" data-ch="plFreq" data-in="plFreqLive">
      <div class="row between tiny muted"><span>1</span><span>${U.hrs(M.blockTime(ty, d))} block · max ${max}× weekly for one ${ty.name}</span></div>
      <h4>Projected · per week, each direction</h4>
      <div class="box"><table class="t"><tr><th>Class</th><th class="r">Demand</th><th class="r">Share</th><th class="r">Pax/seats</th><th class="r">Load</th></tr>${rows}</table></div>
      <div class="kpis four" style="margin-top:8px">${UI.kpi('Revenue', U.money(pr.revenue))}${UI.kpi('Costs', U.money(pr.cost))}${UI.kpi('Profit', UI.money(pr.profit, true), 'per week')}${UI.kpi('Load', U.pct(pr.lf))}</div>
      ${pr.lf < 0.55 ? '<div class="note warn" style="margin-top:8px">Low projected load. Try fewer flights, lower fares, a smaller aircraft or a better cabin.</div>' : pr.lf > 0.97 ? '<div class="note good" style="margin-top:8px">Demand outstrips your seats. Fares could go up, or add frequency.</div>' : ''}
      ${slotRows ? `<h4>Slots</h4><div class="box">${slotRows}</div>` : ''}
      ${status}
      <button class="btn primary block" style="margin-top:14px;height:42px" data-act="plLaunch" ${!slotOk || !affordable ? 'disabled' : ''}>Launch ${pl.a} ↔ ${pl.b}${slotCost ? ` · ${U.money(slotCost)} slots` : ''}</button>
      ${!affordable ? '<div class="tiny neg center" style="margin-top:6px">Not enough cash for the slots.</div>' : ''}`;
  }

  UI.views.planner = {
    wide: true,
    render(st) {
      pickDefault(st);
      const hub = st.airline.hub;
      const fromOpts = [...new Set([hub, ...st.routes.flatMap((r) => [r.a, r.b]), pl.a])].filter(Boolean);
      const a = M.airports[pl.a], b = pl.b && M.airports[pl.b];
      let html = `<div class="grid2">
        <div><label class="field">From</label><select class="input" data-ch="plA">${fromOpts.map((x) => `<option value="${x}" ${x === pl.a ? 'selected' : ''}>${x} · ${U.esc(M.airports[x].city)}</option>`).join('')}</select></div>
        <div><label class="field">To</label><input class="input" data-in="plQ" placeholder="${b ? `${b.iata} · ${U.esc(b.city)}` : 'Search, or click the globe'}" value="${U.esc(pl.q)}" autocomplete="off"></div>
      </div><div class="search-res" id="pl-res-search"></div>`;
      const ok = eligible(st);
      const acOpts = ok.map(({ ac, ty, chk }) => `<option value="${ac.id}" ${pl.acId === ac.id ? 'selected' : ''} ${chk.ok ? '' : 'disabled'}>${ac.reg} · ${ty.name} · ${S.cabinString(ac.cabin)}${chk.ok ? (ac.status !== 'idle' ? ` · ${ac.status}` : '') : ` · ${chk.why.split('(')[0].trim()}`}</option>`).join('');
      html += `<div style="margin-top:10px"><label class="field">Aircraft</label>${ok.length ? `<div class="row gap"><select class="input grow" data-ch="plAc">${acOpts}</select><button class="btn" data-act="plCabin" title="Edit cabin">${UI.icon.seat}</button></div>` : `<div class="note warn">All your aircraft are busy, or you have none. <a href="#" data-act="go" data-arg="market">Visit the market</a>.</div>`}</div>`;

      if (!b) {
        const sug = suggestions(st);
        html += `<h4>Opportunities from ${pl.a}</h4><div class="list">${sug.map((s) => `<button class="item" data-act="plSetB" data-arg="${s.b.iata}"><div class="row between gap"><div class="t1"><span class="iata">${s.b.iata}</span> ${U.esc(s.b.city)} <span class="tag l${s.b.slot}">L${s.b.slot}</span></div><span class="small"><b>${U.num(s.dem.total)}</b> <span class="muted">pax/wk</span></span></div>
          <div class="t2 row between"><span>${U.km(s.d)} · ${s.rv.length ? `${s.rv.length} rival${s.rv.length > 1 ? 's' : ''}, ${s.rf} flights/wk` : '<span class="pos">no competition</span>'}</span><span>${s.rv.slice(0, 4).map((r) => `<span class="swatch" style="background:${r.color}" title="${U.esc(r.name)}"></span>`).join('')}</span></div></button>`).join('')}</div>`;
        return { title: 'Plan a route', html, keepScroll: false };
      }

      const existing = st.routes.find((r) => M.pairKey(r.a, r.b) === M.pairKey(pl.a, pl.b));
      const d = U.distKm(a, b);
      const dem = M.demand(st, a, b);
      const rv = M.rivalsFor(st, a, b);
      html += `<div class="hero" style="padding:12px 14px;margin-top:12px">
        <div class="fl" style="margin:0 0 6px"><div class="ap">${a.iata}<small>${U.esc(a.city)}</small></div><div class="prog"><i style="width:100%;opacity:.5"></i></div><div class="ap r">${b.iata}<small>${U.esc(b.city)}</small></div></div>
        <div class="row between small"><span>${U.km(d)}</span><span><b>${U.num(dem.total)}</b> passengers/week each way</span></div></div>`;
      if (existing) {
        html += `<div class="note" style="margin-top:10px">You already fly ${pl.a} ↔ ${pl.b}. Add aircraft or change fares from the route page.</div><button class="btn block" style="margin-top:8px" data-act="openRoute" data-arg="${existing.id}">Open route</button>`;
        return { title: 'Plan a route', html };
      }
      const demRows = C.classes.filter((c) => dem[c] > 1).map((c) => `<div class="hbar" style="grid-template-columns:96px 1fr 60px"><span><span class="swatch" style="background:${C.classColor[c]}"></span>${C.classShort[c]}</span><div class="track"><i style="width:${(dem[c] / dem.total) * 100}%;background:${C.classColor[c]}"></i></div><span class="v">${U.num(dem[c])}</span></div>`).join('');
      const rivRows = rv.map((r) => `<tr><td><span class="swatch" style="background:${r.color}"></span>${U.esc(r.name)}</td><td class="r">${r.freq}</td><td class="r">$${Math.round(M.refFare('Y', d) * r.priceIdx)}</td><td class="r">${U.stars(r.q.Y)}</td><td>${r.classes.join(' ')}</td></tr>`).join('');
      html += `<h4>Demand by class</h4><div class="box">${demRows}<div class="tiny muted" style="margin-top:6px">${a.country === b.country ? 'Domestic' : a.region === b.region ? 'Regional' : 'Intercontinental'} · business ${U.pct((a.biz + b.biz) / 2)} · leisure ${U.pct((a.tour + b.tour) / 2)}</div></div>
        <h4>Competition</h4><div class="box">${rv.length ? `<table class="t"><tr><th>Airline</th><th class="r">Flights/wk</th><th class="r">Eco fare</th><th class="r">Eco</th><th>Classes</th></tr>${rivRows}</table>` : '<div class="small pos">Nobody flies this route. It\'s all yours.</div>'}</div>`;

      const ac = pl.acId && st.fleet.find((x) => x.id === pl.acId);
      if (ac) {
        const sug = M.suggestFares(st, pl.a, pl.b);
        const cls = C.classes.filter((c) => ac.cabin[c] && ac.cabin[c].n);
        for (const c of cls) if (!pl.prices[c]) pl.prices[c] = sug[c];
        html += `<h4>Fares · one way</h4><div class="box">${cls.map((c) => `<div class="row between gap" style="padding:4px 0"><span class="small"><span class="swatch" style="background:${C.classColor[c]}"></span>${C.className[c]}</span><span class="row gap-s"><span class="tiny muted">market $${Math.round(M.refFare(c, d))}</span><input class="input sm mono" style="width:92px;text-align:right" type="number" min="1" value="${Math.round(pl.prices[c])}" data-ch="plPrice" data-arg="${c}"></span></div>`).join('')}
          <div class="row end gap" style="margin-top:6px"><button class="btn sm ghost" data-act="plAuto" data-arg="0.88">Undercut</button><button class="btn sm ghost" data-act="plAuto" data-arg="1">Match</button><button class="btn sm ghost" data-act="plAuto" data-arg="1.12">Premium</button></div></div>`;
      }
      html += `<div id="pl-res" style="margin-top:12px">${results(st)}</div>`;
      return { title: 'Plan a route', html };
    },
  };

  function updateResults() { const el = document.getElementById('pl-res'); if (el) el.innerHTML = results(S.state); }
  UI.inputs.plA = (v) => { pl.a = v; if (pl.b === v) pl.b = null; pl.prices = {}; UI.render(); syncMap(true); };
  UI.inputs.plAc = (v) => { pl.acId = v; pl.prices = {}; UI.render(); syncMap(false); };
  UI.inputs.plFreq = (v) => { pl.freq = +v; updateResults(); };
  UI.inputs.plFreqLive = (v) => { const el = document.getElementById('pl-fv'); if (el) el.textContent = `${v}× weekly · ${(v / 7).toFixed(1)} per day`; };
  UI.inputs.plPrice = (v, el) => { pl.prices[el.dataset.arg] = Math.max(1, +v); updateResults(); };
  UI.inputs.plQ = (v) => {
    pl.q = v;
    const box = document.getElementById('pl-res-search'); if (!box) return;
    const q = v.trim().toLowerCase();
    if (q.length < 2) { box.innerHTML = ''; return; }
    const a = M.airports[pl.a];
    const res = M.airportList.filter((x) => x.iata !== pl.a && (x.iata.toLowerCase() === q || x.city.toLowerCase().includes(q) || x.name.toLowerCase().includes(q) || x.country.toLowerCase() === q))
      .sort((x, y) => (y.iata.toLowerCase() === q) - (x.iata.toLowerCase() === q) || y.traffic - x.traffic).slice(0, 8);
    box.innerHTML = res.map((x) => `<button data-act="plSetB" data-arg="${x.iata}"><b>${x.iata}</b><span>${U.esc(x.city)} <span class="muted">· ${U.esc(x.name)}</span></span><small>${U.km(U.distKm(a, x))}</small></button>`).join('') || '<div class="muted small" style="padding:8px 10px">No match</div>';
  };
  UI.actions.plSetB = (x) => UI.plannerPick(x);
  UI.actions.plCabin = () => { if (pl.acId) UI.openCabin(pl.acId, () => { pl.prices = {}; UI.render(); }); };
  UI.actions.plAuto = (f) => {
    const st = S.state; const a = M.airports[pl.a], b = M.airports[pl.b]; const d = U.distKm(a, b);
    const rv = M.rivalsFor(st, a, b);
    for (const c of C.classes) { const rc = rv.filter((x) => x.classes.includes(c)); const idx = rc.length ? rc.reduce((s, x) => s + x.priceIdx, 0) / rc.length : 1; pl.prices[c] = Math.round(M.refFare(c, d) * idx * +f); }
    UI.render();
  };
  UI.actions.plLaunch = () => {
    const st = S.state;
    for (const x of [pl.a, pl.b]) {
      const ap = M.airports[x]; if (!ap.slot) continue;
      const buy = Math.max(0, M.slotsNeeded(st, x) + pl.freq - M.slotsOwned(st, x));
      if (buy) { const r = S.buySlots(x, buy); if (!UI.result(r)) return; }
    }
    const route = S.createRoute(pl.a, pl.b, Object.assign({}, pl.prices));
    const res = S.assign(pl.acId, route.id, pl.freq);
    if (!UI.result(res)) return;
    MP.setPlan(); MP.setRange();
    UI.open('routes', route.id);
    MP.fitPair(M.airports[route.a], M.airports[route.b]);
  };
})();
