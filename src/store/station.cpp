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

Station read_station(sqlite3* db) {
    if (scalar(db, "PRAGMA application_id") != 0x524C4E4B || scalar(db, "PRAGMA user_version") != 1) {
        throw std::runtime_error("Expected a RadioLink station database with schema version 1");
    }
    auto statement = prepare(db, "SELECT session_id, station_id FROM station WHERE singleton = 1");
    if (sqlite3_step(statement.get()) != SQLITE_ROW) throw std::runtime_error("Missing station identity");
    const auto field = [&](int column) {
        const auto* text = sqlite3_column_text(statement.get(), column);
        if (!text) throw std::runtime_error("Invalid station identity");
        return std::string(reinterpret_cast<const char*>(text), sqlite3_column_bytes(statement.get(), column));
    };
    Station station{field(0), field(1)};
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
    std::filesystem::create_directories(database.string() + ".clips");
    execute(db.get(), "COMMIT");
}

Station open_station(const std::filesystem::path& database) {
    auto db = connect(database, SQLITE_OPEN_READONLY);
    return read_station(db.get());
}

} // namespace radiolink
