# Contributing

Thanks for your interest in improving the Cyber-Finance Terminal. This document
is a short guide that complements [`agents.md`](agents.md), [`security.md`](security.md)
and [`architecture.md`](architecture.md).

## Architecture at a glance

```
C++20 Core (libcurl + nlohmann/json, RAM-only)
        | cxx FFI (static link)
Tauri Shell (Rust)  --IPC emit-->  Vanilla JS SPA (GSAP + Lightweight Charts)
```

- `src-cpp/` — C++20 data core (HttpClient, providers, RAMCache, DataEngine).
- `src-tauri/` — Tauri shell (cxx bridge, IPC commands).
- `frontend/` — HTML/CSS/Vanilla JS front end.

## Hard rules (do not violate)

1. **No persistence.** Nothing is ever written to disk. Never use `ofstream`,
   `fopen(w)`, `sqlite`, `std::fs::write`, `File::create`, `localStorage`,
   `IndexedDB`, or any DB driver. See `security.md` §1.
2. **HTTPS only.** External requests go only to `https://` endpoints.
3. **No CDN at runtime.** Vendor JS libraries locally under `frontend/assets/vendor`.
4. **No `innerHTML` with external data.** Use `textContent` to inject values.
5. **No hardcoded secrets / API keys.**

## Workflow

1. Pick a task from `todo.md`. Keep changes small and single-purpose.
2. Follow the [Conventional Commits](https://www.conventionalcommits.org/) format:
   `<type>(<scope>): <short description>` (e.g. `feat(frontend): ...`,
   `fix(tauri): ...`, `build: ...`, `docs: ...`).
3. Mark the corresponding `[ ]` box as `[x]` in `todo.md`.
4. Verify before pushing:
   - Rust: `cargo fmt --check && cargo clippy -D warnings && cargo build`
   - C++: `cd src-cpp && cmake -B build -S . && cmake --build build && ctest`
   - RAM-only: `grep -rnE "ofstream|fs::write|localStorage|IndexedDB|sqlite" src-cpp src-tauri frontend`
     must return **zero** results.
5. Open a pull request against `main`. CI must pass.

## Local setup

Follow [`docs/fedora-setup.md`](docs/fedora-setup.md) for the Fedora toolchain
(Rust, WebKitGTK, vcpkg, cmake). Then:

```bash
cargo tauri dev      # development with hot reload
cargo tauri build    # release + .rpm package
```

The front end is static; `npm run dev` serves it for a quick smoke test.
