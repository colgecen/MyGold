#include "bridge/engine_bridge.h"

namespace cyberfinance {

Engine::Engine() : inner_(std::make_unique<core::DataEngine>()) {}

void Engine::start() { inner_->start(); }

void Engine::stop() { inner_->stop(); }

std::string Engine::snapshot_json() const { return inner_->snapshot_json().dump(); }

std::string Engine::history_json(const std::string& asset_id) const {
    return inner_->history_json(asset_id, 120).dump();
}

std::unique_ptr<Engine> engine_create() { return std::make_unique<Engine>(); }

} // namespace cyberfinance
