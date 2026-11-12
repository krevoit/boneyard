// Cabin & service configurator with a live top-down seat map.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI;
  let draft = null;

  function groups(ab, aisles) {
    if (aisles === 1) return ab <= 2 ? [1, 1] : ab === 3 ? [1, 2] : ab === 5 ? [2, 3] : [Math.floor(ab / 2), Math.ceil(ab / 2)];
    return { 3: [1, 1, 1], 4: [1, 2, 1], 5: [1, 3, 1], 6: [2, 2, 2], 7: [2, 3, 2], 8: [2, 4, 2], 9: [3, 3, 3], 10: [3, 4, 3], 11: [3, 5, 3] }[ab] || [Math.floor(ab / 3), ab - 2 * Math.floor(ab / 3), Math.floor(ab / 3)];
  }

  UI.seatMap = function (type, cabin, color) {
    const W = 960, wide = type.aisles === 2;
    const fusW = wide ? 150 : type.cat === 'turboprop' || type.cat === 'regional' ? 92 : 112;
    const H = fusW + 70, cy = H / 2, top = cy - fusW / 2;
    const x0 = 96, x1 = W - 120, len = x1 - x0;
    const totalIn = (type.units / type.abreast) * 30;
    const sc = len / totalIn;
    const innerW = fusW - 16, iy = top + 8;
    let x = x0, out = '', labels = '';
    for (const c of C.classes) {
      const cab = cabin[c]; if (!cab || !cab.n) continue;
      const p = M.PRODUCTS[cab.product]; const ab = p.ab(type); const pitch = M.productPitch(p, type);
      const g = groups(ab, type.aisles);
      const lanes = ab + type.aisles * (c === 'Y' ? 0.75 : 0.9);
      const lw = innerW / lanes;
      const rows = Math.ceil(cab.n / ab);
      const startX = x;
      let left = cab.n;
      const flat = c === 'F' || ['JL', 'JS', 'JA'].includes(cab.product);
      for (let r = 0; r < rows; r++) {
        const rowW = pitch * sc;
        const seatL = Math.max(3, rowW * (flat ? 0.86 : 0.7));
        let lane = 0, k = 0;
        const inRow = Math.min(ab, left);
        for (let gi = 0; gi < g.length; gi++) {
          for (let s = 0; s < g[gi]; s++) {
            if (k < inRow) {
              const y = iy + lane * lw + lw * 0.09;
              const h = lw * 0.82;
              const rx = Math.min(4, h / 3);
              out += `<rect x="${(x + (rowW - seatL) / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${seatL.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx}" fill="${C.classColor[c]}" opacity="0.92"/>`;
              if (flat && seatL > 10) out += `<rect x="${(x + (rowW - seatL) / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${(seatL * 0.22).toFixed(1)}" height="${h.toFixed(1)}" rx="${rx}" fill="rgba(0,0,0,0.25)"/>`;
            }
            lane++; k++;
          }
          if (gi < g.length - 1) lane += c === 'Y' ? 0.75 : 0.9;
        }
        left -= inRow; x += rowW;
      }
      if (x - startX > 26) labels += `<text x="${(startX + x) / 2}" y="${top - 10}" text-anchor="middle" font-size="12" font-weight="700" fill="${C.classColor[c]}">${C.classShort[c]} · ${cab.n}</text>`;
      out += `<line x1="${x}" x2="${x}" y1="${iy + 2}" y2="${iy + innerW - 2}" stroke="rgba(255,255,255,.28)" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    }
    const over = M.cabinUnits(cabin, type) > type.units + 0.01 || M.totalSeats(cabin) > type.maxSeats;
    const unused = !over && x1 - x > 4 ? `<rect x="${x}" y="${iy}" width="${x1 - x}" height="${innerW}" fill="url(#hatch)" rx="4"/>${x1 - x > 70 ? `<text x="${(x + x1) / 2}" y="${cy + 4}" text-anchor="middle" font-size="11" fill="rgba(255,255,255,.45)">unused floor</text>` : ''}` : '';
    let wins = '';
    for (let wx = x0 + 6; wx < x1; wx += 15) wins += `<rect x="${wx}" y="${top + 2}" width="6" height="2.4" rx="1" fill="rgba(160,190,230,.35)"/><rect x="${wx}" y="${top + fusW - 4.4}" width="6" height="2.4" rx="1" fill="rgba(160,190,230,.35)"/>`;
    const wingX = x0 + len * 0.36;
    return `<svg viewBox="0 0 ${W} ${H}" aria-label="Seat map">
      <defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,.1)" stroke-width="3"/></pattern>
        <linearGradient id="fz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2840"/><stop offset=".5" stop-color="#151d30"/><stop offset="1" stop-color="#1e2840"/></linearGradient></defs>
      <path d="M${wingX} ${top} L${wingX + 120} ${top - 34} L${wingX + 165} ${top - 34} L${wingX + 150} ${top} Z M${wingX} ${top + fusW} L${wingX + 120} ${top + fusW + 34} L${wingX + 165} ${top + fusW + 34} L${wingX + 150} ${top + fusW} Z" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.08)"/>
      <path d="M${x0} ${top} L${x1} ${top} Q${x1 + 70} ${top} ${W - 10} ${cy - 6} L${W - 10} ${cy + 6} Q${x1 + 70} ${top + fusW} ${x1} ${top + fusW} L${x0} ${top + fusW} Q${x0 - 90} ${top + fusW} ${x0 - 86} ${cy} Q${x0 - 90} ${top} ${x0} ${top} Z" fill="url(#fz)" stroke="${over ? 'var(--bad)' : 'rgba(255,255,255,.18)'}" stroke-width="${over ? 2 : 1.2}"/>
      <path d="M${x0 - 74} ${cy - 10} Q${x0 - 66} ${top + 16} ${x0 - 40} ${top + 12} L${x0 - 40} ${cy - 2} Z" fill="rgba(140,170,210,.25)"/>
      <rect x="${x0 - 30}" y="${iy}" width="22" height="${innerW}" rx="3" fill="rgba(255,255,255,.05)"/><text x="${x0 - 19}" y="${cy + 3}" text-anchor="middle" font-size="8" fill="rgba(255,255,255,.35)" transform="rotate(-90 ${x0 - 19} ${cy})">GALLEY</text>
      <rect x="${x1 + 6}" y="${iy}" width="26" height="${innerW}" rx="3" fill="rgba(255,255,255,.05)"/><text x="${x1 + 19}" y="${cy + 3}" text-anchor="middle" font-size="8" fill="rgba(255,255,255,.35)" transform="rotate(-90 ${x1 + 19} ${cy})">GALLEY · WC</text>
      ${wins}${unused}${out}${labels}
      <circle cx="${W - 14}" cy="${cy}" r="3" fill="${color}"/>
    </svg>`;
  };

  function quoteRow(type) {
    const ac = draft.ac;
    const units = M.cabinUnits(draft.cabin, type), seats = M.totalSeats(draft.cabin);
    const q = S.retrofitQuote(ac, draft.cabin, draft.amen);
    const over = units > type.units + 0.01 || seats > type.maxSeats;
    return { units, seats, q, over };
  }

  function render() {
    const st = S.state; const ac = draft.ac; const type = M.type(ac); const al = st.airline;
    const route = ac.routeId && st.routes.find((r) => r.id === ac.routeId);
    const dShort = route ? U.distKm(M.airports[route.a], M.airports[route.b]) : 1200;
    const dLong = 8000;
    const { units, seats, q, over } = quoteRow(type);
    const tmp = Object.assign({}, ac, { cabin: draft.cabin, amen: draft.amen });
    const rows = C.classes.map((c) => {
      const prods = M.productsFor(type, c);
      if (!prods.length) return '';
      const cab = draft.cabin[c] || { n: 0, product: prods[Math.min(prods.length - 1, c === 'Y' ? 2 : 0)] };
      draft.cabin[c] = cab;
      if (!prods.includes(cab.product)) cab.product = prods[0];
      const qa = cab.n ? M.classQuality(st, tmp, c, dShort, route ? [route.a, route.b] : []) : 0;
      const qb = cab.n && dLong <= type.range ? M.classQuality(st, tmp, c, dLong, []) : 0;
            return `<div class="cls-row">
        <div class="cls-name"><i style="background:${C.classColor[c]}"></i>${C.classShort[c]}</div>
        <div class="row gap"><select class="input sm grow" data-ch="cabProd" data-arg="${c}">${prods.map((p) => `<option value="${p}" ${cab.product === p ? 'selected' : ''}>${M.PRODUCTS[p].opt || M.PRODUCTS[p].name} · ${M.unitsPerSeat(p, type).toFixed(1)}×</option>`).join('')}</select>
          <div class="stepper"><button data-act="cabStep" data-arg="${c}:-${c === 'Y' ? 6 : 2}">−</button><input type="number" min="0" value="${cab.n}" data-ch="cabN" data-arg="${c}"><button data-act="cabStep" data-arg="${c}:${c === 'Y' ? 6 : 2}">+</button></div></div>
        <div class="right small">${cab.n ? `${U.stars(qa)}${qb ? `<div class="tiny muted">long-haul ${U.stars(qb)}</div>` : ''}` : '<span class="muted">not offered</span>'}</div>
      </div>`;
    }).join('');
    const seg = (key, opts, sub) => `<div class="seg">${opts.map(([v, l]) => `<button class="${(sub ? draft.amen[key][sub] : draft.amen[key]) === v ? 'on' : ''}" data-act="cabAmen" data-arg="${key}:${sub || ''}:${v}">${l}</button>`).join('')}</div>`;
    const mealRows = C.classes.filter((c) => draft.cabin[c] && draft.cabin[c].n).map((c) => {
      const opts = Object.entries(M.MEALS).filter(([k, m]) => !(m.premiumOnly && c === 'Y')).map(([k, m]) => [k, m.name]);
      return `<div class="row between gap" style="padding:4px 0"><span class="small"><span class="swatch" style="background:${C.classColor[c]}"></span>${C.classShort[c]}</span><select class="input sm" style="width:190px" data-ch="cabMeal" data-arg="${c}">${opts.map(([k, n]) => `<option value="${k}" ${draft.amen.meal[c] === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    }).join('');
    const html = `
      <div class="modal-head"><div class="grow"><h2>Cabin & service</h2><div class="sub">${ac.reg} · ${type.maker} ${type.name} · floor fits ${type.units} economy seats at 30" · exit limit ${type.maxSeats}</div></div><button class="icon-btn" data-act="modalClose">${UI.icon.close}</button></div>
      <div class="row gap wrap" style="margin-bottom:10px"><span class="tiny muted">PRESETS</span>
        ${[['max', 'All economy (max)'], ['lcc', 'Low-cost dense'], ['two', 'Two-class'], ['prem', 'Premium heavy'], ['flag', 'Flagship']].filter(([k]) => !(['prem', 'flag'].includes(k) && type.cat === 'turboprop')).map(([k, l]) => `<button class="btn sm ghost" data-act="cabPreset" data-arg="${k}">${l}</button>`).join('')}</div>
      <div class="seatmap">${UI.seatMap(type, draft.cabin, al.color)}</div>
      <div class="cap" style="margin:8px 0 6px">
        <div><div class="lbl"><span>Floor space</span><b class="${units > type.units + 0.01 ? 'neg' : ''}">${U.pct(units / type.units)}</b></div>${UI.bar(units / type.units, units > type.units + 0.01 ? 'bad' : 'brand')}</div>
        <div><div class="lbl"><span>Seats vs exit limit</span><b class="${seats > type.maxSeats ? 'neg' : ''}">${seats} / ${type.maxSeats}</b></div>${UI.bar(seats / type.maxSeats, seats > type.maxSeats ? 'bad' : 'good')}</div>
      </div>
      <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:20px;margin-top:8px">
        <div><h4>Classes & seats <span style="text-transform:none;letter-spacing:0">· quality ${route ? `on ${route.a}–${route.b}` : 'on a 1,200 km flight'}</span></h4>${rows}
          <label class="toggle" style="border:0"><span class="small">Fill remaining space with economy</span><input type="checkbox" data-ch="cabAuto" ${draft.autoY ? 'checked' : ''}></label></div>
        <div><h4>Service</h4>
          <label class="field">Meals</label>${mealRows || '<div class="muted small">Add seats first.</div>'}
          <label class="field" style="margin-top:12px">Entertainment</label>${seg('ife', [['none', 'None'], ['stream', 'Streaming'], ['seatback', 'Seatback screens']])}
          <label class="field" style="margin-top:12px">Wi-Fi</label>${seg('wifi', [['none', 'None'], ['paid', 'Paid'], ['free', 'Free']])}
          <label class="field" style="margin-top:12px">Checked bags (economy)</label>${seg('bags', [['incl', 'Included'], ['paid', 'Paid extra']])}
          <label class="toggle" style="margin-top:6px"><span class="small">USB & power outlets</span><input type="checkbox" data-ch="cabPower" ${draft.amen.power ? 'checked' : ''}></label>
          <div class="tiny muted" style="margin-top:8px">Better service raises your share of passengers and your reputation, but adds catering cost per passenger. Paid bags, Wi-Fi and buy-on-board earn extra revenue but annoy people a little.</div>
        </div>
      </div>
      <div class="modal-foot">
        <div class="grow small">${over ? '<span class="neg">Over capacity. Remove seats or pick a smaller product.</span>' : q.changed ? `${q.cost ? `Retrofit <b>${U.money(q.cost)}</b>` : 'No installation cost'}${q.days ? ` · out of service <b>${q.days} days</b>` : ''}${['flying', 'ferry'].includes(ac.status) && q.hard ? ' · starts after landing' : ''}` : '<span class="muted">No changes yet</span>'}</div>
        <button class="btn ghost" data-act="modalClose">Cancel</button>
        <button class="btn primary" data-act="cabApply" ${over || !q.changed || st.cash < q.cost ? 'disabled' : ''}>Apply</button>
      </div>`;
    const m = document.querySelector('.modal.cabin');
    if (m) { const sc = m.scrollTop; m.innerHTML = html; m.scrollTop = sc; } else UI.modalOpen(html, 'cabin');
  }

  function fill() {
    if (!draft.autoY) return;
    const type = M.type(draft.ac);
    if (!M.productsFor(type, 'Y').length) return;
    M.fillEconomy(draft.cabin, type);
  }

  UI.openCabin = function (acId, onDone) {
    const ac = S.state.fleet.find((a) => a.id === acId); if (!ac) return;
    draft = { ac, cabin: JSON.parse(JSON.stringify(ac.cabin)), amen: JSON.parse(JSON.stringify(ac.amen)), autoY: true, onDone };
    render();
  };
  UI.inputs.cabProd = (v, el) => { const c = el.dataset.arg; draft.cabin[c].product = v; if (c !== 'Y') fill(); else if (draft.autoY) fill(); render(); };
  UI.inputs.cabN = (v, el) => { const c = el.dataset.arg; draft.cabin[c].n = Math.max(0, Math.round(+v || 0)); if (c === 'Y') draft.autoY = false; else fill(); render(); };
  UI.actions.cabStep = (arg) => { const [c, d] = arg.split(':'); draft.cabin[c].n = Math.max(0, draft.cabin[c].n + +d); if (c === 'Y') draft.autoY = false; else fill(); render(); };
  UI.inputs.cabAuto = (v) => { draft.autoY = v; fill(); render(); };
  UI.inputs.cabMeal = (v, el) => { draft.amen.meal[el.dataset.arg] = v; render(); };
  UI.inputs.cabPower = (v) => { draft.amen.power = v; render(); };
  UI.actions.cabAmen = (arg) => { const [k, sub, v] = arg.split(':'); if (sub) draft.amen[k][sub] = v; else draft.amen[k] = v; render(); };
  UI.actions.cabPreset = (k) => {
    const type = M.type(draft.ac); const wide = type.aisles === 2; const cab = {};
    const has = (c, p) => M.productsFor(type, c).includes(p);
    if (k === 'max') { cab.Y = { n: 0, product: 'Y29' }; }
    if (k === 'lcc') { cab.Y = { n: 0, product: wide && has('Y', 'YD') ? 'YD' : 'Y28' }; Object.assign(draft.amen, { ife: 'none', wifi: 'paid', bags: 'paid', power: false }); draft.amen.meal.Y = 'bob'; }
    if (k === 'two') { if (has('J', wide ? 'JL' : 'JR')) cab.J = { n: wide ? 28 : type.cat === 'regional' ? 6 : 12, product: wide ? 'JL' : 'JR' }; cab.Y = { n: 0, product: 'Y31' }; }
    if (k === 'prem') { if (has('J', wide ? 'JS' : 'JL')) cab.J = { n: wide ? 42 : 16, product: wide ? 'JS' : 'JL' }; else if (has('J', 'JR')) cab.J = { n: 12, product: 'JR' }; if (has('W', 'W38')) cab.W = { n: wide ? 35 : 24, product: 'W38' }; cab.Y = { n: 0, product: 'Y32' }; Object.assign(draft.amen, { ife: wide ? 'seatback' : 'stream', wifi: 'free', power: true, bags: 'incl' }); }
    if (k === 'flag') { if (has('F', 'FS')) cab.F = { n: 6, product: 'FS' }; if (has('J', 'JS')) cab.J = { n: wide ? 48 : 16, product: 'JS' }; else if (has('J', 'JR')) cab.J = { n: 16, product: 'JR' }; if (has('W', 'W38')) cab.W = { n: wide ? 28 : 18, product: 'W38' }; cab.Y = { n: 0, product: 'Y32' }; Object.assign(draft.amen, { ife: wide ? 'seatback' : 'stream', wifi: 'free', power: true, bags: 'incl' }); draft.amen.meal = { F: 'dine', J: 'dine', W: 'hot', Y: 'hot' }; }
    if (k !== 'lcc' && draft.amen.meal.Y === 'bob') draft.amen.meal.Y = 'snack';
    for (const c of ['F', 'J', 'W']) if (cab[c]) draft.amen.meal[c] = draft.amen.meal[c] && draft.amen.meal[c] !== 'bob' ? draft.amen.meal[c] : 'hot';
    draft.cabin = cab; draft.autoY = true; fill(); render();
  };
  UI.actions.cabApply = () => {
    for (const c of C.classes) if (draft.cabin[c] && !draft.cabin[c].n) delete draft.cabin[c];
    const res = S.retrofit(draft.ac.id, draft.cabin, draft.amen);
    if (UI.result(res, res.q && res.q.cost ? `Cabin retrofit booked · ${U.money(res.q.cost)}` : 'Service updated')) {
      const fn = draft.onDone; UI.modalClose(); draft = null; if (fn) fn();
      S.state.tutorial.cabin = true;
    }
  };
})();
