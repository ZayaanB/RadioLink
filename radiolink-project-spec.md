# RadioLink — Wasteland Communications Network

**Version:** 4.0
**Date:** 01/01/2027
**Status:** Dashboard and persistent C++ dispatch log available. Durable audio capture and live radio verification pending.
**Owner:** Zayaan B.
**Equipment:** Ubuntu Linux, C++20, laptop, optional second PC, two Pofung CT23-GF1 FRS handheld radios

## 1. Mission and scope

Two outposts run a radio watch after the network goes down. The CT23-GF1 radios carry the conversation. Outpost A speaks a request, Outpost B reads it back and the operators resolve any discrepancy. Each station logs the exchange locally and tracks check-ins. The computers exchange records and consented audio after reconnecting.

**Available now** — The C++ dispatch service serves the [TypeScript dashboard](web/) on loopback. Each station has its own SQLite database and clip directory. Home reads station identity from `GET /api/station` and loads the dispatch history from `GET /api/requests`. Operators save requests, read-backs, disputes and confirmations through `POST /api/requests`. The dashboard supports terrain-based routing, outages, filters, sample transcript search and playback, bookmarks, pins and temporary microphone clips. See the [README](README.md) for setup.

**Target** — Three C++20 tools in one repository. Dispatch serves the dashboard and owns storage and sync. The simulator exercises production sync and fictional relay scenarios. The voice debugger compares the speaker's original utterance with its received copy. All three must work on one laptop with fixtures.

Use local assets and CPU processing. No cloud, CDN, paid services, additional hardware or internet at runtime. Only manual voice goes over FRS. The system cannot verify fulfillment, measure RF strength or guarantee emergency reliability.

## 2. Dashboard and appearance

### Home — radio watch

Home is the default screen at both outposts. Keep the active call visible while the operator checks the map, reviews a log entry or plays an earlier recording. The Logs, Recordings, Transcripts and Archive tabs expand the same data with search, filters and history.

| Home area | What the operator sees and does |
|---|---|
| Watch controls | Show the local call sign, channel, microphone selector, input level, elapsed time, record/stop controls and active request ID. Display the next check-in, last reported contact and LAN sync state separately. |
| Stations and channels | List each station's call sign, assigned channel, last contact, next check-in and reported status. Mark simulated relays. Show the current watch channel and backup assignments. Selecting a channel filters the log. The operator sets the physical radio manually. |
| Central sector map | Show fictional outposts and a simulated relay on real terrain. Support bounded pan, 1×–8× zoom, fit-to-sector and explicit placement of stations and relays. Save edits locally and redraw linked routes when a marker moves. Select a station to filter the log or an incident to highlight its participants. Show simulated routes and outages with a visible legend. |
| Radio log and incident board | Show the latest calls, missed check-ins, disputes and corrections with time, station, channel and request ID. Filter by station, channel, request or status. Open an incident to see its full history and any pending read-backs. |
| Transmission review | Show the selected utterance and its transcript. Flag uncertain words and possible gaps. Correct the text, mark a disputed reply or confirm the reviewed version. Play either aligned waveform at the same point in the call. Switch between **Raw** and **Cleaned** audio. |
| Today's recordings | List locally available clips from the current day, newest first. Show time, station, duration and playback controls. Mark missing, pending and expired clips clearly. |
| Transcripts · Last 7 days | Show recent text with date, call sign, channel and a searchable excerpt. Open the full exchange, including corrections. Show missed calls since the last check-in and gaps in retained history. |
| Archive and replay | Show storage use, pinned space, oldest retained content and upcoming expiry. Open saved transmissions or step through a replay with the map, messages, alerts and waveforms. Show what each station knew at each step. |

A missed check-in means no response was logged by the deadline. Show who reported contact and when. A station can hear the radio while LAN sync is offline. Label operator reports, recorded observations and simulations separately.

**Save** bookmarks the exchange locally. **Pin audio** and **Pin text** protect the selected content independently. A bookmark survives expiry as an incident reference. Show unavailable content explicitly.

Use capture time in the station's displayed time zone. Today starts at local midnight. Last 7 days includes today and the six preceding calendar days. These filters leave retention unchanged. Older retained and pinned items remain searchable.

### Appearance

[Approved Home dashboard UI reference](docs/dashboard-home-v3.png)

