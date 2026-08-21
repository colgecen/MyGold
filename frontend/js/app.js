(function () {
  const CF = window.CF;

  const State = {
    BOOT: "BOOT",
    CONNECTING: "CONNECTING",
    LIVE: "LIVE",
    NO_CONNECTION: "NO_CONNECTION",
  };
  let uiState = State.BOOT;

  const history = {};
  CF.state = { history };

  function setState(s) {
    if (uiState === s) return;
    uiState = s;
    document.body.dataset.state = s;
    CF.ui.showNoConnection(s === State.NO_CONNECTION);
    if (s === State.NO_CONNECTION && CF.anim) CF.anim.noConnIn();
  }

  function onTick(snap) {
    if (!snap) return;
    if (snap.no_connection) {
      setState(State.NO_CONNECTION);
      CF.ui.renderStatus(snap);
      return;
    }
    setState(State.LIVE);
    CF.ui.renderStatus(snap);

    const assets = snap.assets || {};
    for (const id in assets) {
      const a = assets[id];
      const series = history[id] || (history[id] = []);
      series.push({ ts_ms: a.ts_ms, price: a.price });
      if (series.length > 120) series.shift();

      CF.ui.renderAsset(id, a);
      CF.ui.renderModal(id, a);

      const r = CF.ui.cards[id];
      if (r) {
        const pct = Math.min(100, (Math.abs(a.change_pct || 0) / 10) * 100);
        if (CF.anim) {
          CF.anim.countTo(r.price, a.price, (v) => CF.ui.fmtPrice(v, id));
          CF.anim.tickPulse(r.price);
          CF.anim.fillBar(r.fill, pct);
        } else {
          r.fill.style.width = pct + "%";
        }
      }

      CF.ui.pushStream(id, a);
      if (CF.charts) {
        CF.charts.tick(id, a);
        CF.charts.sparkTick(id, series);
      }
    }
  }

  async function boot() {
    CF.ui.buildDashboard();
    CF.ui.initModal();
    setState(State.CONNECTING);

    try {
      if (CF.ipc.isTauri) await CF.ipc.start();
      await CF.ipc.listen("tick", onTick);
      const snap = await CF.ipc.getSnapshot().catch(() => null);
      if (snap) onTick(snap);
    } catch (_) {
      setState(State.NO_CONNECTION);
    }

    if (CF.anim) CF.anim.intro(Array.prototype.slice.call(document.querySelectorAll(".card")));
    tickClock();
    setInterval(tickClock, 1000);
  }

  function tickClock() {
    const el = document.getElementById("clock");
    if (el) el.textContent = new Date().toLocaleTimeString("tr-TR");
  }

  document.getElementById("modalClose").addEventListener("click", () => CF.ui.closeModal());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") CF.ui.closeModal();
  });
  document.getElementById("modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") CF.ui.closeModal();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
