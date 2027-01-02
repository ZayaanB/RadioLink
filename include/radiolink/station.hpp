#pragma once

#include <filesystem>
#include <string>

namespace radiolink {

struct Station {
    std::string session;
    std::string id;
    bool operator==(const Station&) const = default;
};

// A database belongs to exactly one station in one session.
void initialize_station(const std::filesystem::path& database, const Station& station);
Station open_station(const std::filesystem::path& database);

} // namespace radiolink
