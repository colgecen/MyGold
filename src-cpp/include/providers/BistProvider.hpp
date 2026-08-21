#pragma once

#include <string>

#include "providers/IPriceProvider.hpp"

namespace providers {

// BIST 100 index via the public Yahoo Finance chart endpoint (unofficial).
// Example: https://query1.finance.yahoo.com/v8/finance/chart/XU100.IS
class BistProvider : public IPriceProvider {
public:
    explicit BistProvider(std::string asset_id, std::string symbol = "XU100.IS");

    std::string asset_id() const override;
    std::optional<Quote> fetch(net::HttpClient& http, int& out_ping_ms) override;

private:
    std::string asset_id_;
    std::string symbol_;
};

} // namespace providers
