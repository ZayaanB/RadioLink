# Implementation status

The TypeScript prototype runs locally with synthetic calls, browser audio capture and USGS terrain. The map draws hillshade and contours from elevation samples in the browser. A separate scenario file supplies station coordinates and the relay route. The dashboard uses fixture data and browser storage for bookmarks. The C++ dispatch service, peer exchange, simulator, transcription and retention remain planned.

The sector map supports pan, zoom, station and relay placement, and local edits. Chromium checks covered 320 × 568, 390 × 844, 768 × 1024, 1024 × 768, 1280 × 720 and 1440 × 900. Verified placement after zoom and pan, reload persistence, route updates, pinch, keyboard shortcuts, tab history and drag cancellation. Fixed a sticky-header overlap on small screens.

Verified the TypeScript build, simulated microphone capture, playback, local archive persistence, station/channel filters and transcript search. The physical label check and two-room trial are pending.

The map supports custom links, antenna heights, site and link outages and shortest-path routing over links with clear terrain. Verified the USGS scenario, synthetic obstruction and curvature tests, and Chromium interactions at 1440 × 900, 768 × 1024, 390 × 844 and 320 × 568. Checked that the dashboard made no image requests. The simulation remains local to the browser.
