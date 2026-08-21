#include "providers/TcmbProvider.hpp"

#include <optional>
#include <string>

#include "util/Json.hpp"
#include "util/Logger.hpp"

namespace providers {

namespace {
// Minimal, dependency-free extraction of <tag>value</tag> that appears after the
// given CurrencyCode attribute in the TCMB XML document.
std::optional<double> extract(const std::string& xml,
                              const std::string& code,
                              const std::string& tag) {
    const std::string anchor = "CurrencyCode=\"" + code + "\"";
    auto pos = xml.find(anchor);
    if (pos == std::string::npos) {
        return std::nullopt;
    }
    const std::string open = "<" + tag + ">";
    const std::string close = "</" + tag + ">";
    auto s = xml.find(open, pos);
    if (s == std::string::npos) {
        return std::nullopt;
    }
    s += open.size();
    auto e = xml.find(close, s);
    if (e == std::string::npos) {
        return std::nullopt;
    }
    try {
        return std::stod(xml.substr(s, e - s));
    } catch (...) {
        return std::nullopt;
    }
}

constexpr double GRAMS_PER_OUNCE = 31.1034768;
} // namespace

TcmbProvider::TcmbProvider(std::string asset_id, std::string currency_code, const bool gram)
    : asset_id_(std::move(asset_id)),
      currency_code_(std::move(currency_code)),
      gram_(gram) {}

std::string TcmbProvider::asset_id() const { return asset_id_; }

std::optional<Quote> TcmbProvider::fetch(net::HttpClient& http, int& out_ping_ms) {
    const std::string url = "https://www.tcmb.gov.tr/kurlar/today.xml";

    std::string body;
    long code = 0;
    int64_t ms = 0;
    if (!http.get(url, body, code, ms)) {
        out_ping_ms = static_cast<int>(ms);
        return std::nullopt;
    }
    out_ping_ms = static_cast<int>(ms);

    if (gram_) {
        auto xau = extract(body, "XAU", "ForexSelling"); // USD per ounce
        auto usd = extract(body, "USD", "ForexSelling"); // TRY per USD
        if (!xau || !usd) {
            util::log(util::Level::WARN, "tcmb: missing XAU/USD rates for gram gold");
            return std::nullopt;
        }
        Quote q;
        q.price = (*xau) * (*usd) / GRAMS_PER_OUNCE;
        q.change_pct = 0.0; // TCMB does not expose 24h change
        return q;
    }

    auto v = extract(body, currency_code_, "ForexSelling");
    if (!v) {
        util::log(util::Level::WARN, "tcmb: currency code not found: " + currency_code_);
        return std::nullopt;
    }
    Quote q;
    q.price = *v;
    q.change_pct = 0.0;
    return q;
}

} // namespace providers
