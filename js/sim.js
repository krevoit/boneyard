// Simulation: game state, player actions, flight scheduling, weekly settlement, rivals and events.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M;
  const S = { state: null, listeners: {} };

  S.on = (ev, fn) => ((S.listeners[ev] = S.listeners[ev] || []).push(fn));
  S.emit = (ev, data) => (S.listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });

  const REG = { US: ['N', 'n'], GB: ['G-', 'l'], DE: ['D-', 'l'], FR: ['F-', 'l'], ES: ['EC-', 'l'], PT: ['CS-', 'l'], IT: ['I-', 'l'], NL: ['PH-', 'l'], IE: ['EI-', 'l'], CA: ['C-', 'l'], AU: ['VH-', 'l'], NZ: ['ZK-', 'l'], JP: ['JA', 'j'], CN: ['B-', 'd'], HK: ['B-H', 'l2'], SG: ['9V-', 'l'], AE: ['A6-', 'l'], QA: ['A7-', 'l'], IN: ['VT-', 'l'], BR: ['PR-', 'l'], MX: ['XA-', 'l'], CH: ['HB-', 'l'], AT: ['OE-', 'l'], SE: ['SE-', 'l'], NO: ['LN-', 'l'], DK: ['OY-', 'l'], FI: ['OH-', 'l'], IS: ['TF-', 'l'], TR: ['TC-', 'l'], ZA: ['ZS-', 'l'], KR: ['HL', 'd'], TH: ['HS-', 'l'], MY: ['9M-', 'l'], ID: ['PK-', 'l'], PH: ['RP-C', 'd'], AR: ['LV-', 'l'], CL: ['CC-', 'l'], CO: ['HK-', 'd'], PE: ['OB-', 'd'], GR: ['SX-', 'l'], PL: ['SP-', 'l'], BE: ['OO-', 'l'], SA: ['HZ-', 'l'], EG: ['SU-', 'l'], MA: ['CN-', 'l'], KE: ['5Y-', 'l'], ET: ['ET-', 'l'], NG: ['5N-', 'l'], IL: ['4X-', 'l'] };
  const LET = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  function makeReg(state) {
    const hub = M.airports[state.airline.hub];
    const [pre, mode] = REG[hub.country] || ['Z-', 'l'];
    const code = state.airline.code.toUpperCase();
    for (let i = 0; i < 500; i++) {
      let r;
      const L = () => LET[Math.floor(Math.random() * LET.length)];
      if (mode === 'n') r = `N${100 + Math.floor(Math.random() * 899)}${code}`;
      else if (mode === 'j') r = `JA${String(Math.floor(Math.random() * 99)).padStart(2, '0')}${code[0]}${L()}`;
      else if (mode === 'd') r = `${pre}${1000 + Math.floor(Math.random() * 8999)}`;
      else if (mode === 'l2') r = `${pre}${L()}${L()}`;
      else r = `${pre}${code[0]}${L()}${L()}`.slice(0, pre.length + 3);
      if (!state.fleet.some((a) => a.reg === r)) return r;
    }
    return pre + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  function news(state, text, kind = 'info', toast = false) {
    state.news.unshift({ t: state.time, text, kind });
    if (state.news.length > 120) state.news.length = 120;
    S.emit('news', { text, kind, toast });
  }
  S.news = (text, kind, toast) => news(S.state, text, kind, toast);

  function log(ac, state, text) {
    ac.log.unshift({ t: state.time, text });
    if (ac.log.length > 50) ac.log.length = 50;
  }

  function freshWeek(idx) {
    return { idx, rev: { tickets: 0, ancillary: 0 }, cost: { fuel: 0, crew: 0, maint: 0, fees: 0, service: 0, distribution: 0, fleet: 0, leases: 0, hq: 0, lounges: 0, interest: 0, incidents: 0 }, pax: 0, flights: 0, seats: 0, capex: 0, qSum: 0, qN: 0, onTime: 0, deps: 0 };
  }

  // ---------- New game ----------
  S.newGame = function ({ name, code, color, color2, hub, difficulty }) {
    const diff = C.difficulties[difficulty] || C.difficulties.standard;
    const state = {
      v: C.version, seed: Math.floor(Math.random() * 1e9),
      time: 0, speed: C.defaultSpeed, savedAt: Date.now(),
      airline: { name, code: code.toUpperCase(), color, color2, hub, difficulty, founded: 0 },
      cash: diff.cash, reputation: 50,
      fleet: [], routes: [], slots: {}, slotPool: {}, lounges: {}, loans: [],
      listings: [], rivalAdj: {}, events: [], fuelPrice: C.fuelPriceStart,
      week: freshWeek(0), history: [], news: [],
      stats: { flights: 0, pax: 0, revenue: 0 },
      settings: { autoMaint: true, ambient: true, labels: true, runAway: true },
      tutorial: { step: 0, dismissed: false },
      nextId: 1,
    };
    const hubAp = M.airports[hub];
    if (hubAp.slot > 0) {
      state.slots[hub] = 14;
      news(state, `New-entrant rules grant ${name} 14 free weekly slots at ${hub}.`, 'good');
    }
    S.state = state;
    refreshListings(state, true);
    news(state, `${name} is founded at ${hubAp.name}, ${hubAp.city}, with ${U.money(state.cash)} in the bank.`, 'good');
    news(state, `Fresh airframes have arrived at the storage yards. Check Market → Boneyard for bargains.`, 'info');
    return state;
  };

  // ---------- Market listings ----------
  function genListing(state, r) {
    const pool = BY_DATA.aircraft.filter((t) => t.used[0] <= U.gameDate(state.time).getUTCFullYear() - 2);
    const weights = pool.map((t) => (t.newAvail ? 0.6 : 1.4) * (t.cat === 'jumbo' ? 0.5 : 1));
    let x = r() * weights.reduce((a, b) => a + b, 0), type = pool[0];
    for (let i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) { type = pool[i]; break; } }
    const yr = U.gameDate(state.time).getUTCFullYear();
    const hi = Math.min(type.used[1], yr - 2);
    const built = Math.floor(type.used[0] + r() * (hi - type.used[0] + 1));
    const age = yr - built;
    const cond = U.clamp(0.24 + r() * 0.5 - age * 0.004, 0.18, 0.8);
    const cyclesPerHour = { turboprop: 1.1, regional: 0.75, narrow: 0.6, wide: 0.17, jumbo: 0.14 }[type.cat];
    const hours = Math.round(age * (2600 + r() * 1400));
    const yards = type.aisles === 2 ? ['VCV', 'MZJ', 'TEV', 'ASP', 'ROW', 'LDE', 'MHV'] : ['VCV', 'MZJ', 'ROW', 'TEV', 'GBA', 'MHV', 'LDE', 'ASP', 'CHR'];
    const yard = U.pick(r, yards.filter((y) => M.yards[y]));
    const ops = [];
    const nOps = 1 + Math.floor(r() * Math.min(3, 1 + age / 8));
    while (ops.length < nOps) { const o = U.pick(r, BY_DATA.prevOperators); if (!ops.includes(o)) ops.push(o); }
    const cabin = M.defaultCabin(type);
    if (r() < 0.4 && type.aisles === 1) { delete cabin.J; cabin.Y.product = U.pick(r, ['Y29', 'Y30']); M.fillEconomy(cabin, type); }
    const amen = M.defaultAmenities(type);
    amen.ife = age > 14 ? 'none' : type.aisles === 2 ? 'seatback' : 'none';
    amen.wifi = age > 10 ? 'none' : 'paid';
    amen.power = age < 10 && amen.power;
    const val = type.price * 1e6 * Math.pow(0.935, age) * (0.55 + 0.45 * cond);
    const price = Math.round(val * (0.42 + r() * 0.16) / 1e4) * 1e4;
    const gap = Math.max(0, C.restoreTarget - cond);
    const restoreCost = Math.round((type.price * 1e6 * gap * 0.11 + M.totalSeats(cabin) * 900) / 1e4) * 1e4;
    const restoreDays = Math.round((C.contractorDays[0] + gap * (C.contractorDays[1] - C.contractorDays[0]) / 0.7) * 2) / 2;
    return {
      id: U.uid('L'), typeId: type.id, built, cond, hours, cycles: Math.round(hours * cyclesPerHour), yard, ops,
      msn: String(Math.floor(500 + r() * 9000 + (built - 1990) * 120)), cabin, amen, price, restoreCost, restoreDays, listedAt: state.time,
    };
  }
  function refreshListings(state, full) {
    const r = U.rng(state.seed + Math.floor(state.time * 7));
    if (full) state.listings = [];
    state.listings = state.listings.filter((l) => !(r() < 0.025 && state.time - l.listedAt > 72));
    while (state.listings.length < 18) state.listings.push(genListing(state, r));
  }

  // ---------- Money helpers ----------
  function spend(state, amount, cat = 'capex') {
    state.cash -= amount;
    if (cat === 'capex') state.week.capex += amount;
    else state.week.cost[cat] = (state.week.cost[cat] || 0) + amount;
  }
  const afford = (state, amt) => state.cash >= amt;
  S.err = (msg) => ({ ok: false, msg });

  // ---------- Fleet actions ----------
  function newAircraft(state, type, extra) {
    return Object.assign({
      id: 'a' + state.nextId++, typeId: type.id, reg: makeReg(state), nick: '', built: U.gameDate(state.time).getUTCFullYear(),
      cond: 1, hours: 0, cycles: 0, status: 'idle', loc: state.airline.hub, lease: 0, purchase: 0,
      cabin: M.defaultCabin(type), amen: M.defaultAmenities(type), routeId: null, freq: 0,
      flight: null, nextDep: 0, lastDepA: null, readyAt: 0, log: [], ops: [], msn: String(Math.floor(10000 + Math.random() * 9000)),
      stats: { flights: 0, pax: 0, revenue: 0, profit: 0 }, acquired: state.time,
    }, extra || {});
  }

  S.buyUsed = function (listingId) {
    const st = S.state; const l = st.listings.find((x) => x.id === listingId);
    if (!l) return S.err('Listing no longer available');
    if (!afford(st, l.price)) return S.err('Not enough cash');
    const type = M.types[l.typeId];
    spend(st, l.price);
    const ac = newAircraft(st, type, {
      built: l.built, cond: l.cond, hours: l.hours, cycles: l.cycles, status: 'stored', loc: l.yard, purchase: l.price, painted: false,
      cabin: JSON.parse(JSON.stringify(l.cabin)), amen: JSON.parse(JSON.stringify(l.amen)), ops: l.ops.slice(), msn: l.msn,
    });
    log(ac, st, `Built ${l.built} (MSN ${l.msn}). Previously flew for ${l.ops.join(', ')}.`);
    log(ac, st, `Bought out of storage at ${M.yards[l.yard].city} for ${U.money(l.price)}.`);
    st.fleet.push(ac);
    st.listings = st.listings.filter((x) => x.id !== listingId);
    news(st, `${st.airline.name} buys a ${l.built} ${type.name} (ex-${l.ops[l.ops.length - 1]}) from ${M.yards[l.yard].city}.`, 'good', true);
    S.emit('change');
    return { ok: true, ac };
  };

  S.restore = function (acId) {
    const st = S.state; const ac = st.fleet.find((a) => a.id === acId); if (!ac) return S.err('No aircraft');
    const q = S.restoreQuote(ac);
    if (!afford(st, q.cost)) return S.err('Not enough cash');
    spend(st, q.cost);
    ac.status = 'restoring'; ac.readyAt = st.time + q.days * 24; ac.restoreTo = C.restoreTarget;
    log(ac, st, `Restoration started at ${M.loc(ac.loc).city}: ${q.days} days, ${U.money(q.cost)}.`);
    S.emit('change');
    return { ok: true };
  };
  S.deliveryDays = (type) => Math.max(2, Math.round(type.delivery * C.orderDelayScale));
  S.restoreQuote = function (ac) {
    const type = M.type(ac); const gap = Math.max(0, C.restoreTarget - ac.cond);
    return { cost: Math.round((type.price * 1e6 * gap * 0.11 + M.totalSeats(ac.cabin) * 900) / 1e4) * 1e4, days: Math.round((C.contractorDays[0] + gap * (C.contractorDays[1] - C.contractorDays[0]) / 0.7) * 2) / 2 };
  };

  S.orderNew = function (typeId, lease) {
    const st = S.state; const type = M.types[typeId];
    const price = type.price * 1e6;
    if (lease) {
      const monthly = Math.round(price * C.leaseMonthlyPct / 1000) * 1000;
      if (!afford(st, monthly)) return S.err('Need one month of lease payments as a deposit');
      spend(st, monthly, 'leases');
      const ac = newAircraft(st, type, { status: 'ordered', lease: monthly, readyAt: st.time + C.leaseDeliveryDays * 24, loc: st.airline.hub });
      ac.built = U.gameDate(st.time).getUTCFullYear() - Math.floor(Math.random() * 2);
      log(ac, st, `Leased from a lessor at ${U.money(monthly)}/month.`);
      st.fleet.push(ac);
      news(st, `${st.airline.name} signs a lease for a ${type.name}, arriving in ${Math.round(C.leaseDeliveryDays * 24)} hours.`, 'good', true);
    } else {
      const dep = price * C.orderDepositPct;
      if (!afford(st, dep)) return S.err(`Need ${U.money(dep)} deposit`);
      spend(st, dep);
      const ac = newAircraft(st, type, { status: 'ordered', readyAt: st.time + S.deliveryDays(type) * 24, purchase: price, balanceDue: price - dep, loc: st.airline.hub });
      log(ac, st, `Ordered new from ${type.maker}. ${U.money(dep)} deposit paid.`);
      st.fleet.push(ac);
      news(st, `${st.airline.name} orders a brand-new ${type.name} from ${type.maker}. Delivery in ${S.deliveryDays(type).toFixed(0)} days.`, 'good', true);
    }
    S.emit('change');
    return { ok: true };
  };

  S.sell = function (acId) {
    const st = S.state; const ac = st.fleet.find((a) => a.id === acId); if (!ac) return S.err('No aircraft');
    if (ac.status === 'flying' || ac.status === 'ferry') return S.err('Wait until it lands');
    if (ac.status === 'ordered') return S.err('Not delivered yet');
    if (ac.lease) {
      const fee = ac.lease * 2;
      spend(st, fee, 'leases');
      news(st, `${ac.reg} returned to its lessor (${U.money(fee)} return fee).`, 'info', true);
    } else {
      const v = M.value(ac, st.time) * C.sellFactor * (ac.status === 'stored' ? 0.8 : 1);
      st.cash += v; st.week.capex -= v;
      news(st, `${ac.reg} sold for ${U.money(v)}.`, 'info', true);
    }
    st.fleet = st.fleet.filter((a) => a.id !== acId);
    S.emit('change');
    return { ok: true };
  };

  S.rename = function (acId, nick) { const ac = S.state.fleet.find((a) => a.id === acId); if (ac) { ac.nick = nick.slice(0, 28); S.emit('change'); } };

  S.retrofitQuote = function (ac, cabin, amen) {
    const type = M.type(ac);
    let cost = 0, changed = false;
    for (const c of C.classes) {
      const o = ac.cabin[c] || { n: 0 }, n = cabin[c] || { n: 0 };
      if (!n.n && !o.n) continue;
      if (o.product !== n.product) { cost += (n.n || 0) * M.PRODUCTS[n.product || 'Y30'].cost; if (n.n || o.n) changed = true; }
      else if (n.n > o.n) { cost += (n.n - o.n) * M.PRODUCTS[n.product].cost; changed = true; }
      else if (n.n !== o.n) { cost += (o.n - n.n) * 300; changed = true; }
    }
    const seats = M.totalSeats(cabin);
    if (amen.ife !== ac.amen.ife) { changed = true; cost += amen.ife === 'seatback' ? seats * M.IFE.seatback.capexSeat : M.IFE[amen.ife].capex; }
    if (amen.wifi !== ac.amen.wifi && ac.amen.wifi === 'none') { changed = true; cost += M.WIFI[amen.wifi].capex; }
    else if (amen.wifi !== ac.amen.wifi) changed = true;
    if (amen.power && !ac.amen.power) { changed = true; cost += seats * 650; }
    const hard = cost > 0;
    if (hard) cost += C.retrofitLabor;
    const soft = JSON.stringify(amen.meal) !== JSON.stringify(ac.amen.meal) || amen.bags !== ac.amen.bags;
    return { cost: Math.round(cost), days: hard ? C.retrofitDays + Math.min(0.75, cost / 2e7) : 0, changed: changed || soft, hard };
  };
  S.retrofit = function (acId, cabin, amen) {
    const st = S.state; const ac = st.fleet.find((a) => a.id === acId); if (!ac) return S.err('No aircraft');
    const type = M.type(ac);
    const units = M.cabinUnits(cabin, type);
    if (units > type.units + 0.01) return S.err('Cabin is over capacity');
    if (M.totalSeats(cabin) > type.maxSeats) return S.err('Exceeds exit limit');
    if (M.totalSeats(cabin) < 1) return S.err('Add at least one seat');
    const q = S.retrofitQuote(ac, cabin, amen);
    if (!afford(st, q.cost)) return S.err('Not enough cash');
    spend(st, q.cost);
    const apply = () => {
      ac.cabin = JSON.parse(JSON.stringify(cabin)); ac.amen = JSON.parse(JSON.stringify(amen));
      if (q.hard) { ac.prevStatus = ac.status === 'stored' ? 'stored' : 'idle'; ac.status = 'retrofit'; ac.readyAt = st.time + q.days * 24; }
      log(ac, st, `Cabin reconfigured: ${S.cabinString(ac.cabin)}${q.cost ? ` (${U.money(q.cost)})` : ''}.`);
    };
    if (ac.status === 'flying' || ac.status === 'ferry') { ac.pendingRetrofit = { cabin, amen, hard: q.hard, days: q.days, cost: q.cost }; log(ac, st, 'Cabin retrofit booked for after landing.'); }
    else if (ac.status === 'ordered' || ac.status === 'restoring') { ac.cabin = JSON.parse(JSON.stringify(cabin)); ac.amen = JSON.parse(JSON.stringify(amen)); log(ac, st, `Cabin specified: ${S.cabinString(ac.cabin)}.`); }
    else apply();
    S.emit('change');
    return { ok: true, q };
  };
  S.cabinString = (cabin) => C.classes.filter((c) => cabin[c] && cabin[c].n).map((c) => `${cabin[c].n}${c}`).join(' · ');

  S.maintenance = function (acId) {
    const st = S.state; const ac = st.fleet.find((a) => a.id === acId); if (!ac) return S.err('No aircraft');
    if (!['idle', 'stored'].includes(ac.status)) return S.err('Aircraft must be on the ground and free');
    const type = M.type(ac);
    const cost = type.price * 1e6 * C.maintCheckCostPct;
    spend(st, cost, 'maint');
    ac.prevStatus = ac.status;
    ac.status = 'maint'; ac.readyAt = st.time + C.maintCheckDays * 24; ac.maintTo = Math.min(0.97, ac.cond + 0.35);
    log(ac, st, `Heavy maintenance check started (${U.money(cost)}).`);
    S.emit('change');
    return { ok: true };
  };

  S.ferryTo = function (acId, dest) {
    const st = S.state; const ac = st.fleet.find((a) => a.id === acId); if (!ac) return S.err('No aircraft');
    if (ac.cond < 0.5) return S.err('Not airworthy. Restore it first.');
    if (!['idle', 'stored'].includes(ac.status)) return S.err('Aircraft busy');
    startFerry(st, ac, dest);
    S.emit('change');
    return { ok: true };
  };

  function startFerry(st, ac, dest) {
    const from = M.loc(ac.loc), to = M.loc(dest);
    const type = M.type(ac);
    let d = U.distKm(from, to);
    let block = M.blockTime(type, d);
    if (d > type.range) block += 1.5 * Math.floor(d / type.range);
    const fuel = type.fuel * block * st.fuelPrice;
    const crew = C.pilotHourly[type.cat] * 2 * block;
    spend(st, fuel, 'fuel'); spend(st, crew, 'crew');
    ac.status = 'ferry';
    ac.flight = { from: ac.loc, to: dest, dep: st.time, arr: st.time + block, ferry: true };
    log(ac, st, `Ferry flight ${ac.loc} → ${dest}.`);
  }

  // ---------- Routes ----------
  S.createRoute = function (a, b, prices) {
    const st = S.state;
    const key = M.pairKey(a, b);
    let route = st.routes.find((r) => M.pairKey(r.a, r.b) === key);
    if (route) { route.prices = Object.assign(route.prices, prices); return route; }
    route = { id: 'r' + st.nextId++, a, b, prices: Object.assign({}, prices), created: st.time, week: { pax: 0, seats: 0, revenue: 0, cost: 0, flights: 0 }, last: null, history: [] };
    st.routes.push(route);
    news(st, `${st.airline.name} launches ${a} ↔ ${b} (${M.airports[a].city} – ${M.airports[b].city}).`, 'good', true);
    S.emit('change');
    return route;
  };
  S.deleteRoute = function (routeId) {
    const st = S.state;
    for (const ac of st.fleet) if (ac.routeId === routeId) { ac.routeId = null; ac.freq = 0; }
    const r = st.routes.find((x) => x.id === routeId);
    st.routes = st.routes.filter((x) => x.id !== routeId);
    if (r) news(st, `${r.a} ↔ ${r.b} has been discontinued.`, 'info', true);
    S.emit('change');
  };
  S.setPrices = function (routeId, prices) { const r = S.state.routes.find((x) => x.id === routeId); if (r) { r.prices = Object.assign(r.prices, prices); S.emit('change'); } };

  S.assign = function (acId, routeId, freq) {
    const st = S.state; const ac = st.fleet.find((a) => a.id === acId); if (!ac) return S.err('No aircraft');
    const route = st.routes.find((r) => r.id === routeId);
    if (!route) { ac.routeId = null; ac.freq = 0; S.emit('change'); return { ok: true }; }
    const type = M.type(ac);
    const chk = M.canFly(type, M.airports[route.a], M.airports[route.b]);
    if (!chk.ok) return S.err(chk.why);
    const max = M.maxFreq(type, chk.dist);
    freq = U.clamp(Math.round(freq), 1, Math.max(1, max));
    const prevRoute = ac.routeId; const prevFreq = ac.freq;
    ac.routeId = routeId; ac.freq = freq;
    // Slots check at constrained ends.
    for (const e of [route.a, route.b]) {
      const ap = M.airports[e];
      if (ap.slot > 0 && M.slotsNeeded(st, e) > M.slotsOwned(st, e)) {
        ac.routeId = prevRoute; ac.freq = prevFreq;
        return S.err(`Not enough slots at ${e} (${M.slotsOwned(st, e)} owned, ${M.slotsNeeded(st, e) - (prevRoute === routeId ? 0 : 0)} needed)`);
      }
    }
    if (prevRoute !== routeId) { ac.lastDepA = null; ac.nextDep = st.time; log(ac, st, `Assigned to ${route.a} ↔ ${route.b}, ${freq}× weekly.`); }
    S.emit('change');
    return { ok: true, freq };
  };

  // ---------- Slots, lounges, loans ----------
  S.buySlots = function (iata, n) {
    const st = S.state; const ap = M.airports[iata];
    if (!ap || ap.slot === 0) return { ok: true };
    const pool = M.slotPool(st, iata);
    if (n > pool) return S.err(`Only ${pool} weekly slots available at ${iata} right now`);
    const cost = n * M.slotPrice(iata);
    if (!afford(st, cost)) return S.err(`Slots cost ${U.money(cost)}`);
    spend(st, cost);
    st.slots[iata] = (st.slots[iata] || 0) + n;
    st.slotPool[iata] = pool - n;
    if (n > 0) news(st, `Bought ${n} weekly slot${n > 1 ? 's' : ''} at ${iata} for ${U.money(cost)}.`, 'info');
    S.emit('change');
    return { ok: true, cost };
  };
  S.sellSlots = function (iata, n) {
    const st = S.state; const owned = st.slots[iata] || 0;
    const free = owned - M.slotsNeeded(st, iata);
    n = Math.min(n, free); if (n <= 0) return S.err('Those slots are in use');
    const v = n * M.slotPrice(iata) * C.slotSellBack;
    st.cash += v; st.week.capex -= v;
    st.slots[iata] = owned - n; st.slotPool[iata] = M.slotPool(st, iata) + n;
    S.emit('change');
    return { ok: true, v };
  };
  S.buildLounge = function (iata) {
    const st = S.state; if (st.lounges[iata]) return S.err('Already have a lounge');
    if (!afford(st, C.loungeCost)) return S.err('Not enough cash');
    spend(st, C.loungeCost); st.lounges[iata] = { built: st.time };
    news(st, `${st.airline.name} opens a premium lounge at ${iata}.`, 'good', true);
    S.emit('change'); return { ok: true };
  };
  S.closeLounge = function (iata) { delete S.state.lounges[iata]; S.emit('change'); };
  S.takeLoan = function (amount) {
    const st = S.state; const lim = M.creditLimit(st);
    if (amount > lim) return S.err(`Credit limit is ${U.money(lim)}`);
    const rate = M.loanRate(st);
    const weeks = 260; const wr = rate / 52;
    const payment = amount * wr / (1 - Math.pow(1 + wr, -weeks));
    st.loans.push({ id: U.uid('loan'), principal: amount, balance: amount, rate, payment, taken: st.time });
    st.cash += amount;
    news(st, `Took a ${U.money(amount)} loan at ${(rate * 100).toFixed(1)}% over 5 years.`, 'info', true);
    S.emit('change'); return { ok: true };
  };
  S.repayLoan = function (id) {
    const st = S.state; const l = st.loans.find((x) => x.id === id); if (!l) return S.err('No loan');
    if (!afford(st, l.balance)) return S.err('Not enough cash');
    st.cash -= l.balance; st.loans = st.loans.filter((x) => x !== l);
    news(st, `Loan repaid in full.`, 'good', true);
    S.emit('change'); return { ok: true };
  };

  // ---------- Simulation ----------
  function routeMarket(st, route) {
    if (!route._mk || route._mkT < st.time - 24 || route._dirty) {
      const offer = M.routeOffer(st, route);
      route._mk = M.market(st, route.a, route.b, offer, route.prices);
      route._offer = offer; route._mkT = st.time; route._dirty = false;
    }
    return route._mk;
  }
  S.invalidate = function () { if (S.state) for (const r of S.state.routes) r._dirty = true; };
  S.on('change', () => S.invalidate());

  function depart(st, ac, route) {
    const from = ac.loc, to = ac.loc === route.a ? route.b : route.a;
    const type = M.type(ac);
    const A = M.airports[from], B = M.airports[to];
    const d = U.distKm(A, B);
    // Reliability
    const r = Math.random();
    const pCancel = 0.003 + Math.pow(1 - ac.cond, 2) * 0.07;
    st.week.deps++;
    if (r < pCancel) {
      const fix = 4 + Math.random() * 8;
      ac.nextDep = st.time + fix;
      spend(st, 9000 + M.totalSeats(ac.cabin) * 120, 'incidents');
      st.reputation = Math.max(5, st.reputation - 0.2);
      if (Math.random() < 0.5) news(st, `${ac.reg} grounded at ${from} with a technical fault. Flight cancelled, passengers rebooked.`, 'bad');
      return;
    }
    const delayed = Math.random() < 0.07 + (1 - ac.cond) * 0.25;
    if (!delayed) st.week.onTime++;
    const delay = delayed ? 0.3 + Math.random() * 1.5 : 0;
    const mk = routeMarket(st, route);
    const offer = route._offer;
    const dow = U.gameDate(st.time).getUTCDay();
    const dowF = [1.08, 0.98, 0.9, 0.9, 1.0, 1.1, 0.96][dow];
    const pax = {}; let rev = 0;
    for (const c of C.classes) {
      const n = (ac.cabin[c] && ac.cabin[c].n) || 0;
      if (!n || !offer.seats[c]) { pax[c] = 0; continue; }
      const per = mk.cls[c].captured * (n / offer.seats[c]);
      pax[c] = Math.min(n, Math.max(0, Math.round(per * dowF * (0.9 + Math.random() * 0.18))));
      rev += pax[c] * (route.prices[c] || mk.cls[c].ref);
      st.week.qSum += M.classQuality(st, ac, c, d, [route.a, route.b]) * pax[c];
      st.week.qN += pax[c];
    }
    const costs = M.legCosts(st, ac, A, B, pax);
    const block = costs.block;
    ac.status = 'flying';
    ac.flight = { from, to, dep: st.time + delay, arr: st.time + delay + block, pax, rev, costs, routeId: route.id, delay };
    if (from === route.a) ac.lastDepA = st.time;
  }

  function land(st, ac) {
    const f = ac.flight;
    ac.loc = f.to;
    ac.flight = null;
    if (f.ferry) {
      ac.status = 'idle';
      log(ac, st, `Arrived at ${f.to}.`);
      if (f.to === st.airline.hub && ac.stats.flights === 0) news(st, `${ac.reg} arrives at ${f.to} and joins the ${st.airline.name} fleet.`, 'good', true);
    } else {
      const type = M.type(ac);
      const c = f.costs;
      const tickets = f.rev, anc = c.ancillary;
      const dist = (tickets + anc) * 0.085;
      st.cash += tickets + anc - c.fuel - c.crew - c.maint - c.fees - c.service - dist;
      const w = st.week;
      w.rev.tickets += tickets; w.rev.ancillary += anc;
      w.cost.fuel += c.fuel; w.cost.crew += c.crew; w.cost.maint += c.maint; w.cost.fees += c.fees; w.cost.service += c.service; w.cost.distribution += dist;
      const paxN = C.classes.reduce((s, k) => s + (f.pax[k] || 0), 0);
      const seats = M.totalSeats(ac.cabin);
      w.pax += paxN; w.flights++; w.seats += seats;
      st.stats.flights++; st.stats.pax += paxN; st.stats.revenue += tickets + anc;
      const profit = tickets + anc - c.fuel - c.crew - c.maint - c.fees - c.service - dist;
      const route = st.routes.find((r) => r.id === f.routeId);
      if (route) { route.week.pax += paxN; route.week.seats += seats; route.week.revenue += tickets + anc; route.week.cost += tickets + anc - profit; route.week.flights++; }
      ac.hours += c.block; ac.cycles++;
      ac.cond = Math.max(0.05, ac.cond - C.condPerCycle - C.condPerHour * c.block);
      ac.stats.flights++; ac.stats.pax += paxN; ac.stats.revenue += tickets + anc; ac.stats.profit += profit;
      if (ac.stats.flights === 1) log(ac, st, `First revenue flight: ${f.from} → ${f.to} with ${paxN} passengers.`);
      if ([100, 500, 1000, 2500, 5000].includes(ac.stats.flights)) { log(ac, st, `${ac.stats.flights}th flight for ${st.airline.name}.`); news(st, `${ac.reg} completes its ${ac.stats.flights}th flight with ${st.airline.name}.`, 'good'); }
      ac.status = 'idle';
      const turn = M.turnTime(type);
      if (route) {
        if (f.to === route.a) ac.nextDep = Math.max(st.time + turn, (ac.lastDepA ?? st.time) + 168 / Math.max(1, ac.freq));
        else ac.nextDep = st.time + turn;
      }
      S.emit('land', { ac, flight: f, profit, pax: paxN });
    }
    if (ac.pendingRetrofit) {
      const p = ac.pendingRetrofit; ac.pendingRetrofit = null;
      ac.cabin = JSON.parse(JSON.stringify(p.cabin)); ac.amen = JSON.parse(JSON.stringify(p.amen));
      if (p.hard) { ac.prevStatus = 'idle'; ac.status = 'retrofit'; ac.readyAt = st.time + p.days * 24; }
      log(ac, st, `Cabin reconfigured: ${S.cabinString(ac.cabin)}.`);
      S.invalidate();
    }
  }

  function processAircraft(st, ac) {
    const t = st.time;
    switch (ac.status) {
      case 'ordered':
        if (t >= ac.readyAt) {
          if (ac.balanceDue) {
            if (st.cash < ac.balanceDue) {
              const need = ac.balanceDue - Math.max(0, st.cash) + 2e6;
              const rate = M.loanRate(st) + 0.015, wr = rate / 52;
              st.loans.push({ id: U.uid('loan'), principal: need, balance: need, rate, payment: need * wr / (1 - Math.pow(1 + wr, -260)), taken: t });
              st.cash += need;
              news(st, `Manufacturer financing of ${U.money(need)} arranged to complete delivery of ${ac.reg}.`, 'warn', true);
            }
            spend(st, ac.balanceDue); ac.balanceDue = 0;
          }
          ac.status = 'idle'; ac.loc = st.airline.hub; ac.acquired = t;
          log(ac, st, `Delivered to ${st.airline.name} at ${st.airline.hub}.`);
          news(st, `${M.type(ac).name} ${ac.reg} delivered at ${st.airline.hub}${ac.lease ? ' (leased)' : ''}.`, 'good', true);
          S.emit('change');
        }
        break;
      case 'restoring':
        if (t >= ac.readyAt) {
          ac.cond = Math.max(ac.cond, ac.restoreTo || C.restoreTarget); ac.status = 'stored'; ac.painted = true;
          log(ac, st, `Restoration complete. Condition ${U.pct(ac.cond)}.`);
          news(st, `${ac.reg} is back from the dead: restoration complete at ${M.loc(ac.loc).city}. Ferrying to ${st.airline.hub}.`, 'good', true);
          startFerry(st, ac, ac.routeId ? st.routes.find((r) => r.id === ac.routeId)?.a || st.airline.hub : st.airline.hub);
          S.emit('change');
        }
        break;
      case 'retrofit':
      case 'maint':
        if (t >= ac.readyAt) {
          if (ac.status === 'maint') { ac.cond = ac.maintTo || ac.cond; log(ac, st, `Maintenance complete. Condition ${U.pct(ac.cond)}.`); }
          ac.status = ac.prevStatus === 'stored' ? 'stored' : 'idle';
          S.emit('change');
        }
        break;
      case 'flying':
      case 'ferry':
        if (t >= ac.flight.arr) land(st, ac);
        break;
      case 'stored':
        if (ac.routeId && ac.cond >= 0.5) { const r = st.routes.find((x) => x.id === ac.routeId); if (r) startFerry(st, ac, r.a); }
        break;
      case 'idle': {
        if (!ac.routeId) break;
        const route = st.routes.find((r) => r.id === ac.routeId);
        if (!route) { ac.routeId = null; break; }
        if (ac.loc !== route.a && ac.loc !== route.b) { if (ac.cond >= 0.5) startFerry(st, ac, route.a); break; }
        if (st.settings.autoMaint && ac.cond < C.autoMaintThreshold && ac.loc === route.a) { S.maintenance(ac.id); news(st, `${ac.reg} pulled from service for a scheduled heavy check.`, 'info'); break; }
        if (t >= (ac.nextDep || 0)) depart(st, ac, route);
        break;
      }
    }
  }

  function weekly(st) {
    const w = st.week;
    // Fixed costs
    for (const ac of st.fleet) {
      if (ac.status === 'ordered') continue;
      const ty = M.type(ac);
      if (ac.lease) w.cost.leases += ac.lease * 12 / 52;
      w.cost.fleet += (ac.status === 'stored' || ac.status === 'restoring') ? C.storageWeekly : C.overheadWeekly[ty.cat];
    }
    w.cost.hq += C.hqWeekly + st.routes.length * 6000;
    w.cost.lounges += Object.keys(st.lounges).length * C.loungeWeekly;
    let principal = 0;
    for (const l of st.loans) {
      const interest = l.balance * l.rate / 52;
      const pr = Math.min(l.balance, l.payment - interest);
      w.cost.interest += interest; l.balance -= pr; principal += pr;
    }
    st.loans = st.loans.filter((l) => l.balance > 1);
    st.cash -= w.cost.leases + w.cost.fleet + w.cost.hq + w.cost.lounges + w.cost.interest + principal;
    const revenue = w.rev.tickets + w.rev.ancillary;
    const cost = Object.values(w.cost).reduce((a, b) => a + b, 0);
    st.history.push({ idx: w.idx, t: st.time, revenue, cost, profit: revenue - cost, pax: w.pax, flights: w.flights, lf: w.seats ? w.pax / w.seats : 0, cash: st.cash, rev: w.rev, costs: w.cost, capex: w.capex, rep: st.reputation });
    if (st.history.length > 156) st.history.shift();
    // Route stats
    for (const r of st.routes) {
      r.last = Object.assign({}, r.week, { lf: r.week.seats ? r.week.pax / r.week.seats : 0, profit: r.week.revenue - r.week.cost });
      r.history.push(r.last.profit); if (r.history.length > 26) r.history.shift();
      r.week = { pax: 0, seats: 0, revenue: 0, cost: 0, flights: 0 };
    }
    // Reputation
    const avgQ = w.qN ? w.qSum / w.qN : 0.95;
    const onTime = w.deps ? w.onTime / w.deps : 0.85;
    const target = w.flights ? U.clamp(50 + (avgQ - 0.95) * 140 + (onTime - 0.85) * 70 + Math.min(12, st.fleet.length) * 0.6, 5, 98) : 50;
    st.reputation = U.clamp(st.reputation + (target - st.reputation) * 0.12, 5, 99);
    // Weekly summary
    if (w.flights) news(st, `Week ${w.idx + 1}: ${U.num(w.pax)} passengers on ${w.flights} flights · ${U.money(revenue - cost, { sign: true })} operating result.`, revenue - cost >= 0 ? 'good' : 'bad');
    rivalsReact(st);
    st.week = freshWeek(w.idx + 1);
    S.emit('week', st.history[st.history.length - 1]);
  }

  function rivalsReact(st) {
    let said = 0;
    const active = new Set();
    for (const route of st.routes) {
      const key = M.pairKey(route.a, route.b); active.add(key);
      const mk = route._mk; if (!mk || !route._offer || !route._offer.freq) continue;
      const share = C.classes.reduce((s, c) => s + mk.cls[c].captured, 0) / Math.max(1, mk.demand.total);
      st.rivalAdj[key] = st.rivalAdj[key] || {};
      for (const rv of mk.rivals) {
        const ad = st.rivalAdj[key][rv.code] = st.rivalAdj[key][rv.code] || { f: 1, p: 1 };
        if (share > 0.28 && Math.random() < 0.22 && ad.p > 0.74) {
          ad.p *= 0.94;
          if (said++ < 3) news(st, `${rv.name} cuts fares on ${route.a}–${route.b} by 6% to fight ${st.airline.name}.`, 'warn', said === 1);
        } else if (share > 0.22 && Math.random() < 0.1 && ad.f < 2) {
          const before = Math.round(rv.freq);
          ad.f *= 1.18;
          if (said++ < 3) news(st, `${rv.name} adds ${Math.max(1, Math.round(before * 0.18))} weekly flights on ${route.a}–${route.b}.`, 'warn');
        } else if (share < 0.12) {
          ad.p = Math.min(1, ad.p * 1.02); ad.f = Math.max(1, ad.f * 0.97);
        }
      }
      route._dirty = true;
    }
    for (const key in st.rivalAdj) {
      if (active.has(key)) continue;
      for (const code in st.rivalAdj[key]) { const ad = st.rivalAdj[key][code]; ad.p = Math.min(1, ad.p * 1.03); ad.f = Math.max(1, ad.f * 0.95); }
    }
  }

  const EVENT_KINDS = [
    { w: 3, mul: 1.35, days: [7, 14], text: (ap) => `Major event in ${ap.city}: travel demand to ${ap.iata} up 35% for the next week or two.`, kind: 'good' },
    { w: 2, mul: 1.2, days: [10, 21], text: (ap) => `${ap.city} trending on travel sites. Bookings to ${ap.iata} jump 20%.`, kind: 'good' },
    { w: 1.5, mul: 0.6, days: [2, 5], text: (ap) => `Ground staff strike at ${ap.iata}: demand down 40% for a few days.`, kind: 'bad' },
    { w: 1, mul: 0.7, days: [3, 7], text: (ap) => `Severe weather around ${ap.city} disrupts travel to ${ap.iata}.`, kind: 'bad' },
  ];
  function daily(st) {
    // Fuel random walk, mean-reverting
    const shock = (Math.random() - 0.5) * 0.04;
    st.fuelPrice = U.clamp(st.fuelPrice * (1 + shock) + (C.fuelPriceStart - st.fuelPrice) * 0.02, C.fuelPriceMin, C.fuelPriceMax);
    if (Math.random() < 0.012) { st.fuelPrice = Math.min(C.fuelPriceMax, st.fuelPrice * 1.14); news(st, `Oil markets spike: jet fuel jumps to $${st.fuelPrice.toFixed(2)}/kg.`, 'bad', true); }
    st.events = st.events.filter((e) => e.until > st.time);
    if (Math.random() < 0.08) {
      const big = M.airportList.filter((a) => a.traffic > 8);
      const ap = big[Math.floor(Math.random() * big.length)];
      const tot = EVENT_KINDS.reduce((s, k) => s + k.w, 0);
      let x = Math.random() * tot, k = EVENT_KINDS[0];
      for (const e of EVENT_KINDS) { x -= e.w; if (x <= 0) { k = e; break; } }
      const days = k.days[0] + Math.random() * (k.days[1] - k.days[0]);
      st.events.push({ iata: ap.iata, mul: k.mul, until: st.time + days * 24 });
      const served = st.routes.some((r) => r.a === ap.iata || r.b === ap.iata);
      news(st, k.text(ap), k.kind, served);
      S.invalidate();
    }
    refreshListings(st, false);
    // Monthly slot release
    const day = Math.floor(st.time / 24);
    if (day % 30 === 0) for (const k in st.slotPool) { const ap = M.airports[k]; if (ap && ap.slot >= 2) st.slotPool[k] += ap.slot === 3 ? 3 : 8; }
  }

  S.step = function (dt) {
    const st = S.state; if (!st) return;
    const prevDay = Math.floor(st.time / 24), prevWeek = Math.floor(st.time / 168);
    st.time += dt;
    for (const ac of st.fleet) processAircraft(st, ac);
    if (Math.floor(st.time / 24) !== prevDay) daily(st);
    if (Math.floor(st.time / 168) !== prevWeek) weekly(st);
  };
  S.advance = function (hours) {
    let left = hours;
    while (left > 1e-9) { const dt = Math.min(C.simStepHours, left); S.step(dt); left -= dt; }
  };

  // ---------- Save / load ----------
  S.save = function () {
    const st = S.state; if (!st) return;
    st.savedAt = Date.now();
    const clean = JSON.stringify(st, (k, v) => (k.startsWith('_') ? undefined : v));
    try { localStorage.setItem(C.saveKey, clean); } catch (e) { console.warn('Save failed', e); }
  };
  S.load = function () {
    try {
      const raw = localStorage.getItem(C.saveKey);
      if (!raw) return null;
      const st = JSON.parse(raw);
      if (!st || st.v !== C.version) return null;
      S.state = st;
      return st;
    } catch (e) { return null; }
  };
  S.reset = function () { try { localStorage.removeItem(C.saveKey); } catch (e) {} S.state = null; };
  S.exportSave = () => JSON.stringify(S.state, (k, v) => (k.startsWith('_') ? undefined : v));
  S.importSave = function (txt) { const st = JSON.parse(txt); if (!st || !st.airline) throw new Error('Not a Boneyard save'); S.state = st; S.save(); };

  S.catchUp = function () {
    const st = S.state; if (!st || !st.settings.runAway) return null;
    const away = (Date.now() - (st.savedAt || Date.now())) / 1000;
    const hours = Math.min(C.awayCapHours, away * C.awayRate);
    if (hours < 1) return null;
    const cash0 = st.cash, flights0 = st.stats.flights, pax0 = st.stats.pax;
    S.advance(hours);
    return { hours, cash: st.cash - cash0, flights: st.stats.flights - flights0, pax: st.stats.pax - pax0, away };
  };

  BY.S = S;
})();
