#include "providers/BistProvider.hpp"

#include "util/Json.hpp"
#include "util/Logger.hpp"

namespace providers {

BistProvider::BistProvider(std::string asset_id, std::string symbol)
    : asset_id_(std::move(asset_id)), symbol_(std::move(symbol)) {}

std::string BistProvider::asset_id() const { return asset_id_; }

std::optional<Quote> BistProvider::fetch(net::HttpClient& http, int& out_ping_ms) {
    const std::string url =
        "https://query1.finance.yahoo.com/v8/finance/chart/" + symbol_ +
        "?interval=1d&range=1d";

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
        const auto& meta = j->at("chart").at("result").at(0).at("meta");
        const double price = meta.at("regularMarketPrice").get<double>();
        const double prev = meta.at("chartPreviousClose").get<double>();
        Quote q;
        q.price = price;
        q.change_pct = (prev != 0.0) ? (price - prev) / prev * 100.0 : 0.0;
        return q;
    } catch (const std::exception& e) {
        util::log(util::Level::WARN, std::string("bist parse error: ") + e.what());
        return std::nullopt;
    }
}

} // namespace providers
