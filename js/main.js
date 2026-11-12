// Bootstrap and main loop.
(function () {
  const U = BY.U, C = BY.CONFIG, M = BY.M, S = BY.S, UI = BY.UI, MP = BY.MP;

  function hydrateIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = UI.icon[el.dataset.icon] || ''));
    document.getElementById('panel-close').innerHTML = UI.icon.close;
    document.getElementById('panel-back').innerHTML = UI.icon.back;
  }

  BY.start = function (fresh) {
    const st = S.state;
    document.body.classList.remove('pregame');
    UI.renderTop();
    UI.live();
    MP.updateAirports(st);
    MP.updateRoutes(st);
    const hub = M.airports[st.airline.hub];
    BY.stopSpin = true;
    MP.flyTo(hub.lon, hub.lat, fresh ? 3.6 : 3);
    UI.open('hq');
    BY.running = true;
    if (fresh) setTimeout(() => UI.toast(`Welcome aboard. Head to <b>Market</b> to find your first aircraft.`, 'good', 8000), 1200);
    S.save();
  };

  function wireEvents() {
    S.on('news', ({ text, kind, toast }) => { if (toast) UI.toast(text, kind); });
    S.on('change', () => {
      MP.updateAirports(S.state); MP.updateRoutes(S.state);
      if (UI.panel && !UI.modal) UI.render();
      UI.renderCard();
    });
    S.on('week', () => { if (UI.panel && ['hq', 'finance', 'routes', 'rivals'].includes(UI.panel)) UI.refreshPanel(); });
    MP.on('airport', (iata) => UI.onAirport(iata));
    MP.on('plane', (id) => { MP.select(id, false); UI.showCard('plane', id); });
    MP.on('yard', (id) => UI.showCard('yard', id));
    MP.on('route', (id) => UI.open('routes', id));
    MP.on('empty', () => { if (UI.card) UI.hideCard(); });
    MP.on('unfollow', () => UI.renderCard());
    document.addEventListener('visibilitychange', () => {
      if (!S.state || !BY.running) return;
      if (document.hidden) { S.save(); return; }
      const away = S.catchUp();
      if (away && away.flights > 0) UI.toast(`While you were away: ${away.flights} flights, ${U.num(away.pax)} passengers, ${U.money(away.cash, { sign: true })}.`, away.cash >= 0 ? 'good' : 'warn', 9000);
      S.save();
    });
    window.addEventListener('beforeunload', () => S.state && S.save());
  }

  let last = performance.now(), lastMap = 0, lastLive = 0, lastPanel = 0, lastSave = performance.now();
  function loop(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    const st = S.state;
    if (st && BY.running) {
      const sp = C.speeds[st.speed] || C.speeds[0];
      if (sp.rate > 0 && !document.hidden) S.advance(dt * sp.rate);
      if (now - lastMap > 45) { MP.frame(st); lastMap = now; }
      if (now - lastLive > 250) { UI.live(); lastLive = now; }
      if (now - lastPanel > 1500) { UI.refreshPanel(); lastPanel = now; }
      if (now - lastSave > 15000) { S.save(); lastSave = now; }
    } else if (MP.ready && !BY.stopSpin) {
      const c = MP.map.getCenter(); MP.map.setCenter([c.lng + dt * 4, c.lat]);
    }
    requestAnimationFrame(loop);
  }

  function boot() {
    M.indexAirports();
    hydrateIcons();
    UI.bindGlobal();
    wireEvents();
    const saved = S.load();
    const hub = saved && M.airports[saved.airline.hub];
    MP.init('map', hub ? [hub.lon, hub.lat] : [-30, 28]);
    MP.on('ready', () => {
      document.getElementById('boot').classList.add('gone');
      if (saved) {
        const away = S.catchUp();
        BY.start(false);
        if (away && away.flights > 0) UI.welcomeBack(away);
      } else {
        MP.map.jumpTo({ zoom: 1.75 });
        UI.newGame();
      }
    });
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
