#include "radiolink/station.hpp"

#include <sqlite3.h>

#include <memory>
#include <stdexcept>
#include <string_view>

namespace radiolink {
namespace {

using Database = std::unique_ptr<sqlite3, decltype(&sqlite3_close)>;
using Statement = std::unique_ptr<sqlite3_stmt, decltype(&sqlite3_finalize)>;

void check(sqlite3* db, int code) {
    if (code != SQLITE_OK) throw std::runtime_error(sqlite3_errmsg(db));
}

Database connect(const std::filesystem::path& path, int flags) {
    sqlite3* raw = nullptr;
    const int code = sqlite3_open_v2(path.c_str(), &raw, flags, nullptr);
    Database db(raw, sqlite3_close);
    if (!db) throw std::runtime_error("Cannot allocate SQLite connection");
    check(db.get(), code);
    check(db.get(), sqlite3_busy_timeout(db.get(), 3000));
    check(db.get(), sqlite3_exec(db.get(), "PRAGMA foreign_keys = ON", nullptr, nullptr, nullptr));
    return db;
}

void execute(sqlite3* db, const char* sql) {
    check(db, sqlite3_exec(db, sql, nullptr, nullptr, nullptr));
}

Statement prepare(sqlite3* db, const char* sql) {
    sqlite3_stmt* raw = nullptr;
    check(db, sqlite3_prepare_v2(db, sql, -1, &raw, nullptr));
    return Statement(raw, sqlite3_finalize);
}

int scalar(sqlite3* db, const char* sql) {
    auto statement = prepare(db, sql);
    if (sqlite3_step(statement.get()) != SQLITE_ROW) throw std::runtime_error(sqlite3_errmsg(db));
    return sqlite3_column_int(statement.get(), 0);
}

void validate(const Station& station) {
    const auto valid = [](std::string_view value) {
        return !value.empty() && value.size() <= 64 &&
            value.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-")
                == std::string_view::npos;
    };
    if (!valid(station.session) || !valid(station.id)) {
        throw std::invalid_argument("Session and station must use 1–64 letters, digits, hyphens or underscores");
    }
}

std::string field(sqlite3_stmt* statement, int column) {
    const auto* text = sqlite3_column_text(statement, column);
    if (!text) throw std::runtime_error("Missing database value");
    return {reinterpret_cast<const char*>(text), static_cast<std::size_t>(sqlite3_column_bytes(statement, column))};
}

void bind(sqlite3_stmt* statement, int index, const std::string& value) {
    check(sqlite3_db_handle(statement), sqlite3_bind_text(statement, index, value.c_str(), -1, SQLITE_TRANSIENT));
}

Station read_station(sqlite3* db) {
    const int version = scalar(db, "PRAGMA user_version");
    if (scalar(db, "PRAGMA application_id") != 0x524C4E4B || (version != 1 && version != 2)) {
        throw std::runtime_error("Unsupported RadioLink station database");
    }
    auto statement = prepare(db, "SELECT session_id, station_id FROM station WHERE singleton = 1");
    if (sqlite3_step(statement.get()) != SQLITE_ROW) throw std::runtime_error("Missing station identity");
    Station station{field(statement.get(), 0), field(statement.get(), 1)};
    validate(station);
    return station;
}

void create_station(sqlite3* db, const Station& station) {
    execute(db, R"sql(
        CREATE TABLE station (
            singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
            session_id TEXT NOT NULL,
            station_id TEXT NOT NULL
        ) STRICT;
        PRAGMA application_id = 0x524C4E4B;
        PRAGMA user_version = 1;
    )sql");
    auto insert = prepare(db, "INSERT INTO station VALUES (1, ?, ?)");
    check(db, sqlite3_bind_text(insert.get(), 1, station.session.c_str(), -1, SQLITE_TRANSIENT));
    check(db, sqlite3_bind_text(insert.get(), 2, station.id.c_str(), -1, SQLITE_TRANSIENT));
    if (sqlite3_step(insert.get()) != SQLITE_DONE) throw std::runtime_error(sqlite3_errmsg(db));
}

void migrate(sqlite3* db) {
    if (scalar(db, "PRAGMA user_version") == 2) return;
    execute(db, R"sql(
        CREATE TABLE dispatch_event (
            version INTEGER PRIMARY KEY,
            request_id TEXT NOT NULL,
            previous INTEGER REFERENCES dispatch_event(version),
            kind TEXT NOT NULL CHECK (kind IN ('request', 'read-back', 'dispute', 'confirm')),
            message TEXT NOT NULL,
            channel TEXT NOT NULL,
            sender TEXT NOT NULL,
            recorded_at INTEGER NOT NULL DEFAULT (unixepoch())
        ) STRICT;
        CREATE INDEX dispatch_history ON dispatch_event(request_id, version);
        CREATE UNIQUE INDEX dispatch_requests ON dispatch_event(request_id) WHERE kind = 'request';
        PRAGMA user_version = 2;
    )sql");
}

void validate_message(const std::string& message) {
    if (message.size() > 1024 || message.find_first_not_of(" \t\r\n") == std::string::npos ||
        message.find('\0') != std::string::npos) {
        throw std::invalid_argument("Enter a message of up to 1024 bytes");
    }
}

void insert_event(sqlite3* db, const std::string& request, const std::string& kind,
                  const std::string& message, const std::string& channel,
                  const std::string& sender, std::int64_t previous) {
    auto insert = prepare(db, R"sql(
        INSERT INTO dispatch_event(request_id, kind, message, channel, sender, previous)
        VALUES (?, ?, ?, ?, ?, ?)
    )sql");
    bind(insert.get(), 1, request);
    bind(insert.get(), 2, kind);
    bind(insert.get(), 3, message);
    bind(insert.get(), 4, channel);
    bind(insert.get(), 5, sender);
    if (previous) check(db, sqlite3_bind_int64(insert.get(), 6, previous));
    if (sqlite3_step(insert.get()) != SQLITE_DONE) throw std::runtime_error(sqlite3_errmsg(db));
}

} // namespace

void initialize_station(const std::filesystem::path& database, const Station& station) {
    validate(station);
    if (database.empty() || database == ":memory:") throw std::invalid_argument("Expected a database path");
    if (database.has_parent_path()) std::filesystem::create_directories(database.parent_path());
    auto db = connect(database, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE);
    // Closing an uncommitted connection rolls back the whole initialization.
    execute(db.get(), "BEGIN IMMEDIATE");
    if (scalar(db.get(), "PRAGMA application_id") == 0 &&
        scalar(db.get(), "PRAGMA user_version") == 0 &&
        scalar(db.get(), "SELECT count(*) FROM sqlite_schema") == 0) {
        create_station(db.get(), station);
    } else if (read_station(db.get()) != station) {
        throw std::runtime_error("Database already belongs to a different session or station");
    }
    migrate(db.get());
    std::filesystem::create_directories(database.string() + ".clips");
    execute(db.get(), "COMMIT");
}

Station open_station(const std::filesystem::path& database) {
    auto db = connect(database, SQLITE_OPEN_READWRITE);
    execute(db.get(), "BEGIN IMMEDIATE");
    auto station = read_station(db.get());
    migrate(db.get());
    execute(db.get(), "COMMIT");
    return station;
}

std::vector<Event> read_log(const std::filesystem::path& database) {
    auto db = connect(database, SQLITE_OPEN_READONLY);
    auto query = prepare(db.get(), R"sql(
        SELECT version, request_id, kind, message, channel, sender, recorded_at
        FROM dispatch_event ORDER BY version DESC
    )sql");
    std::vector<Event> events;
    auto* row = query.get();
    int code;
    while ((code = sqlite3_step(row)) == SQLITE_ROW) {
        events.push_back({sqlite3_column_int64(row, 0), field(row, 1), field(row, 2),
                          field(row, 3), field(row, 4), field(row, 5), sqlite3_column_int64(row, 6)});
    }
    if (code != SQLITE_DONE) throw std::runtime_error(sqlite3_errmsg(db.get()));
    return events;
}

std::string create_request(const std::filesystem::path& database, const std::string& message,
                           const std::string& channel) {
    validate_message(message);
    if (channel != "06" && channel != "09") throw std::invalid_argument("Choose channel 06 or 09");
    auto db = connect(database, SQLITE_OPEN_READWRITE);
    execute(db.get(), "BEGIN IMMEDIATE");
    const auto station = read_station(db.get());
    const int count = scalar(db.get(), "SELECT count(*) FROM dispatch_event WHERE kind = 'request'");
    const auto request = station.id + "-" + std::to_string(count + 1);
    insert_event(db.get(), request, "request", message, channel, station.id, 0);
    execute(db.get(), "COMMIT");
    return request;
}

void append_event(const std::filesystem::path& database, const std::string& request,
                  std::int64_t expected_version, const std::string& kind, const std::string& message) {
    if (kind == "read-back") validate_message(message);
    else if (kind != "dispute" && kind != "confirm") throw std::invalid_argument("Invalid event type");
    auto db = connect(database, SQLITE_OPEN_READWRITE);
    execute(db.get(), "BEGIN IMMEDIATE");
    const auto station = read_station(db.get());
    auto latest = prepare(db.get(), R"sql(
        SELECT version, kind, channel FROM dispatch_event WHERE request_id = ?
        ORDER BY version DESC LIMIT 1
    )sql");
    bind(latest.get(), 1, request);
    const int code = sqlite3_step(latest.get());
    if (code == SQLITE_DONE) throw std::invalid_argument("Unknown request");
    if (code != SQLITE_ROW) throw std::runtime_error(sqlite3_errmsg(db.get()));
    const auto version = sqlite3_column_int64(latest.get(), 0);
    const auto previous = field(latest.get(), 1);
    const auto channel = field(latest.get(), 2);
    latest.reset();
    if (version != expected_version) throw Conflict("Request changed. Review the latest entry.");
    if (kind == "read-back" ? previous != "request" && previous != "dispute" : previous != "read-back") {
        throw Conflict("This action is unavailable for the current request");
    }
    std::string sender = station.id;
    if (kind == "read-back") {
        if (station.id == "A") sender = "B";
        else if (station.id == "B") sender = "A";
        else sender = "Unknown peer";
    }
    insert_event(db.get(), request, kind, message, channel, sender, version);
    execute(db.get(), "COMMIT");
}

} // namespace radiolink
