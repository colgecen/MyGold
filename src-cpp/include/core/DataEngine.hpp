#pragma once

#include <atomic>
#include <memory>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

#include <nlohmann/json.hpp>

#include "core/Asset.hpp"
#include "core/RAMCache.hpp"
#include "net/HttpClient.hpp"
#include "providers/IPriceProvider.hpp"

namespace core {

// Orchestrates provider polling, keeps per-asset RAM caches, measures ping and
// derives a connection state machine. Runs its own background thread when started.
// Strictly RAM-only: no file/database writes anywhere (security.md §1).
class DataEngine {
public:
    DataEngine();
    ~DataEngine();

    DataEngine(const DataEngine&) = delete;
    DataEngine& operator=(const DataEngine&) = delete;

    void start(); // spawns poll thread
    void stop();  // stops + joins poll thread

    // Current full snapshot as JSON (assets + overall/no_connection flags).
    nlohmann::json snapshot_json() const;
    // Recent ticks for one asset as a JSON array.
    nlohmann::json history_json(const std::string& asset_id, std::size_t n = 120) const;

    ConnState overall_state() const;

private:
    void loop();
    void poll_one(std::unique_ptr<providers::IPriceProvider>& provider);

    std::vector<std::unique_ptr<providers::IPriceProvider>> providers_;
    std::unordered_map<std::string, RAMCache> caches_;

    net::HttpClient http_;
    mutable std::mutex mtx_;

    std::atomic<bool> running_{false};
    std::thread thread_;

    // Consecutive fetch failures per asset -> connection degradation.
    std::unordered_map<std::string, int> fail_streak_;
    std::unordered_map<std::string, int> last_ping_;
    ConnState overall_ = ConnState::DOWN;
    bool no_connection_ = true;
};

} // namespace core
