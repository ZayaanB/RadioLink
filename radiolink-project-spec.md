# RadioLink — Offline Radio Dispatch Log, Network Simulator and Voice Debugger

**Version:** 3.0
**Date:** 31/12/2026
**Status:** Developing
**Owner:** Zayaan B.
**Equipment:** Ubuntu Linux, C++20, laptop, optional second PC, two Pofung CT23-GF1 FRS handheld radios

## 1. Executive summary

Build three C++20 tools in one repository. The **offline dispatch log** is the main application. It helps two operators track spoken requests, read-backs and corrections when the computers cannot communicate. Each operator can save a request locally and see what still needs confirmation.

The **network simulator** runs the same synchronization code as the dispatch log. It introduces failures, records the sequence of events and reduces a reproducible bug to a short test case.

The **two-ended voice debugger** compares what the speaker said with what the listener heard. It can open recordings linked to a dispatch entry or analyze a standalone pair of WAV files. The operator decides whether a read-back is correct.

## 2. Objectives and non-goals

### Objectives

- Record a request, its spoken read-back and any corrections using a short request ID. Recover committed entries after an app crash.
- Exchange logs over a local network once connectivity returns. Retrying a transfer must preserve every valid event without duplicating entries.
- Preserve conflicting corrections and show operators which requests need review.
- Reproduce and minimize synchronization failures on one laptop. Replay saved voice comparisons offline.
- Demonstrate all three tools with fixtures. Use the existing laptop, PC and radios for the live trial after the hardware checks in section 3.

### Non-goals

- No custom transmitting hardware, RF power changes, external antenna modifications, frequency unlocking, or interception of private third-party traffic.
- No claim of software-defined RF reception: these radios expose ordinary demodulated audio at best, not confirmed raw IQ or RSSI.
- No automated radio transmissions, radio control or digital data over FRS. Use ordinary speech and manual push-to-talk.
- No mandatory GPU, cloud service, paid subscription, or extra hardware purchase.
- No emergency-grade reliability claims. The log is a local record of operator actions. It cannot confirm that a request was fulfilled.

## 3. Hardware and regulatory boundary

### Radio use and certification

The manufacturer's declaration of similarity identifies the CT23-GF1 as electrically identical to the MP23. ISED's Radio Equipment List (REL) confirms **25962-MP23** (HVIN **MP23**) and lists only **11K0F3E** (FM voice) for both frequency ranges. The reported number `259662-MP23` has an extra `6`. Check the printed labels before relying on the MP23 record. The listing provides no evidence of certification for digital text emissions.

The manual identifies USB-C as the charging port. With both radios connected, Ubuntu showed no identifiable radio USB, serial or audio interface. PipeWire listed a 48 kHz laptop microphone input. No audio was recorded or transmitted during these checks.

**Hardware gate H0 (unit verification pending):**

1. Photograph both labels and record the model, visible revision and IC/ISED number. Match each unit to the REL entry before any on-air test. If a label differs, resolve the discrepancy with the supplier or ISED first.
2. Confirm the manual and test basic voice communication after certification checks. Use a clear shared channel, brief transmissions and consenting participants.
3. Place the PC microphone near the operator at Radio A and the laptop microphone near Radio B's speaker in a separate room. Record a quiet baseline and note device, gain, distance and automatic microphone processing.
4. Start both recordings before the call. Have the first operator speak the request ID and a short request. Have the second operator repeat both. Log the read-back and any discrepancy. Record a corrected reply if needed.
5. For the two-ended comparison, pair the original speech and its received copy by request ID, utterance ID and role. A spoken read-back is a separate utterance. If only one computer is available, run two local stations with fixtures and use a single microphone clip for the dispatch demo.

Use the radios for manual speech only. All log and recording transfers take place between computers. The spoken read-back is a human confirmation step. See RSS-210 Annex E for Canadian FRS requirements.

Keep one radio unmodified as a reference and for ordinary use. Do not record strangers' communications; use original test speech and consenting participants. Weather reception is optional and not required.

