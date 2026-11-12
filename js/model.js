// Economic model: cabin products, quality, demand, competition, costs. Pure functions over state.
(function () {
  const U = BY.U, C = BY.CONFIG;

  // ---------- Lookups ----------
  const M = {};
  M.types = {}; BY_DATA.aircraft.forEach((t) => (M.types[t.id] = t));
  M.airlines = {}; BY_DATA.airlines.forEach((a) => (M.airlines[a.code] = a));
  M.yards = {}; BY_DATA.boneyards.forEach((b) => (M.yards[b.id] = b));
  M.airports = {};
  M.airportList = [];
  M.indexAirports = function () {
    M.airportList = (BY_DATA.airports || []).map((r) => ({
      iata: r[0], icao: r[1], name: r[2], city: r[3], country: r[4], region: r[5],
      lat: r[6], lon: r[7], runway: r[8], traffic: Math.max(0.2, r[9]), slot: r[10], biz: r[11], tour: r[12],
    }));
    M.airports = {};
    M.airportList.forEach((a) => (M.airports[a.iata] = a));
  };
  // Location: an airport or a storage yard.
  M.loc = (id) => M.airports[id] || M.yards[id];

  // ---------- Cabin products ----------
  // pitch in inches (effective). abreast per body: n = narrow/regional, w = wide (relative fns allowed).
  M.PRODUCTS = {
    Y28: { opt: "28\" tight", cls: 'Y', name: 'Economy · 28" pitch', short: '28"', pitch: 28, ab: (t) => t.abreast, q: 0.74, cost: 2200 },
    Y29: { opt: "29\" low-cost", cls: 'Y', name: 'Economy · 29" pitch', short: '29"', pitch: 29, ab: (t) => t.abreast, q: 0.81, cost: 2300 },
    Y30: { opt: "30\" standard", cls: 'Y', name: 'Economy · 30" pitch', short: '30"', pitch: 30, ab: (t) => t.abreast, q: 0.88, cost: 2400 },
    Y31: { opt: "31\" comfort", cls: 'Y', name: 'Economy · 31" pitch', short: '31"', pitch: 31, ab: (t) => t.abreast, q: 0.95, cost: 2500 },
    Y32: { opt: "32\" generous", cls: 'Y', name: 'Economy · 32" pitch', short: '32"', pitch: 32, ab: (t) => t.abreast, q: 1.02, cost: 2600 },
    Y34: { opt: "34\" extra legroom", cls: 'Y', name: 'Economy+ · 34" pitch', short: '34"', pitch: 34, ab: (t) => t.abreast, q: 1.1, cost: 2900 },
    YD:  { opt: "Dense +1 abreast", cls: 'Y', name: 'Dense economy · 31" (+1 abreast)', short: 'Dense', pitch: 31, ab: (t) => t.abreast + 1, q: 0.82, cost: 2300, wideOnly: true },
    W38: { opt: "38\" recliner", cls: 'W', name: 'Premium economy recliner', short: 'Recliner', pitch: 38, ab: (t) => (t.aisles === 2 ? t.abreast - 2 : 4), q: 1.12, cost: 14000 },
    JR:  { opt: "Recliner", cls: 'J', name: 'Business recliner', short: 'Recliner', pitch: 38, ab: (t) => (t.aisles === 2 ? 6 : t.cat === 'regional' ? 3 : 4), q: 1.05, qLong: 0.74, cost: 30000 },
    JA:  { opt: "Angled flat", cls: 'J', name: 'Angled lie-flat', short: 'Angled', pitch: 52, ab: (t) => (t.aisles === 2 ? 6 : 4), q: 1.1, qLong: 0.96, cost: 70000, notRegional: true },
    JL:  { opt: "Lie-flat", cls: 'J', name: 'Fully flat business', short: 'Lie-flat', pitch: 46, ab: (t) => (t.aisles === 2 ? 4 : 4), pitchNarrow: 72, q: 1.16, qLong: 1.17, cost: 130000, notRegional: true },
    JS:  { opt: "Suite w/ door", cls: 'J', name: 'Business suite with door', short: 'Suite', pitch: 48, ab: (t) => (t.aisles === 2 ? 4 : 2), pitchNarrow: 46, q: 1.24, qLong: 1.31, cost: 230000, notRegional: true },
    FO:  { opt: "Open first", cls: 'F', name: 'Open first class', short: 'Open first', pitch: 80, ab: () => 4, q: 1.16, cost: 320000, wideOnly: true },
    FS:  { opt: "Private suite", cls: 'F', name: 'First class private suite', short: 'Suite', pitch: 88, ab: () => 3, q: 1.34, cost: 520000, wideOnly: true },
  };
  M.productsFor = function (type, cls) {
    return Object.entries(M.PRODUCTS).filter(([, p]) => {
      if (p.cls !== cls) return false;
      if (p.wideOnly && type.aisles !== 2) return false;
      if (p.notRegional && (type.cat === 'regional' || type.cat === 'turboprop')) return false;
      if (type.cat === 'turboprop' && cls !== 'Y') return false;
      if (cls === 'W' && type.cat === 'regional') return false;
      return true;
    }).map(([id]) => id);
  };
  M.productPitch = (p, type) => (type.aisles === 1 && p.pitchNarrow ? p.pitchNarrow : p.pitch);
  M.unitsPerSeat = function (pid, type) {
    const p = M.PRODUCTS[pid];
    return (M.productPitch(p, type) / 30) * (type.abreast / p.ab(type));
  };
  M.cabinUnits = function (cabin, type) {
    let u = 0;
    for (const c of C.classes) if (cabin[c] && cabin[c].n > 0) u += cabin[c].n * M.unitsPerSeat(cabin[c].product, type);
    return u;
  };
  M.seats = function (cabin) {
    const s = { F: 0, J: 0, W: 0, Y: 0 };
    for (const c of C.classes) if (cabin[c]) s[c] = cabin[c].n || 0;
    return s;
  };
  M.totalSeats = (cabin) => C.classes.reduce((a, c) => a + ((cabin[c] && cabin[c].n) || 0), 0);
  // Fill economy to the remaining space.
  M.fillEconomy = function (cabin, type) {
    const y = cabin.Y || { n: 0, product: 'Y30' };
    cabin.Y = y;
    y.n = 0;
    const used = M.cabinUnits(cabin, type);
    const per = M.unitsPerSeat(y.product, type);
    const premium = M.totalSeats(cabin);
    y.n = Math.max(0, Math.min(Math.floor((type.units - used) / per + 1e-6), type.maxSeats - premium));
    return cabin;
  };
  M.defaultCabin = function (type) {
    const tpl = JSON.parse(JSON.stringify(BY_DATA.defaultCabins[type.cat]));
    for (const c of C.classes) if (tpl[c] && !M.productsFor(type, c).includes(tpl[c].product)) delete tpl[c];
    return M.fillEconomy(tpl, type);
  };
  M.defaultAmenities = (type) => ({
    meal: { F: 'dine', J: type.aisles === 2 ? 'dine' : 'hot', W: 'hot', Y: type.aisles === 2 ? 'hot' : 'snack' },
    ife: type.aisles === 2 ? 'seatback' : 'stream',
    wifi: 'paid', power: type.aisles === 2, bags: type.aisles === 2 ? 'incl' : 'paid',
  });

  M.MEALS = {
    none:  { name: 'Nothing', cost: 0, rev: 0 },
    bob:   { name: 'Buy on board', cost: 0, rev: 3.2 },
    snack: { name: 'Snack & drink', cost: 3.2, rev: 0 },
    hot:   { name: 'Hot meal', cost: 9, costP: 24, rev: 0 },
    dine:  { name: 'Chef-curated dining', cost: 0, costP: 58, costF: 125, rev: 0, premiumOnly: true },
  };
  M.IFE = { none: { name: 'None', capex: 0 }, stream: { name: 'Wi-Fi streaming', capex: 180000 }, seatback: { name: 'Seatback screens', capexSeat: 4200 } };
  M.WIFI = { none: { name: 'None', capex: 0 }, paid: { name: 'Paid Wi-Fi', capex: 450000 }, free: { name: 'Free Wi-Fi', capex: 450000 } };

  // ---------- Aircraft helpers ----------
  M.type = (ac) => M.types[ac.typeId];
  M.age = (ac, t) => Math.max(0, U.gameYear(t) - ac.built);
  M.value = function (ac, t) {
    const ty = M.type(ac);
    return ty.price * 1e6 * Math.pow(0.935, M.age(ac, t)) * (0.55 + 0.45 * ac.cond);
  };
  M.blockTime = (type, dist) => dist / type.speed + C.taxiH + (dist > 3000 ? 0.15 : 0);
  M.turnTime = (type) => C.turnaroundH[type.cat];
  M.maxFreq = function (type, dist) {
    const rt = 2 * (M.blockTime(type, dist) + M.turnTime(type));
    return Math.max(0, Math.floor(126 / rt));
  };
  M.canFly = function (type, a, b) {
    const d = U.distKm(a, b);
    if (d > type.range) return { ok: false, why: `Out of range (${U.km(d)} > ${U.km(type.range)})` };
    if (a.runway && a.runway < type.runway) return { ok: false, why: `Runway at ${a.iata} too short (${a.runway} m, needs ${type.runway} m)` };
    if (b.runway && b.runway < type.runway) return { ok: false, why: `Runway at ${b.iata} too short (${b.runway} m, needs ${type.runway} m)` };
    return { ok: true, dist: d };
  };

  // ---------- Quality ----------
  M.classQuality = function (state, ac, cls, dist, ends) {
    const ty = M.type(ac);
    const cab = ac.cabin[cls];
    if (!cab || cab.n <= 0) return 0;
    const p = M.PRODUCTS[cab.product];
    const long = dist > 4500;
    let q = long && p.qLong ? p.qLong : p.q;
    if (cls === 'Y' && dist > 5000) q -= (31 - p.pitch) * 0.025;
    if (cls === 'Y' && cab.product === 'YD' && dist > 5000) q -= 0.05;
    const am = ac.amen;
    const meal = am.meal[cls] || 'snack';
    const premium = cls !== 'Y';
    const mealQ = premium
      ? { none: [-0.18, -0.38], bob: [-0.14, -0.32], snack: [-0.05, -0.2], hot: [0.04, 0.02], dine: [0.1, 0.13] }
      : { none: [-0.1, -0.3], bob: [-0.04, -0.18], snack: [0, -0.07], hot: [0.05, 0.04], dine: [0.05, 0.04] };
    q += mealQ[meal][long ? 1 : 0];
    q += { none: [0, -0.14], stream: [0.02, -0.04], seatback: [0.04, 0.08] }[am.ife][dist > 3000 ? 1 : 0];
    q += { none: 0, paid: 0.02, free: 0.06 }[am.wifi];
    if (am.power) q += dist > 3000 ? 0.04 : 0.02;
    if (cls === 'Y') q += am.bags === 'incl' ? 0.04 : -0.02;
    if ((cls === 'J' || cls === 'F') && ends) {
      for (const e of ends) if (state.lounges[e]) q += 0.045;
    }
    q += (ac.cond - 0.8) * 0.35;
    if (M.age(ac, state.time) > 22) q -= 0.04;
    return U.clamp(q, 0.4, 1.8);
  };

  // ---------- Demand ----------
  M.refFare = function (cls, d) {
    const y = 30 + 0.11 * Math.pow(Math.max(d, 100), 0.97);
    if (cls === 'Y') return y;
    if (cls === 'W') return y * 1.75;
    if (cls === 'J') return y * (d > 4000 ? 3.8 : 2.6);
    return y * 6.5;
  };
  M.distFactor = function (d) {
    if (d < 120) return 0.06;
    if (d < 350) return 0.12 + (d - 120) / 230 * 0.55;
    if (d < 1500) return 0.67 + (d - 350) / 1150 * 0.33;
    if (d < 5000) return 1 - (d - 1500) / 3500 * 0.25;
    return Math.max(0.38, 0.75 - (d - 5000) / 9000 * 0.37);
  };
  M.season = function (t, a, b) {
    const d = U.gameDate(t);
    const m = d.getUTCMonth() + d.getUTCDate() / 31;
    const tour = (a.tour + b.tour) / 2;
    const south = (a.lat + b.lat) / 2 < -10;
    const peak = south ? Math.cos((m - 0.5) / 12 * 2 * Math.PI) : Math.cos((m - 6.8) / 12 * 2 * Math.PI);
    return 1 + peak * 0.12 * tour + (m > 11.6 || m < 0.2 ? 0.08 : 0);
  };
  // Weekly one-direction passengers by class for an airport pair.
  M.demand = function (state, a, b) {
    const d = U.distKm(a, b);
    let base = C.demandK * Math.pow(a.traffic * b.traffic, 0.6);
    const aff = a.country === b.country ? 1.15 : a.region === b.region ? 0.95 : 0.74;
    const tour = 1 + 0.35 * (a.tour + b.tour);
    let total = base * aff * tour * M.distFactor(d) * M.season(state.time, a, b);
    total *= M.eventMul(state, a.iata) * M.eventMul(state, b.iata);
    const bz = (a.biz + b.biz) / 2, tr = (a.tour + b.tour) / 2;
    const F = d > 5000 ? (0.006 + 0.012 * bz) * (1 - 0.4 * tr) : 0;
    const J = (0.035 + 0.075 * bz + (d > 4000 ? 0.025 : 0)) * (1 - 0.35 * tr);
    const W = d > 3000 ? 0.055 + 0.03 * bz : 0.02;
    return { F: total * F, J: total * J, W: total * W, Y: total * (1 - F - J - W), total, dist: d };
  };
  M.eventMul = function (state, iata) {
    let m = 1;
    for (const e of state.events) if (e.iata === iata && e.until > state.time) m *= e.mul;
    return m;
  };

  // ---------- Rivals ----------
  M.pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  M.typicalSeats = (d) => (d < 800 ? 120 : d < 3000 ? 170 : d < 7000 ? 260 : 300);
  M.rivalsFor = function (state, a, b) {
    const key = M.pairKey(a.iata, b.iata);
    const dem = M.demand(state, a, b);
    const d = dem.dist;
    const r = U.rng(U.hash(key));
    let list = BY_DATA.airlines.filter((al) => (al.hubs.includes(a.iata) || al.hubs.includes(b.iata)) && d <= al.maxKm && d > 150)
      .map((al) => {
        const both = al.hubs.includes(a.iata) && al.hubs.includes(b.iata);
        const primary = al.hubs[0] === a.iata || al.hubs[0] === b.iata;
        return { al, w: (both ? 1.5 : 1) * (primary ? 1.4 : 1) * (0.7 + r() * 0.6) * al.brand };
      })
      .sort((x, y) => y.w - x.w).slice(0, 4);
    const needed = dem.total / (M.typicalSeats(d) * 0.8);
    const out = [];
    const adj = state.rivalAdj[key] || {};
    const sumW = list.reduce((s, x) => s + x.w, 0);
    for (const { al, w } of list) {
      const share = list.length === 1 ? 0.75 : 0.9;
      let f = Math.round((needed * share * w) / sumW);
      if (f < 2 && needed < 2) continue;
      f = U.clamp(f, 2, 84);
      const ad = adj[al.code] || { f: 1, p: 1 };
      out.push(M.makeRival(al, Math.max(1, Math.round(f * ad.f)), al.price * ad.p, d));
    }
    if (!out.length && dem.total > 650 && d > 150) {
      const ad = adj.XX || { f: 1, p: 1 };
      const f = U.clamp(Math.round(needed * 0.55), 2, 56);
      out.push(M.makeRival({ code: 'XX', name: 'Other airlines', color: '#8a93a6', type: 'fsc', q: { Y: 0.9, J: 0.98, W: 1.0 }, brand: 0.92 }, Math.round(f * ad.f), 1.06 * ad.p, d));
    }
    return out;
  };
  M.makeRival = function (al, freq, priceIdx, d) {
    const classes = Object.keys(al.q).filter((c) => (c === 'W' ? d > 3500 : c === 'F' ? d > 6000 : true));
    return { code: al.code, name: al.name, color: al.color, type: al.type, freq, priceIdx, q: al.q, brand: al.brand, classes };
  };

  // ---------- Route market ----------
  // Player's aggregate offer on a route (per direction, weekly).
  M.routeOffer = function (state, route) {
    const a = M.airports[route.a], b = M.airports[route.b];
    const d = U.distKm(a, b);
    const acs = state.fleet.filter((x) => x.routeId === route.id && x.freq > 0);
    const offer = { freq: 0, seats: { F: 0, J: 0, W: 0, Y: 0 }, q: { F: 0, J: 0, W: 0, Y: 0 }, acs, dist: d };
    for (const ac of acs) {
      offer.freq += ac.freq;
      for (const c of C.classes) {
        const n = (ac.cabin[c] && ac.cabin[c].n) || 0;
        if (!n) continue;
        offer.seats[c] += n * ac.freq;
        offer.q[c] += M.classQuality(state, ac, c, d, [route.a, route.b]) * n * ac.freq;
      }
    }
    for (const c of C.classes) if (offer.seats[c]) offer.q[c] /= offer.seats[c];
    return offer;
  };
  M.attract = (q, priceRatio, freq, brand, cls) =>
    Math.pow(Math.max(q, 0.05), C.qualityPower) * Math.pow(Math.max(priceRatio, 0.05), C.elasticity[cls]) * Math.sqrt(Math.max(freq, 0.01) / 7) * brand;
  M.repMul = (rep) => 0.75 + 0.5 * rep / 100;

  // Compute shares & captured passengers. offer may be hypothetical (for planner).
  M.market = function (state, aIata, bIata, offer, prices, excludeRouteId) {
    const a = M.airports[aIata], b = M.airports[bIata];
    const dem = M.demand(state, a, b);
    const rivals = M.rivalsFor(state, a, b);
    // Other player routes on same pair are ignored (one route per pair enforced).
    const res = { demand: dem, rivals, cls: {}, dist: dem.dist };
    const offered = { F: false, J: false, W: false, Y: false };
    for (const rv of rivals) for (const c of rv.classes) offered[c] = true;
    for (const c of C.classes) if (offer && offer.seats[c] > 0) offered[c] = true;
    // Unserved premium demand trades down.
    const eff = { F: dem.F, J: dem.J, W: dem.W, Y: dem.Y };
    if (!offered.F) { eff.J += eff.F * 0.6; eff.F = 0; }
    if (!offered.J) { eff.W += eff.J * 0.5; eff.Y += eff.J * 0.25; eff.J = 0; }
    if (!offered.W) { eff.Y += eff.W * 0.8; eff.W = 0; }
    const rep = M.repMul(state.reputation);
    for (const c of C.classes) {
      const ref = M.refFare(c, dem.dist);
      let sumR = 0;
      const rv = [];
      for (const r of rivals) {
        if (!r.classes.includes(c)) continue;
        const A = M.attract(r.q[c], 1 / r.priceIdx, r.freq, r.brand, c);
        sumR += A; rv.push({ code: r.code, A });
      }
      let Ap = 0, share = 0, captured = 0;
      if (offer && offer.seats[c] > 0) {
        const price = prices[c] || ref;
        Ap = M.attract(offer.q[c], ref / price, offer.freq, rep, c);
        share = Ap / (Ap + sumR + C.outsideOption);
        captured = eff[c] * share;
      }
      const tot = Ap + sumR + C.outsideOption;
      res.cls[c] = {
        demand: eff[c], ref, share, captured, seats: offer ? offer.seats[c] : 0,
        rivalShares: rv.map((x) => ({ code: x.code, share: x.A / tot })),
        pax: Math.min(captured, offer ? offer.seats[c] : 0),
      };
    }
    return res;
  };

  // ---------- Costs ----------
  M.legCosts = function (state, ac, from, to, pax) {
    const ty = M.type(ac);
    const d = U.distKm(from, to);
    const block = M.blockTime(ty, d);
    const seats = M.seats(ac.cabin);
    const totalSeats = M.totalSeats(ac.cabin) || 1;
    const totalPax = pax ? C.classes.reduce((s, c) => s + (pax[c] || 0), 0) : 0;
    const lf = totalPax / totalSeats;
    const fuel = ty.fuel * Math.max(0.3, block - 0.25) * state.fuelPrice * (0.92 + 0.12 * lf) * (ac.amen.ife === 'seatback' ? 1.012 : 1);
    const pilots = C.pilotHourly[ty.cat] * 2 * (block > 9 ? 1.5 : 1) * block;
    const cabinCrew = (Math.ceil(seats.Y / 45) + Math.ceil(seats.W / 30) + Math.ceil(seats.J / 12) + Math.ceil(seats.F / 4)) * C.cabinCrewHourly * block;
    const maint = ty.maintH * block * (1 + M.age(ac, state.time) * 0.02) * (1.5 - 0.6 * ac.cond);
    const slotF = from.slot || 0, slotT = to.slot || 0;
    const catF = { turboprop: 0.5, regional: 0.7, narrow: 1, wide: 1.8, jumbo: 2.3 }[ty.cat];
    const fees = (C.landingBase + C.landingPerSeat * totalSeats) * (1 + 0.5 * slotT) * catF
      + C.paxFee * (1 + 0.9 * slotF) * totalPax + C.navPerKm * d * catF + 220 * catF * (1 + 0.4 * slotF);
    let service = 0, ancillary = 0;
    if (pax) {
      for (const c of C.classes) {
        const n = pax[c] || 0; if (!n) continue;
        const meal = M.MEALS[ac.amen.meal[c] || 'snack'];
        const cost = c === 'Y' ? meal.cost : c === 'F' ? (meal.costF || meal.costP || meal.cost) * 1.3 : (meal.costP || meal.cost);
        service += n * cost;
        ancillary += n * meal.rev;
      }
      if (ac.amen.wifi === 'free') service += totalPax * 3.2;
      if (ac.amen.wifi === 'paid') ancillary += totalPax * 1.1;
      if (ac.amen.bags === 'paid') ancillary += (pax.Y || 0) * 13;
    }
    return { fuel, crew: pilots + cabinCrew, maint, fees, service, ancillary, block, dist: d };
  };

  M.weeklyFixed = function (state, ac) {
    const ty = M.type(ac);
    let fixed = 0;
    if (ac.status === 'stored' || ac.status === 'restoring') fixed += C.storageWeekly;
    else fixed += C.overheadWeekly[ty.cat];
    if (ac.lease) fixed += ac.lease * 12 / 52;
    return fixed;
  };

  // Projected weekly economics for a planned operation (both directions).
  M.project = function (state, aIata, bIata, acs, prices) {
    const a = M.airports[aIata], b = M.airports[bIata];
    const d = U.distKm(a, b);
    const offer = { freq: 0, seats: { F: 0, J: 0, W: 0, Y: 0 }, q: { F: 0, J: 0, W: 0, Y: 0 }, dist: d };
    for (const { ac, freq } of acs) {
      if (!freq) continue;
      offer.freq += freq;
      for (const c of C.classes) {
        const n = (ac.cabin[c] && ac.cabin[c].n) || 0; if (!n) continue;
        offer.seats[c] += n * freq;
        offer.q[c] += M.classQuality(state, ac, c, d, [aIata, bIata]) * n * freq;
      }
    }
    for (const c of C.classes) if (offer.seats[c]) offer.q[c] /= offer.seats[c];
    const mk = M.market(state, aIata, bIata, offer, prices);
    let revenue = 0, pax = 0, seats = 0;
    const paxCls = {};
    for (const c of C.classes) {
      const p = mk.cls[c].pax;
      paxCls[c] = p;
      revenue += p * (prices[c] || mk.cls[c].ref) * 2;
      pax += p * 2; seats += offer.seats[c] * 2;
    }
    let cost = 0, ancillary = 0;
    for (const { ac, freq } of acs) {
      if (!freq) continue;
      const share = {};
      for (const c of C.classes) {
        const n = (ac.cabin[c] && ac.cabin[c].n) || 0;
        share[c] = offer.seats[c] ? paxCls[c] * (n * freq / offer.seats[c]) / freq : 0;
      }
      const l1 = M.legCosts(state, ac, a, b, share), l2 = M.legCosts(state, ac, b, a, share);
      cost += freq * (l1.fuel + l1.crew + l1.maint + l1.fees + l1.service + l2.fuel + l2.crew + l2.maint + l2.fees + l2.service);
      ancillary += freq * (l1.ancillary + l2.ancillary);
      cost += M.weeklyFixed(state, ac);
    }
    revenue += ancillary;
    cost += revenue * 0.085; // distribution, card fees, sales
    return { market: mk, offer, revenue, cost, profit: revenue - cost, pax, seats, lf: seats ? pax / seats : 0 };
  };

  // Suggested fares: undercut or match the rivals, adjusted for quality.
  M.suggestFares = function (state, aIata, bIata, type) {
    const a = M.airports[aIata], b = M.airports[bIata];
    const d = U.distKm(a, b);
    const rv = M.rivalsFor(state, a, b);
    const out = {};
    for (const c of C.classes) {
      const ref = M.refFare(c, d);
      const rc = rv.filter((r) => r.classes.includes(c));
      const avg = rc.length ? rc.reduce((s, r) => s + r.priceIdx, 0) / rc.length : 1.05;
      out[c] = Math.round(ref * U.clamp(avg + 0.08, 0.8, 1.1));
    }
    return out;
  };

  // ---------- Slots ----------
  M.slotsNeeded = function (state, iata) {
    let n = 0;
    for (const r of state.routes) {
      if (r.a !== iata && r.b !== iata) continue;
      for (const ac of state.fleet) if (ac.routeId === r.id) n += ac.freq || 0;
    }
    return n;
  };
  M.slotsOwned = (state, iata) => state.slots[iata] || 0;
  M.slotPool = function (state, iata) {
    const ap = M.airports[iata];
    if (!ap || ap.slot === 0) return Infinity;
    if (state.slotPool[iata] === undefined) state.slotPool[iata] = ap.slot === 3 ? C.slotPoolL3 : ap.slot === 2 ? 70 : 400;
    return state.slotPool[iata];
  };
  M.slotPrice = (iata) => { const ap = M.airports[iata]; return ap ? C.slotPrice[ap.slot] : 0; };

  // ---------- Finance ----------
  M.netWorth = function (state) {
    let v = state.cash;
    for (const ac of state.fleet) if (!ac.lease && ac.status !== 'ordered') v += M.value(ac, state.time);
    for (const k in state.slots) v += state.slots[k] * M.slotPrice(k) * C.slotSellBack;
    for (const l of state.loans) v -= l.balance;
    return v;
  };
  M.creditLimit = function (state) {
    let assets = 0;
    for (const ac of state.fleet) if (!ac.lease && ac.status !== 'ordered') assets += M.value(ac, state.time);
    const recent = state.history.slice(-8);
    const prof = recent.length ? recent.reduce((s, w) => s + w.profit, 0) / recent.length : 0;
    const debt = state.loans.reduce((s, l) => s + l.balance, 0);
    return Math.max(0, 15e6 + assets * 0.6 + Math.max(0, prof) * 40 - debt);
  };
  M.loanRate = (state) => C.baseLoanRate + (60 - state.reputation) * 0.0006 + Math.min(0.04, state.loans.length * 0.004);

  BY.M = M;
})();
