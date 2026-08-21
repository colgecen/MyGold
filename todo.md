# Todo — Cyber-Finance Terminal (Detaylı Faz Planı)

> Görev listesi. Bir görev tamamlandığında `[ ]` → `[x]` işaretlenir ve **conventional commit** ile commit'lenir.
> Her görev tek mantıksal adımdır. İşaretleme + commit, `agents.md` §3/§4 kurallarına uyar.
> Kısıt: Hiçbir görev diske veri yazmaz (bkz. `security.md` §1).

---

## FAZ 0 — Repo & Proje İskeleti
- [x] **Görev 0.1** Git reposunu başlat, `.gitignore` ekle (target/, build/, node_modules, Cargo.lock dışı temel). → `chore: initialize repository with .gitignore`
- [x] **Görev 0.2** Kök dizin yapısını oluştur: `src-cpp/`, `src-tauri/`, `frontend/`, `docs/`, `package.json` iskeleti. → `chore: scaffold project directory layout`
- [x] **Görev 0.3** `README.md` yaz (proje tanıtımı, kuruluma yönlendirme). → `docs: add project README`

## FAZ 1 — Fedora Ortam Kurulumu & Tauri + C++ Temeli
- [x] **Görev 1.1** Fedora'ya Tauri ön gereksinimlerini kur (rust, webkit2gtk, libsoup, openssl, pkgconf). → `chore: document fedora tauri prerequisites`
- [x] **Görev 1.2** `vcpkg` kurulumu ve `vcpkg.json` (curl, nlohmann-json) tanımı. → `build: add vcpkg manifest for cpp deps`
- [x] **Görev 1.3** `src-cpp/CMakeLists.txt` iskeleti (C++20, libcore statik kütüphane hedefi). → `build: add cmake skeleton for core`
- [x] **Görev 1.4** `src-tauri/` Tauri kabuğunu `tauri init` ile oluştur, `tauri.conf.json` temel ayarları. → `build: initialize tauri shell`

## FAZ 2 — C++ Çekirdek: Ağ & JSON
- [x] **Görev 2.1** `net::HttpClient` (libcurl sarmalayıcı): HTTPS GET, timeout, retry, bağlantı durumu. → `feat(cpp): add libcurl-based HttpClient`
- [x] **Görev 2.2** `util::Json` (nlohmann/json sarmalayıcı) + güvenli parse (try/catch). → `feat(cpp): add safe json parse helper`
- [x] **Görev 2.3** `util::Logger` (sadece stderr, RAM-only; dosyaya YAZMAZ). → `feat(cpp): add stderr-only logger`
- [x] **Görev 2.4** `core::Asset` ve `Tick`/`AssetSnapshot` veri yapıları. → `feat(cpp): define asset and tick data models`

## FAZ 3 — Provider'lar (Veri Kaynakları)
- [x] **Görev 3.1** `providers::IPriceProvider` soyut arayüz (asset_id, fetch, ping). → `feat(cpp): define IPriceProvider interface`
- [x] **Görev 3.2** `BinanceProvider`: BTC/USDT spot fiyat + 24s değişim (REST). → `feat(cpp): implement binance price provider`
- [x] **Görev 3.3** `TcmbProvider`: USD/TRY ve Gram Altın kur endpoint'i (XML/JSON parse). → `feat(cpp): implement tcmb forex/gold provider`
- [x] **Görev 3.4** `BistProvider`: BIST100 endeks değeri (uygun public endpoint). → `feat(cpp): implement bist100 provider`
- [x] **Görev 3.5** Provider whitelist + `asset_id` doğrulama (BTC, USD_TRY, GRAM_ALTIN, BIST100). → `feat(cpp): add asset whitelist validation`

## FAZ 4 — RAM Cache & Data Engine
- [x] **Görev 4.1** `core::RAMCache`: ring-buffer (sadece RAM), varlık başına son N tick. → `feat(cpp): implement ram-only ring buffer cache`
- [x] **Görev 4.2** `core::DataEngine`: provider poll orkestrasyonu + ping ölçümü. → `feat(cpp): implement data engine orchestration`
- [x] **Görev 4.3** Bağlantı durumu makinesi (OK/DEGRADED/DOWN) + `NO_CONNECTION` sinyali. → `feat(cpp): add connection state machine`
- [x] **Görev 4.4** Unit test: RAMCache'in diske yazmadığını ve tick sırasını doğrula. → `test(cpp): verify ramcache no-persistence`

## FAZ 5 — Tauri + cxx Köprüsü
- [x] **Görev 5.1** `src-tauri/build.rs`: CMake ile `libcore.a` derle ve statik link. → `build(tauri): link cpp core static lib`
- [x] **Görev 5.2** `cxx_bridge.rs`: C++ fonksiyon yüzeyini Rust'a aç (start/stop/get_snapshot). → `feat(tauri): expose cpp core via cxx bridge`
- [x] **Görev 5.3** Arka plan thread: `DataEngine` döngüsü, `emit("tick", json)` ile JS'e yayın. → `feat(tauri): run engine loop and emit tick events`
- [x] **Görev 5.4** Tauri komutları: `start_engine`, `stop_engine`, `get_snapshot`, `get_history`. → `feat(tauri): add ipc commands`
- [x] **Görev 5.5** Capability/izin: sadece gerekli komut/event; CSP sıkı (CDN kapalı). → `security(tauri): harden capabilities and csp`

