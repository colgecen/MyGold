#include "net/HttpClient.hpp"

#include <curl/curl.h>

#include <chrono>
#include <iostream>

namespace net {

namespace {
void ensure_global_init() {
    // curl_global_init is not thread-safe and must run once per process.
    static bool initialized = false;
    if (!initialized) {
        curl_global_init(CURL_GLOBAL_DEFAULT);
        initialized = true;
    }
}
} // namespace

size_t HttpClient::write_callback(void* ptr, size_t size, size_t nmemb, std::string* stream) {
    const size_t total = size * nmemb;
    stream->append(static_cast<const char*>(ptr), total);
    return total;
}

bool HttpClient::get(const std::string& url,
                     std::string& out_body,
                     long& out_http_code,
                     int64_t& out_elapsed_ms) {
    ensure_global_init();

    out_body.clear();
    out_http_code = 0;
    out_elapsed_ms = -1;

    const auto start = std::chrono::steady_clock::now();

    CURL* curl = curl_easy_init();
    if (curl == nullptr) {
        return false;
    }

    curl_easy_setopt(curl, CURLOPT_URL, url.c_str());
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, write_callback);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, &out_body);
    curl_easy_setopt(curl, CURLOPT_TIMEOUT_MS, static_cast<long>(timeout_ms_));
    curl_easy_setopt(curl, CURLOPT_CONNECTTIMEOUT_MS, static_cast<long>(connect_timeout_ms_));
    curl_easy_setopt(curl, CURLOPT_FOLLOWLOCATION, 1L);
    curl_easy_setopt(curl, CURLOPT_MAXREDIRS, 3L);

    // Security: never allow plaintext / broken certs (security.md §2).
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYHOST, 2L);
    curl_easy_setopt(curl, CURLOPT_PROTOCOLS, CURLPROTO_HTTPS);
    curl_easy_setopt(curl, CURLOPT_REDIR_PROTOCOLS, CURLPROTO_HTTPS);
    curl_easy_setopt(curl, CURLOPT_USERAGENT, "CyberFinanceTerminal/0.1");

    const CURLcode res = curl_easy_perform(curl);
    curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, &out_http_code);
    curl_easy_cleanup(curl);

    const auto end = std::chrono::steady_clock::now();
    out_elapsed_ms =
        std::chrono::duration_cast<std::chrono::milliseconds>(end - start).count();

    return res == CURLE_OK && out_http_code >= 200 && out_http_code < 300;
}

} // namespace net
