#include "util/Json.hpp"
#include "util/Logger.hpp"

namespace util {

std::optional<Json> parse(const std::string& text) {
    try {
        return Json::parse(text);
    } catch (const std::exception& e) {
        log(Level::WARN, std::string("json parse failed: ") + e.what());
        return std::nullopt;
    }
}

} // namespace util
