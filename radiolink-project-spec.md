# RadioLink — Custom Radio Communication and DSP Framework

**Version:** 1.0 · **Date:** 2026-12-30 · **Status:** Proposed / ready for software implementation  
**Owner:** Zayaan · **Implementation handoff:** Codex  
**Platform:** Ubuntu Linux, C++20, two Pofung CT23-GF1 FRS handheld radios

## 1. Executive summary

Build a native C++ communications research framework that turns text into an audio waveform, recovers packets from imperfect audio, measures transport reliability, and improves the quality of received voice. Implement the essential modem, protocol, and streaming DSP components rather than wrapping a finished radio modem. Deliver a reproducible simulator, command-line tools, benchmark reports, and a real handheld-radio receive/voice demonstration.

The project combines systems programming, networking, digital signal processing, statistical experimentation, and hardware integration. It should function fully without the radios arriving; physical experiments are a later, conditional milestone.

## 2. Objectives and non-goals

### Objectives

- Implement a portable binary packet codec and a streaming audio modem.
- Build a simulated unreliable point-to-point link with controlled impairments.
- Implement reliable delivery semantics, error detection, and optional forward error correction in the simulator/wired test environment.
- Develop real-time audio ingestion, filtering, voice activity detection, and offline analysis.
- Measure correctness, bit error rate (BER), packet error rate (PER), goodput, latency, CPU utilization, memory, and audio quality.
- Demonstrate reception of authorized test voice from the user's unmodified CT23-GF1 radios.
- Package the result as a documented, reproducible open-source-style engineering project.

### Non-goals

- No custom transmitting hardware, RF power changes, external antenna modifications, frequency unlocking, or interception of private third-party traffic.
- No claim of software-defined RF reception: these radios expose ordinary demodulated audio at best, not confirmed raw IQ or RSSI.
- No automated over-the-air packet forwarding, acknowledgements, mesh networking, encryption, or arbitrary modem transmissions on FRS.
- No mandatory GPU, cloud service, paid subscription, or extra hardware purchase.
- No emergency-grade reliability claims.

## 3. Hardware and regulatory boundary

Known from the Canadian retailer's description: two 22-channel FRS handhelds, VOX, scanning, weather reception, rechargeable power and USB-C charging. The actual Temu units have not been inspected. USB-C must be treated as charging-only unless documentation and testing establish another interface. Accessory audio jack, pinout, line levels, chipset and certification ID are unverified.

**Hardware gate H0 (on arrival):**

1. Photograph labels and record model, serial/board revision if visible, and Canadian IC/ISED certification number. Verify certification against ISED's Radio Equipment List before any on-air test.
2. Read the included manual and identify whether supported audio accessories exist. Do not connect unknown pins or use improvised electrical connections.
3. Test basic manual voice communication only after confirming certification; use a clear shared FRS channel, brief transmissions and consent of both participants.
4. Use the computer microphone to capture Radio B's speaker while Radio A sends a spoken test phrase. Start at comfortable volume to avoid clipping. This is sufficient for the initial hardware demonstration.
5. If a documented audio accessory and appropriate isolated interface exist, compare it against acoustic capture. Never treat a speaker-level output as a safe line-level input without checking specifications.

Canadian RSS-210 Annex E restricts non-voice FRS/GMRS emissions, requires user initiation for permitted digital text/location data, limits typical transmissions to one second and one per thirty seconds, and prohibits scrambling and store-and-forward packet operation. **This project intentionally never emits its custom modem waveform through the CT23-GF1.** The digital stack, retries and FEC are demonstrated in simulation, files, wired audio, or isolated acoustic experiments with no radio transmitting. Actual radios are used only for lawful manual voice and its receive-side analysis. A future RF data experiment requires separate authorization, equipment suitability and regulatory review; it is not part of this specification.

Keep one radio unmodified as a reference and for ordinary use. Do not record strangers' communications; use original test speech and consenting participants. Weather reception is optional and not required.

References:
- ISED RSS-210, Annex E: https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/devices-and-equipment/radio-equipment-standards/radio-standards-specifications-rss/rss-210-licence-exempt-radio-apparatus-category-i-equipment
- ISED REL: https://ised-isde.canada.ca/site/certification-engineering-bureau/en/wireless-program/radio-equipment-list-rel
- Canadian product listing: https://baofengradio.ca/products/ydc-tech-pofung-ct23-gf1-walkie-talkie-frs-handheld-rechargeable-2-way-radio-22-channel-vox-two-way-radios2-pack-noaa-built-in
- Manual index: https://baofengradio.ca/pages/support-download

## 4. Architecture

```mermaid
flowchart LR
    U[CLI message] --> P[Packet codec and link state machine]
    P --> M[Modulator]
    M --> W[WAV / simulated channel / isolated wired audio]
    W --> R[Streaming receiver and synchronizer]
    R --> D[Demodulator / FEC / CRC]
    D --> L[Delivery and metrics]
    V[Manual radio voice / microphone / WAV] --> A[Audio capture]
    A --> F[DSP pipeline]
    F --> O[Enhanced audio / VAD / analysis]
    R --> B[Benchmark recorder]
    L --> B
    F --> B
```

