# Architecture — Fütüristik Finansal Terminal (Cyber-Finance Dashboard)

> Hibrit mimari: **C++20 gerçek-zamanlı veri çekirdeği** + **Tauri (Rust) köprüsü** + **HTML/CSS/JS ön yüz**.
> Hedef platform: **Fedora Linux (masaüstü)**.
> Kritik kısıt: **Hiçbir veri diske/dosyaya/veritabanına yazılmaz** — tüm durum RAM üzerinde yaşar.

---

## 1. Büyük Resim (Big Picture)

```
 ┌──────────────────────────── ARAYÜZ (Renderer) ────────────────────────────┐
 │  HTML5 + CSS3 + Vanilla JS                                                 │
 │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
 │  │Gram Altın│  │ USD/TRY  │  │ BIST100  │  │   BTC    │  ... (SPA Grid)   │
 │  └──────────┘  └──────────┘  └──────────┘  └──────────┘                   │
 │  Detay Modalı  •  Canlı Durum Çubuğu (ping/bağlantı)  •  GSAP animasyonları│
 └───────────────────────────────┬───────────────────────────────────────────┘
                                 │  Tauri IPC: window.listen / invoke
                                 │  (yalnızca RAM'deki anlık veri akar)
 ┌───────────────────────────────┴──────────────────────────────────────────┐
 │  TAURI SHELL (Rust)  — src-tauri                                          │
 │  • Tauri komutları (commands)                                             │
 │  • cxx FFI köprüsü → C++ çekirdeğini çağırır                              │
 │  • Event emit: JS'e "anlık veri güncellemesi" yayınlar                   │
 └───────────────────────────────┬──────────────────────────────────────────┘
                                 │  cxx (C++/Rust FFI, statik link)
 ┌───────────────────────────────┴──────────────────────────────────────────┐
 │  CORE (C++20) — src-cpp                                                    │
 │  • HttpClient (libcurl) → harici API'ler                                  │
 │  • Provider'lar: Binance / TCMB / BIST ...                                │
 │  • JSON çözümleme (nlohmann::json)                                        │
 │  • RAMCache: son fiyatlar, sıralı tick geçmişi (ring buffer, RAM-only)    │
 │  • DataEngine: poll/stream orkestrasyonu, ping ölçümü                     │
 └───────────────────────────────┬──────────────────────────────────────────┘
                                 │  HTTPS (libcurl)
                    ┌────────────┴─────────────┐
              🌐 Binance Public API     🌐 TCMB / BIST endpoint'leri
```

**Akış yönü:** C++ veriyi çeker → RAM'de saklar → Rust `cxx` ile okur → Tauri event ile JS'e iter → JS GSAP ile `0`'dan animasyonla ekrana basar.

---

## 2. Katmanlar ve Sorumluluklar

### 2.1 Core (C++20) — `src-cpp/`
Saf veri katmanı. Hiçbir GUI, hiçbir dosya I/O bilgisi yoktur.

| Bileşen | Sorumluluk |
|---|---|
| `net::HttpClient` | libcurl ile HTTPS GET/POST, timeout, retry, bağlantı durumu. |
| `providers::IPriceProvider` | Soyut arayüz; her kaynak (Binance, TCMB) bunu uygular. |
| `providers::BinanceProvider` | Kripto (BTC/USDT) spot fiyat + 24s istatistik. |
| `providers::TcmbProvider` | Döviz/altın kur endpoint'leri (XML/JSON parse). |
| `core::RAMCache` | Ring-buffer tabanlı, sadece RAM: son N tick / varlık başına. |
| `core::DataEngine` | Provider'ları döndürür, poll aralığını yönetir, ping hesaplar. |
| `core::IPCBridge` | Rust'a veri veren `cxx` uyumlu saf-C fonksiyon yüzeyi. |

**RAM-only garanti mekanizması:** Tüm state `std::vector`/`std::unordered_map` + `boost::circular_buffer` (veya kendi ring buffer implementasyonumuz) içinde; hiçbir `std::ofstream`, `sqlite`, `std::filesystem::write` çağrısı yok. `RAMCache` yıkıcılarla temizlenir; uygulama kapanınca veri kaybolur (tasarım gereği).

### 2.2 Tauri Shell (Rust) — `src-tauri/`
- `cxx` ile C++ statik kütüphanesini (`libcore.a`) bağlar.
- `tauri::command` fonksiyonları: `start_engine`, `stop_engine`, `get_snapshot`, `get_history(asset)`.
- Arka plan thread'inde C++ poll döngüsü çalışır; her güncellemede `app_handle.emit("tick", payload)` ile JS'e olay yayınlar.
- `tauri.conf.json`: pencere boyutu, `devPath` (frontend), `distDir`, CSP, `dangerousDisableAssetCsp` kapalı.

