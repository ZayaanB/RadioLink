#pragma once

#include <filesystem>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <vector>

namespace radiolink {

struct Station {
    std::string session;
    std::string id;
    bool operator==(const Station&) const = default;
};

// A database belongs to exactly one station in one session.
void initialize_station(const std::filesystem::path& database, const Station& station);
Station open_station(const std::filesystem::path& database);

struct Event {
    std::int64_t version;
    std::string request;
    std::string kind;
    std::string message;
    std::string channel;
    std::string sender;
    std::int64_t timestamp;
};

class Conflict : public std::runtime_error {
    using std::runtime_error::runtime_error;
};

std::vector<Event> read_log(const std::filesystem::path& database);
std::string create_request(const std::filesystem::path& database, const std::string& message,
                           const std::string& channel);
void append_event(const std::filesystem::path& database, const std::string& request,
                  std::int64_t expected_version, const std::string& kind, const std::string& message);

} // namespace radiolink
