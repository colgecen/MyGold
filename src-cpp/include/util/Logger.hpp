#pragma once

#include <string>

namespace util {

enum class Level { INFO, WARN, ERROR };

// Logging goes ONLY to stderr. This is intentional: the no-persistence policy
// (security.md §1) forbids writing anything to disk, including logs.
void log(Level level, const std::string& message);

} // namespace util
