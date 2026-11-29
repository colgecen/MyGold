# MyGold — Maden ve Taş Terminali

Altın, gümüş, platin, paladyum, endüstriyel metaller ve elmas/değerli taş fiyatlarını
tek ekranda izleyen, canlı veriye bağlanabilen koyu temalı bir fiyat terminali.

> **Yatırım tavsiyesi değildir.** MyGold emir iletmez, ödeme almaz, hesap açmaz ve
> yatırım önerisi üretmez. Tüm ekranlarda bu uyarı görünür.

## Kapsam

| Grup                 | Varlıklar                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------- |
| Değerli metaller     | Gram altın (TL), ons altın, gümüş, platin, paladyum                                      |
| Endüstriyel metaller | Bakır, alüminyum, nikel, çinko (USD/ton)                                                 |
| Kur                  | USD/TRY                                                                                  |
| Taşlar               | Elmas ve renkli taşlar için karat/renk/berraklık/kesim/sertifika bazlı **tahmini** değer |

## Ekranlar

| Yol          | Ekran                  | İçerik                                                                                                      |
| ------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/`          | Piyasa                 | Kart + tablo görünümü, arama, kategori filtresi, para birimi, sparkline, izleme yıldızı                     |
| `/asset/:id` | Varlık detayı          | TradingView Lightweight Charts (çizgi/mum/alan), SMA, Bollinger, RSI, 1G–1Y aralık, gün ve 52 hafta aralığı |
| `/diamond`   | Elmas hesaplayıcı      | Karat, renk, berraklık, kesim, sertifika, doğal/lab; her zaman `TAHMİNİ`                                    |
| `/converter` | Dönüştürücü            | Gram/ons/kg/tola, 24/22/18/14 ayar, altın ve gümüş                                                          |
| `/alarms`    | Alarmlar               | Üst/alt hedef fiyat; yalnızca uygulama açıkken çalışır                                                      |
| `/watchlist` | İzleme listesi         | Sürükle-bırak sıralama, ekleme/çıkarma                                                                      |
| `/compare`   | Karşılaştırma & analiz | 2–4 varlık, 100'e normalize getiri, korelasyon, dönemsel getiri                                             |
| `/settings`  | Veri durumu & ayarlar  | Tema, dil, para birimi, yerel depolama, sağlayıcı sağlığı, API anahtarları, elmas referansı, sınırlar       |

Klavye kısayolları: `Alt+1`…`Alt+7` ekranlar, `?` kısayol penceresi, `/` arama,
`Esc` kapatma. Mobilde alt gezinme çubuğu kullanılır.

## Mimari

```
apps/web (React 19 + Vite + Tailwind + Zustand + TanStack Query)
   │  HTTP /api        WebSocket /ws
   ▼
apps/api (Fastify 5)
   ├── MarketEngine     5 sn'lik tur, RAM cache, sparkline, tick geçmişi
   ├── ProviderRegistry Twelve Data → GoldAPI → TCMB / Metals-API, devre kesici + hız sınırı
   ├── SecretVault      AES-256-GCM şifreli dosya (data/secrets.enc)
   └── MockProvider     anahtarsız geliştirme, daima DEMO
   ▼