### 2.3 Frontend (SPA) — `frontend/` (veya `src/`)
- `index.html`: Tek sayfa iskeleti (grid + modal + status bar).
- `css/`: `theme.css` (değişkenler, neon), `layout.css` (grid), `components.css` (kart/modal/bar).
- `js/`:
  - `ipc.js` — Tauri `invoke`/`listen` sarmalayıcı.
  - `ui.js` — DOM render, kart oluşturma, modal açma/kapama.
  - `charts.js` — Chart.js / TradingView Lightweight Charts.
  - `anim.js` — GSAP: sayaçların `0`'dan easeOut ile dolması, trend bar dolumu.
  - `app.js` — önyükleme, olay bağlama, durum makinesi (CONNECTING / LIVE / NO_CONNECTION).

---

## 3. Veri Modeli (RAM)

```cpp
struct Tick {
    std::string asset_id;     // "BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"
    double      price;
    double      change_pct;   // 24s değişim
    int64_t     ts_ms;        // epoch ms
};

struct AssetSnapshot {
    std::string asset_id;
    Tick        last;
    std::vector<Tick> history; // RAM ring-buffer (max N)
    ConnState   conn;          // OK / DEGRADED / DOWN
    int         ping_ms;
};
```

JS tarafına JSON olarak geçilir:
```json
{ "asset_id":"BTC", "price":64210.5, "change_pct":1.34, "ts_ms":...,
  "conn":"OK", "ping_ms":42 }
```

---

## 4. Dizin Yapısı (Hedef)

```
cyber-finance-terminal/
├── src-cpp/                      # C++20 çekirdek
│   ├── include/
│   │   ├── core/{DataEngine,RAMCache,IPCBridge,Asset}.hpp
│   │   ├── providers/{IPriceProvider,BinanceProvider,TcmbProvider,BistProvider}.hpp
│   │   ├── net/HttpClient.hpp
│   │   └── util/{Json,Logger}.hpp
│   ├── src/ (karşılık gelen .cpp'ler) + main.cpp
│   ├── CMakeLists.txt
│   └── vcpkg.json
├── src-tauri/                    # Tauri kabuk
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── build.rs
│   └── src/{main.rs,lib.rs,cxx_bridge.rs}
├── frontend/
│   ├── index.html
│   ├── css/{theme,layout,components}.css
│   ├── js/{app,ipc,ui,charts,anim}.js
│   └── assets/
├── docs/{architecture,decisions,security,agents}.md
├── package.json                 # sadece frontend dev server / build scriptleri
├── README.md
├── .gitignore
├── agents.md  decisions.md  architecture.md  security.md  todo.md
```

---

## 5. Build & Çalıştırma Zinciri

1. `vcpkg` ile `curl`, `nlohmann-json`, `cxx` (Rust tarafında) bağımlılıkları çözülür.
2. CMake → `libcore.a` (C++20) üretilir.
3. `cargo build` (Tauri) → `cxx` bridge ile `libcore.a`'yı statik linkler, native binary üretir.
4. `npm run dev` (frontend dev) veya Tauri `devPath` ile renderer yüklenir.

---

## 6. Durum Makinesi (UI)

```
   [BOOT] ──► [CONNECTING] ──► [LIVE]  (veri akıyor, GSAP dolum)
                    │
                    └──► [NO_CONNECTION] (neon hata ekranı, retry)
   [LIVE] ──(bağlantı kopar)──► [NO_CONNECTION] ──(geri gelir)──► [LIVE]
```

Kural: **Bağlantı yoksa hiçbir "geçmiş/son bilinen" değer gösterilmez**; arayüz `NO_CONNECTION` temalı boş durum gösterir (RAM-only kısıtının UI yansıması).

---

## 7. Gerçek-Zamanlı Yayın (Push) Akışı

1. `DataEngine` periyodik poll (ör. 1–2 sn) veya Binance WebSocket stream.
2. Yeni `Tick` gelir → `RAMCache::push(tick)`.
3. Rust thread `get_snapshot()` okur → `emit("tick", json)`.
4. JS `listen("tick")` → kartı günceller → `anim.js` sayaçları `0`'dan/hedefe easeOut akıtır.
5. Ping: her istekte RTT ölçülür, durum çubuğuna yansıtılır.

> Not: WebSocket (Binance) tercih edilirse `libcurl` yerine `boost::beast`/`ixwebsocket` kullanılır; karar `decisions.md`'de kayıtlı.
