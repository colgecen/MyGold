#include "core/RAMCache.hpp"

namespace core {

RAMCache::RAMCache(const std::size_t capacity) : capacity_(capacity == 0 ? 1 : capacity) {}

void RAMCache::push(const Tick& tick) {
    std::lock_guard<std::mutex> lock(mtx_);
    buf_.push_back(tick);
    while (buf_.size() > capacity_) {
        buf_.pop_front();
    }
}

Tick RAMCache::last() const {
    std::lock_guard<std::mutex> lock(mtx_);
    if (buf_.empty()) {
        return Tick{};
    }
    return buf_.back();
}

std::vector<Tick> RAMCache::recent(const std::size_t n) const {
    std::lock_guard<std::mutex> lock(mtx_);
    std::vector<Tick> out;
    const std::size_t count = std::min(n, buf_.size());
    const auto start = buf_.end() - static_cast<std::ptrdiff_t>(count);
    out.reserve(count);
    for (auto it = start; it != buf_.end(); ++it) {
        out.push_back(*it);
    }
    return out;
}

std::size_t RAMCache::size() const {
    std::lock_guard<std::mutex> lock(mtx_);
    return buf_.size();
}

bool RAMCache::empty() const {
    std::lock_guard<std::mutex> lock(mtx_);
    return buf_.empty();
}

} // namespace core
