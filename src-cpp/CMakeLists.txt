cmake_minimum_required(VERSION 3.20)

project(cyber_finance_core LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# Default to Release when no build type is supplied so the vendored static lib
# is optimized (the Tauri side passes an explicit build type via build.rs).
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type" FORCE)
endif()
set(CMAKE_CXX_FLAGS_RELEASE "-O2 -DNDEBUG")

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

# --- Unit tests (Faz 4.4) ---
option(BUILD_TESTS "Build C++ unit tests" ON)
if(BUILD_TESTS)
  add_executable(core_tests tests/ramcache_test.cpp)
  target_link_libraries(core_tests PRIVATE core CURL::libcurl nlohmann_json::nlohmann_json)
  enable_testing()
  add_test(NAME ramcache_test COMMAND core_tests)
endif()

# --- Install target (required by cmake crate's build.rs) ---
install(TARGETS core ARCHIVE DESTINATION lib)
install(DIRECTORY include/ DESTINATION include)

# Static lib consumed by the Tauri (Rust) side via cxx in Faz 5.