Separate the two paths explicitly. The modem output must never bind to a radio transmission or PTT interface. The voice path can ingest real radio audio without controlling any transmitter.

### Modules

| Module | Responsibilities |
|---|---|
| core | Types, logging, configuration, endian-safe binary utilities |
| packet | Frame serialization, parsing, CRC, lengths, version validation |
| modem | Waveform generation, synchronization, demodulation, optional FEC |
| sim | Deterministic impairment model; virtual clock; loss, latency, corruption |
| link | Sequence tracking, retries, duplicate suppression, delivery events |
| audio | WAV I/O, PortAudio backend, bounded sample queues |
| dsp | DC removal, bandpass, noise estimation, gain control, VAD |
| bench | Repeatable scenarios, metrics, CSV/JSON exports |
| cli | Commands, diagnostic output, configuration validation |

## 5. Proposed technology choices

- C++20, CMake, Ninja, GCC or Clang; Linux first.
- Python 3 for plots and experiment orchestration only; core data path in C++.
- PortAudio (optional real-time audio backend), libsndfile or a small verified PCM WAV implementation, FFTW or an equivalent FFT library for spectral analysis.
- Catch2 or GoogleTest; CTest; sanitizers (ASan, UBSan, TSan in separate builds).
- Use standard library RAII, std::span, chrono, jthread and bounded queues. Avoid unnecessary dependencies and thread creation per packet.
- Start CPU-only. Optional HIP/CUDA experiment only if profiling identifies a real batch-processing bottleneck and CPU/GPU numerical equivalence can be tested.

Codex must check installed versions and document dependencies; do not assume the latest version or introduce a package manager without justification.

## 6. Modem and protocol requirements

All transmission-like operations in this section are local simulation/file/wired-audio experiments, not FRS radio transmission.

### Packet contract

Define protocol v1 with explicit wire byte order (big endian), strict maximum sizes and bounds checking. Suggested frame:

| Field | Size | Notes |
|---|---:|---|
| version | 1 byte | Must equal 1 |
| type | 1 byte | DATA, ACK, test-only CONTROL |
| source ID | 2 bytes | Local experimental endpoint |
| destination ID | 2 bytes | Local experimental endpoint |
| sequence | 4 bytes | Wrap rules documented |
| payload length | 2 bytes | 0–128 bytes for v1 |
| payload | variable | UTF-8 text or bytes |
| CRC | 4 bytes | CRC-32/ISO-HDLC over header and payload |

The audio framing layer adds a known synchronization preamble and a frame marker before the encoded bytes. Its exact symbol sequence, bit order, waveform parameters and test vectors belong in docs/protocol.md and must match implementation. Reject unknown types, invalid length, unsupported version and CRC failure. Never allocate based solely on an untrusted length.

### Physical/audio layer

- Begin with binary audio frequency-shift keying (2-FSK) in the simulator at a conservative configurable symbol rate and 48 kHz PCM mono; choose tones within the laboratory audio path after initial tests.
- Use a phase-continuous generator, deterministic preamble, correlation-based synchronization and a Goertzel or matched-filter detector.
- Support configurable chunk sizes; decoder must tolerate split preambles/frames and arbitrary stream boundaries.
- Add timing/frequency-offset experiments and optional Hamming or another documented block code only after the uncoded baseline works. CRC remains an independent integrity check.
- Compute BER against known emitted bits, PER against sent frames and false detections against noise-only inputs. Store sample rate, configuration and random seed.

### Link layer (simulator only)

Start with stop-and-wait delivery; model endpoint state, sequence number, ACK, timeout, bounded retry count, duplicate handling and failure completion. Use an injectable monotonic virtual clock and deterministic event scheduling. Handle loss of either DATA or ACK, reorder/duplicate events, sequence wrap and timeout. Document exactly-once delivery within the explicitly bounded session/deduplication model; do not claim distributed exactly-once guarantees after restarts.

Adaptation is a stretch goal: compare modulation or FEC settings across simulated channel conditions, using a fixed baseline and paired random seeds.

## 7. Streaming voice DSP requirements

- Normalize incoming samples to a documented float representation; preserve original input for A/B playback.
- Implement DC blocker, configurable voice-band filter, and clipping statistics. Verify filter frequency response with synthetic tones.
- Implement a basic spectral or adaptive noise reduction baseline; estimate noise only under documented conditions. Preserve intelligibility and report introduced delay.
- Add RMS activity detection with hysteresis and hangover; optionally compare to an existing VAD.
- Produce enhanced WAV output and per-window diagnostics (RMS, estimated noise floor, clipping count, active speech).
- Optional offline speech recognition on consenting test speech using a local engine. Keep it outside the real-time hot path.
- Audio callback must not block, allocate, write files, or log synchronously. Use bounded preallocated queues, worker threads and counters for dropped samples/overruns.
- Do not present microphone level as calibrated RF signal strength or infer transmission range solely from it.

