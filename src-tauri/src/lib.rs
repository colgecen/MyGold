mod cxx_bridge;

use std::pin::Pin;
use std::sync::{Arc, Mutex};

use cxx::UniquePtr;
use tauri::{Emitter, Manager, State};

// Shared handle to the C++ engine. Wrapped in Arc<Mutex<...>> so both the
// Tauri command handlers and the background ticker can access it safely.
struct EngineState(pub Arc<Mutex<Option<UniquePtr<cxx_bridge::Engine>>>>);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let engine_state = EngineState(Arc::new(Mutex::new(None)));

    let builder = tauri::Builder::default().manage(engine_state);

    let app = builder
        .build(tauri::generate_context!())
        .expect("error while building Cyber Finance Terminal");

    // Background ticker: pulls RAM snapshots from the C++ engine and pushes them
    // to the frontend as Tauri events. Nothing is ever written to disk.
    let arc = app.state::<EngineState>().0.clone();
    let handle = app.handle().clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_millis(700));
        if let Ok(guard) = arc.lock() {
            if let Some(engine) = guard.as_ref() {
                let json = engine.snapshot_json();
                let _ = handle.emit("tick", json);
            }
        }
    });

    app.run(|_app, _event| {});
}
