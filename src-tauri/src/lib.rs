// Entry point for the Tauri application.
// The C++ core integration (cxx bridge) is added in Faz 5.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Cyber Finance Terminal");
}
