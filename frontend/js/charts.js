(function () {
  const CF = (window.CF = window.CF || {});

  let lcChart = null;
  let lcSeries = null;
  const sparkCharts = {};

  function ensureLC() {
    if (lcChart || !window.LightweightCharts) return lcChart;
    const host = document.getElementById("modalChart");
    lcChart = window.LightweightCharts.createChart(host, {
      layout: {
        background: { color: "transparent" },
        textColor: "#7c8aa0",
      },
      grid: {
        vertLines: { color: "rgba(0,229,255,0.06)" },
        horzLines: { color: "rgba(0,229,255,0.06)" },
      },
      rightPriceScale: { borderColor: "rgba(0,229,255,0.2)" },
      timeScale: {
        borderColor: "rgba(0,229,255,0.2)",
        timeVisible: true,
        secondsVisible: true,
      },
      crosshair: { mode: 0 },
      width: host.clientWidth || 680,
      height: 280,
    });
    lcSeries = lcChart.addLineSeries({
      color: "#00e5ff",
      lineWidth: 2,
      priceLineVisible: true,
    });
    return lcChart;
  }

  async function open(id) {
    ensureLC();
    if (lcSeries) lcSeries.setData([]);
    let hist = [];
    if (CF.ipc.isTauri) {
      try {
        hist = (await CF.ipc.getHistory(id)) || [];
      } catch (_) {
        hist = [];
      }
    } else if (CF.state && CF.state.history[id]) {
      hist = CF.state.history[id];
    }
    const byTime = new Map();
    for (const p of hist) {
      if (!p || !isFinite(p.price)) continue;
      byTime.set(Math.floor((p.ts_ms || Date.now()) / 1000), p.price);
    }
    const data = Array.from(byTime, ([time, value]) => ({ time, value })).sort(
      (a, b) => a.time - b.time
    );
    if (lcSeries && data.length) lcSeries.setData(data);
    if (lcChart) lcChart.timeScale().fitContent();
  }

  function close() {
    if (lcSeries) lcSeries.setData([]);
  }

  function tick(id, a) {
    if (!lcSeries || CF.ui.getOpenModalId() !== id) return;
    const t = Math.floor((a.ts_ms || Date.now()) / 1000);
    lcSeries.update({ time: t, value: a.price });
  }

  function ensureSpark(id) {
    if (sparkCharts[id] || !window.Chart) return sparkCharts[id];
    const cv = document.querySelector(
      '.card[data-asset="' + id + '"] .card-spark'
    );
    if (!cv) return null;
    sparkCharts[id] = new window.Chart(cv.getContext("2d"), {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            borderColor: "#00e5ff",
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.35,
            fill: false,
          },
        ],
      },
      options: {
        responsive: false,
        animation: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } },
      },
    });
    return sparkCharts[id];
  }

  function sparkTick(id, series) {
    const ch = ensureSpark(id);
    if (!ch) return;
    ch.data.labels = series.map((_, i) => i);
    ch.data.datasets[0].data = series.map((p) => p.price);
    ch.update("none");
  }

  CF.charts = { open, close, tick, sparkTick };
})();
