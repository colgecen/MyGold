# Fedora Kurulum Rehberi (Tauri + C++20)

> Hedef: Fedora Linux üzerinde `cyber-finance-terminal` geliştirme/çalıştırma ortamı.
> Tüm komutlar normal kullanıcı içindir; yalnızca sistem paket kurulumu için `sudo` kullanılır.

## 1. Sistem Güncellemesi
```bash
sudo dnf upgrade --refresh
```

## 2. Tauri Ön Gereksinimleri (Rust + WebView)
Tauri v2, Fedora'da WebKitGTK kullanır. Gerekli paketler:
```bash
sudo dnf install -y \
  rust cargo \
  webkit2gtk4.1-devel \
  libsoup3-devel \
  openssl-devel \
  javascriptcoregtk4.1-devel \
  pkgconf-pkg-config \
  glib2-devel \
  gtk3-devel \
  patchelf
```
Kaynak: https://v2.tauri.app/start/prerequisites/#linux

## 3. C++20 Çekirdek Araçları
```bash
sudo dnf install -y cmake gcc-c++ curl-devel
```

## 4. vcpkg (C++ bağımlılıkları için)
`curl` ve `nlohmann-json` kitaplıklarını yönetmek için vcpkg kullanılır.
```bash
git clone https://github.com/microsoft/vcpkg.git ~/vcpkg
cd ~/vcpkg && ./bootstrap-vcpkg.sh
export VCPKG_ROOT="$HOME/vcpkg"
```
`src-cpp/vcpkg.json` içinde `curl` ve `nlohmann-json` tanımlıdır. İlk derlemede vcpkg bunları indirir.

## 5. Node.js (yalnızca frontend dev server)
```bash
sudo dnf install -y nodejs npm
```

## 6. C++ Çekirdeğini Derleme
```bash
cd src-cpp
cmake -B build -S . \
  -DCMAKE_TOOLCHAIN_FILE="$VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake"
cmake --build build
# Çıktı: build/libcore.a
```

## 7. Tauri Uygulamasını Çalıştırma
```bash
# kök dizinden
cargo tauri dev      # geliştirme (hot reload)
cargo tauri build    # release + rpm paketi (Faz 11)
```

## 8. Doğrulama (RAM-only kısıtı)
Kod tabanında dosyaya yazma API'lerinin olmadığını statik olarak doğrula:
```bash
grep -rnE "ofstream|fs::write|localStorage|IndexedDB|sqlite" src-cpp src-tauri frontend
# Sonuç boş olmalı.
```

## Sorun Giderme
- **webkit2gtk bulunamadı:** `webkit2gtk4.1-devel` kurulu mu kontrol edin.
- **curl link hatası:** `curl-devel` kurulu ve `find_package(CURL)` başarılı olmalı.
- **vcpkg manifest hatası:** `VCPKG_ROOT` değişkeninin ayarlı olduğundan emin olun.
