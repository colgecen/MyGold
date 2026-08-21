# Agents — Cyber-Finance Terminal

> Bu belge, projede çalışan **agent'ların (ve insan katkıcıların)** uyması gereken kuralları, iş akışını ve
> kod/yazım kurallarını tanımlar. Amaç: tutarlı, RAM-only kısıtına uyan, conventional-commit'li, test edilebilir geliştirme.

---

## 1. Proje Kimliği
- **Ad:** Fütüristik Finansal Terminal (Cyber-Finance Dashboard)
- **Platform:** Fedora Linux (masaüstü, Tauri)
- **Diller:** C++20 (core), Rust (Tauri), HTML/CSS/Vanilla JS (frontend)
- **Altın Kural:** **Hiçbir veri diske yazılmaz** (bkz. `security.md` §1, `decisions.md` ADR-002).

## 2. Çalışma İlkeleri
1. **Küçük adımlar:** Her görev tek bir mantıksal değişiklik; devasa PR olmaz.
2. **Doğrula sonra ilerle:** Build, lint, tip kontrolü ve (varsa) testler kırmızıysa görev bitmez.
3. **Kısıt sadakati:** Dosya/DB yazma API'leri kullanılmaz; kullanılırsa değişiklik **reddedilir**.
4. **Açık araç kullan:** Dosya aramada `glob`, içerik aramada `grep`, okumada `read`, düzenlemede `edit`.
5. **Yorum yok:** Kod dosyalarına gereksiz yorum yazılmaz (talep edilmedikçe).

## 3. Görev Yönetimi
- Görev listesi **`todo.md`**'dedir; faz/faz, görev/görev ayrılmıştır.
- Bir görev bitince:
  1. `todo.md` içindeki ilgili `[ ]` kutucuğu `[x]` yap.
  2. Conventional commit ile commit'le (aşağıya bak).
  3. Gerekirse bir sonraki göreve geç.
- Kullanıcı "commit at" demeden **asla** commit yapma (bu kural planlama/todo için geçerli; agent gerçek iş yaparken kullanıcı onayı alır).

## 4. Commit Mesaj Formatı (Conventional Commits)
```
<type>(<scope>): <imperative, kısa Türkçe/İngilizce açıklama>
```
- **type:** `feat` (yeni özellik), `fix` (hata), `chore` (build/araç), `docs` (doküman),
  `refactor` (yeniden yapılandırma), `test` (test), `style` (format), `perf` (performans), `build` (bağımlılık/build).
- **scope:** `cpp`, `tauri`, `frontend`, `docs`, `ci`, `deps`.
- **örnekler:**
  - `chore(cpp): add libcurl-based HttpClient skeleton`
  - `feat(frontend): implement neon dashboard grid`
  - `fix(tauri): guard tick emit when engine stopped`
  - `docs: add architecture and security docs`
- Gövde (body) gerekirse: *neden* değil *ne* değişti; 72 karakter altı satır tercih.

## 5. Dil & İsimlendirme Kuralları
- **C++:** `PascalCase` sınıf/struct, `snake_case` fonksiyon/değişken, `SCREAMING_SNAKE` makro. Header guards `CORE_ASSET_HPP_`.
- **Rust:** `snake_case` fonksiyon/modül, `PascalCase` tip; `cxx` bridge fonksiyonları `snake_case`.
- **JS:** `camelCase`, modüller `kebab-case.js`; sabitler `UPPER_SNAKE`.
- **CSS:** BEM benzeri veya CSS değişkeni (`--neon`); tema sadece `theme.css`.
- **Dosya:** `lowercase_with_underscore` veya `kebab-case`; Türkçe karakter dosya adında **yok**.

## 6. Doğrulama Komutları (çalıştırılacak)
- C++: `cmake --build build && ctest` (test varsa) / `clang-tidy` (lint).
- Tauri/Rust: `cargo fmt --check && cargo clippy -- -D warnings && cargo build`.
- Frontend: `npm run lint` (biçim kontrolü) ve manuel `npm run dev` smoke test.
- **RAM-only kontrol:** `grep -rnE "ofstream|fs::write|localStorage|IndexedDB|sqlite" src-cpp src-tauri frontend` → **sıfır sonuç** beklenir.

## 7. Branch & PR
- Ana dal: `main` (veya `master`). Özellik dalları: `feat/<kisa-aciklama>`, `fix/<...>`.
- PR açıklaması: hangi `todo.md` görevlerini kapsadığını ve doğrulama adımlarını listeler.

## 8. Yasaklar (Kesin)
- Diske yazma (bkz. security §1).
- CDN runtime script (CSP).
- `innerHTML` ile dış veri.
- HTTP üzerinden harici istek.
- Root/sudo ile çalıştırma.
- Gereksiz kod yorumu.

## 9. Dokümanlar Arası İlişki
- `architecture.md` → sistemin nasıl bağlandığı.
- `decisions.md` → *neden* bu teknolojiler (ADR).
- `security.md` → güvenlik/kısıt kuralları.
- `todo.md` → yapılacaklar ve faz planı.
- `agents.md` (bu dosya) → nasıl çalışılır.
