#include "providers/BinanceProvider.hpp"

#include "util/Json.hpp"
#include "util/Logger.hpp"

namespace providers {

BinanceProvider::BinanceProvider(std::string asset_id, std::string symbol)
    : asset_id_(std::move(asset_id)), symbol_(std::move(symbol)) {}

std::string BinanceProvider::asset_id() const { return asset_id_; }

std::optional<Quote> BinanceProvider::fetch(net::HttpClient& http, int& out_ping_ms) {
    const std::string url =
        "https://api.binance.com/api/v3/ticker/24hr?symbol=" + symbol_;

    std::string body;
    long code = 0;
    int64_t ms = 0;
    if (!http.get(url, body, code, ms)) {
        out_ping_ms = static_cast<int>(ms);
        return std::nullopt;
    }
    out_ping_ms = static_cast<int>(ms);

    auto j = util::parse(body);
    if (!j) {
        return std::nullopt;
    }

    try {
        Quote q;
        // Binance returns numeric fields as strings.
        q.price = std::stod(j->at("lastPrice").get<std::string>());
        q.change_pct = std::stod(j->at("priceChangePercent").get<std::string>());
        return q;
    } catch (const std::exception& e) {
        util::log(util::Level::WARN, std::string("binance parse error: ") + e.what());
        return std::nullopt;
    }
}

} // namespace providers