Apply the reference across tabs. Use smooth matte black (#080B0A), graphite panels (#121715), thin dividers, condensed headings, cool off-white text and monospace IDs and times. Use green for controls and routes, bright green for audio, red for recording, disputes and connection loss. Pair color with text.

Place radio controls above the station roster, central map and log, and transmission review. Put daily recordings and seven-day transcripts below, with storage in the footer. Stack panels on narrow screens. Keep recording controls visible. Support quiet shifts, missing clips and expired content.

### Terrain

The [terrain extractor](web/tools/terrain.py) crops the USGS 3DEP 1 arc-second bare-earth elevation tile n47w122 (NAD83) around Mount Rainier. It exports a 1,600 × 600 grid of [elevations](web/public/data/elevation.bin) rounded to whole metres, with [geographic bounds](web/public/data/terrain.json). The [browser renderer](web/src/terrain.ts) computes hillshade and 100 m contours below 2,100 m from those samples. The [scenario](web/public/data/sector.json) supplies fictional station coordinates and links. These overlays do not represent measured coverage.

[USGS data description](https://data.usgs.gov/datacatalog/data/USGS%3A35f9c4d4-b113-4c8d-8691-47c428c29a5b) · [Source GeoTIFF](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/n47w122/USGS_1_n47w122.tif)

## 3. Hardware and regulatory boundary

The manufacturer identifies CT23-GF1 as electrically equivalent to MP23. The ISED listing for **25962-MP23** (HVIN MP23) shows **11K0F3E** FM voice. USB-C is documented for charging. Ubuntu detected no radio USB, serial or audio interface. PipeWire listed a 48 kHz microphone input.

**Hardware gate H0 (unit verification pending):**

1. Photograph both labels and record the model, visible revision and IC/ISED number. Match each unit to the REL entry before any on-air test. If a label differs, resolve the discrepancy with the supplier or ISED first.
2. Confirm the manual and test basic voice communication after certification checks. Use a clear shared channel, brief transmissions and consenting participants.
3. Put the PC and Radio A in one room and the laptop and Radio B in another. Position each microphone to capture both the local operator and the local radio speaker. Record a quiet baseline. Log device, gain, placement and automatic microphone processing.
4. Disconnect the computers. Start recording on each station before the call. Each operator uses manual push-to-talk and leaves a pause for the reply. Keep the radio speaker audible to the microphone and avoid clipping. The dashboard shows microphone activity only.
5. Mark the request, first read-back and corrected reply as distinct utterances. For each utterance, pair the local speaker's recording with its received copy at the other station. The direction reverses for a read-back. Never compare the request waveform against the reply as if they were the same speech.
6. Reconnect and exchange the consented clips. If only one computer is available, use a single microphone for the local log and paired fixtures for comparison. Label the fixture demo separately from the two-room trial.

Use unmodified radios, manual push-to-talk and original test speech with consenting participants. No radio control, automated transmissions, digital data over FRS, interception or recording of strangers. Use computer microphones only. All sync uses LAN or file bundles.

[ISED RSS-210 Annex E](https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/devices-and-equipment/radio-equipment-standards/radio-standards-specifications-rss/rss-210-licence-exempt-radio-apparatus-category-i-equipment) · [Radio Equipment List](https://ised-isde.canada.ca/site/certification-engineering-bureau/en/wireless-program/radio-equipment-list-rel) · [Equipment search](https://sms-sgs.ic.gc.ca/equipmentSearch/searchRadioEquipments?lang=en) · [Manufacturer exhibits](https://electric.garden/po-fung-electronic-hk-internatonal-group-2ajgm/frs-two-way-radio-mp23) · [CT23-GF1 manual](https://cdn.shopify.com/s/files/1/2779/0566/files/CT23-GF1.pdf?v=1759982129)

## 4. Architecture and dependencies

- Each dispatch instance owns a SQLite database and attachment directory. Serve the locally bundled dashboard via HTTP and WebSocket on loopback. Enable the LAN peer listener separately. Keep operator confirmation independent of voice analysis.
- Use C++20, CMake, GCC or Clang, SQLite with foreign keys and FTS5, PortAudio, PCM WAV, FFTW or equivalent, Opus and a local speech model such as whisper.cpp. Verify versions, licenses and offline model availability before adoption.
- Use RAII, bounded queues, an injectable clock and transport, and isolated simulator databases. Use CTest with Catch2 or GoogleTest and separate ASan, UBSan and TSan builds. Python may prepare map assets and benchmarks.

## 5. Radio dispatch and offline log

### Operator workflow

1. Start a watch with two call signs, distinct station prefixes and a scheduled check-in. Record actual calls and missed check-ins as separate events.
2. Save a request before announcing it. Generate a short spoken ID such as A-17 from the station prefix and a persistent session counter. The other operator logs that ID, records what they heard and reads it back. If capture fails, allow a manual entry.
3. The originator marks a mismatch as disputed. A corrected reply and explicit confirmation close it. Keep the original request, incorrect reply and correction visible. Confirmation records agreement about the message, not fulfillment.

### Storage and recovery

- Identify exchanges by session and spoken request ID. Events carry a unique ID, station, durable station sequence, type, payload and dependencies. Never merge by speech similarity or clock time.
- Commit events and materialized views together before acknowledging. Rebuild views from history. Order by dependencies, using timestamps for display and reminders.
- Save microphone clips as temporary files. Finalize and validate each clip before publishing it atomically. On restart, flag incomplete recordings and reconcile files with their metadata. Keep requests accessible while clips are missing.
- Identify clips by session, request, utterance, station, role, size and checksum. Store locally by default. Require participant consent for transfer. Keep private recordings out of fixtures and version control.

### Retention and search

| Content | Default retention | Pin behavior |
|---|---|---|
| Original and enhanced audio | 24 hours from capture | Pin audio independently of the transcript |
| Machine transcript and human corrections | 30 days from capture | Pin the transcript independently of audio |

Pins last until removed. Unpinning restores the original expiry time. If that time has passed, expire the content immediately. A new import, replay or correction must not restart the clock. Use SQLite FTS5 for local transcript search. Remove expired content from search results and show its absence in the missed-call inbox and replay.

Keep durable event IDs, dependencies, status and expiry markers separate from expiring speech, transcripts and excerpts. Apply the same policy to derived files and cached playback. Show retained calls since the last check-in, with a notice when earlier content has expired.

Run cleanup on startup and periodically using an injectable UTC clock. Commit expiry metadata and search index changes together. Queue file deletion for recovery after crashes. Protect active playback and transfers until they finish, then retry deletion. Reject new playback of expired clips. Document local session removal, backup and export limitations. Do not claim forensic erasure.

### Two-way synchronization

- Start with versioned bundles, then use the same merge logic on a trusted LAN. Require explicit peer and listener configuration. Validate session, station, schema, sizes and references.
- Exchange missing events in both directions. Commit a validated batch before acknowledging it. Retry interrupted transfers using stable event IDs. An identical event is a no-op. Reject an ID reused with different content. Hold events with missing dependencies until their prerequisites arrive.
- Preserve concurrent corrections as separate branches. Flag the conflict until a resolution explicitly references both branches. A confirmation applies only to the version reviewed. A later competing correction reopens review.
- Transfer clips independently of the event log. Verify size and checksum before publishing a completed file. Retry missing clips after interruption. A failed transfer must leave the previous valid recording intact.
- Sync deletion markers with event history. A known deletion wins over a stale copy or a concurrent pin. Keep a pin that was applied before expiry unless a deletion has already committed elsewhere. Show the conflict and never recreate deleted content. Apply expiry checks on import and before publishing a transfer.
- Once both stations have the same events, they must show the same requests, history and review status regardless of import order. Document the two-station trust model and the limits of recovery from disk loss.

## 6. Network simulator and deterministic replay

### Simulate a relay outage

Start with two settlements and one simulated relay. Connect sites with bidirectional links. Estimate line of sight using the local elevation grid, bilinear interpolation at half-cell intervals or finer, antenna height above ground and Earth curvature. Default to 1.5 m for handhelds. Recalculate after site moves and height changes. Show distance and terrain obstruction for each link.

Exclude terrain-blocked links, disabled links and links incident to disabled sites. Choose the shortest total ground distance, breaking ties by hop count and station IDs. Show no route when all paths fail. The default sector uses a terrain-blocked direct link and a clear relay path. A relay requires a person to repeat the message by voice. Clear terrain alone cannot establish radio range or reliability.

Keep simulation state in a separate scenario. Changing a simulated link must never change the real station's contact history or transmit anything. Label all route suggestions as simulated.

### Simulate dispatch synchronization

- Run two isolated stations with the production storage and sync libraries. Substitute a seeded virtual clock and transport. Schedule operator actions, network deliveries, timeouts, disconnects and restarts with a stable order for simultaneous events.
- Inject loss, delay, duplication, reordering, interrupted clip transfers and crashes before or after a commit. Restart from the saved database. Include a lost acknowledgement after commit so retry exercises deduplication.
- Check invariants after each step. Committed events survive restarts, identical retries add no duplicates, conflicts stay visible and incomplete clips never appear playable. After connectivity returns and pending transfers finish, both stations must agree.
- Save initial state, fixture references, seed, configuration, scheduled inputs, fault decisions and expected results. Replay through the real sync code and report the first divergent event. Use a fresh test directory for each run.
- Reduce a failing trace by removing groups of inputs and replaying each candidate. Keep a removal only if the same invariant fails on a valid schedule. Record the original and reduced lengths, replay count and search budget. Report the smallest reproducer found without claiming global minimality.
- Include a deliberately faulty test implementation to demonstrate reduction even when the production code passes. Preserve a verified minimal example as a regression fixture.

## 7. Speech, playback and two-ended voice debugging

### Capture and enhancement

- Use manual start and stop. Select and test the microphone, report missing devices and record sample rate, channels, timestamps, clipping, drops and latency. The PortAudio callback writes to a preallocated bounded queue without blocking, allocating, logging or doing disk I/O.
- Worker threads apply DC blocking, a voice-band filter, spectral noise reduction and RMS voice activity detection with hysteresis. Preserve the unprocessed signal. Keep capture and dashboard controls responsive while analysis runs.
- Store unenhanced and enhanced clips with configurable Opus settings. Raw plays the unenhanced recording. Cleaned plays the enhanced copy. Record codec delay and preserve source sample offsets. If the second recording arrives later, align the decoded clips. Use lossless WAV fixtures for reference tests. Compare Opus with PCM for size, intelligibility and alignment error.

### Transcription and review

Run speech recognition asynchronously on local hardware. Store the machine text, time ranges, confidence indicators, model version and human corrections separately. Highlight possible locations, requests and quantities for review. A transcript never confirms a message. If the model is unavailable, show that state and allow manual transcription and playback.

### Compare a call

- Match the original and received copy of the same utterance. Convert working copies to a common sample rate. Find shared speech using normalized correlation of band-limited audio or energy envelopes. Estimate offset and clock drift from reliable matches. Use a constant offset when drift is uncertain.
- Keep unmatched starts and endings. Flag possible missing speech, clipping, low-confidence matches and capture gaps. Report residual alignment error. Microphone audio cannot isolate RF faults or establish one-way radio latency.
- Show aligned waveforms and transcript timing. Play either side of a selected interval, switch between Raw and Cleaned audio and export consented excerpts with source sample ranges. Keep spoken replies separate from the utterances they answer.

### Replay a comparison

Save a versioned manifest with input checksums, device metadata, discontinuities, model and analysis settings, software version and expected diagnostics. Generate diagnostics from the same retained clips used for offline replay. For Opus, decode the stored files before analysis. Keep existing WAV sessions in their original format. Require matching sample ranges, classifications and counts on the same build. Document floating-point tolerances and report the first divergent interval. Distinguish expired content from corrupt or incomplete sessions. Keep the incident timeline available when clips expire.

## 8. Dispatch CLI and planned tools

The dispatch `init` and `open` commands are available. Peer listening, export, import, sync and the other executables are planned.

```bash
radiolink-dispatch init --db a.db --session trial-01 --station A
radiolink-dispatch init --db b.db --session trial-01 --station B
radiolink-dispatch open --db a.db --dashboard 127.0.0.1:8080
radiolink-dispatch open --db b.db --dashboard 127.0.0.1:8081
radiolink-dispatch export --db a.db --out a-bundle/
radiolink-dispatch import --db b.db --from a-bundle/
radiolink-dispatch sync --db a.db --peer 127.0.0.1:7654
radiolink-simulator run --scenario configs/relay-outage.json --seed 42 --trace results/relay.json
radiolink-simulator run --scenario configs/interrupted-sync.json --seed 42 --trace results/sync.json
radiolink-simulator replay --trace results/sync.json
radiolink-simulator minimize --trace results/failure.json --out results/reduced.json
radiolink-voice compare --reference fixtures/source.wav --received fixtures/received.wav --out results/call/
radiolink-voice compare --db a.db --request A-17 --utterance original --out results/review/
radiolink-voice replay --session results/call/
```

Use separate terminals for the two dashboards. Close both before exchanging bundles. For live sync, keep B listening and run sync from a third terminal. On two computers use B's LAN address for the listener and peer.

Use versioned JSON diagnostics with build, configuration, counts, units and simulation seed where applicable. Return nonzero for invalid inputs, I/O errors and replay divergence. Exclude runtime metadata from replay equality. Supply a failing fixture for trace reduction.

## 9. Acceptance checks

| Area | Required evidence |
|---|---|
| Radio watch | With computers disconnected, log the disputed request and correction locally. An overdue check-in clears on a logged response. Station and channel filters never affect radio settings. |
| Dashboard | Run offline on loopback. Test the map, log, playback, search, transcript corrections and archive. Verify date filters across midnight, daylight-saving changes and the seven-day boundary. |
| Map interaction | Test mouse, keyboard and touch gestures at laptop, tablet and phone sizes. Verify placement after zoom and pan, persistence after reload, route updates, cancellation and tab navigation. Dragging must never place a marker. |
| Recovery and sync | Kill the process before and after commit. Test lost acknowledgements, repeated imports, competing corrections, stale confirmations, interrupted clips and checksums. Verify convergence under different delivery orders. |
| Retention | Exercise both expiry boundaries, independent pins, unpinning, search removal, missed-call notices, replay, stale peers, active playback, disk errors and cleanup restart. |
| Simulator | Test direct, alternate and disconnected routes without changing real events. Replay seeded failures, reduce a known fault and detect changed inputs or divergent outcomes. |
| Voice | Check both call directions, filter response, silence, clipping, missing models and device failures. Test alignment on unequal rates and drift. Target median error below 20 ms on clean synthetic pairs. Measure precision, recall and boundary error for labelled gaps. Mark ambiguous matches and overruns as uncertain. |
| Performance | Target zero overruns in ten minutes at 48 kHz. Report CPU, latency, drops, SNR change, word error rate, compression ratio, listening results, search and cleanup time, sync retries, recovery time and trace lengths. |

Separate targets from measured results. Include reproducible fixtures, benchmark scripts and sanitizer results. Use only original or synthetic audio in shared fixtures.

## 10. Milestones

1. **First radio shift** — Home now uses the local SQLite dispatch log. Connect durable microphone capture and run a request and read-back after H0. Use fixtures while the hardware gate is pending.
2. **Two-station incident** — Add the incident board, check-in alerts, clip pairing and bundle exchange. Demonstrate a disputed quantity and corrected reply.
3. **Speech and playback** — Add cleaned playback, paired waveforms, offline transcription, corrections, the daily and seven-day views, search and replay. Measure alignment and intelligibility on labelled fixtures.
4. **Storage and sync** — Add Opus, saved transmissions, independent pins, expiry, crash recovery and LAN sync. Test interrupted transfers, duplicate imports, conflicts and stale peers.
5. **Sector map and simulator** — Integrate the browser's relay outage scenario with simulation replay and add deterministic sync tests. Reduce a known failing trace and link replay to the incident view.
6. **Portfolio release** — Run offline tests, sanitizers and benchmarks. Record the two-room demo after H0 or document the blocker and show the fixture version.

### SWE internship demo

**Outpost A to Outpost B, request A-17.** With the computers disconnected, ask for 15 bottles of water over Radio A. The operator at Radio B reads back 50. Both operators record the call locally. Mark the discrepancy on the incident board and show that the request stays open.

Restart one station. Reconnect the computers, interrupt synchronization and retry twice. Show one request with both accounts and the unresolved discrepancy. Record a corrected read-back, confirm it and verify both histories agree.

Replay the original request and the incorrect reply as two separate pairs of recordings. If the original request arrived clearly, show why the operator still needed to check the quantity. If the audio is ambiguous, mark it for review.

Save the transmission, pin the corrected transcript and advance the test clock past 24 hours. Open the saved transmission and show expired audio and the retained transcript. Advance past 30 days and verify the pin still protects the correction.

On the sector map, inspect the blocked direct link and the clear relay path. Disable the relay to show disconnection, then restore it. Replay the interrupted sync in the simulator and show a shortened trace for a known test fault.

## 11. Definition of done

A fresh Ubuntu checkout builds all three tools. A reviewer can run two local dashboards on one laptop, follow the incident using supplied recordings, recover from an interrupted sync, search and correct a transcript, replay the call, demonstrate expiry and reproduce a simulator failure. The entire demo runs without internet access. Document the live two-room trial or its blocker. Include measured results and a short walkthrough.

## 12. Later release — terrain analysis

Add licensed offline map layers and elevation imports with attribution, resolution and provenance. Extend the geometric sight-line model with uncertain path loss. Validate directional link estimates against synthetic fixtures and optional manual field observations before suggesting reliability-based routes. Keep measurements separate from simulated links. Add personnel, routes, caches and reported hazards where they support the radio workflow.

## 13. Implementation notes

Follow the repository instructions. Inspect existing files, preserve working code and keep hardware-independent tests runnable. Use `web/` for the dashboard, `apps/` for the three executables, `src/` and `include/radiolink/` for shared libraries, and `tests/` for fixtures and checks. Keep private recordings and generated results out of version control.

Track decisions, checks and blockers in `docs/status.md` as implementation progresses. Document dependencies, data provenance and limitations. Obtain owner authorization for paid dependencies, external accounts, hardware changes, RF transmissions or pushes. Report physical validation only with actual test evidence.
