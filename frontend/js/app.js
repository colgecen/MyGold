const ASSETS = ["BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"];

const dashboard = document.getElementById("dashboard");

function makeCard(id) {
  const el = document.createElement("button");
  el.className = "card glass";
  el.dataset.asset = id;
  el.innerHTML =
    '<div class="card-label">' + id + "</div>" +
    '<div class="card-price">—</div>' +
    '<div class="trend-bar"><i></i></div>';
  el.addEventListener("click", () => openModal(id));
  return el;
}

ASSETS.forEach((id) => dashboard.appendChild(makeCard(id)));

function tickClock() {
  const now = new Date();
  document.getElementById("clock").textContent = now.toLocaleTimeString("tr-TR");
}
setInterval(tickClock, 1000);
tickClock();

function openModal(id) {
  const modal = document.getElementById("modal");
  document.getElementById("modalTitle").textContent = id;
  document.getElementById("modal").hidden = false;
}
document.getElementById("modalClose").addEventListener("click", () => {
  document.getElementById("modal").hidden = true;
});