References:
- ISED RSS-210, Annex E: https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/devices-and-equipment/radio-equipment-standards/radio-standards-specifications-rss/rss-210-licence-exempt-radio-apparatus-category-i-equipment
- ISED REL: https://ised-isde.canada.ca/site/certification-engineering-bureau/en/wireless-program/radio-equipment-list-rel
- ISED equipment search (search certification number 25962-MP23, then open HVIN MP23): https://sms-sgs.ic.gc.ca/equipmentSearch/searchRadioEquipments?lang=en
- Manufacturer's declaration of similarity and label exhibit: https://electric.garden/po-fung-electronic-hk-internatonal-group-2ajgm/frs-two-way-radio-mp23
- CT23-GF1 owner's manual: https://cdn.shopify.com/s/files/1/2779/0566/files/CT23-GF1.pdf?v=1759982129
- Canadian product listing: https://baofengradio.ca/products/ydc-tech-pofung-ct23-gf1-walkie-talkie-frs-handheld-rechargeable-2-way-radio-22-channel-vox-two-way-radios2-pack-noaa-built-in
- Manual index: https://baofengradio.ca/pages/support-download

## 4. Architecture

```mermaid
flowchart LR
    A[Dispatch station A] --> D[Shared dispatch and sync libraries]
    B[Dispatch station B] --> D
    D --> L[Separate local SQLite databases]
    D --> N[Local network transport]
    S[Network simulator] --> D
    S --> T[Fault trace and minimized test]
    A --> C[Optional microphone clips]
    B --> C
    C --> V[Voice debugger]
    W[Standalone WAV pair] --> V
    V --> O[Timeline and matched clips]
    V --> R[Offline replay]
    T --> R
```

Build three independent executables. Each station owns its own database and recording directory. The simulator uses isolated test databases and a virtual network. It shares production event validation, merge and retry logic. The voice debugger reads clips and writes diagnostics separately from the dispatch history.

| Component | Responsibilities |
|---|---|
| dispatch | Interactive operator workflow, pending requests, corrections and review |
| store | SQLite transactions, event history and attachment metadata |
| sync | Peer exchange, validation, retry, deduplication and conflict handling |
| simulator | Virtual clock, fault injection, invariant checks and trace reduction |
| audio | Microphone capture, bounded queues, WAV storage and recovery |
| voice-debugger | Paired recordings, alignment, uncertainty, timelines and excerpts |
| replay | Versioned manifests, trace playback and divergence reports |

## 5. Proposed technology choices

- C++20, CMake with GNU Make or Ninja, GCC or Clang; Linux first.
- SQLite for local transactions and durable event history. Enable foreign keys and document journal and durability settings.
- Python 3 for plots and experiment orchestration only; core data path in C++.
- PortAudio for live capture, libsndfile or a small verified PCM WAV implementation, FFTW or an equivalent FFT library for spectral analysis.
- Catch2 or GoogleTest; CTest; sanitizers (ASan, UBSan, TSan in separate builds).
- Use standard library RAII, std::span, chrono, jthread and bounded queues. Use an injectable clock and transport for synchronization tests.
- Keep processing local and CPU-only. Document how to run the fixture demo without a microphone.

Codex must check installed versions and document dependencies; do not assume the latest version or introduce a package manager without justification.

## 6. Offline dispatch log

### Operator workflow

1. Start a session with two named stations. Assign distinct station prefixes. Create a short spoken request ID such as A-17 and save the request before announcing it. Use the prefix and a persistent per-station request counter scoped to the session.
2. The other operator enters the same ID, records what they heard and reads it back over the radio. Either station can attach a clip. The log remains usable with text alone.
3. The originator compares the read-back with the request. A mismatch leaves the request disputed. A corrected read-back and explicit confirmation close it. Keep the original request, incorrect reply and correction visible.
4. Show open, disputed and confirmed requests, pending transfers and last successful synchronization. A disconnected station shows only its local knowledge.

### Storage and recovery

