#include "core/Registry.hpp"

namespace core {

const std::vector<std::string>& known() {
    static const std::vector<std::string> assets = {
        "BTC", "USD_TRY", "GRAM_ALTIN", "BIST100"};
    return assets;
}

bool is_known_asset(const std::string& id) {
    for (const auto& a : known()) {
        if (a == id) {
            return true;
        }
    }
    return false;
}

std::vector<std::string> known_assets() { return known(); }

} // namespace core
