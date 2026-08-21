<!-- Thanks for contributing! -->

## Summary

<!-- What and why. Link the todo.md task(s) this PR covers. -->

## Related `todo.md` tasks

<!-- e.g. Görev 9.2, 9.3 -->

## Type of change

- [ ] feat
- [ ] fix
- [ ] build
- [ ] docs
- [ ] refactor
- [ ] test
- [ ] style

## Verification

- [ ] `cargo fmt --check && cargo clippy -D warnings && cargo build`
- [ ] `cd src-cpp && cmake --build build && ctest`
- [ ] RAM-only grep returns zero:
      `grep -rnE "ofstream|fs::write|localStorage|IndexedDB|sqlite" src-cpp src-tauri frontend`
- [ ] No `innerHTML` with external data; `textContent` used for values
- [ ] Frontend smoke test (`npm run dev`) shows live flow

## Security checklist

- [ ] No disk/database writes (security.md §1)
- [ ] HTTPS only; no new CDN runtime scripts
- [ ] No hardcoded secrets