- Use a session ID and spoken request ID to identify an exchange. Give each event a stable unique ID, station ID, per-station sequence, type, payload and references to the events it answers or corrects. Keep the station counter durable across restarts. Never merge requests by speech similarity or wall-clock time.
- Append events and update the local view in one SQLite transaction. Acknowledge a save only after commit. Rebuild the view from history and verify it matches the stored view. Store timestamps for display only.
- Save microphone clips as temporary files. Finalize and validate the WAV before publishing it as available. On restart, flag incomplete recordings and reconcile files with their metadata. Keep requests accessible while clips are missing.
- Identify clips by ID, utterance, role, size and checksum. Store recordings locally by default. Exchange audio only with participant consent. Never put private recordings in fixtures or version control.

### Two-way synchronization

- Start with versioned event bundles for export and import. Then use the same merge logic over a trusted local network with explicitly configured peers. No internet service is required. Validate session, station, schema, sizes and references before accepting data. Open a listener only when the operator explicitly selects a local address and port.
- Exchange missing events in both directions. Commit a validated batch before acknowledging it. Retry interrupted transfers using stable event IDs. An identical event is a no-op. Reject an ID reused with different content. Hold events with missing dependencies until their prerequisites arrive.
- Preserve concurrent corrections as separate branches. Flag the conflict until a resolution explicitly references both branches. A confirmation applies only to the version reviewed. A later competing correction reopens review.
- Transfer clips independently of the event log. Verify size and checksum before publishing a completed file. Retry missing clips after interruption. A failed transfer must leave the previous valid recording intact.
- Once both stations have the same events, they must show the same requests, history and review status regardless of import order. Document the two-station trust model and the limits of recovery from disk loss.

## 7. Network simulator and deterministic replay

### Simulate dispatch synchronization

- Run two isolated stations with the production storage and sync libraries. Substitute a seeded virtual clock and transport. Schedule operator actions, network deliveries, timeouts, disconnects and restarts with a stable order for simultaneous events.
- Inject loss, delay, duplication, reordering, interrupted clip transfers and crashes before or after a commit. Restart from the saved database. Include a lost acknowledgement after commit so retry exercises deduplication.
- Check invariants after each step. Committed events survive restarts, identical retries add no duplicates, conflicts stay visible and incomplete clips never appear playable. After connectivity returns and pending transfers finish, both stations must agree.
- Save initial state, fixture references, seed, configuration, scheduled inputs, fault decisions and expected results. Replay through the real sync code and report the first divergent event. Use a fresh test directory for each run.
- Reduce a failing trace by removing groups of inputs and replaying each candidate. Keep a removal only if the same invariant fails on a valid schedule. Record the original and reduced lengths, replay count and search budget. Report the smallest reproducer found without claiming global minimality.
- Include a deliberately faulty test implementation to demonstrate reduction even when the production code passes. Preserve a verified minimal example as a regression fixture.

## 8. Two-ended voice debugger

### Compare a call

- Preserve the original WAVs and sample rates. Convert copies to a common analysis rate. Track each device's sample counter, capture start, dropped samples and clipping. Use relative sample positions for alignment because the computers have independent clocks.
- Find matching speech regions with normalized correlation of band-limited audio or energy envelopes. Estimate the initial offset and clock drift from multiple reliable matches. Use a constant offset for short recordings with insufficient evidence of drift. Report confidence and residual error.
- Align on shared speech before checking the edges. Preserve unmatched leading and trailing regions. Flag reference speech with weak or absent received audio, including a possibly truncated first word. Report clipping separately. Mark low-confidence matches and capture overruns as uncertain.
- Export a timeline with both waveforms, activity markers, matched intervals and suspected gaps. Include the original sample ranges and paired WAV excerpts for listening. Report end-to-end differences. The recordings alone cannot isolate radio faults or establish one-way RF latency.
- Use raw audio for the comparison. Offer enhanced audio for listening and measure whether processing changes the detected intervals.

### Replay a comparison

