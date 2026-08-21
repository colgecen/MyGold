#include "core/DataEngine.hpp"

#include <chrono>
#include <iostream>
#include <mutex>

#include "core/ConnState.hpp"
#include "core/Registry.hpp"
#include "providers/BinanceProvider.hpp"
#include "providers/BistProvider.hpp"
#include "providers/TcmbProvider.hpp"
#include "util/Logger.hpp"

namespace core {

namespace {
int64_t now_ms() {
    return std::chrono::duration_cast<std::chrono::milliseconds>(
               std::chrono::system_clock::now().time_since_epoch())
        .count();
}

const char* conn_to_str(ConnState s) {
    return s == ConnState::OK        ? "OK"
         : s == ConnState::DEGRADED  ? "DEGRADED"
                                     : "DOWN";
}

constexpr int kMaxFailStreak = 3;       // after this many misses -> DOWN
constexpr int kPollIntervalMs = 1500;   // provider refresh period
constexpr std::size_t kCacheCapacity = 512;
} // namespace

DataEngine::DataEngine() {
    providers_.push_back(std::make_unique<providers::BinanceProvider>("BTC", "BTCUSDT"));
    providers_.push_back(std::make_unique<providers::TcmbProvider>("USD_TRY", "USD", false));
    providers_.push_back(std::make_unique<providers::TcmbProvider>("GRAM_ALTIN", "XAU", true));
    providers_.push_back(std::make_unique<providers::BistProvider>("BIST100", "XU100.IS"));

    for (const auto& p : providers_) {
        caches_.emplace(p->asset_id(), RAMCache(kCacheCapacity));
        fail_streak_[p->asset_id()] = 0;
    }
}

DataEngine::~DataEngine() { stop(); }

void DataEngine::start() {
    if (running_.exchange(true)) {
        return; // already running
    }
    thread_ = std::thread([this] { loop(); });
}

void DataEngine::stop() {
    if (!running_.exchange(false)) {
        return;
    }
    if (thread_.joinable()) {
        thread_.join();
    }
}

void DataEngine::loop() {
    util::log(util::Level::INFO, "data engine loop started");
    while (running_.load()) {
        for (auto& p : providers_) {
            poll_one(p);
        }
        // Derive overall connection state via the connection state machine.
        ConnAggregate agg = aggregate_states(fail_streak_, kMaxFailStreak);
        {
            std::lock_guard<std::mutex> lock(mtx_);
            overall_ = agg.overall;
            no_connection_ = agg.no_connection;
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(kPollIntervalMs));
    }
    util::log(util::Level::INFO, "data engine loop stopped");
}

void DataEngine::poll_one(std::unique_ptr<providers::IPriceProvider>& provider) {
    const std::string id = provider->asset_id();
    int ping = -1;
    auto q = provider->fetch(http_, ping);

    std::lock_guard<std::mutex> lock(mtx_);
    if (q) {
        Tick t;
        t.asset_id = id;
        t.price = q->price;
        t.change_pct = q->change_pct;
        t.ts_ms = now_ms();
        caches_.at(id).push(t);
        fail_streak_[id] = 0;
    } else {
        ++fail_streak_[id];
        if (fail_streak_[id] > kMaxFailStreak) {
            fail_streak_[id] = kMaxFailStreak;
        }
    }
    last_ping_[id] = ping;
}

nlohmann::json DataEngine::snapshot_json() const {
    std::lock_guard<std::mutex> lock(mtx_);
    nlohmann::json out;
    out["overall"] = conn_to_str(overall_);
    out["no_connection"] = no_connection_;
    out["assets"] = nlohmann::json::object();
    for (const auto& p : providers_) {
        const std::string id = p->asset_id();
        const Tick last = caches_.at(id).last();
        ConnState c = (fail_streak_.at(id) == 0) ? ConnState::OK
                     : (fail_streak_.at(id) >= kMaxFailStreak) ? ConnState::DOWN
                                                             : ConnState::DEGRADED;
        nlohmann::json a;
        a["price"] = last.price;
        a["change_pct"] = last.change_pct;
        a["ts_ms"] = last.ts_ms;
        a["conn"] = conn_to_str(c);
        a["ping_ms"] = last_ping_.count(id) ? last_ping_.at(id) : -1;
        out["assets"][id] = a;
    }
    return out;
}

nlohmann::json DataEngine::history_json(const std::string& asset_id, const std::size_t n) const {
    std::lock_guard<std::mutex> lock(mtx_);
    nlohmann::json arr = nlohmann::json::array();
    auto it = caches_.find(asset_id);
    if (it == caches_.end()) {
        return arr;
    }
    for (const auto& t : it->second.recent(n)) {
        nlohmann::json pt;
        pt["ts_ms"] = t.ts_ms;
        pt["price"] = t.price;
        arr.push_back(pt);
    }
    return arr;
}

ConnState DataEngine::overall_state() const {
    std::lock_guard<std::mutex> lock(mtx_);
    return overall_;
}

} // namespace core
