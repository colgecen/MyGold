#pragma once

#include <string>
#include <cstdint>

namespace net {

// Thin, RAII-free synchronous HTTPS client built on libcurl.
// Only performs network I/O; never writes anything to disk (RAM-only policy,
// see security.md). All requests are forced to HTTPS with cert verification on.
class HttpClient {
public:
    HttpClient() = default;
    ~HttpClient() = default;

    // Performs a blocking HTTPS GET.
    // Returns true on HTTP 2xx. Fills out_body, out_http_code and out_elapsed_ms.
    bool get(const std::string& url,
             std::string& out_body,
             long& out_http_code,
             int64_t& out_elapsed_ms);

    void set_timeout_ms(int64_t ms) { timeout_ms_ = ms; }
    void set_connect_timeout_ms(int64_t ms) { connect_timeout_ms_ = ms; }

private:
    static size_t write_callback(void* ptr, size_t size, size_t nmemb, std::string* stream);

    int64_t timeout_ms_ = 5000;
    int64_t connect_timeout_ms_ = 3000;
};

} // namespace net
