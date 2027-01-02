# Implementation status

**Milestone 1, step 1 complete.** The C++20 dispatch service initializes a versioned SQLite database and clip directory per station. It serves Home on loopback and provides the station and session through `GET /api/station`. Home uses that identity for the local station label and temporary recordings. Next, store requests and read-backs in SQLite and load them into Home.

Verified with GCC 14.3, CMake 3.28.3, SQLite 3.45.1, cpp-httplib 0.14.3 and GoogleTest 1.14.0. The development packages were extracted under a temporary prefix. Four CTest cases and five routing tests passed. Chromium verified both stations, the map, playback and private database paths. The browser reuses fetched fixture audio to avoid malformed partial responses from the packaged HTTP library.

The TypeScript prototype runs locally with synthetic calls, browser audio capture and USGS terrain. The map draws hillshade and contours from elevation samples in the browser. A separate scenario file supplies station coordinates and links. The dashboard uses fixture data and browser storage for bookmarks. Peer exchange, simulator replay, transcription and retention remain planned.

The sector map supports pan, zoom, station and relay placement, and local edits. Chromium checks covered 320 × 568, 390 × 844, 768 × 1024, 1024 × 768, 1280 × 720 and 1440 × 900. Verified placement after zoom and pan, reload persistence, route updates, pinch, keyboard shortcuts, tab history and drag cancellation. Fixed a sticky-header overlap on small screens.

Verified the TypeScript build, simulated microphone capture, playback, local archive persistence, station/channel filters and transcript search. The physical label check and two-room trial are pending.

The map supports custom links, antenna heights, site and link outages and shortest-path routing over links with clear terrain. Verified the USGS scenario, synthetic obstruction and curvature tests, and Chromium interactions at 1440 × 900, 768 × 1024, 390 × 844 and 320 × 568. Checked that the dashboard made no image requests. The simulation remains local to the browser.