Save the two raw recordings, input checksums, device metadata, capture discontinuities, analysis settings, software version and expected diagnostics in a versioned session. Replay without microphones or network access. Require identical sample ranges, classifications and counts on the same build. Document tolerances for floating-point scores across platforms. Report the first divergent interval. Reject incomplete or corrupt sessions.

A gap in the received audio is a reason to review a call. The debugger cannot tell whether a clearly spoken quantity was correct. Only an operator can confirm or resolve a request.

### Streaming voice DSP

- Normalize incoming samples to a documented float representation; preserve original input for A/B playback.
- Implement DC blocker, configurable voice-band filter, and clipping statistics. Verify filter frequency response with synthetic tones.
- Implement a basic spectral or adaptive noise reduction baseline; estimate noise only under documented conditions. Preserve intelligibility and report introduced delay.
- Add RMS activity detection with hysteresis and hangover; optionally compare to an existing VAD.
- Produce enhanced WAV output and per-window diagnostics (RMS, estimated noise floor, clipping count, active speech).
- Optional offline speech recognition on consenting test speech using a local engine. Keep it outside the real-time hot path.
- Audio callback must not block, allocate, write files, or log synchronously. Use bounded preallocated queues, worker threads and counters for dropped samples/overruns.
- Enumerate capture devices and allow explicit input selection. Record the selected device, sample rate and channel count. Report an unavailable input as an error.
- Do not present microphone level as calibrated RF signal strength or infer transmission range solely from it.

## 9. CLI and outputs

Proposed interface (commands become acceptance tests once implemented):

```bash
radiolink-dispatch init --db a.db --session trial-01 --station A
radiolink-dispatch init --db b.db --session trial-01 --station B
radiolink-dispatch open --db a.db
radiolink-dispatch open --db b.db --listen 127.0.0.1:7654
radiolink-dispatch export --db a.db --out a-bundle/
radiolink-dispatch import --db b.db --from a-bundle/
radiolink-dispatch sync --db a.db --peer 127.0.0.1:7654
radiolink-simulator run --scenario configs/interrupted-sync.json --seed 42 --trace results/sync.json
radiolink-simulator replay --trace results/sync.json
radiolink-simulator minimize --trace results/failure.json --out results/reduced.json
radiolink-voice compare --reference fixtures/source.wav --received fixtures/received.wav --out results/call/
radiolink-voice compare --db a.db --request A-17 --utterance original --out results/review/
radiolink-voice replay --session results/call/
```

- The interactive dispatch view supports recording, read-back, review, correction, confirmation and clip selection. Run the two open commands in separate terminals. For the bundle example, close both views before exporting and importing. For live sync, keep station B open and run sync from a third terminal. On two computers, use station B's LAN address for both the listener and peer.
- Provide a documented failing test fixture for the minimization example. Voice comparison accepts a linked pair from the log or two files with matching metadata when available. Report missing clips without changing request status.
- JSON output includes schema version, mode, timestamp, build version, configuration, counts and metric units where applicable. Include the seed for simulated runs. Exclude runtime metadata from replay equality checks.
- CLI returns nonzero for invalid config, malformed data or I/O failure.
- Local real-time viewing is optional; initially use textual diagnostics and offline PNG plots.
- No command opens or controls a PTT, serial radio control interface, or RF transmitter.

## 10. Repository layout

