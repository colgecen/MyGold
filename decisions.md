# Decisions (Kararlar / ADR) — Cyber-Finance Terminal

> Bu belge, projenin kritik mimari ve teknoloji kararlarını, gerekçeleri ve alternatifleriyle kaydeder.
> Format: **ADR** (Architecture Decision Record). Her karar geri alınabilir; iptal edilirse "Durum" güncellenir.

---

## ADR-001 — Hibrit C++ + Tauri + Web ön yüz mimarisi
- **Durum:** Kabul edildi
- **Karar:** Veri çekirdeği C++20, köprü/çerçeve Tauri (Rust), ön yüz saf HTML/CSS/JS.
- **Gerekçe:**
  - C++20: yüksek performanslı ağ/JSON, sıfıra yakın maliyetli RAM yönetimi, sistem seviyesinde kontrol.
  - Tauri: Electron'a kıyasla çok daha hafif (~10MB), Rust güvenliği, webview (WebKitGTK Fedora'da native).
  - Saf JS ön yüz: build karmaşası az, GSAP/Chart.js ekosistemine doğrudan erişim.
- **Alternatifler:** Electron (ağır), tamamen Rust backend (C++ ekosisteminden feragat), Qt (web yerine native widget).
- **Sonuç:** Fedora masaüstünde hafif, hızlı, siberpunk UI mümkün.

## ADR-002 — Hiçbir kalıcı depolama (NO DB / NO FILE) kullanılmayacak
- **Durum:** Kabul edildi (sabit kısıt)
- **Karar:** Tüm veri yalnızca RAM'de; uygulama kapandığında veri yok olur.
- **Gerekçe:**
  - Gizlilik/izin sadeliği: diske hiç kullanıcı finans verisi yazılmaz.
  - "Anlık" felsefesine uygun: geçmişe dönük analiz değil, canlı izleme.
  - Bağlantı kopması durumunda "geçmiş değer gösterme" reddedilir (UI boş/NO_CONNECTION).
- **Alternatifler:** SQLite cache, dosya tabanlı JSON log.
- **Risk:** Uygulama crash olursa veri kaybolur → kabul edilebilir (tasarım gereği).
- **Doğrulama:** `security.md` + statik inceleme (`grep` ile dosya yazma API'leri yasak).

## ADR-003 — C++/Rust köprüsü olarak `cxx` kullanılacak
- **Durum:** Kabul edildi
- **Karar:** C++ çekirdeği statik kütüphane (`libcore.a`) olarak derlenir; Rust `cxx` crate ile FFI yapar.
- **Gerekçe:** `cxx`, C++ ve Rust arasında tip güvenli, bellek-güvenli köprü sunar; manuel `extern "C"` hatasından kaçınır.
- **Alternatifler:** `cbindgen` + manuel `extern "C"`; C++'ı ayrı process + stdin/stdout socket (daha karmaşık IPC).
- **Sonuç:** Tek binary, basit dağıtım.

## ADR-004 — HTTP istemcisi: libcurl
- **Durum:** Kabul edildi
- **Karar:** Ağ katmanı `libcurl` (C) üzerine ince bir C++ sarmalayıcı.
- **Gerekçe:** Olgun, her yerde mevcut, Fedora'da system paket, HTTPS/timeout/retry desteği hazır.
- **Alternatifler:** `boost::beast` (daha fazla kod), `cpp-httplib` (tek başlık, ama HTTPS zayıf).
- **Not:** Binance canlı stream için WebSocket gerekirse `ixwebsocket` veya `boost::beast` eklenebilir (ADR-008).

## ADR-005 — JSON çözümleme: nlohmann/json
- **Durum:** Kabul edildi
- **Karar:** Tek başlık (`nlohmann/json`) kullanılacak.
- **Gerekçe:** API'ler JSON döndürür; nlohmann kolay, header-only, vcpkg ile gelir.
- **Alternatifler:** `rapidjson` (daha hızlı ama verbose), `simdjson` (en hızlı).

## ADR-006 — Grafik kütüphanesi: TradingView Lightweight Charts (birincil), Chart.js (yedek)
- **Durum:** Kabul edildi
- **Karar:** Ana grafikler Lightweight Charts; basit doughnut/progress için Chart.js.
- **Gerekçe:** Lightweight Charts finansal (candlestick/line) için optimize, küçük ve hızlı; Chart.js genel görselleştirme.
- **Alternatifler:** D3 (aşırı kontrol ama yüksek efor), Highcharts (lisans).

## ADR-007 — Animasyon: GSAP
- **Durum:** Kabul edildi
- **Karar:** Giriş/sayaç/trend-bar animasyonları GSAP ile yapılır.
- **Gerekçe:** `easeOut`, timeline, `from()` ile "0'dan akıtma" GSAP'in güçlü yönü; vanilla JS ile sorunsuz.
- **Alternatifler:** CSS `@keyframes` (sınırlı kontrol), anime.js (daha hafif ama ekosistem dar).

## ADR-008 — Veri kaynağı stratejisi: REST poll + opsiyonel WS
- **Durum:** Kabul edildi
- **Karar:** Döviz/altın/BIST için periyodik REST poll (TCMB); kripto için Binance WebSocket stream (gerçek zamanlı).
- **Gerekçe:** TCMB public endpoint'leri push desteklemez; Binance ücretsiz WS sunar.
- **Risk:** TCMB endpoint değişiklikleri / rate limit → provider soyutlaması ile izole.
- **Gelecek:** Gerekirse ek provider (Kraken, Yahoo) eklenebilir; `IPriceProvider` sözleşmesi sabit.

## ADR-009 — UI dili: Vanilla JS (framework yok)
- **Durum:** Kabul edildi
- **Karar:** React/Vue yerine saf JS modülleri.
- **Gerekçe:** Küçük SPA, build adımı minimum, Tauri webview ile doğrudan çalışır, GSAP entegrasyonu sade.
- **Alternatifler:** Svelte (hafif ama build gerekir), React (ağır).

## ADR-010 — Renk/Font/Tema sabitleri (design tokens)
- **Durum:** Kabul edildi
- **Karar:** Tema `theme.css` içindeki CSS değişkenleriyle merkezi.
  - `--bg:#000000` / `--bg-alt:#0A0B10`
  - `--neon:#00E5FF` / `--deep:#005B9F`
  - `--text:#F0F4F8`
  - Font: JetBrains Mono / Fira Code (monospace).
- **Gerekçe:** Tutarlı siberpunk görünüm, tek noktadan değiştirme.
