use std::path::PathBuf;

fn main() {
    // 1) Build the C++ core (libcore.a) via CMake. It pulls in curl + nlohmann-json
    //    through vcpkg, and compiles the cxx bridge entrypoints (engine_bridge.cpp).
    //    Track the cargo profile so `cargo build --release` yields an optimized lib.
    let profile = std::env::var("PROFILE").unwrap_or_else(|_| "debug".to_string());
    let cmake_build_type = if profile == "release" {
        "Release"
    } else {
        "Debug"
    };
    let dst = cmake::Config::new("../../src-cpp")
        .generator("Unix Makefiles")
        .define("CMAKE_BUILD_TYPE", cmake_build_type)
        .define("BUILD_TESTS", "OFF")
        .build();

    // 2) Compile the cxx-generated glue (from src/cxx_bridge.rs). This must be
    //    emitted BEFORE we link libcore so the static linker can resolve
    //    engine_create / Engine::* symbols from libcore.a.
    cxx_build::bridge("src/cxx_bridge.rs")
        .include("../../src-cpp/include")
        .std("c++20")
        .compile("cyberfinance_cxx");

    // 3) Link the static C++ core (after the glue for static resolution order).
    println!(
        "cargo:rustc-link-search=native={}",
        dst.join("lib").display()
    );
    println!("cargo:rustc-link-lib=static=core");

    // libcore.a references libcurl at runtime link; link it on the Rust side.
    println!("cargo:rustc-link-lib=dylib=curl");
    println!("cargo:rustc-link-lib=pthread");

    let _ = PathBuf::from("src/cxx_bridge.rs");
    println!("cargo:rerun-if-changed=src/cxx_bridge.rs");
    println!("cargo:rerun-if-changed=../../src-cpp/include");
    println!("cargo:rerun-if-changed=../../src-cpp/src");
    println!("cargo:rerun-if-changed=build.rs");
}