```
radiolink/
  CMakeLists.txt
  CMakePresets.json
  README.md
  docs/{architecture,dispatch,sync,hardware,experiments,replay,limitations}.md
  include/radiolink/
  apps/{dispatch,simulator,voice-debugger}/
  src/{core,store,sync,audio,dsp,compare,replay}/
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
| Local recovery | Kill the process before and after commit. Verify that a partial transaction is absent and a confirmed save survives restart. |
| Duplicate import | Import the same bundle twice and retry after a lost acknowledgement. Verify one copy of every event. |
| Convergence | Exchange independent edits in different orders. Verify equal histories and review status after both stations receive all events. |
| Conflict resolution | Preserve competing corrections and reject stale confirmations. Resolve both branches explicitly and verify the result on both stations. |
| Audio recovery | Interrupt capture and transfer. Flag incomplete clips, preserve completed clips and verify checksums on retry. |
| Simulation | Run seeded scenarios against the production sync libraries. Check invariants after each event and verify convergence after reconnection. |
| Trace reduction | Reproduce a known test fault, shorten its trace and verify the same invariant fails on replay. |
| Alignment | Test known offsets, unequal sample rates and clock drift. Target median alignment error below 20 ms on clean synthetic pairs with distinct speech regions. |
| Missing speech | Inject leading, middle and trailing gaps into active speech. Measure precision, recall and boundary error against labelled intervals. Include intact pairs and silence to measure false alarms. |
| Uncertainty | Ambiguous repeated phrases, unrelated recordings and capture drops produce explicit uncertainty. |
| Replay | Repeat a saved call and interrupted sync trace offline. Verify identical decisions and counts. Change one input or expected event and verify rejection or a divergence report. |
| Audio | Filter response agrees with analytical expectation; no NaN/Inf on silence/clipping |
| DSP quality | Compare raw and processed audio on paired synthetic recordings; report SNR change and artifacts, not a fabricated improvement |
| Real-time | Target zero overruns in a 10-minute 48 kHz run on user's Ubuntu system; record actual CPU, latency and drops |
| Safety | Manual speech only, explicit hardware checklist and consent checks for recording and sharing |
| Quality | Unit/integration tests and sanitizer builds pass; reproducible benchmark report |

Report sync completion time, retry counts, duplicate imports, recovery time and trace length before and after reduction. For voice tests, report sample counts, detection accuracy and latency against labelled fixtures. Distinguish measured results from targets.

## 12. Milestones and implementation order

1. **Dispatch foundation** — Set up shared CMake targets, local SQLite storage and the interactive request and read-back workflow. Test recovery after a crash.
2. **Two-station exchange** — Implement bundle import and export, conflict review and repeatable merges. Publish the first demo with two local database files.
3. **Network synchronization** — Add local peer transfer, retry and restart recovery. Test a disconnected session with two app instances.
4. **Network simulator** — Add fault injection, deterministic replay, invariant checks and trace reduction using the same sync code. Demonstrate an interrupted transfer.
5. **Audio capture** — Attach microphone clips, handle interrupted recordings and validate clip transfer. Run the live dispatch trial after H0.
6. **Voice debugger** — Compare paired fixtures, then link recordings to dispatch entries. Add alignment, timeline export and replay. Run the two-room trial if both computers are available.
7. **Validation and portfolio** — Run tests, sanitizers and benchmarks. Document setup, measured results and limitations.

### SWE internship demo

Disconnect both stations. Operator A requests 15 bottles under ID A-17. Operator B reads back 50. Save the dispute, restart one station and interrupt the first sync. Retry twice. Show one request with both accounts and an unresolved discrepancy. Record a corrected read-back, confirm it and verify both histories agree.

Replay the interruption in the simulator. Show a reduced trace for a known test fault. Open the original utterance in the voice debugger and compare both recordings. If the speech was clear, explain why the operator still needed to check the quantity.

## 13. Definition of done

A fresh Ubuntu checkout builds all three tools and runs the test suite. A reviewer can run the dispatch demo with two local instances, reproduce and reduce a sync failure, and compare and replay a WAV pair on one laptop. Document the live trial with consenting participants after H0, or record the blocker and provide the fixture demo. Include a short recording or walkthrough and reproducible measurements.

## 14. Codex handoff instructions

Read this file as the project contract. Inspect the existing workspace and AGENTS.md first. When implementation is requested, start with the dispatch foundation. Do not push, buy equipment, create external accounts or transmit RF. Keep software milestones independent of hardware. Maintain docs/status.md with completed work, decisions, tests, blockers and next commands. Follow the user's repository instructions for tests and version control. Report commands and results accurately. Ask before any paid dependency, hardware modification or action beyond the defined experimental scope. Do not claim physical validation until the owner supplies actual test evidence.
