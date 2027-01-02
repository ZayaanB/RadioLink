# RadioLink

An offline radio watch dashboard for two operators using CT23-GF1 handhelds.

[Project specification](radiolink-project-spec.md) · [Approved Home UI reference](docs/dashboard-home-v3.png)

## Run two dispatch stations

On Ubuntu, install the C++20 build dependencies. The dashboard also needs Node.js and npm. The build uses SQLite 3.37 or newer.

```sh
sudo apt install build-essential cmake pkg-config libsqlite3-dev libcpp-httplib-dev libgtest-dev nlohmann-json3-dev
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug
cmake --build build
ctest --test-dir build --output-on-failure
npm ci --prefix web
npm run build --prefix web
```

From the repository root, initialize each station once. Use station IDs A and B for the bundled demo so they match the roster and map. Repeating the same command is safe. A different session or station ID for an existing database returns an error.

```sh
build/radiolink-dispatch init --db state/a.db --session trial-01 --station A
build/radiolink-dispatch init --db state/b.db --session trial-01 --station B
```

Run each command in a separate terminal. Stop each service with Ctrl+C.

```sh
build/radiolink-dispatch open --db state/a.db --dashboard 127.0.0.1:8080
build/radiolink-dispatch open --db state/b.db --dashboard 127.0.0.1:8081
```

Open [Outpost A](http://127.0.0.1:8080/) and [Outpost B](http://127.0.0.1:8081/). Each service serves Home on loopback. The `state/` directory contains the two databases and separate clip directories. Opening a version 1 database upgrades it to version 2 automatically.

For a static preview without the C++ service, use `npm start --prefix web` with Python 3 when port 8080 is free. Both modes run offline after setup.

## Dispatch log

1. On Home, choose **New request**, select a channel and enter the message. Save it to get a station-specific ID such as A-1.
2. Choose **Log read-back** and enter the other operator's reply. Choose **Dispute** for a mismatch or **Confirm** if the reply is correct.
3. For a dispute, log a corrected reply and review it again. The history retains the original message, all replies and each decision.
4. Restart the service with the same database and reload Home. The latest exchange opens automatically. The Logs tab shows older entries.

The service exposes station identity at `GET /api/station` and the event history at `GET /api/requests`. A `POST /api/requests` appends one event. Decisions reference the exact reply reviewed. A stale action returns HTTP 409. Stations keep separate logs until peer exchange is implemented.

## Prototype audio

- Select a station or channel to filter the radio log. Open A-17 and switch between the original request and the read-back. Play either side in Raw or Cleaned mode.
- Search transcripts and use Save or Pin to add sample entries to the archive. These flags persist in the current browser. The displayed retention periods are design targets.
- Record requests microphone permission only when clicked. Stop to review the local clip. It stays in memory until reload. The prototype never controls a radio or sends audio to another computer.

The calls use synthetic speech generated with FFmpeg and Flite. The received versions use band-limited audio and simulated noise. The cleaned versions use offline denoising. Transcripts and contact times are sample data. Peer sync, live transcription and retention are planned.

## Terrain

The browser draws terrain from local elevation samples. Scroll or pinch to zoom from 1× to 8×. Drag to pan. Click the zoom value to fit the sector. With the map focused, use the arrow keys, +, − and Home.

Choose **+ Station** or **+ Relay**, then click or tap a location. A marker is saved immediately. Edit its name and select **Save**. Select a marker on the map or in the roster to move it. Only custom markers can be renamed or removed. Escape cancels placement when the map has focus.

Edits stay in the current browser. The [default scenario](web/public/data/sector.json) defines the initial stations and links. Moving a linked marker updates the route. The [project specification](radiolink-project-spec.md#terrain) records the USGS source and crop.

### Simulate outages

Choose **+ Link** and select two markers on the map or in the roster. Open **Routes** to choose endpoints, edit antenna heights, disable a link or site, or unlink sites. The router chooses the shortest total distance across clear, available links. Ties favor fewer hops, then station IDs. Green shows the selected path, gray a clear link, amber a terrain obstruction and red an outage.

In the bundled scenario, the direct Outpost A–B link is terrain-blocked. Disable Relay to see **No route**. **Restore all** clears simulated outages and preserves your links and heights. Moving a site or changing its antenna height recalculates the paths. Saved station positions override the bundled defaults.

The [line-of-sight calculation](web/src/sight.ts) samples the same elevation grid as the map, interpolates between cell centers and accounts for Earth curvature. Antennas default to 1.5 m above ground. This is a geometric estimate. The grid omits vegetation and buildings, and the model excludes radio range, diffraction and interference. Run the routing tests with `node web/tests/routing.test.mjs` on Node.js 24.

To regenerate the elevation grid with Pillow and NumPy, download the source GeoTIFF and run `python3 web/tools/terrain.py USGS_1_n47w122.tif`. The source used for the bundled grid has SHA-256 `4aa4673c9cfc33139c020462c06700c5b7fb2bfd7e4c2cbb39c2287a5a98df3e`.
