// Founding screen: name, livery, hub, difficulty.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI;
  const PALETTES = [
    ['#0b3d91', '#f5c35b'], ['#c8102e', '#ffffff'], ['#0f766e', '#fbbf24'], ['#111827', '#f97316'], ['#6d28d9', '#f0abfc'],
    ['#065f46', '#a7f3d0'], ['#b45309', '#fde68a'], ['#1d4ed8', '#bae6fd'], ['#9f1239', '#fecdd3'], ['#0e7490', '#e0f2fe'],
    ['#4d7c0f', '#ecfccb'], ['#e11d48', '#1e1b4b'], ['#334155', '#f8fafc'], ['#c2410c', '#1c1917'],
  ];
  const A = ['Desert', 'Mirage', 'Phoenix', 'Tailwind', 'Horizon', 'Meridian', 'Solstice', 'Cobalt', 'Aurora', 'Sirocco', 'Albatross', 'Kestrel', 'Halcyon', 'Monsoon', 'Lazarus', 'Second Wind', 'Dune', 'Saguaro', 'Ember', 'Northstar'];
  const B = ['Air', 'Airways', 'Airlines', 'Aviation', 'Jet', 'Air Lines'];
  const FEATURED = ['LIS', 'DEN', 'SIN', 'KEF', 'PTY', 'HNL', 'NBO', 'AKL', 'MAN', 'BCN', 'YVR', 'CPT'];
  const ng = { name: '', code: '', pal: 0, color: PALETTES[0][0], color2: PALETTES[0][1], hub: null, diff: 'standard', q: '' };

  function suggest() {
    ng.name = `${A[Math.floor(Math.random() * A.length)]} ${B[Math.floor(Math.random() * B.length)]}`;
    ng.code = ng.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    if (ng.code.length < 2) ng.code = ng.name.slice(0, 2).toUpperCase();
  }

  function hubInfo() {
    const ap = M.airports[ng.hub];
    if (!ap) return `<div class="note">Pick a hub. It's where your planes are based, so slot costs, local demand and rivals there shape your early game.</div>`;
    const rivals = BY_DATA.airlines.filter((a) => a.hubs.includes(ap.iata));
    const slotTxt = ['Unconstrained. Fly as often as you like.', 'Busy. Slots are cheap.', 'Congested. Slots are expensive.', 'Severely slot-constrained. Slots are very expensive and scarce.'][ap.slot];
    return `<div class="box">
      <div class="row between"><div><span class="iata" style="font-size:20px">${ap.iata}</span> <span class="muted">${ap.icao}</span></div><span class="tag l${ap.slot}">SLOT ${ap.slot}</span></div>
      <div style="font-weight:600;margin-top:2px">${U.esc(ap.name)}</div>
      <div class="muted small">${U.esc(ap.city)}, ${ap.country} · ${ap.traffic.toFixed(1)}M pax/yr · runway ${U.num(ap.runway)} m</div>
      <div class="grid2 small" style="margin-top:9px">
        <div><label class="field">Business</label>${UI.bar(ap.biz, 'brand')}</div>
        <div><label class="field">Leisure</label>${UI.bar(ap.tour, 'good')}</div>
      </div>
      <p class="small" style="margin:10px 0 4px">${slotTxt}${ap.slot ? ' You get 14 free starter slots here.' : ''}</p>
      <p class="small muted" style="margin:0">${rivals.length ? `Home carriers: ${rivals.map((r) => `<span class="swatch" style="background:${r.color}"></span>${U.esc(r.name)}`).join(', ')}` : 'No major airline is based here, so the field is open.'}</p>
    </div>`;
  }

  function render() {
    let el = document.getElementById('ng');
    if (!el) { el = document.createElement('div'); el.id = 'ng'; el.className = 'ng'; document.body.appendChild(el); }
    const featured = FEATURED.filter((c) => M.airports[c]);
    el.innerHTML = `
      <div class="ng-hero">
        <div class="logo">BONEYARD</div>
        <div class="tag2">Pull retired jets out of the desert, fit them out, and build an airline that takes on the world's carriers on real routes.</div>
      </div>
      <div class="ng-form">
        <div class="row between" style="margin-bottom:12px">
          <div><div style="font:700 20px var(--display)">Found your airline</div><div class="muted small">Every empire starts with one aircraft.</div></div>
          <div id="ng-tail">${UI.tail(ng.color, ng.color2, ng.code || '··', 52)}</div>
        </div>
        <div class="step">1 · Identity</div>
        <div class="row gap">
          <div class="grow"><label class="field">Airline name</label><input class="input" id="ng-name" data-in="ngName" maxlength="32" value="${U.esc(ng.name)}" placeholder="e.g. Sirocco Airways"></div>
          <div style="width:74px"><label class="field">Code</label><input class="input mono" id="ng-code" data-in="ngCode" maxlength="2" value="${U.esc(ng.code)}" style="text-transform:uppercase;text-align:center;font-weight:700"></div>
          <div style="padding-top:20px"><button class="btn" data-act="ngSuggest" title="Suggest a name">↻</button></div>
        </div>
        <div class="step">2 · Livery</div>
        <div class="swatches">${PALETTES.map((p, i) => `<button class="${ng.pal === i ? 'on' : ''}" data-act="ngPal" data-arg="${i}" title="Livery ${i + 1}"><span style="background:${p[0]}"></span><span style="background:${p[1]}"></span></button>`).join('')}
          <label class="btn sm" style="height:34px">Custom <input type="color" data-ch="ngC1" value="${ng.color}" style="width:22px;height:22px;border:0;background:none;padding:0"><input type="color" data-ch="ngC2" value="${ng.color2}" style="width:22px;height:22px;border:0;background:none;padding:0"></label>
        </div>
        <div class="step">3 · Hub airport</div>
        <div class="hubs">${featured.map((c) => { const a = M.airports[c]; return `<button class="${ng.hub === c ? 'on' : ''}" data-act="ngHub" data-arg="${c}"><b>${c}</b><small>${U.esc(a.city)}</small></button>`; }).join('')}</div>
        <div style="margin-top:8px"><input class="input" id="ng-q" data-in="ngQ" placeholder="Or search any airport: city, name or code…" value="${U.esc(ng.q)}" autocomplete="off"><div class="search-res" id="ng-res"></div></div>
        <div style="margin-top:10px" id="ng-hubinfo">${hubInfo()}</div>
        <div class="step">4 · Starting capital</div>
        <div class="diff">${Object.entries(C.difficulties).map(([k, d]) => `<button class="${ng.diff === k ? 'on' : ''}" data-act="ngDiff" data-arg="${k}"><b>${d.label}</b><span>${U.money(d.cash)}</span><small>${d.note}</small></button>`).join('')}</div>
        <button class="btn primary block" style="margin-top:18px;height:44px;font-size:15px" data-act="ngGo">Found ${U.esc(ng.name || 'airline')}</button>
        <div class="muted tiny center" style="margin-top:10px">Your game saves in this browser. Flights keep running while you're away.</div>
      </div>`;
    searchRes();
  }
  function searchRes() {
    const box = document.getElementById('ng-res'); if (!box) return;
    const q = ng.q.trim().toLowerCase();
    if (q.length < 2) { box.innerHTML = ''; return; }
    const res = M.airportList.filter((a) => a.iata.toLowerCase() === q || a.city.toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || a.country.toLowerCase() === q)
      .sort((a, b) => (b.iata.toLowerCase() === q) - (a.iata.toLowerCase() === q) || b.traffic - a.traffic).slice(0, 8);
    box.innerHTML = res.map((a) => `<button data-act="ngHub" data-arg="${a.iata}"><b>${a.iata}</b><span>${U.esc(a.city)} · <span class="muted">${U.esc(a.name)}</span></span><small>${a.traffic.toFixed(0)}M</small></button>`).join('') || '<div class="muted small" style="padding:8px 10px">No match</div>';
  }
  const updTail = () => { const t = document.getElementById('ng-tail'); if (t) t.innerHTML = UI.tail(ng.color, ng.color2, ng.code || '··', 52); const b = document.querySelector('[data-act=ngGo]'); if (b) b.textContent = `Found ${ng.name || 'airline'}`; };

  UI.inputs.ngName = (v) => { ng.name = v; if (!ng._codeEdited) { ng.code = v.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); const c = document.getElementById('ng-code'); if (c) c.value = ng.code; } updTail(); };
  UI.inputs.ngCode = (v) => { ng.code = v.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 2); ng._codeEdited = true; updTail(); };
  UI.inputs.ngQ = (v) => { ng.q = v; searchRes(); };
  UI.inputs.ngC1 = (v) => { ng.color = v; ng.pal = -1; render(); };
  UI.inputs.ngC2 = (v) => { ng.color2 = v; ng.pal = -1; render(); };
  UI.actions.ngSuggest = () => { suggest(); ng._codeEdited = false; render(); };
  UI.actions.ngPal = (i) => { ng.pal = +i; ng.color = PALETTES[i][0]; ng.color2 = PALETTES[i][1]; render(); };
  UI.actions.ngHub = (c) => { ng.hub = c; ng.q = ''; render(); const a = M.airports[c]; BY.stopSpin = true; BY.MP.flyTo(a.lon, a.lat, 3.4); };
  UI.actions.ngDiff = (d) => { ng.diff = d; render(); };
  UI.actions.ngGo = () => {
    if (!ng.name.trim()) return UI.toast('Give your airline a name', 'bad');
    if (!/^[A-Z0-9]{2}$/.test(ng.code)) return UI.toast('Airline code must be 2 letters', 'bad');
    if (!ng.hub) return UI.toast('Choose a hub airport', 'bad');
    S.newGame({ name: ng.name.trim(), code: ng.code, color: ng.color, color2: ng.color2, hub: ng.hub, difficulty: ng.diff });
    document.getElementById('ng').remove();
    BY.start(true);
  };

  UI.newGame = function () { suggest(); ng.hub = null; render(); };
})();