packages/shared (tipler, şemalar, hesaplamalar, göstergeler, i18n biçimleyicileri)
```

Veritabanı yoktur. Fiyat geçmişi hiçbir zaman diske yazılmaz; yalnızca süreç belleğinde
tutulur ve süreç kapanınca kaybolur.

## Proje ağacı

```
MyGold/
├── apps/
│   ├── api/
│   │   ├── data/diamond-reference.json      # Yönetici tarafından güncellenen elmas referansı
│   │   └── src/
│   │       ├── app.ts  server.ts  config.ts  logger.ts
│   │       ├── lib/          cache, circuit-breaker, http, rate-limiter, secrets
│   │       ├── providers/    twelvedata, goldapi, metalsapi, tcmb, mock, registry
│   │       ├── routes/       market, health, diamond, admin, admin-auth, ws
│   │       └── services/     market, history, converter, diamond
│   └── web/
│       ├── index.html  vite.config.ts  tailwind.config.ts  vitest.config.ts
│       └── src/
│           ├── app.tsx  main.tsx  index.css
│           ├── charts/       price-chart, compare-chart
│           ├── components/   app-shell, asset-card, status-badge, states, modal, ...
│           ├── hooks/        use-alarm-watcher, use-now
│           ├── i18n/         tr + en sözlüğü
│           ├── lib/          api, market-feed, nav, quotes, utils
│           ├── pages/        market, asset-detail, diamond, converter, alarms, watchlist, compare, settings, not-found
│           └── stores/       market, settings, toast
├── packages/shared/
│   └── src/  assets, constants, types, schemas, calculations, history, indicators, diamond, format
├── e2e/                     navigation, market, calculators, workspace, settings, mobile
├── docker/nginx.conf
├── Dockerfile.api  Dockerfile.web  docker-compose.yml
├── playwright.config.ts
├── .env.example
└── (legacy) frontend/  src-cpp/  src-tauri/   # Önceki Tauri/C++ prototipi, referans
```

## Gereksinimler

- Node.js **20 veya üzeri** (22 önerilir), npm 10+
- Playwright tarayıcısı (yalnızca E2E için): `npx playwright install chromium`
- Docker + Compose (yalnızca konteyner dağıtımı için)

## Hızlı başlangıç (demo verisi)

```bash
npm install
cp .env.example .env          # anahtar yoksa otomatik DEMO modu
npm run dev                   # API :3001, web :5173
```

Aç: <http://localhost:5173>. Anahtar tanımlanmadığı sürece demo modu çalışır, tüm
fiyatlar `DEMO` rozetiyle gelir ve hiçbir zaman `CANLI` olarak etiketlenmez.

## Canlı veri

1. `.env` içinde `DATA_MODE=auto` bırak (anahtar varsa canlıya geçer) veya `live` yap.
2. Uygulamayı aç → **Veri Durumu & Ayarlar** → sağlayıcı satırındaki alana anahtarı yapıştır → **Kaydet**.
3. Anahtar sunucuda AES-256-GCM ile şifrelenip `data/secrets.enc` içine yazılır; tarayıcıya
   yalnızca maskelenmiş son 4 karakter döner. `localStorage`'a veya loglara asla yazılmaz.
4. **Sağlayıcıları yenile** ile sağlık durumunu hemen yeniden yokla.

`MYGOLD_MASTER_KEY` tanımlı değilse ilk çalıştırmada `data/master.key` üretilir. Anahtarı
taşınabilir tutmak için 32 baytlık bir anahtar ver:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Sağlayıcı zinciri:

| Sembol                              | Zincir                |
| ----------------------------------- | --------------------- |
| XAU/XAG/XPT/XPD (USD)               | Twelve Data → GoldAPI |
| USD/TRY                             | Twelve Data → TCMB    |
| Bakır/alüminyum/nikel/çinko (USD/t) | Metals-API            |

**Sağlayıcı yönetimi** (`/api/admin/*`) varsayılan olarak yalnızca loopback istemcilere açıktır.
`MYGOLD_ADMIN_TOKEN` ayarlanırsa `x-admin-token` başlığı istenir; Docker/nginx arkasında
anahtar girmek için bu token zorunludur ve ayarlar ekranındaki **Yönetici anahtarı** alanına
bir kez yapıştırılır (yalnızca bellekte tutulur).

## Ortam değişkenleri

| Değişken                                                       | Varsayılan                      | Açıklama                                                           |
| -------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------ |
| `NODE_ENV`                                                     | `development`                   | `production` üretim davranışını açar                               |
| `PORT`                                                         | `3001`                          | API portu                                                          |
| `HOST`                                                         | `127.0.0.1`                     | API bağlanma adresi; Docker'da `0.0.0.0`                           |
| `CORS_ORIGIN`                                                  | `http://localhost:5173`         | Virgülle ayrılmış izinli kaynaklar                                 |
| `DATA_MODE`                                                    | `auto`                          | `auto` (anahtar varsa canlı), `live`, `mock`                       |
| `POLL_INTERVAL_MS`                                             | `5000`                          | Tur aralığı (en az 1000)                                           |
| `LOG_LEVEL`                                                    | `info`                          | pino seviyesi                                                      |
| `TRUST_PROXY`                                                  | `false`                         | Ters proxy arkasında `true`                                        |
| `TWELVEDATA_API_KEY` / `GOLDAPI_API_KEY` / `METALSAPI_API_KEY` | boş                             | İsteğe bağlı başlangıç anahtarları; UI'dan girilenler önceliklidir |
| `MYGOLD_MASTER_KEY`                                            | boş                             | 32 bayt base64 veya 64 karakter hex                                |
| `MYGOLD_SECRETS_PATH`                                          | `./data/secrets.enc`            | Şifreli anahtar dosyası                                            |
| `MYGOLD_DIAMOND_REFERENCE`                                     | `./data/diamond-reference.json` | Elmas referans tablosu                                             |
| `MYGOLD_ADMIN_TOKEN`                                           | boş                             | Yönetici uçları için token                                         |
| `MYGOLD_PORT`                                                  | `8080`                          | Docker'da yayınlanan web portu (compose)                           |

## Komutlar

```bash
npm run dev          # API + web birlikte (concurrently)
npm run build        # shared → api → web üretim derlemesi
npm run typecheck    # üç pakette TypeScript strict denetimi
npm run lint         # ESLint (flat config)
npm run format       # Prettier
npm test             # 84 birim testi (shared 30, api 16, web 38)
npm run test:e2e     # Playwright: 41 senaryo, masaüstü + mobil
```

E2E, API'yi `DATA_MODE=mock` ve Vite'ı 4173 portunda kendisi başlatır; elle sunucu
açmaya gerek yoktur. Var olan bir sunucuyu yeniden kullanır (`reuseExistingServer`).

## Docker

```bash
cp .env.example .env
MYGOLD_ADMIN_TOKEN=$(openssl rand -hex 32) docker compose up -d --build
```

- Web: <http://localhost:8080>, API yalnızca iç ağda `api:3001`.
- nginx `/api` ve `/ws` yollarını proxy'ler, SPA fallback sağlar, derlenmiş varlıkları
  uzun ömürlü önbellekler.
- Sağlayıcı anahtarları `mygold-data` adlı named volume içinde tutulur.
- nginx `X-Forwarded-For` başlığını istemciden gelen değerle birleştirmez, doğrudan
  komşu adresle değiştirir; böylece loopback taklidiyle yönetici uçlarına erişilemez.

## Veri durumu kuralları

| Rozet              | Anlamı                                            |
| ------------------ | ------------------------------------------------- |
| `CANLI`            | Sağlayıcı canlı, son güncelleme 30 saniyeden yeni |
| `GECİKMELİ (n dk)` | Sağlayıcı gecikmeli veya 30 saniyeden eski        |
| `BAYAT`            | 2 dakikadan eski; kırmızı ve bayat işareti        |
| `TAHMİNİ`          | Elmas değerlemesi; her zaman tahmini              |
| `DEMO`             | Mock sağlayıcı; asla canlı sayılmaz               |
| `BAĞLANTI YOK`     | WebSocket koptu; hiçbir fiyat canlı gösterilmez   |

- Fiyatlar hedefte 5 saniyede bir yenilenir; sağlayıcı sınırı daha yavaşsa rozet bunu
  gizlemeden gecikmeyi gösterir.
- Bağlantı koptuğunda eski fiyat "canlı" gibi sunulmaz; ekran `BAĞLANTI YOK` durumuna geçer.
- Gram altın TL = `XAU/USD × USD/TRY ÷ 31,1035`. Ayar çarpanları: 24 = 1.000,
  22 = 0.916, 18 = 0.750, 14 = 0.585.
- TL grafik geçmişi her mumu **o günün** USD/TRY kuruyla çevirir. Kur geçmişi yoksa TL
  geçmişi bugünün kuruyla üretilmez; grafik devre dışı bırakılır ve nedeni yazılır.

## Gizlilik ve saklama

- Veritabanı, çerez, analitik veya üçüncü taraf izleme yok.
- Fiyat geçmişi ve tick'ler yalnızca RAM'de; diske yazılmaz.
- Tema, dil, para birimi, izleme listesi ve alarmlar varsayılan olarak **saklanmaz**.
  Kullanıcı ayarlardan yerel depolamayı açarsa `localStorage`'a yazılır ve kapatınca silinir.
- Sağlayıcı anahtarları yalnızca sunucuda şifreli dosyada; istemciye maskelenmiş son 4
  karakter döner. Yönetici token'ı yalnızca bellekte tutulur.
- Loglara anahtar, tam fiyat geçmişi veya kişisel veri yazılmaz.

## API

| Yöntem     | Yol                                               | Açıklama                                           |
| ---------- | ------------------------------------------------- | -------------------------------------------------- |
| GET        | `/api/health`                                     | Durum, mod, sağlayıcı sağlığı, son tur bilgisi     |
| GET        | `/api/market/snapshot`                            | Tüm varlık kotasyonları + bağlantı durumu          |
| GET        | `/api/providers`                                  | Sağlayıcı meta bilgisi                             |
| GET        | `/api/assets/:id`                                 | Tek varlık kotasyonu                               |
| GET        | `/api/assets/:id/history?range&interval&currency` | Mum serisi                                         |
| GET        | `/api/converter?weight&unit&karat&currency`       | Ağırlık/ayar dönüşümü                              |
| GET        | `/api/diamond/reference`                          | Elmas referans sürümü ve tablosu                   |
| POST       | `/api/diamond/estimate`                           | Tahmini değer aralığı                              |
| GET        | `/api/admin/providers`                            | Sağlayıcı durumu (yönetici)                        |
| POST       | `/api/admin/providers/refresh`                    | Sağlığı yeniden yokla (yönetici)                   |
| PUT/DELETE | `/api/admin/providers/:id/key`                    | Anahtar kaydet/sil (yönetici)                      |
| POST       | `/api/admin/providers/:id/test`                   | Anahtarı test et (yönetici)                        |
| PUT        | `/api/admin/diamond-reference`                    | Referans tablosunu güncelle (yönetici)             |
| WS         | `/ws`                                             | `hello`, `snapshot`, `tick`, `providers` mesajları |

Sağlık ucu `degraded`/`down` durumlarını ve sağlayıcı bazlı devre kesici durumunu döner.

## Bilinen sınırlar

- Ücretsiz sağlayıcı planları dakikalık/aylık kredi ile sınırlıdır; 5 saniyelik hedef her
  zaman tutturulamaz. Bu durumda rozet gecikmeyi gösterir, tazelik taklit edilmez.
- Endüstriyel metaller Metals-API'nin gecikmeli planına bağlıdır (varsayılan 60 sn).
- Elmas fiyatları gerçek borsa kotasyonu değildir; yönetici güncellemeli referans tablosundan
  üretilen tahminlerdir ve her zaman `TAHMİNİ` etiketlidir.
- Alarmlar tarayıcıda çalışır; uygulama kapalıyken tetiklenmez ve bildirim göndermez.
- TL geçmişi, sağlayıcı USD/TRY geçmişi vermediğinde devre dışıdır.
- Docker dağıtımında sağlayıcı anahtarı girmek için `MYGOLD_ADMIN_TOKEN` gerekir.
- `frontend/`, `src-cpp/` ve `src-tauri/` önceki Tauri/C++ prototipinden kalmadır; yeni
  uygulama tarafından kullanılmaz.

## Lisans

[LICENSE](LICENSE) dosyasına bakın.
