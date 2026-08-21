# Security — Cyber-Finance Terminal

> "RAM-only, no persistence" ilkesi doğal bir güvenlik katmanıdır. Bu belge, ek önlemleri ve yasakları tanımlar.
> Hedef: Kullanıcının finansal verisi **asla** diske yazılmaz, **asla** üçüncü tarafa sızmaz, uygulama **yetersiz** ayrıcalıkla çalışır.

---

## 1. Temel Güvenlik İlkesi: No Persistence
- **Kural:** Uygulama hiçbir kullanıcı/finans verisini dosyaya, veritabanına, log'a veya temp'e yazmaz.
- **Doğrulama:** Statik inceleme — kod tabanında aşağıdaki API'ler **yasaktır**:
  - C++: `std::ofstream`, `std::fstream`, `std::filesystem::*(write/copy)`, `fopen` (w), `sqlite*`.
  - Rust: `std::fs::write`, `File::create`, veritabanı driver'ları.
  - JS: `localStorage`, `IndexedDB`, `fs` (Node) — yalnızca okuma yok.
- **İstisna:** Uygulama *kendi* kaynak dosyalarını (HTML/CSS/JS) Tauri asset olarak okur; bu kullanıcı verisi değildir.

## 2. Ağ Güvenliği
- **HTTPS zorunlu:** Tüm harici istekler yalnızca `https://`. `HttpClient` redirect'leri HTTPS'e kısıtlar; mixed-content engellenir.
- **Sertifika doğrulama:** libcurl `CURLOPT_SSL_VERIFYPEER=1`, `CURLOPT_SSL_VERIFYHOST=2` (varsayılan açık, kapatılmaz).
- **PINlenmiş/trustlist:** Gerekirse yalnızca bilinen CA'lar; Fedora system CA bundle kullanılır.
- **Bağlantı olmaması:** No-cache fallback **yok**; bağlantı kopunca UI `NO_CONNECTION` gösterir (veri sızdırmaz, sahte veri göstermez).

## 3. Tauri IPC Güvenliği
- **Capability/Permission:** Sadece gereken Tauri komutları ve event'ler izin verilir (`src-tauri/capabilities`). JS'ten çağrılabilen komutlar açıkça listelenir.
- **CSP (Content Security Policy):** `tauri.conf.json` içinde sıkı CSP; `script-src 'self'`, harici script (CDN) engellenir → kütüphaneler (GSAP/Chart.js) **local** bundle edilir, CDN değil.
- **Asset CSP:** `dangerousDisableAssetCsp` **kapalı**.
- **Komut doğrulama:** Tüm `invoke` argümanları Rust tarafında validate edilir (asset_id whitelist, sayısal sınırlar).
- **Event isolation:** `emit` yalnızca uygulama içi pencereye; harici socket/port **açılmaz**.

## 4. Giriş Doğrulama (Input Validation)
- `asset_id` yalnızca izin verilen küme: `{"BTC","USD_TRY","GRAM_ALTIN","BIST100",...}`.
- JSON parse: `nlohmann::json::parse` try/catch; bozuk payload reddedilir, uygulama çökmez.
- JS: Tauri'dan gelen event payload şeması (`asset_id`, `price`, `ts_ms`) kontrol edilir; beklenmeyen alan yok sayılır.
- **Injection:** HTML içine veri yazılırken `textContent` kullanılır (innerHTML **yasak**); XSS önlenir.

## 5. Ayrıcalık ve Ortam
- Uygulama normal kullanıcı olarak çalışır; `sudo`/root **gerekmez**.
- C++ çekirdeği ağ + RAM dışında sistem kaynağına erişmez (dosya/process spawn yok).
- `vcpkg`/system paketler güncel tutulur; bilinen CVE'ler için periyodik güncelleme.

## 6. Gizlilik
- **API anahtarı yok:** Yalnızca public/halka açık endpoint'ler kullanılır (Binance public, TCMB public). Secret/token dosyası **yok**.
- **Telemetri yok:** Uygulama hiçbir analitik/izleme çağrısı yapmaz.
- **Bellek temizliği:** Uygulama kapanırken `RAMCache` yıkıcıları ile veri serbest bırakılır; swap'a düşen kısmalar için OS sorumluluğu (out-of-scope).

## 7. Build Zinciri Güvenliği
- Bağımlılıklar `vcpkg` + `crates.io` üzerinden pinned (commit/version lock).
- `Cargo.lock` ve `vcpkg.json` version-pinned tutulur.
- CI (varsa): `cargo audit` + `cppcheck`/`clang-tidy` çalıştırılır.

## 8. Yasak Listesi (Kesin Kurallar)
- ❌ Dosya/DB yazma API'leri (bkz. §1).
- ❌ CDN'den runtime script yükleme (CSP ihlali).
- ❌ `innerHTML` ile dış veri basma.
- ❌ HTTP (sadece HTTPS).
- ❌ Hardcoded secret/API key.
- ❌ Root/sudo ile çalıştırma.
