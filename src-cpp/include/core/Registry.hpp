#pragma once

#include <string>
#include <vector>

namespace core {

// The set of asset identifiers the application is allowed to track.
// Used to validate provider output and reject unknown asset_ids (security.md §4).
bool is_known_asset(const std::string& id);
std::vector<std::string> known_assets();

} // namespace core
