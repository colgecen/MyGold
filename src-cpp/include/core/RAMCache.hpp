#pragma once

#include <cstddef>
#include <deque>
#include <mutex>
#include <vector>

#include "core/Asset.hpp"

namespace core {

// RAM-only ring buffer of recent ticks for a single asset.
// Bounded by capacity; old ticks are dropped. Never touches disk (security.md §1).
class RAMCache {
public:
    explicit RAMCache(std::size_t capacity = 256);

    void push(const Tick& tick);
    Tick last() const;                 // newest tick, or default if empty
    std::vector<Tick> recent(std::size_t n) const; // up to n, oldest-first
    std::size_t size() const;
    bool empty() const;

private:
    std::size_t capacity_;
    mutable std::mutex mtx_;
    std::deque<Tick> buf_;
};

} // namespace core
