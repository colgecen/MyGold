#pragma once

#include <string>
#include <unordered_map>

#include "core/Asset.hpp"

namespace core {

// Result of aggregating per-asset connection health.
struct ConnAggregate {
    ConnState overall = ConnState::DOWN;
    bool no_connection = true;
};

// Derives overall connection state (and the NO_CONNECTION signal) from each
// asset's consecutive-failure streak. Pure RAM computation — no I/O.
ConnAggregate aggregate_states(const std::unordered_map<std::string, int>& fail_streak,
                               int max_streak);

} // namespace core
