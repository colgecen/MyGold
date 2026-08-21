#pragma once

#include <string>

#include "providers/IPriceProvider.hpp"

namespace providers {

// Binance public REST API for spot tickers (no auth required).
// Example: https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT
class BinanceProvider : public IPriceProvider {
public:
    BinanceProvider(std::string asset_id, std::string symbol);

    std::string asset_id() const override;
    std::optional<Quote> fetch(net::HttpClient& http, int& out_ping_ms) override;

private:
    std::string asset_id_;
    std::string symbol_; // e.g. "BTCUSDT"
};

} // namespace providers
