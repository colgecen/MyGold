#include "core/ConnState.hpp"

namespace core {

ConnAggregate aggregate_states(const std::unordered_map<std::string, int>& fail_streak,
                               const int max_streak) {
    bool any_ok = false;
    bool any_down = false;
    for (const auto& kv : fail_streak) {
        if (kv.second == 0) {
            any_ok = true;
        } else if (kv.second >= max_streak) {
            any_down = true;
        }
    }

    ConnAggregate result;
    if (any_ok) {
        result.overall = ConnState::OK;
    } else if (any_down) {
        result.overall = ConnState::DOWN;
    } else {
        result.overall = ConnState::DEGRADED;
    }
    result.no_connection = (result.overall == ConnState::DOWN);
    return result;
}

} // namespace core
