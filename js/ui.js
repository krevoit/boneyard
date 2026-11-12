// UI core: shell, panel router, modals, toasts, floating cards, shared widgets and livery art.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S;
  const UI = { panel: null, sub: null, actions: {}, inputs: {}, views: {}, card: null, modal: null };
  const $ = (sel, root = document) => root.querySelector(sel);
  UI.$ = $;

  // ---------- Icons ----------
  const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  UI.icon = {
    hq: I('<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/>'),
    fleet: I('<path d="M2.5 13.5 21 8.8c.9-.2 1.4.9.6 1.4L15 14l-1.6 6.4-2 .6.4-5.3-4.3 1.2-1.6 2.3-1.5.4.5-3.3-3-1.3z"/>'),
    market: I('<path d="M3 9h18l-1.5 11h-15z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>'),
    routes: I('<circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="6" r="2.2"/><path d="M7 17c6-1 4-9 10-10" stroke-dasharray="2.4 2.6"/>'),
    airports: I('<path d="M12 3v18"/><path d="M5 8h14"/><path d="M7 21h10"/><path d="M8 8l-2 6M16 8l2 6"/>'),
    rivals: I('<path d="M4 20 10 4l2 7 2-7 6 16"/><path d="M7 13h10"/>'),
    finance: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    settings: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    close: I('<path d="M6 6l12 12M18 6 6 18"/>'),
    back: I('<path d="M15 6l-6 6 6 6"/>'),
    pause: I('<path d="M9 5v14M15 5v14" stroke-width="2.4"/>'),
    play: I('<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>'),
    ff: I('<path d="M4 6v12l8-6zM12 6v12l8-6z" fill="currentColor" stroke="none"/>'),
    fff: I('<path d="M2 6v12l6.5-6zM8.5 6v12l6.5-6zM15 6v12l6.5-6z" fill="currentColor" stroke="none"/>'),
    ffff: I('<path d="M1 7v10l5-5zM6 7v10l5-5zM11 7v10l5-5zM16 7v10l5-5z" fill="currentColor" stroke="none"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>'),
    target: I('<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
    seat: I('<path d="M7 4v9a2 2 0 0 0 2 2h7"/><path d="M7 13h9l2 7"/><path d="M9 15l-1 5"/>'),
    wrench: I('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    fuel: I('<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M7 7h4"/>'),
    star: I('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    globe: I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  };

  // ---------- Livery art ----------
  UI.tail = function (color, color2, code, size = 40) {
    return `<svg class="tail" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">
      <path d="M8 38 L20 3 Q22 1 26 2 L31 4 L27 38 Z" fill="${color}"/>
      <path d="M14 38 L23 12 L30 13 L28 38 Z" fill="${color2}" opacity="0.9"/>
      <path d="M8 38 L20 3 Q22 1 26 2 L31 4 L27 38 Z" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="0.8"/>
      <text x="22" y="30" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700" fill="#fff" transform="rotate(-8 22 30)">${U.esc((code || '').slice(0, 2))}</text>
    </svg>`;
  };
  // Side profile of an airliner in house livery.
  UI.profile = function (type, color, color2, reg, code, w = 560) {
    const wide = type.aisles === 2, jumbo = type.cat === 'jumbo', prop = type.cat === 'turboprop';
    const L = 520, H = wide ? 50 : 40, y0 = 70;
    const top = y0 - H / 2, bot = y0 + H / 2;
    const hump = jumbo && type.id !== 'A388' ? `<path d="M70 ${top} Q90 ${top - 22} 170 ${top - 20} L215 ${top - 18} Q230 ${top - 10} 235 ${top} Z" fill="#f4f6f9"/>` : '';
    const deck2 = type.id === 'A388' ? `<rect x="80" y="${top - 18}" width="330" height="22" rx="11" fill="#f4f6f9"/>` : '';
    const winY = y0 - H * 0.12;
    let wins = '';
    for (let x = 95; x < 430; x += wide ? 9 : 10) wins += `<rect x="${x}" y="${winY}" width="4" height="5" rx="1.6" fill="#2b3a52"/>`;
    if (type.id === 'A388') for (let x = 100; x < 400; x += 10) wins += `<rect x="${x}" y="${top - 10}" width="4" height="5" rx="1.6" fill="#2b3a52"/>`;
    const eng = prop
      ? `<rect x="190" y="${top - 6}" width="60" height="12" rx="6" fill="#d9dee6"/><ellipse cx="188" cy="${top}" rx="2" ry="20" fill="#8b95a5" opacity="0.6"/>`
      : `<rect x="${wide ? 180 : 195}" y="${bot + 4}" width="${wide ? 70 : 55}" height="${wide ? 22 : 17}" rx="9" fill="#dfe3ea" stroke="#b9c0cc" stroke-width="0.8"/><rect x="${wide ? 180 : 195}" y="${bot + 4}" width="12" height="${wide ? 22 : 17}" rx="5" fill="${color}"/>`;
    const tailEng = type.id === 'MD11' ? `<rect x="452" y="${top - 30}" width="46" height="14" rx="7" fill="#dfe3ea"/>` : '';
    const rearEng = type.id === 'B712' || type.cat === 'regional' && type.id === 'CRJ9' ? `<rect x="400" y="${top - 6}" width="44" height="13" rx="6.5" fill="#dfe3ea"/>` : '';
    return `<svg class="profile" viewBox="0 0 ${L + 40} 150" width="100%" style="max-width:${w}px" aria-label="${U.esc(type.name)} in house livery">
      <defs><linearGradient id="fus" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#eef1f5"/><stop offset="1" stop-color="#c9d0db"/></linearGradient></defs>
      <ellipse cx="290" cy="${bot + 38}" rx="250" ry="6" fill="rgba(0,0,0,0.35)"/>
      ${hump}${deck2}
      <path d="M40 ${y0} Q42 ${top} 90 ${top} L440 ${top} L520 ${top - 6} L535 ${top - 2} L520 ${y0 + 2} L440 ${bot} L90 ${bot} Q42 ${bot} 40 ${y0} Z" fill="url(#fus)" stroke="#b9c0cc" stroke-width="0.8"/>
      <path d="M40 ${y0 + 3} Q60 ${bot - 2} 110 ${bot - 4} L440 ${bot - 6} L520 ${y0 + 2} L440 ${bot} L90 ${bot} Q42 ${bot} 40 ${y0} Z" fill="${color}" opacity="0.95"/>
      <path d="M60 ${y0 + 6} L440 ${y0 + 2} L470 ${y0 - 1}" stroke="${color2}" stroke-width="3" fill="none"/>
      <path d="M440 ${top} L470 ${top - 58} Q474 ${top - 64} 486 ${top - 64} L512 ${top - 64} L520 ${top - 6} Z" fill="${color}"/>
      <path d="M458 ${top - 20} L476 ${top - 58} L500 ${top - 58} L506 ${top - 22} Z" fill="${color2}" opacity="0.9"/>
      <text x="490" y="${top - 30}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="15" font-weight="800" fill="#fff">${U.esc(code)}</text>
      <path d="M480 ${y0 - 4} L540 ${y0 - 10} L540 ${y0 - 4} L482 ${y0 + 1} Z" fill="#cfd5de"/>
      ${wins}
      <path d="M52 ${y0 - 9} Q58 ${top + 4} 74 ${top + 3} L76 ${y0 - 8} Z" fill="#1d2738"/>
      <path d="M170 ${y0 + 4} L300 ${y0 + 2} L330 ${y0 + 22} L250 ${y0 + 26} Z" fill="#c7ced9" opacity="0.95"/>
      ${eng}${tailEng}${rearEng}
      <text x="420" y="${bot - 9}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="8" fill="rgba(255,255,255,0.85)">${U.esc(reg)}</text>
      <line x1="120" y1="${bot}" x2="120" y2="${bot + 26}" stroke="#596377" stroke-width="3"/><circle cx="120" cy="${bot + 28}" r="5" fill="#222a36"/>
      <line x1="260" y1="${bot}" x2="260" y2="${bot + 26}" stroke="#596377" stroke-width="3"/><circle cx="256" cy="${bot + 28}" r="6" fill="#222a36"/><circle cx="266" cy="${bot + 28}" r="6" fill="#222a36"/>
    </svg>`;
  };

  // ---------- Widgets ----------
  UI.bar = (v, cls = '', label = '') => `<div class="bar ${cls}" title="${label}"><i style="width:${U.clamp(v * 100, 0, 100).toFixed(1)}%"></i></div>`;
  UI.condBar = (c) => UI.bar(c, c > 0.7 ? 'good' : c > 0.5 ? 'warn' : 'bad', `Condition ${U.pct(c)}`);
  UI.chip = (text, kind = '') => `<span class="chip ${kind}">${text}</span>`;
  UI.statusChip = function (ac) {
    const map = {
      ordered: [ac.lease ? 'Lease · arriving' : 'On order', 'muted'], stored: [ac.cond < 0.5 ? 'Parked · not airworthy' : 'Parked in storage', 'amber'],
      restoring: ['Restoring', 'amber'], retrofit: ['Cabin retrofit', 'blue'], maint: ['Heavy check', 'blue'],
      ferry: ['Ferry flight', 'amber'], flying: ['In flight', 'good'], idle: [ac.routeId ? 'On ground' : 'Unassigned', ac.routeId ? '' : 'muted'],
    };
    const [t, k] = map[ac.status] || [ac.status, ''];
    return UI.chip(t, k);
  };
  UI.money = (v, sign) => `<span class="${v < 0 ? 'neg' : sign ? 'pos' : ''}">${U.money(v, { sign })}</span>`;
  UI.kpi = (label, value, sub = '') => `<div class="kpi"><label>${label}</label><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  UI.spark = function (vals, w = 90, h = 24) {
    if (!vals || vals.length < 2) return `<svg width="${w}" height="${h}"></svg>`;
    const mn = Math.min(0, ...vals), mx = Math.max(0, ...vals), rg = mx - mn || 1;
    const bw = w / vals.length;
    const zero = h - ((0 - mn) / rg) * h;
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${vals.map((v, i) => {
      const y = h - ((Math.max(v, 0) - mn) / rg) * h, y2 = h - ((Math.min(v, 0) - mn) / rg) * h;
      return `<rect x="${i * bw + 0.5}" y="${y}" width="${Math.max(1, bw - 1.5)}" height="${Math.max(1, y2 - y)}" rx="1" fill="${v >= 0 ? 'var(--good)' : 'var(--bad)'}"/>`;
    }).join('')}<line x1="0" x2="${w}" y1="${zero}" y2="${zero}" stroke="rgba(255,255,255,.18)"/></svg>`;
  };
  UI.acName = (ac) => `<span class="reg">${U.esc(ac.reg)}</span>${ac.nick ? ` <span class="nick">“${U.esc(ac.nick)}”</span>` : ''}`;
  UI.apName = (iata) => { const a = M.airports[iata] || M.yards[iata]; return a ? `<span class="iata">${iata}</span> <span class="muted">${U.esc(a.city)}</span>` : iata; };

  // ---------- Toasts ----------
  UI.toast = function (text, kind = 'info', ms = 5200) {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<i></i><span>${text}</span>`;
    $('#toasts').prepend(el);
    requestAnimationFrame(() => el.classList.add('in'));
    const kids = $('#toasts').children;
    while (kids.length > 4) kids[kids.length - 1].remove();
    setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, ms);
  };
  UI.result = function (res, okText) {
    if (!res) return;
    if (res.ok === false) UI.toast(res.msg, 'bad');
    else if (okText) UI.toast(okText, 'good');
    return res.ok !== false;
  };

  // ---------- Panel router ----------
  UI.open = function (name, sub) {
    if (UI.panel === 'planner' && name !== 'planner') { BY.MP.setPlan(); BY.MP.setRange(); }
    UI.panel = name; UI.sub = sub || null;
    document.querySelectorAll('#rail button').forEach((b) => b.classList.toggle('on', b.dataset.panel === name));
    const p = $('#panel');
    p.classList.add('open');
    p.classList.toggle('wide', !!(UI.views[name] && UI.views[name].wide));
    UI.render();
  };
  UI.close = function () {
    if (UI.panel === 'planner') { BY.MP.setPlan(); BY.MP.setRange(); }
    UI.panel = null; UI.sub = null;
    $('#panel').classList.remove('open');
    document.querySelectorAll('#rail button').forEach((b) => b.classList.remove('on'));
  };
  UI.render = function () {
    const v = UI.views[UI.panel]; if (!v) return;
    const st = S.state;
    const scroll = $('#panel-body').scrollTop;
    const out = v.render(st, UI.sub);
    $('#panel-title').innerHTML = out.title;
    $('#panel-back').style.visibility = out.back ? 'visible' : 'hidden';
    $('#panel-back').dataset.back = out.back || '';
    $('#panel-body').innerHTML = out.html;
    if (out.keepScroll !== false) $('#panel-body').scrollTop = scroll;
    if (v.after) v.after(st, UI.sub);
  };
  UI.refreshPanel = function () {
    if (!UI.panel) return;
    const v = UI.views[UI.panel];
    if (!v || !v.live) return;
    const ae = document.activeElement;
    if (ae && $('#panel').contains(ae) && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
    if (UI._hoverHold) return;
    UI.render();
  };

  // ---------- Modals ----------
  UI.modalOpen = function (html, cls = '') {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-back"></div><div class="modal ${cls}">${html}</div>`;
    root.classList.add('open');
    UI.modal = true;
  };
  UI.modalClose = function () { const root = $('#modal-root'); root.classList.remove('open'); root.innerHTML = ''; UI.modal = null; UI.modalCtx = null; };
  UI.confirm = function (title, body, okLabel, fn, danger) {
    UI.modalOpen(`<h3>${title}</h3><p class="muted">${body}</p><div class="row end gap"><button class="btn ghost" data-act="modalClose">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="confirmOk">${okLabel}</button></div>`, 'small');
    UI._confirmFn = fn;
  };
  UI.actions.confirmOk = () => { const fn = UI._confirmFn; UI.modalClose(); if (fn) fn(); };
  UI.actions.modalClose = () => UI.modalClose();

  // ---------- Floating card ----------
  UI.showCard = function (kind, id) { UI.card = { kind, id }; UI.renderCard(); };
  UI.hideCard = function () { UI.card = null; $('#card').classList.remove('open'); BY.MP.select(null); };
  UI.renderCard = function () {
    const el = $('#card'); const st = S.state;
    if (!UI.card || !st) { el.classList.remove('open'); return; }
    const fn = UI.cards[UI.card.kind]; if (!fn) return;
    const html = fn(st, UI.card.id);
    if (!html) { UI.hideCard(); return; }
    el.innerHTML = `<button class="icon-btn card-x" data-act="hideCard">${UI.icon.close}</button>` + html;
    el.classList.add('open');
  };
  UI.actions.hideCard = () => UI.hideCard();
  UI.cards = {};

  // ---------- Top bar ----------
  UI.renderTop = function () {
    const st = S.state; if (!st) return;
    const al = st.airline;
    $('#brand').innerHTML = `${UI.tail(al.color, al.color2, al.code, 34)}<div><b>${U.esc(al.name)}</b><small><span class="iata">${al.code}</span> · Hub ${al.hub}</small></div>`;
    document.documentElement.style.setProperty('--brand', al.color);
    document.documentElement.style.setProperty('--brand2', al.color2);
    UI.renderSpeed();
  };
  UI.renderSpeed = function () {
    const st = S.state; if (!st) return;
    const icons = [UI.icon.pause, UI.icon.play, UI.icon.ff, UI.icon.fff, UI.icon.ffff];
    $('#speed').innerHTML = C.speeds.map((s) => `<button class="${st.speed === s.id ? 'on' : ''}" data-act="speed" data-arg="${s.id}" title="${s.label} (key ${s.id === 0 ? 'Space' : s.id})">${icons[s.id]}</button>`).join('');
  };
  UI.actions.speed = (id) => { S.state.speed = +id; if (+id > 0) S.state._lastSpeed = +id; UI.renderSpeed(); };
  UI.live = function () {
    const st = S.state; if (!st) return;
    $('#clock').innerHTML = `<b>${U.fmtDate(st.time)}</b><small>UTC · Week ${Math.floor(st.time / 168) + 1}</small>`;
    const last = st.history[st.history.length - 1];
    const wk = st.week;
    const wkRev = wk.rev.tickets + wk.rev.ancillary;
    $('#kpis').innerHTML = `
      <div class="tk"><label>Cash</label><b class="${st.cash < 0 ? 'neg' : ''}">${U.money(st.cash)}</b></div>
      <div class="tk"><label>Last week</label><b class="${last ? (last.profit >= 0 ? 'pos' : 'neg') : ''}">${last ? U.money(last.profit, { sign: true }) : '—'}</b></div>
      <div class="tk hide-s"><label>This week</label><b>${U.money(wkRev)}</b><small>${U.num(wk.pax)} pax</small></div>
      <div class="tk hide-s"><label>Reputation</label><b>${Math.round(st.reputation)}</b><small>${UI.bar(st.reputation / 100, 'rep')}</small></div>
      <div class="tk hide-m"><label>Jet fuel</label><b>$${st.fuelPrice.toFixed(2)}</b><small>per kg</small></div>`;
    const n = st.news[0];
    if (n && UI._lastTicker !== n) { UI._lastTicker = n; const tk = $('#ticker'); tk.innerHTML = `<span class="dot ${n.kind}"></span><span class="t">${U.fmtDay(n.t)}</span> ${n.text}`; tk.classList.remove('flash'); void tk.offsetWidth; tk.classList.add('flash'); }
    if (UI.card && (UI.card.kind === 'plane' || UI.card.kind === 'airport')) UI.renderCard();
  };

  // ---------- Event delegation ----------
  UI.bindGlobal = function () {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const fn = UI.actions[el.dataset.act];
      if (fn) { e.preventDefault(); fn(el.dataset.arg, el, e); }
    });
    document.addEventListener('input', (e) => {
      const el = e.target.closest('[data-in]');
      if (!el) return;
      const fn = UI.inputs[el.dataset.in];
      if (fn) fn(el.value, el, e);
    });
    document.addEventListener('change', (e) => {
      const el = e.target.closest('[data-ch]');
      if (!el) return;
      const fn = UI.inputs[el.dataset.ch];
      if (fn) fn(el.type === 'checkbox' ? el.checked : el.value, el, e);
    });
    $('#panel').addEventListener('mouseenter', () => (UI._hoverHold = false));
    document.querySelectorAll('#rail button').forEach((b) => b.addEventListener('click', () => (UI.panel === b.dataset.panel && !UI.sub ? UI.close() : UI.open(b.dataset.panel))));
    $('#panel-close').addEventListener('click', () => UI.close());
    $('#panel-back').addEventListener('click', () => { const b = $('#panel-back').dataset.back; if (b) { const [p, s] = b.split(':'); UI.open(p, s || null); } });
    document.addEventListener('keydown', (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)) return;
      if (!S.state) return;
      if (e.code === 'Space') { e.preventDefault(); UI.actions.speed(S.state.speed === 0 ? (S.state._lastSpeed || C.defaultSpeed) : 0); }
      else if (/^Digit[1-4]$/.test(e.code)) UI.actions.speed(e.code.slice(5));
      else if (e.key === 'Escape') { if (UI.modal) UI.modalClose(); else if (UI.card) UI.hideCard(); else UI.close(); }
    });
  };

  BY.UI = UI;
})();
