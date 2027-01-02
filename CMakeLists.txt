cmake_minimum_required(VERSION 3.22)
project(RadioLink LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(SQLite3 3.37 REQUIRED)
find_package(nlohmann_json 3.11 REQUIRED)
find_package(PkgConfig REQUIRED)
pkg_check_modules(HTTP REQUIRED IMPORTED_TARGET cpp-httplib)

add_library(radiolink-store src/store/station.cpp)
target_include_directories(radiolink-store PUBLIC include)
target_link_libraries(radiolink-store PRIVATE SQLite::SQLite3)

add_executable(radiolink-dispatch apps/dispatch/main.cpp)
target_link_libraries(radiolink-dispatch PRIVATE radiolink-store PkgConfig::HTTP nlohmann_json::nlohmann_json)
target_compile_definitions(radiolink-dispatch PRIVATE
    RADIOLINK_WEB_ROOT="${PROJECT_SOURCE_DIR}/web/public")

foreach(target radiolink-store radiolink-dispatch)
    target_compile_options(${target} PRIVATE -Wall -Wextra -Wpedantic)
endforeach()

include(CTest)
if(BUILD_TESTING)
    find_package(GTest REQUIRED)
    add_executable(station-tests tests/station.cpp)
    target_link_libraries(station-tests PRIVATE radiolink-store GTest::gtest_main SQLite::SQLite3)
    include(GoogleTest)
    gtest_discover_tests(station-tests)
endif()
