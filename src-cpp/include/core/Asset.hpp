#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace core {

// Live connection state for a given asset / the whole engine.
enum class ConnState { OK, DEGRADED, DOWN };

// A single price observation.
struct Tick {
    std::string asset_id;   // e.g. "BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"
    double price = 0.0;      // latest price
    double change_pct = 0.0; // 24h change percentage (when available)
    int64_t ts_ms = 0;       // epoch milliseconds
};

// Aggregated, RAM-only view of one asset at a moment in time.
struct AssetSnapshot {
    std::string asset_id;
    Tick last;
    ConnState conn = ConnState::DOWN;
    int ping_ms = -1; // request round-trip time, -1 if unknown
};

// Returns the canonical list of tracked assets (used by the engine + UI).
inline std::vector<std::string> default_assets() {
    return {"BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"};
}

} // namespace core
