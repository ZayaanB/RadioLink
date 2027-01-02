#include "radiolink/station.hpp"

#include <gtest/gtest.h>
#include <sqlite3.h>

#include <filesystem>
#include <fstream>
#include <stdexcept>
#include <stdlib.h>

namespace {
namespace fs = std::filesystem;
using namespace radiolink;

class StationTest : public testing::Test {
protected:
    fs::path directory;
    void SetUp() override {
        auto pattern = (fs::temp_directory_path() / "radiolink-test-XXXXXX").string();
        ASSERT_NE(mkdtemp(pattern.data()), nullptr);
        directory = pattern;
    }
    void TearDown() override {
        if (!directory.empty()) fs::remove_all(directory);
    }
};

TEST_F(StationTest, SeparateDatabasesKeepTheirIdentityAfterReopen) {
    const Station a{"trial-01", "A"};
    const Station b{"trial-01", "B"};
    const auto first = directory / "a.db";
    const auto second = directory / "b.db";
    initialize_station(first, a);
    initialize_station(second, b);
    initialize_station(first, a);
    EXPECT_EQ(open_station(first), a);
    EXPECT_EQ(open_station(second), b);
    EXPECT_TRUE(fs::is_directory(directory / "a.db.clips"));
    EXPECT_TRUE(fs::is_directory(directory / "b.db.clips"));
    EXPECT_THROW(initialize_station(first, b), std::runtime_error);
    EXPECT_THROW(initialize_station(first, {"trial-02", "A"}), std::runtime_error);
    EXPECT_EQ(open_station(first), a);
}

TEST_F(StationTest, OpenDoesNotCreateMissingDatabases) {
    const auto file = directory / "missing.db";
    EXPECT_THROW(open_station(file), std::runtime_error);
    EXPECT_FALSE(fs::exists(file));
    EXPECT_THROW(initialize_station(file, {"trial", "bad\"id"}), std::invalid_argument);
    EXPECT_FALSE(fs::exists(file));
}

TEST_F(StationTest, RefusesUnrelatedSqliteDatabase) {
    const auto file = directory / "existing.db";
    sqlite3* db = nullptr;
    ASSERT_EQ(sqlite3_open(file.c_str(), &db), SQLITE_OK);
    ASSERT_EQ(sqlite3_exec(db, "CREATE TABLE existing(data TEXT)", nullptr, nullptr, nullptr), SQLITE_OK);
    ASSERT_EQ(sqlite3_close(db), SQLITE_OK);
    EXPECT_THROW(initialize_station(file, {"trial", "A"}), std::runtime_error);
    EXPECT_THROW(open_station(file), std::runtime_error);
}

TEST_F(StationTest, FailedInitializationRollsBack) {
    const auto file = directory / "station.db";
    const auto clips = directory / "station.db.clips";
    std::ofstream(clips).close();
    EXPECT_THROW(initialize_station(file, {"trial", "A"}), fs::filesystem_error);
    EXPECT_THROW(open_station(file), std::runtime_error);
    fs::remove(clips);
    initialize_station(file, {"trial", "B"});
    EXPECT_EQ(open_station(file).id, "B");
}

TEST_F(StationTest, UpgradesVersionOneAndPreservesIdentity) {
    const auto file = directory / "legacy.db";
    sqlite3* db = nullptr;
    ASSERT_EQ(sqlite3_open(file.c_str(), &db), SQLITE_OK);
    ASSERT_EQ(sqlite3_exec(db, R"sql(
        PRAGMA application_id = 0x524C4E4B;
        PRAGMA user_version = 1;
        CREATE TABLE station(singleton INTEGER PRIMARY KEY, session_id TEXT, station_id TEXT);
        INSERT INTO station VALUES(1, 'trial-01', 'B');
    )sql", nullptr, nullptr, nullptr), SQLITE_OK);
    ASSERT_EQ(sqlite3_close(db), SQLITE_OK);
    EXPECT_EQ(open_station(file), (Station{"trial-01", "B"}));
    EXPECT_TRUE(read_log(file).empty());
    EXPECT_EQ(create_request(file, "Water", "06"), "B-1");
    EXPECT_EQ(open_station(file).id, "B");
    EXPECT_EQ(read_log(file).size(), 1);
}

TEST_F(StationTest, StoresDisputeAndCorrectionAsSeparateEvents) {
    const auto file = directory / "a.db";
    const auto other = directory / "b.db";
    initialize_station(file, {"trial", "A"});
    initialize_station(other, {"trial", "B"});
    const auto id = create_request(file, "15 bottles", "09");
    EXPECT_EQ(id, "A-1");
    append_event(file, id, 1, "read-back", "50 bottles");
    append_event(file, id, 2, "dispute", "");
    EXPECT_EQ(open_station(file).id, "A");
    const auto events = read_log(file);
    ASSERT_EQ(events.size(), 3);
    EXPECT_EQ(events[0].kind, "dispute");
    EXPECT_EQ(events[1].message, "50 bottles");
    EXPECT_EQ(events[1].sender, "B");
    EXPECT_EQ(events[2].message, "15 bottles");
    EXPECT_EQ(events[0].channel, "09");
    EXPECT_TRUE(read_log(other).empty());
    EXPECT_THROW(append_event(file, id, 2, "confirm", ""), Conflict);
    EXPECT_THROW(append_event(file, id, 3, "confirm", ""), Conflict);
    append_event(file, id, 3, "read-back", "15 bottles");
    append_event(file, id, 4, "confirm", "");
    EXPECT_THROW(append_event(file, id, 5, "read-back", "42"), Conflict);
    EXPECT_EQ(read_log(file).front().kind, "confirm");
    EXPECT_EQ(create_request(file, "Next request", "06"), "A-2");
}

TEST_F(StationTest, CustomStationDoesNotInventAPeerIdentity) {
    const auto file = directory / "custom.db";
    initialize_station(file, {"trial", "North"});
    const auto id = create_request(file, "Water", "06");
    append_event(file, id, 1, "read-back", "Water");
    EXPECT_EQ(read_log(file).front().sender, "Unknown peer");
}

TEST_F(StationTest, RejectsInvalidEntriesWithoutWriting) {
    const auto file = directory / "station.db";
    initialize_station(file, {"trial", "A"});
    EXPECT_THROW(create_request(file, "  ", "06"), std::invalid_argument);
    EXPECT_THROW(create_request(file, "Water", "99"), std::invalid_argument);
    EXPECT_THROW(create_request(file, std::string(1025, 'x'), "06"), std::invalid_argument);
    EXPECT_THROW(append_event(file, "A-1", 1, "read-back", "Water"), std::invalid_argument);
    EXPECT_TRUE(read_log(file).empty());
}

} // namespace