## 8. CLI and outputs

Proposed interface (commands become acceptance tests once implemented):

```bash
radiolink encode --text "hello" --out frame.wav
radiolink decode --in frame.wav
radiolink simulate --scenario configs/awgn.json --seed 42 --out results/run.json
radiolink chat-sim --seed 42
radiolink enhance --in fixtures/voice_noisy.wav --out enhanced.wav
radiolink capture --seconds 15 --out voice.wav
radiolink benchmark --suite configs/benchmark.json --out results/
```

- JSON output includes schema version, mode, timestamp, git revision if available, machine/config metadata, seed, raw counts and metric units.
- CLI returns nonzero for invalid config, malformed data or I/O failure.
- Local real-time viewing is optional; initially use textual diagnostics and offline PNG plots.
- No command opens or controls a PTT, serial radio control interface, or RF transmitter.

## 9. Repository layout

```
radiolink/
  CMakeLists.txt
  CMakePresets.json
  README.md
  docs/{architecture,protocol,hardware,experiments,limitations}.md
  include/radiolink/
  src/{core,packet,modem,sim,link,audio,dsp,bench,cli}/
  tests/{unit,integration,fixtures}/
  configs/
  scripts/
  experiments/
  results/                 # generated; large raw audio gitignored
```

Add a license only after owner approval; separate third-party licenses. Use original/synthetic audio and no copyrighted broadcast recordings in fixtures.

## 10. Validation plan

| Test | Acceptance criterion / target |
|---|---|
| Codec | Round trips for empty and max-size payload; rejects truncated, invalid and oversized frames |
| Integrity | Golden CRC vector; corrupted protected bytes rejected; documented limitations |
| Clean modem | 1,000 seeded frames recovered without bit or packet loss in noiseless simulation |
| Stream robustness | Identical frame result across varied sample chunk boundaries |
| Impairments | Reproducible BER/PER curves across noise, offset, clipping and burst conditions |
| Reliable link | Delivery, retry, deduplication and exhaustion tested under deterministic DATA/ACK loss |
| Audio | Filter response agrees with analytical expectation; no NaN/Inf on silence/clipping |
| DSP quality | Compare raw and processed audio on paired synthetic recordings; report SNR change and artifacts, not a fabricated improvement |
| Real-time | Target zero overruns in a 10-minute 48 kHz run on user's Ubuntu system; record actual CPU, latency and drops |
| Safety | No radio PTT/control backend; no over-air modem path; explicit hardware checklist |
| Quality | Unit/integration tests and sanitizer builds pass; reproducible benchmark report |

Performance targets are proposed engineering goals, not guaranteed outcomes. Use controlled synthetic ground truth and confidence intervals for error-rate estimates; report sample counts and zero-error bounds rather than implying perfect reliability. Distinguish laboratory/audio performance from actual RF performance.

## 11. Milestones and implementation order

1. **Foundation (1–2 days):** Repo, build presets, CLI skeleton, codec and golden tests.
2. **Modem MVP (3–5 days):** WAV loopback, preamble, detector, streaming parser, baseline BER.
3. **Channel simulator and link (3–5 days):** Seeded impairments, virtual clock, stop-and-wait, loss tests.
4. **Voice DSP (3–5 days):** WAV enhancement, VAD, filter tests, optional PortAudio capture.
5. **Experiments (2–4 days):** Sweep parameters, plot BER/PER/goodput/latency, profile, reproduce.
6. **Hardware gate and demo (when delivered):** Certification check, manual voice capture, hardware results, documented limitations.
7. **Polish (1–2 days):** README, architecture diagram, short demo, CI/tests and results summary.

Timelines are illustrative working-day estimates. Do not buy accessories before hardware gate confirms a need.

## 12. Definition of done

A fresh Ubuntu checkout builds and tests with documented commands. A user can encode/decode a message, run a deterministic noisy-channel experiment and simulated reliable chat, improve and analyze a noisy voice fixture, and reproduce a benchmark report. If certified units arrive and work, demonstrate lawful manual radio voice reception through acoustic capture; otherwise mark hardware demo pending with evidence of the blocker. Include a short demo recording, actual measurements and honest limitations; no fabricated metrics.

## 13. Codex handoff instructions

Read this file as the project contract. Inspect the existing workspace and AGENTS.md first. If empty, initialize the repository locally; do not push, buy equipment, create external accounts, or transmit RF. Produce a short implementation plan and begin Milestone 1 immediately. Keep software milestones independent of hardware. Maintain docs/status.md with completed work, decisions, tests, blockers and next commands. Write tests alongside implementation, use small reviewable commits if a repository is present, and report commands/results accurately. Ask before any paid dependency, hardware modification or action beyond the defined experimental scope. Do not claim physical validation until the owner supplies actual test evidence.
