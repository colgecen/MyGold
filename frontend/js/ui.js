(function () {
  const CF = (window.CF = window.CF || {});

  const ASSETS = ["BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"];
  const DECIMALS = { BTC: 2, USD_TRY: 4, GRAM_ALTIN: 2, BIST100: 2 };

  function fmtPrice(v, id) {
    if (v == null || !isFinite(v)) return "—";
    const d = DECIMALS[id] != null ? DECIMALS[id] : 2;
    return Number(v).toLocaleString("tr-TR", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  }

  function fmtChange(p) {
    if (p == null || !isFinite(p)) return "—";
    const s = p >= 0 ? "▲ " : "▼ ";
    return s + Math.abs(p).toFixed(2) + "%";
  }

  const cards = {};

  function buildCard(id) {
    const card = document.createElement("button");
    card.className = "card glass";
    card.dataset.asset = id;
    card.setAttribute("aria-label", id + " detay");

    const label = document.createElement("div");
    label.className = "card-label";
    label.textContent = id;

    const price = document.createElement("div");
    price.className = "card-price";
    price.textContent = "—";

    const change = document.createElement("div");
    change.className = "card-change";
    change.textContent = "—";

    const trend = document.createElement("div");
    trend.className = "trend-bar";
    const fill = document.createElement("i");
    trend.appendChild(fill);

    const spark = document.createElement("canvas");
    spark.className = "card-spark";
    spark.width = 220;
    spark.height = 34;

    card.appendChild(label);
    card.appendChild(price);
    card.appendChild(change);
    card.appendChild(trend);
    card.appendChild(spark);

    card.addEventListener("click", () => CF.ui.openModal(id));
    return { card, price, change, fill, spark };
  }

  function buildDashboard() {
    const dash = document.getElementById("dashboard");
    dash.textContent = "";
    for (const id of ASSETS) {
      const c = buildCard(id);
      cards[id] = c;
      dash.appendChild(c.card);
    }
  }

  function renderAsset(id, a) {
    const c = cards[id];
    if (!c) return;
    c.price.textContent = fmtPrice(a.price, id);
    const up = a.change_pct == null ? true : a.change_pct >= 0;
    c.change.textContent = fmtChange(a.change_pct);
    c.change.classList.toggle("up", up);
    c.change.classList.toggle("down", !up);
  }

  function clearAsset(id) {
    const c = cards[id];
    if (!c) return;
    c.price.textContent = "—";
    c.change.textContent = "—";
    c.change.classList.remove("up", "down");
    c.fill.style.width = "0%";
  }

  const modal = {
    el: null,
    title: null,
    price: null,
    change: null,
    chart: null,
    stream: null,
    openId: null,
    trigger: null,
  };
  let trapHandler = null;

  function initModal() {
    modal.el = document.getElementById("modal");
    modal.title = document.getElementById("modalTitle");
    modal.price = document.getElementById("modalPrice");
    modal.change = document.getElementById("modalChange");
    modal.chart = document.getElementById("modalChart");
    modal.stream = document.getElementById("modalStream");
  }

  function trapFocus(e) {
    if (e.key !== "Tab") return;
    const f = modal.el.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function openModal(id) {
    modal.openId = id;
    modal.trigger = document.querySelector('.card[data-asset="' + id + '"]');
    modal.title.textContent = id;
    modal.price.textContent = "—";
    modal.change.textContent = "—";
    modal.stream.textContent = "";
    modal.el.hidden = false;
    modal.el.setAttribute("aria-hidden", "false");
    document.getElementById("dashboard").setAttribute("aria-hidden", "true");
    if (CF.charts) CF.charts.open(id);
    document.getElementById("modalClose").focus();
    trapHandler = trapFocus;
    modal.el.addEventListener("keydown", trapHandler);
  }

  function closeModal() {
    if (trapHandler) {
      modal.el.removeEventListener("keydown", trapHandler);
      trapHandler = null;
    }
    modal.openId = null;
    modal.el.hidden = true;
    modal.el.setAttribute("aria-hidden", "true");
    document.getElementById("dashboard").setAttribute("aria-hidden", "false");
    if (CF.charts) CF.charts.close();
    if (modal.trigger && typeof modal.trigger.focus === "function") {
      modal.trigger.focus();
      modal.trigger = null;
    }
  }

  function renderModal(id, a) {
    if (!modal.openId || modal.openId !== id) return;
    modal.price.textContent = fmtPrice(a.price, id);
    const up = a.change_pct == null ? true : a.change_pct >= 0;
    modal.change.textContent = fmtChange(a.change_pct);
    modal.change.classList.toggle("up", up);
    modal.change.classList.toggle("down", !up);
  }

  function pushStream(id, a) {
    if (!modal.openId || modal.openId !== id) return;
    const row = document.createElement("div");
    row.className = "stream-row";
    const t = new Date(a.ts_ms || Date.now()).toLocaleTimeString("tr-TR");
    row.textContent = t + "   " + fmtPrice(a.price, id);
    modal.stream.prepend(row);
    while (modal.stream.childElementCount > 40) {
      modal.stream.removeChild(modal.stream.lastChild);
    }
  }

  function renderStatus(snap) {
    const led = document.getElementById("statusLed");
    const text = document.getElementById("statusText");
    const ping = document.getElementById("statusPing");
    const bar = document.getElementById("statusbar");
    if (!snap || snap.no_connection) {
      led.className = "status-led down";
      text.textContent = "BAĞLANTI YOK";
      ping.textContent = "PING —";
      bar.classList.add("no-connection");
      return;
    }
    bar.classList.remove("no-connection");
    const pings = Object.values(snap.assets || {})
      .map((x) => x.ping_ms)
      .filter((p) => p >= 0);
    const avg = pings.length
      ? Math.round(pings.reduce((s, p) => s + p, 0) / pings.length)
      : -1;
    const ok = snap.overall === "OK";
    led.className = "status-led " + (ok ? "ok" : "down");
    text.textContent = ok ? "CANLI AKIŞ" : "KISMİ BAĞLANTI";
    ping.textContent = "PING " + (avg >= 0 ? avg + " ms" : "—");
  }

  function showNoConnection(show) {
    const el = document.getElementById("noConn");
    if (el) el.hidden = !show;
    if (show) {
      for (const id of ASSETS) clearAsset(id);
    }
    const dash = document.getElementById("dashboard");
    dash.style.visibility = show ? "hidden" : "visible";
  }

  CF.ui = {
    ASSETS,
    fmtPrice,
    fmtChange,
    cards,
    buildDashboard,
    renderAsset,
    clearAsset,
    initModal,
    openModal,
    closeModal,
    renderModal,
    pushStream,
    renderStatus,
    showNoConnection,
    getOpenModalId: () => modal.openId,
  };
})();
