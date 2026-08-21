#[cxx::bridge(namespace = "cyberfinance")]
mod ffi {
    extern "C++" {
        include!("cyber_finance_core/engine_bridge.h");

        type Engine;

        fn engine_create() -> UniquePtr<Engine>;
        fn start(self: Pin<&mut Engine>);
        fn stop(self: Pin<&mut Engine>);
        fn snapshot_json(self: &Engine) -> String;
        fn history_json(self: &Engine, asset_id: &str) -> String;
    }
}

pub use ffi::*;
