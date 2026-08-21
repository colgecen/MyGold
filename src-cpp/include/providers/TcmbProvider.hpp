#pragma once

#include <string>

#include "providers/IPriceProvider.hpp"

namespace providers {

// Central Bank of Turkey (TCMB) daily rates feed.
// Source: https://www.tcmb.gov.tr/kurlar/today.xml  (public, no auth)
// For currency assets (e.g. USD) it returns the ForexSelling rate.
// For GRAM_ALTIN it derives grams from the ounce-gold (XAU) rate and USD/TRY.
class TcmbProvider : public IPriceProvider {
public:
    // currency_code: TCMB CurrencyCode, e.g. "USD". gram=true derives gram gold.
    TcmbProvider(std::string asset_id, std::string currency_code, bool gram = false);

    std::string asset_id() const override;
    std::optional<Quote> fetch(net::HttpClient& http, int& out_ping_ms) override;

private:
    std::string asset_id_;
    std::string currency_code_;
    bool gram_;
};

} // namespace providers
