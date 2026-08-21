#include "util/Logger.hpp"

#include <iostream>

namespace util {

void log(const Level level, const std::string& message) {
    const char* tag = level == Level::ERROR ? "[ERR]"
                    : level == Level::WARN  ? "[WRN]"
                                            : "[INF]";
    // NOLINTNEXTLINE(cppcoreguidelines-pro-bounds-pointer-arithmetic)
    std::cerr << tag << " " << message << std::endl;
}

} // namespace util
