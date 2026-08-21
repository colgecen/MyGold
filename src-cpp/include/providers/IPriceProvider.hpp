#pragma once

#include <optional>
#include <string>

#include "core/Asset.hpp"
#include "net/HttpClient.hpp"

namespace providers {

// Normalized quote returned by any price source.
struct Quote {
    double price = 0.0;
    double change_pct = 0.0;
};

// Abstract price source. Each concrete provider knows how to talk to one
// external API and map it onto our normalized Quote. Implementations must be
// RAM-only: no disk, no caching to file (security.md §1).
class IPriceProvider {
public:
    virtual ~IPriceProvider() = default;

    // Stable asset identifier this provider feeds (must be in the whitelist).
    virtual std::string asset_id() const = 0;

    // Fetches the latest quote. Returns std::nullopt on any failure.
    // out_ping_ms is filled with the request round-trip time in milliseconds.
    virtual std::optional<Quote> fetch(net::HttpClient& http, int& out_ping_ms) = 0;
};

} // namespace providers
