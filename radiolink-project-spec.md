# RadioLink — Wasteland Communications Network

**Version:** 4.0
**Date:** 01/01/2027
**Status:** Design, implementation pending
**Owner:** Zayaan B.
**Equipment:** Ubuntu Linux, C++20, laptop, optional second PC, two Pofung CT23-GF1 FRS handheld radios

## 1. Mission

Two operators run a radio watch for fictional settlements after the network goes down. **The CT23-GF1 radios carry the conversation.** Outpost A speaks a request. Outpost B reads it back. Each operator records the exchange locally, flags mistakes and tracks the next check-in. When the computers reconnect, the stations exchange logs and consented recordings.

RadioLink has one dashboard backed by three C++20 tools. The dispatch app owns the radio log, storage and peer sync. The voice debugger compares what was said with what came through. The simulator tests sync failures and runs fictional relay scenarios. Each tool can also run on one laptop with fixtures.

## 2. Dashboard and appearance

### Home — radio watch

Home is the default screen at both outposts. Keep the active call visible while the operator checks the map, reviews a log entry or plays an earlier recording. The Logs, Recordings, Transcripts and Archive tabs expand the same data with search, filters and history.

| Home area | What the operator sees and does |
|---|---|
| Watch controls | Show the local call sign, channel, microphone selector, input level, elapsed time, record/stop controls and active request ID. Display the next check-in, last reported contact and LAN sync state separately. |
| Stations and channels | List each station's call sign, assigned channel, last contact, next check-in and reported status. Mark simulated relays. Show the current watch channel and backup assignments. Selecting a channel filters the log. The operator sets the physical radio manually. |
| Central sector map | Show the two outposts and a simulated relay on a fictional terrain map. Select a station to filter the log or an incident to highlight its participants. Show simulated routes and outages with a visible legend. |
| Radio log and incident board | Show the latest calls, missed check-ins, disputes and corrections with time, station, channel and request ID. Filter by station, channel, request or status. Open an incident to see its full history and any pending read-backs. |
| Transmission review | Show the selected utterance and its transcript. Flag uncertain words and possible gaps. Correct the text, mark a disputed reply or confirm the reviewed version. Play either aligned waveform at the same point in the call. Switch between **Raw** and **Cleaned** audio. |
| Today's recordings | List locally available clips from the current day, newest first. Show time, station, duration and playback controls. Mark missing, pending and expired clips clearly. |
| Transcripts · Last 7 days | Show recent text with date, call sign, channel and a searchable excerpt. Open the full exchange, including corrections. Show missed calls since the last check-in and gaps in retained history. |
| Archive and replay | Show storage use, pinned space, oldest retained content and upcoming expiry. Open saved transmissions or step through a replay with the map, messages, alerts and waveforms. Show what each station knew at each step. |

A missed check-in means the scheduled time passed without a logged response. Show who reported contact and when. Microphone levels describe local audio. Radio contact can continue while LAN sync is offline. Label operator reports, recordings and simulated events separately.

### Transmission management

**Save** bookmarks an exchange in the local archive for quick access. **Pin audio** and **Pin transcript** independently protect the selected content from expiry. Show each state on the transmission and in the archive. A saved entry keeps its incident reference after its content expires. Show what is still playable or readable. Never imply that a bookmark extends retention.

Use the station's displayed time zone for Home. Today starts at local midnight. Last 7 days includes today and the six preceding calendar days. Use capture time for both views. These filters do not change the rolling retention periods in section 6. Older retained and pinned items remain searchable in the archive.

### Appearance

[Approved Home dashboard UI reference](docs/dashboard-home-v3.png)

Use this reference for the dashboard layout, typography, colors, map treatment and controls. Apply the same visual style to the other tabs. The example shows a saved incident after the stations exchanged clips and disconnected again. The log labels the 50-bottle reply as a read-back and the relay entry as simulated. The waveforms compare the original request at both stations. The **Pin text** control pins the transcript.

