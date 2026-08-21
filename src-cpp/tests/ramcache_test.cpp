#include "core/Asset.hpp"
#include "core/RAMCache.hpp"

#include <cassert>
#include <iostream>

// In-memory checks for the RAM-only ring buffer.
// Note: this test itself performs NO disk I/O — it only validates cache behavior,
// reinforcing the no-persistence guarantee (security.md §1).
int main() {
    constexpr std::size_t cap = 5;
    core::RAMCache cache(cap);

    for (int i = 1; i <= 10; ++i) {
        core::Tick t;
        t.asset_id = "TEST";
        t.price = static_cast<double>(i);
        t.ts_ms = i;
        cache.push(t);
    }

    // Capacity is enforced (old ticks evicted, nothing written to disk).
    assert(cache.size() == cap);

    // Most recent tick is the last pushed.
    core::Tick last = cache.last();
    assert(last.price == 10.0);

    // recent(n) returns up to n ticks, oldest-first, preserving order.
    auto recent = cache.recent(3);
    assert(recent.size() == 3);
    assert(recent[0].price == 8.0);
    assert(recent[1].price == 9.0);
    assert(recent[2].price == 10.0);

    // Empty cache returns a default (zeroed) tick without crashing.
    core::RAMCache empty(4);
    assert(empty.empty());
    core::Tick def = empty.last();
    assert(def.price == 0.0);

    std::cout << "ramcache_test: OK (RAM-only, no persistence)" << std::endl;
    return 0;
}
