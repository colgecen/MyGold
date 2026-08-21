(function () {
  const CF = (window.CF = window.CF || {});

  const T = window.__TAURI__ || null;
  const hasTauri = !!(T && T.core && typeof T.core.invoke === "function");

  function parsePayload(payload) {
    if (typeof payload === "string") {
      try {
        return JSON.parse(payload);
      } catch (_) {
        return null;
      }
    }
    return payload;
  }

  async function invoke(cmd, args) {
    if (!hasTauri) throw new Error("tauri-unavailable:" + cmd);
    return T.core.invoke(cmd, args || {});
  }

  function listen(event, handler) {
    if (hasTauri) {
      return T.event.listen(event, (e) => handler(parsePayload(e.payload)));
    }
    if (event === "tick" && typeof CF._sim === "function") CF._sim(handler);
    return Promise.resolve(() => {});
  }

  async function getSnapshot() {
    const s = await invoke("get_snapshot");
    return parsePayload(s);
  }

  async function getHistory(assetId) {
    const s = await invoke("get_history", { assetId });
    return parsePayload(s);
  }

  if (!hasTauri) {
    const params = new URLSearchParams(location.search);
    const mode = params.get("sim") || "live";
    const assets = ["BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"];
    const base = { BTC: 68000, USD_TRY: 32.5, GRAM_ALTIN: 2450, BIST100: 9800 };
    const prices = Object.assign({}, base);

    const sim = (handler) => {
      const step = () => {
        if (mode === "down") {
          handler({ overall: "DOWN", no_connection: true, assets: {} });
          return;
        }
        const out = {};
        for (const id of assets) {
          const drift = (Math.random() - 0.5) * base[id] * 0.004;
          prices[id] = Math.max(0.0001, prices[id] + drift);
          const change = ((prices[id] - base[id]) / base[id]) * 100;
          out[id] = {
            price: prices[id],
            change_pct: change,
            ts_ms: Date.now(),
            conn: "OK",
            ping_ms: Math.round(20 + Math.random() * 40),
          };
        }
        handler({ overall: "OK", no_connection: false, assets: out });
      };
      step();
      const iv = setInterval(step, 700);
      window.addEventListener("beforeunload", () => clearInterval(iv));
    };
    CF._sim = sim;
  }

  CF.ipc = {
    isTauri: hasTauri,
    invoke,
    listen,
    start: () => invoke("start_engine"),
    stop: () => invoke("stop_engine"),
    getSnapshot,
    getHistory,
  };
})();