Design Home like a matte black military radio terminal. Use a black base (#080B0A), graphite panels (#121715), thin dark dividers and a small antenna insignia. Keep surfaces smooth with minimal grain. Use condensed headings, cool off-white text and monospace call signs, times and IDs. Use tactical green for selections, controls, routes and icons. Use brighter green for audio meters and waveforms. Reserve red for recording, disputes and connection loss. Pair color with text.

Make the fictional sector a survey map of a ruined mountain valley. Show charcoal ridges, a winding river, burned forest and industrial ruins in muted forest green beneath a faint grid and fine green contour lines. Mark the outposts in pale green and the simulated relay route with a dashed bright green line. Keep the terrain artwork static and draw route and station overlays separately so operators can inspect changes.

Put the radio controls across the top. Center the illustrated terrain map above the radio log, with stations and channels on the left and transmission review on the right. Put today's recordings and the seven-day transcript list below, with storage status in the footer. Keep the selected call and playback controls close together. On smaller screens, stack the lists and let the map collapse. Keep record and stop visible. Support quiet shifts, single recordings and expired clips.

### Non-goals

- No custom transmitting hardware, RF power changes, external antenna modifications, frequency unlocking, or interception of private third-party traffic.
- No claim of software-defined RF reception: these radios expose ordinary demodulated audio at best, not confirmed raw IQ or RSSI.
- No automated radio transmissions, radio control or digital data over FRS. Use ordinary speech and manual push-to-talk.
- No mandatory GPU, cloud service, paid subscription, or extra hardware purchase. No internet or CDN at runtime.
- No emergency-grade reliability claims. The log is a local record of operator actions. It cannot confirm that a request was fulfilled.

## 3. Hardware and regulatory boundary

### Radio use and certification

The manufacturer's declaration of similarity identifies the CT23-GF1 as electrically identical to the MP23. ISED's Radio Equipment List (REL) confirms **25962-MP23** (HVIN **MP23**) and lists only **11K0F3E** (FM voice) for both frequency ranges. The reported number `259662-MP23` has an extra `6`. Check the printed labels before relying on the MP23 record. The listing provides no evidence of certification for digital text emissions.

The manual identifies USB-C as the charging port. With both radios connected, Ubuntu showed no identifiable radio USB, serial or audio interface. PipeWire listed a 48 kHz laptop microphone input. No audio was recorded or transmitted during these checks.

**Hardware gate H0 (unit verification pending):**

1. Photograph both labels and record the model, visible revision and IC/ISED number. Match each unit to the REL entry before any on-air test. If a label differs, resolve the discrepancy with the supplier or ISED first.
2. Confirm the manual and test basic voice communication after certification checks. Use a clear shared channel, brief transmissions and consenting participants.
3. Put the PC and Radio A in one room and the laptop and Radio B in another. Position each microphone to capture both the local operator and the local radio speaker. Record a quiet baseline. Log device, gain, placement and automatic microphone processing.
4. Disconnect the computers. Start recording on each station before the call. Each operator uses manual push-to-talk and leaves a pause for the reply. Keep the radio speaker audible to the microphone and avoid clipping. The dashboard shows microphone activity only.
5. Mark the request, first read-back and corrected reply as distinct utterances. For each utterance, pair the local speaker's recording with its received copy at the other station. The direction reverses for a read-back. Never compare the request waveform against the reply as if they were the same speech.
6. Reconnect and exchange the consented clips. If only one computer is available, use a single microphone for the local log and paired fixtures for comparison. Label the fixture demo separately from the two-room trial.

Use the radios for manual speech only. All log and recording transfers take place between computers. The spoken read-back is a human confirmation step. See RSS-210 Annex E for Canadian FRS requirements.

Keep one radio unmodified as a reference and for ordinary use. Do not record strangers' communications; use original test speech and consenting participants. Weather reception is optional and not required.

[ISED RSS-210 Annex E](https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/devices-and-equipment/radio-equipment-standards/radio-standards-specifications-rss/rss-210-licence-exempt-radio-apparatus-category-i-equipment) · [Radio Equipment List](https://ised-isde.canada.ca/site/certification-engineering-bureau/en/wireless-program/radio-equipment-list-rel) · [Equipment search](https://sms-sgs.ic.gc.ca/equipmentSearch/searchRadioEquipments?lang=en) · [Manufacturer exhibits](https://electric.garden/po-fung-electronic-hk-internatonal-group-2ajgm/frs-two-way-radio-mp23) · [CT23-GF1 manual](https://cdn.shopify.com/s/files/1/2779/0566/files/CT23-GF1.pdf?v=1759982129)

## 4. Architecture

```mermaid
flowchart LR
    A[Radio A] <-->|Manual speech| B[Radio B]
    A --> X[Station A mic and dashboard]
    B --> Y[Station B mic and dashboard]
    X <-->|LAN or bundles| Y
    X --> D[Dispatch and sync libraries]
    Y --> D
    D --> L[Per-station SQLite and audio storage]
    L --> V[Voice debugger and offline transcription]
    V --> O[Transcript and paired playback]
    S[Simulator] --> D
    S --> M[Simulated relay routes]
    S --> T[Fault trace and minimized test]
    O --> R[Offline replay]
    T --> R
```

Each dispatch instance serves its own dashboard and owns its database and attachment directory. Bind HTTP and WebSocket endpoints to loopback by default. Enable the LAN sync listener separately. The simulator uses isolated databases and the production merge and retry logic. Voice analysis writes diagnostics separately from operator confirmations.

## 5. Proposed technology choices

- C++20, CMake with GNU Make or Ninja, GCC or Clang; Linux first.
- TypeScript with locally bundled assets for the dashboard. Draw the fictional map with local SVG or canvas data. Use HTTP for operator actions and WebSocket updates for live status.
- SQLite for local transactions and durable event history. Enable foreign keys and document journal and durability settings.
- Python 3 for plots and experiment orchestration only; core data path in C++.
- PortAudio for live capture and libsndfile or a small verified PCM WAV implementation. Use FFTW or equivalent for spectral analysis, Opus for storage and an offline speech model such as whisper.cpp. Verify versions, licenses and model availability before choosing dependencies.
- Catch2 or GoogleTest; CTest; sanitizers (ASan, UBSan, TSan in separate builds).
- Use standard library RAII, std::span, chrono, jthread and bounded queues. Use an injectable clock and transport for synchronization tests.
- Keep processing local and CPU-only. Bundle runtime assets locally and document offline model setup. Document how to run the fixture demo without a microphone.

Codex must check installed versions and document dependencies; do not assume the latest version or introduce a package manager without justification.

## 6. Radio dispatch and offline log

### Operator workflow

1. Start a watch with two call signs, distinct station prefixes and a scheduled check-in. Record actual calls and missed check-ins as separate events.
2. Save a request before announcing it. Generate a short spoken ID such as A-17 from the station prefix and a persistent session counter. The other operator logs that ID, records what they heard and reads it back. If capture fails, allow a manual entry.
3. The originator marks a mismatch as disputed. A corrected reply and explicit confirmation close it. Keep the original request, incorrect reply and correction visible. Confirmation records agreement about the message, not fulfillment.

### Storage and recovery

- Use a session ID and spoken request ID to identify an exchange. Give each event a stable unique ID, station ID, per-station sequence, type, payload and references to the events it answers or corrects. Keep the station counter durable across restarts. Never merge requests by speech similarity or wall-clock time.
- Append events and update the local view in one SQLite transaction. Acknowledge a save only after commit. Rebuild the view from history and verify it matches the stored view. Use timestamps for display and local check-in reminders. Use explicit event dependencies for ordering and conflict resolution.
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

- Start with versioned event bundles for export and import. Then use the same merge logic over a trusted local network with explicitly configured peers. No internet service is required. Validate session, station, schema, sizes and references before accepting data. Open a listener only when the operator explicitly selects a local address and port.
- Exchange missing events in both directions. Commit a validated batch before acknowledging it. Retry interrupted transfers using stable event IDs. An identical event is a no-op. Reject an ID reused with different content. Hold events with missing dependencies until their prerequisites arrive.
- Preserve concurrent corrections as separate branches. Flag the conflict until a resolution explicitly references both branches. A confirmation applies only to the version reviewed. A later competing correction reopens review.
- Transfer clips independently of the event log. Verify size and checksum before publishing a completed file. Retry missing clips after interruption. A failed transfer must leave the previous valid recording intact.
- Sync deletion markers with event history. A known deletion wins over a stale copy or a concurrent pin. Keep a pin that was applied before expiry unless a deletion has already committed elsewhere. Show the conflict and never recreate deleted content. Apply expiry checks on import and before publishing a transfer.
- Once both stations have the same events, they must show the same requests, history and review status regardless of import order. Document the two-station trust model and the limits of recovery from disk loss.

## 7. Network simulator and deterministic replay

### Simulate a relay outage

Use a fictional graph with two settlements and one simulated relay. Give each link an explicit available or unavailable state and a fixed cost. Choose the lowest-cost available route with deterministic tie-breaking. Show the direct route, a route through the relay when the direct link fails, and no route when both paths fail. A suggested relay requires a person to repeat the message by voice.

Keep simulation state in a separate scenario. Changing a simulated link must never change the real station's contact history or transmit anything. Label all route suggestions as simulated.

### Simulate dispatch synchronization

- Run two isolated stations with the production storage and sync libraries. Substitute a seeded virtual clock and transport. Schedule operator actions, network deliveries, timeouts, disconnects and restarts with a stable order for simultaneous events.
- Inject loss, delay, duplication, reordering, interrupted clip transfers and crashes before or after a commit. Restart from the saved database. Include a lost acknowledgement after commit so retry exercises deduplication.
- Check invariants after each step. Committed events survive restarts, identical retries add no duplicates, conflicts stay visible and incomplete clips never appear playable. After connectivity returns and pending transfers finish, both stations must agree.
- Save initial state, fixture references, seed, configuration, scheduled inputs, fault decisions and expected results. Replay through the real sync code and report the first divergent event. Use a fresh test directory for each run.
- Reduce a failing trace by removing groups of inputs and replaying each candidate. Keep a removal only if the same invariant fails on a valid schedule. Record the original and reduced lengths, replay count and search budget. Report the smallest reproducer found without claiming global minimality.
- Include a deliberately faulty test implementation to demonstrate reduction even when the production code passes. Preserve a verified minimal example as a regression fixture.

## 8. Speech, playback and two-ended voice debugging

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

## 9. Dashboard, CLI and outputs

Proposed interface (commands become acceptance tests once implemented):

```bash
radiolink-dispatch init --db a.db --session trial-01 --station A
radiolink-dispatch init --db b.db --session trial-01 --station B
radiolink-dispatch open --db a.db --dashboard 127.0.0.1:8080
radiolink-dispatch open --db b.db --dashboard 127.0.0.1:8081 --listen 127.0.0.1:7654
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

- Open each local dashboard in a browser at its configured address. Use Home for recording, read-back, review, correction, confirmation and clip selection. Run the two open commands in separate terminals. For the bundle example, close both views before exporting and importing. For live sync, keep station B open and run sync from a third terminal. On two computers, use station B's LAN address for both the listener and peer.
- Provide a documented failing test fixture for the minimization example. Voice comparison accepts a linked pair from the log or two files with matching metadata when available. Report missing clips without changing request status.
- JSON output includes schema version, mode, timestamp, build version, configuration, counts and metric units where applicable. Include the seed for simulated runs. Exclude runtime metadata from replay equality checks.
- CLI returns nonzero for invalid config, malformed data or I/O failure.
- Provide an offline dashboard walkthrough and a fixture scenario with no live microphone requirement.
- No command opens or controls a PTT, serial radio control interface, or RF transmitter.

## 10. Repository layout

```
radiolink/
  CMakeLists.txt
  CMakePresets.json
  README.md
  docs/{status,architecture,dispatch,sync,hardware,experiments,replay,limitations}.md
  web/                     # TypeScript dashboard and local map assets
  docs/dashboard-home-v3.png
  include/radiolink/
  apps/{dispatch,simulator,voice-debugger}/
  src/{core,store,sync,audio,dsp,asr,compare,network,replay}/
  tests/{unit,integration,fixtures}/
  configs/
  scripts/
  experiments/
  results/                 # generated; large raw audio gitignored
```

Add a license only after owner approval; separate third-party licenses. Use original/synthetic audio and no copyrighted broadcast recordings in fixtures.

## 11. Validation plan

| Test | Acceptance criterion / target |
|---|---|
| Radio workflow | Disconnect both computers. Log a request, disputed read-back and correction using only speech and local input. Verify that neither station receives remote events before sync. |
| Home | Select a station and channel, inspect a request on the central map and play its cleaned clip. Verify that filters do not control the radio or change the log. |
| Date views | Test local midnight, a daylight-saving transition and the seven-day boundary. Verify that older pinned items remain searchable and that saving alone does not extend retention. |
| Watch desk | Advance the test clock past a scheduled check-in. Show the overdue alert without inferring loss of radio contact. Verify that a logged response clears the alert. |
| Offline dashboard | Disable internet access. Load local assets, capture, transcribe, search, play clips, inspect the incident and replay it. Verify the dashboard listens only on loopback by default. |
| Relay routes | Test direct, alternate and disconnected paths. Verify that simulated changes leave real records untouched. |
| Local recovery | Kill the process before and after commit. Verify that a partial transaction is absent and a confirmed save survives restart. |
| Duplicate import | Import the same bundle twice and retry after a lost acknowledgement. Verify one copy of every event. |
| Convergence | Exchange independent edits in different orders. Verify equal histories and review status after both stations receive all events. |
| Conflict resolution | Preserve competing corrections and reject stale confirmations. Resolve both branches explicitly and verify the result on both stations. |
| Audio recovery | Interrupt capture and transfer. Flag incomplete clips, preserve completed clips and verify checksums on retry. |
| Speech and playback | Test silence, clipping, filter response, noisy speech and missing models. Verify manual corrections, matched playback, Raw/Cleaned switching and independent confirmation. |
| Archive | Test 24-hour and 30-day boundaries, independent pins, unpinning, search removal, missed-call notices and replay after expiry. |
| Cleanup | Inject restart, disk errors, active playback and interrupted transfers. Verify that stale peers and competing pins cannot restore deleted payloads. |
| Simulation | Run seeded scenarios against the production sync libraries. Check invariants after each event and verify convergence after reconnection. |
| Trace reduction | Reproduce a known test fault, shorten its trace and verify the same invariant fails on replay. |
| Alignment | Test known offsets, unequal sample rates and clock drift. Target median alignment error below 20 ms on clean synthetic pairs with distinct speech regions. |
| Missing speech | Inject leading, middle and trailing gaps into active speech. Measure precision, recall and boundary error against labelled intervals. Include intact pairs and silence to measure false alarms. |
| Uncertainty | Ambiguous repeated phrases, unrelated recordings and capture drops produce explicit uncertainty. |
| Replay | Repeat a saved call and interrupted sync trace offline. Verify identical decisions and counts. Change one input or expected event and verify rejection or a divergence report. |
| Capture | Verify finite levels on silence and clipping, correct device selection and visible recording failures. Check that both directions of a call are paired correctly. |
| Real-time | Target zero overruns in a 10-minute 48 kHz run on user's Ubuntu system; record actual CPU, latency and drops |
| Safety | Manual speech only, explicit hardware checklist and consent checks for recording and sharing |
| Quality | Unit/integration tests and sanitizer builds pass; reproducible benchmark report |

Report sync completion time, retry counts, duplicate imports, recovery time and trace length before and after reduction. For voice tests, report sample counts, gap detection accuracy, alignment error, latency, word error rate, SNR change, compression ratio and listening results. Measure search and cleanup time. Distinguish measured results from targets.

## 12. Milestones and implementation order

1. **First radio shift** — Build Home with the station roster, channel assignments, local log and microphone controls. Run a request and read-back after H0. Use fixtures while the hardware gate is pending.
2. **Two-station incident** — Add the incident board, check-in alerts, clip pairing and bundle exchange. Demonstrate a disputed quantity and corrected reply.
3. **Speech and playback** — Add cleaned playback, paired waveforms, offline transcription, corrections, the daily and seven-day views, search and replay. Measure alignment and intelligibility on labelled fixtures.
4. **Storage and sync** — Add Opus, saved transmissions, independent pins, expiry, crash recovery and LAN sync. Test interrupted transfers, duplicate imports, conflicts and stale peers.
5. **Sector map and simulator** — Add the fictional map, relay outage and deterministic sync tests. Reduce a known failing trace and link replay to the incident view.
6. **Portfolio release** — Run offline tests, sanitizers and benchmarks. Record the two-room demo after H0 or document the blocker and show the fixture version.

### SWE internship demo

**Outpost A to Outpost B, request A-17.** With the computers disconnected, ask for 15 bottles of water over Radio A. The operator at Radio B reads back 50. Both operators record the call locally. Mark the discrepancy on the incident board and show that the request stays open.

Restart one station. Reconnect the computers, interrupt synchronization and retry twice. Show one request with both accounts and the unresolved discrepancy. Record a corrected read-back, confirm it and verify both histories agree.

Replay the original request and the incorrect reply as two separate pairs of recordings. If the original request arrived clearly, show why the operator still needed to check the quantity. If the audio is ambiguous, mark it for review.

Save the transmission, pin the corrected transcript and advance the test clock past 24 hours. Open the saved transmission and show expired audio and the retained transcript. Advance past 30 days and verify the pin still protects the correction.

On the fictional sector map, disable the direct link, show a route through the simulated relay and then take the relay offline. Replay the interrupted sync in the simulator and show a shortened trace for a known test fault.

## 13. Definition of done

A fresh Ubuntu checkout builds all three tools. A reviewer can run two local dashboards on one laptop, follow the incident using supplied recordings, recover from an interrupted sync, search and correct a transcript, replay the call, demonstrate expiry and reproduce a simulator failure. The entire demo runs without internet access. Document the live two-room trial or its blocker. Include measured results and a short walkthrough.

## 14. Later release — real terrain

Replace the fictional map with licensed offline map and elevation data. Record attribution, resolution and provenance. Model line of sight, terrain obstruction and uncertain path loss. Compare directional link estimates with synthetic fixtures and optional manual field observations before showing reliability-based route suggestions. Add personnel, routes, caches and reported hazards where they support the radio workflow. Keep real observations distinct from simulated links.

## 15. Codex handoff instructions

Read this file as the project contract. Inspect the existing workspace and AGENTS.md first. When implementation is requested, start with one complete radio exchange on Home. Test each milestone against the preceding workflow before expanding scope. Do not push, buy equipment, create external accounts or transmit RF. Keep software milestones independent of hardware. Maintain docs/status.md with completed work, decisions, tests, blockers and next commands. Follow the user's repository instructions for tests and version control. Report commands and results accurately. Ask before any paid dependency, hardware modification or action beyond the defined experimental scope. Do not claim physical validation until the owner supplies actual test evidence.
