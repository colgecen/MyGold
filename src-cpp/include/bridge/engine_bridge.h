#pragma once

#include <memory>
#include <string>

#include "core/DataEngine.hpp"

// C++ surface exposed to Rust through the cxx bridge (Faz 5).
// Lives in the `cyberfinance` namespace to match the bridge declaration.
namespace cyberfinance {

class Engine {
public:
    Engine();
    void start();
    void stop();
    std::string snapshot_json() const;
    std::string history_json(const std::string& asset_id) const;

private:
    std::unique_ptr<core::DataEngine> inner_;
};

// Factory used by Rust (returns a std::unique_ptr -> cxx UniquePtr<Engine>).
std::unique_ptr<Engine> engine_create();

} // namespace cyberfinance