## FAZ 6 — Frontend İskelet (HTML/CSS Tema)
- [x] **Görev 6.1** `index.html` SPA iskeleti: grid + modal + durum çubuğu. → `feat(frontend): scaffold spa layout`
- [x] **Görev 6.2** `theme.css`: tasarım token'ları (`--bg`, `--neon`, `--deep`, font). → `style(frontend): define cyberpunk theme tokens`
- [x] **Görev 6.3** `layout.css`: responsive neon grid; `backdrop-filter: blur` cam kartlar. → `style(frontend): build glassmorphism grid`
- [x] **Görev 6.4** `components.css`: kart, modal, trend bar, durum çubuğu stilleri + neon glow. → `style(frontend): style cards modal and bars`
- [x] **Görev 6.5** GSAP & Chart.js kütüphanelerini **local** bundle et (CDN yasak). → `build(frontend): vendor gsap and chart libs locally`

## FAZ 7 — Frontend JS: IPC, UI, Durum Makinesi
- [ ] **Görev 7.1** `ipc.js`: Tauri `invoke`/`listen` sarmalayıcı. → `feat(frontend): add tauri ipc wrapper`
- [ ] **Görev 7.2** `ui.js`: kart DOM render, modal aç/kapa, `textContent` ile güvenli veri basma. → `feat(frontend): render dashboard cards safely`
- [ ] **Görev 7.3** `app.js`: durum makinesi (BOOT→CONNECTING→LIVE / NO_CONNECTION). → `feat(frontend): implement ui state machine`
- [ ] **Görev 7.4** `NO_CONNECTION` temalı fütüristik hata ekranı (geçmiş veri gösterilmez). → `feat(frontend): add no-connection state screen`

## FAZ 8 — Grafikler
- [ ] **Görev 8.1** `charts.js`: Lightweight Charts ile varlık grafiği (line/candlestick). → `feat(frontend): integrate lightweight charts`
- [ ] **Görev 8.2** Modal içinde canlı akış grafiği (RAM tick geçmişinden). → `feat(frontend): live chart in detail modal`
- [ ] **Görev 8.3** Chart.js ile trend bar / mini sparkline tamamlaması. → `feat(frontend): add sparkline progress visuals`

## FAZ 9 — GSAP Animasyonları ("0'dan Son Noktaya")
- [ ] **Görev 9.1** `anim.js`: sayaçların `0`'dan/hedefe `easeOut` ile dolması (GSAP `from`/`to`). → `feat(frontend): gsap count-up easeout animation`
- [ ] **Görev 9.2** Yeni tick geldiğinde hızlı-başla-yavaş-biten akış animasyonu. → `feat(frontend): animate live tick updates`
- [ ] **Görev 9.3** Trend bar soldan sağa neon ışık dolumu. → `feat(frontend): neon progress bar fill animation`
- [ ] **Görev 9.4** Sayfa ilk yükleme giriş animasyonu (stagger kart belirme). → `feat(frontend): intro stagger animation`

## FAZ 10 — Canlı Durum Çubuğu & Detay Modalı
- [ ] **Görev 10.1** Alt terminal şeridi: bağlantı durumu + ping ms canlı gösterimi. → `feat(frontend): live connection/ping status bar`
- [ ] **Görev 10.2** Kart tıklayınca şeffaf detay modalı (anlık akış + grafik). → `feat(frontend): clickable detail modal`
- [ ] **Görev 10.3** Klavye/esc ile modal kapatma, odak yönetimi (erişilebilirlik). → `feat(frontend): modal a11y and close handling`

## FAZ 11 — Build & Paketleme (Fedora)
- [ ] **Görev 11.1** `cargo build --release` + CMake release akışını doğrula. → `build: verify release build chain`
- [ ] **Görev 11.2** Tauri ile `.rpm` (Fedora) paketleme yapılandırması. → `build: configure fedora rpm packaging`
- [ ] **Görev 11.3** (Opsiyonel) AppImage / Flatpak manifest. → `build: add appimage/flatpak manifest`

## FAZ 12 — Test & Doğrulama
- [ ] **Görev 12.1** `cargo fmt --check && cargo clippy -D warnings` temizliği. → `style(tauri): enforce fmt and clippy`
- [ ] **Görev 12.2** C++ `clang-tidy` / `cppcheck` ve `ctest` çalıştır. → `test(cpp): run static analysis and ctests`
- [ ] **Görev 12.3** RAM-only yasağı statik kontrol: `grep` sıfır sonuç (security §1). → `security: verify no-persistence across codebase`
- [ ] **Görev 12.4** Frontend smoke test: `npm run dev`, dashboard canlı akış doğrulama. → `test(frontend): manual smoke test of live flow`
- [ ] **Görev 12.5** Offline senaryo: internet kesilince `NO_CONNECTION` ekranı doğrula. → `test: verify offline no-connection behavior`

---

## İlerleme Özeti
- Tamamlanan faz: 7 / 13 (Faz 0, 1, 2, 3, 4, 5, 6)
- Her görev commit sonrası kutucuk işaretlenir. Büyük fazlar bittikçe `docs: update todo progress` ile özet commit'i atılabilir.
