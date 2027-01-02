#include "radiolink/station.hpp"

#include <httplib.h>

#include <charconv>
#include <filesystem>
#include <iostream>
#include <map>
#include <stdexcept>
#include <string_view>

namespace {
namespace fs = std::filesystem;

constexpr auto usage = R"(Usage:
  radiolink-dispatch init --db PATH --session ID --station ID
  radiolink-dispatch open --db PATH [--dashboard 127.0.0.1:PORT]
)";

using Options = std::map<std::string_view, std::string_view>;

Options parse_options(int argc, char** argv) {
    Options options;
    for (int i = 2; i < argc; i += 2) {
        if (i + 1 == argc || !std::string_view(argv[i]).starts_with("--") ||
            !options.emplace(argv[i], argv[i + 1]).second) {
            throw std::invalid_argument("Expected unique option and value pairs");
        }
    }
    return options;
}

int dashboard_port(std::string_view address) {
    constexpr std::string_view prefix = "127.0.0.1:";
    if (!address.starts_with(prefix)) throw std::invalid_argument("Dashboard must bind to 127.0.0.1");
    address.remove_prefix(prefix.size());
    int port = 0;
    const auto [end, error] = std::from_chars(address.data(), address.data() + address.size(), port);
    if (error != std::errc{} || end != address.data() + address.size() || port < 1 || port > 65535) {
        throw std::invalid_argument("Expected a port between 1 and 65535");
    }
    return port;
}

void serve(const radiolink::Station& station, int port) {
    const fs::path root = RADIOLINK_WEB_ROOT;
    if (!fs::is_regular_file(root / "build/main.js") || !fs::is_regular_file(root / "build/main.css")) {
        throw std::runtime_error("Dashboard missing. Run npm run build --prefix web first.");
    }

    httplib::Server server;
    server.set_default_headers({{"X-Content-Type-Options", "nosniff"}});
    server.set_file_extension_and_mimetype_mapping("js", "text/javascript");
    server.set_file_extension_and_mimetype_mapping("opus", "audio/ogg");
    server.set_file_extension_and_mimetype_mapping("bin", "application/octet-stream");
    if (!server.set_mount_point("/", root.string())) throw std::runtime_error("Cannot serve dashboard");
    server.Get("/api/station", [&](const httplib::Request&, httplib::Response& response) {
        // The store restricts both IDs to ASCII letters, digits, hyphens and underscores.
        response.set_header("Cache-Control", "no-store");
        response.set_content("{\"version\":1,\"session\":\"" + station.session +
                             "\",\"station\":\"" + station.id + "\"}", "application/json");
    });
    if (!server.bind_to_port("127.0.0.1", port)) {
        throw std::runtime_error("Cannot bind dashboard on 127.0.0.1:" + std::to_string(port));
    }
    std::cout << "Station " << station.id << " · Session " << station.session
              << " · http://127.0.0.1:" << port << '/' << std::endl;
    if (!server.listen_after_bind()) throw std::runtime_error("Dashboard server stopped unexpectedly");
}

} // namespace

int main(int argc, char** argv) {
    if (argc == 2 && std::string_view(argv[1]) == "--help") {
        std::cout << usage;
        return 0;
    }
    try {
        const auto options = parse_options(argc, argv);
        if (!options.contains("--db") || options.at("--db").empty()) {
            throw std::invalid_argument("Expected --db PATH");
        }
        const fs::path database = options.at("--db");
        const auto relative = fs::weakly_canonical(database).lexically_relative(fs::canonical(RADIOLINK_WEB_ROOT));
        if (!relative.empty() && *relative.begin() != "..") {
            throw std::invalid_argument("Keep station databases outside the public dashboard directory");
        }
        const std::string_view command = argv[1];
        if (command == "init" && options.size() == 3 && options.contains("--session") && options.contains("--station")) {
            const radiolink::Station station{std::string(options.at("--session")), std::string(options.at("--station"))};
            radiolink::initialize_station(database, station);
            std::cout << "Station " << station.id << " · Session " << station.session << " · " << database << '\n';
        } else if (command == "open" && (options.size() == 1 || (options.size() == 2 && options.contains("--dashboard")))) {
            const int port = options.contains("--dashboard") ? dashboard_port(options.at("--dashboard")) : 8080;
            serve(radiolink::open_station(database), port);
        } else {
            throw std::invalid_argument("Invalid command or options");
        }
    } catch (const std::exception& error) {
        std::cerr << "radiolink-dispatch: " << error.what() << '\n' << usage;
        return 1;
    }
}
