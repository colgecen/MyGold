# Cyber-Finance Terminal (Fütüristik Finansal Terminal)

> Altın, döviz, BIST ve kripto piyasalarını tek ekranda, siberpunk estetikle gösteren
> yüksek performanslı **Fedora masaüstü** uygulaması.
>
> Hibrit mimari: **C++20 gerçek-zamanlı veri çekirdeği** + **Tauri (Rust) köprüsü** + **HTML/CSS/JS ön yüz**.

## Önemli Kısıt: No Persistence
Bu uygulama **hiçbir veriyi diske / dosyaya / veritabanına yazmaz**. Tüm durum yalnızca RAM'de yaşar;
uygulama kapanınca veri kaybolur. İnternet bağlantısı yoksa "geçmiş değer" gösterilmez; arayüz
`NO_CONNECTION` temalı boş durum gösterir. Detaylar: `security.md`.

## Katmanlar
```
C++20 Core (libcurl + nlohmann/json, RAM-only)
        │ cxx FFI (statik link)
Tauri Shell (Rust)  ──IPC emit──▶  Vanilla JS SPA (GSAP + Lightweight Charts)
```

## Dizin Yapısı
- `src-cpp/` — C++20 veri çekirdeği (HttpClient, provider'lar, RAMCache, DataEngine).
- `src-tauri/` — Tauri kabuğu (cxx köprüsü, IPC komutları).
- `frontend/` — HTML/CSS/Vanilla JS ön yüz (Faz 6'da detaylanır).
- `docs/` — `architecture.md`, `decisions.md`, `security.md`, `agents.md` (kök dizinde de mevcut).

## Plan
Tüm görevler ve fazlar `todo.md` içinde; kararlar `decisions.md` (ADR) içinde kayıtlıdır.

## Kurulum (Fedora)
Ön gereksinimler ve adım adım kurulum için: [`docs/fedora-setup.md`](docs/fedora-setup.md).
Kısa özet:
```bash
# Fedora sistem paketleri (rust, webkit2gtk, openssl ...)
sudo dnf install rust cargo webkit2gtk4.1-devel openssl-devel curl-devel \
     cmake gcc-c++ pkgconf-pkg-config

# C++ çekirdeğini derle (vcpkg ile curl + nlohmann-json)
cd src-cpp && cmake -B build -S . -DCMAKE_TOOLCHAIN_FILE=$VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake
cmake --build build

# Tauri uygulamasını çalıştır
cargo tauri dev
```

> Not: Bu repodaki kaynaklar Fedora + Tauri toolchain ile derlenmek üzere yazılmıştır.
> Container/CI ortamında derleyici başlatılmadıysa yukarıdaki adımlar hedef makinede uygulanır.
