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

    let builder = tauri::Builder::default()
        .manage(engine_state)
        .invoke_handler(tauri::generate_handler![
            start_engine,
            stop_engine,
            get_snapshot,
            get_history
        ]);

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

#[tauri::command]
fn start_engine(state: State<EngineState>) -> Result<(), String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "state lock poisoned".to_string())?;
    if guard.is_none() {
        let mut engine = cxx_bridge::engine_create();
        engine.pin_mut().start();
        *guard = Some(engine);
    }
    Ok(())
}

#[tauri::command]
fn stop_engine(state: State<EngineState>) -> Result<(), String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "state lock poisoned".to_string())?;
    if let Some(mut engine) = guard.take() {
        engine.pin_mut().stop();
    }
    Ok(())
}

#[tauri::command]
fn get_snapshot(state: State<EngineState>) -> Result<String, String> {
    let guard = state
        .0
        .lock()
        .map_err(|_| "state lock poisoned".to_string())?;
    match guard.as_ref() {
        Some(engine) => Ok(engine.snapshot_json()),
        None => Err("engine not started".to_string()),
    }
}

#[tauri::command]
fn get_history(state: State<EngineState>, asset_id: String) -> Result<String, String> {
    let guard = state
        .0
        .lock()
        .map_err(|_| "state lock poisoned".to_string())?;
    match guard.as_ref() {
        Some(engine) => Ok(engine.history_json(&asset_id)),
        None => Err("engine not started".to_string()),
    }
}
