#pragma once

#include <optional>
#include <string>

#include <nlohmann/json.hpp>

namespace util {

using Json = nlohmann::json;

// Safe JSON parsing. Returns std::nullopt (and logs a warning) on malformed input
// instead of throwing — providers must never crash on bad API payloads.
std::optional<Json> parse(const std::string& text);

} // namespace util
