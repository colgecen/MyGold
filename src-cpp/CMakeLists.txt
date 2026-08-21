cmake_minimum_required(VERSION 3.20)

project(cyber_finance_core LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# --- Dependencies (resolved via vcpkg toolchain) ---
find_package(CURL REQUIRED)
find_package(nlohmann_json REQUIRED)

# --- Core sources (auto-discovered so new providers need no CMake edits) ---
file(GLOB_RECURSE CORE_SOURCES "${CMAKE_CURRENT_SOURCE_DIR}/src/*.cpp")

add_library(core STATIC ${CORE_SOURCES})

target_include_directories(core
  PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}/include"
)

target_link_libraries(core
  PRIVATE
    CURL::libcurl
    nlohmann_json::nlohmann_json
)

# Static lib consumed by the Tauri (Rust) side via cxx in Faz 5.
# No executable is built here; main.cpp is added later if needed for standalone tests.
