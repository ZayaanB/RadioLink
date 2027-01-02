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

} // namespace
