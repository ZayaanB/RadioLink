# Implementation status

**Milestone 1, step 2 complete.** The C++20 dispatch service upgrades existing station databases to schema 2. Home creates requests, records read-backs and saves disputes and confirmations. Each decision references the latest event version. The UI restores the latest exchange from SQLite on load. Next, attach durable microphone clips to dispatch entries.

Verified the C++ and TypeScript builds, eight CTest cases and five routing tests. In Chromium, an isolated service was killed after a 15-bottle request, 50-bottle read-back and dispute. A new browser session restored all three events after restart. A corrected read-back and confirmation survived reload. Both original station databases upgraded successfully. The service uses nlohmann-json 3.11.3 for the API.

Verified with GCC 14.3, CMake 3.28.3, SQLite 3.45.1, cpp-httplib 0.14.3 and GoogleTest 1.14.0. The development packages were extracted under a temporary prefix. Four CTest cases and five routing tests passed. Chromium verified both stations, the map, playback and private database paths. The browser reuses fetched fixture audio to avoid malformed partial responses from the packaged HTTP library.

The TypeScript prototype runs locally with synthetic calls, browser audio capture and USGS terrain. The map draws hillshade and contours from elevation samples in the browser. A separate scenario file supplies station coordinates and links. The dashboard uses fixture data and browser storage for bookmarks. Peer exchange, simulator replay, transcription and retention remain planned.

The sector map supports pan, zoom, station and relay placement, and local edits. Chromium checks covered 320 × 568, 390 × 844, 768 × 1024, 1024 × 768, 1280 × 720 and 1440 × 900. Verified placement after zoom and pan, reload persistence, route updates, pinch, keyboard shortcuts, tab history and drag cancellation. Fixed a sticky-header overlap on small screens.

Verified the TypeScript build, simulated microphone capture, playback, local archive persistence, station/channel filters and transcript search. The physical label check and two-room trial are pending.

The map supports custom links, antenna heights, site and link outages and shortest-path routing over links with clear terrain. Verified the USGS scenario, synthetic obstruction and curvature tests, and Chromium interactions at 1440 × 900, 768 × 1024, 390 × 844 and 320 × 568. Checked that the dashboard made no image requests. The simulation remains local to the browser.
