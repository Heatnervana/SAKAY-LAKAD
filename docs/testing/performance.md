# Performance and mobile-data budgets

Proposal D32: initial engineering gates, not measured performance claims. Revisit only through an explicit decision with recorded device evidence; do not quietly loosen a failing threshold.

## Measurement conditions

Use release-optimized builds without Metro/debug overlays, with bundled fonts/assets. Record source commit, binary hash, runtime, device/OS, storage free space, battery/thermal state, server region and network shaping. Development-mode overhead is unsuitable for release comparisons. [React Native performance](https://reactnative.dev/docs/performance).

Measure both physical-device classes from the [device matrix](devices-accessibility.md). Use 20 runs per timing/profile, report median and nearest-rank p95 (19th sorted sample), plus failures and raw timings. Cold means terminated process with persisted saves retained; separately report first installation. No runs are discarded without a recorded setup fault.

| Network | Controlled profile |
| --- | --- |
| Baseline | 10 Mbps down / 2 Mbps up, 80ms RTT, no induced loss. |
| Weak | 1 Mbps down / 256 Kbps up, 400ms RTT, 2% induced packet loss. |
| Offline/unknown | Radios disabled or requests blocked; separately test unknown connectivity and a blackholed connection. |

Use 20 fictional pilot places and a separate 5,000-place query fixture. Saved storage has up to 100 routes/20 MiB text and 100 MiB images; private storage uses the existing 50-draft/20 MiB limits. Include maximum valid legs/text and distinguish count limits from byte limits.

## Budgets

| ID / measure | Gate and start/end |
| --- | --- |
| P01 Offline cold launch | p95 ≤2s from process launch to usable Saved list; route tap→all essential directions p95 ≤500ms. Zero app-controlled requests. |
| P02 Explore/search | First usable result list p95 ≤3s baseline/6s weak; search p95 ≤1.5s/3s from final keystroke, including debounce, to matching results. Tiles do not block list readiness. |
| P03 Text save | Save tap→committed-complete p95 ≤2s baseline/8s weak for nominal ≤256 KiB snapshots; ≤4s/15s for largest valid ≤1 MiB payloads. Exclude optional photos; report each cohort separately. |
| P04 Data | Typical complete snapshot ≤256 KiB; largest valid snapshot ≤1 MiB, uncompressed. First 20-card JSON page ≤128 KiB. Never truncate required directions to meet a budget. |
| P05 Maps/photos | Initial visible map+image transfer ≤3 MiB on a fixed viewport with cold caches; repeat view ≤256 KiB absent changed assets. Record bytes separately from JSON; provider/cache selection remains a Phase 8 gate. |
| P06 Memory | Peak ≤350 MiB: Android PSS/iOS physical footprint, recorded separately. After warm-up, 20 identical Explore→route→Saved cycles add ≤20 MiB settled memory; no crash/OS memory termination. |
| P07 Responsiveness | Primary tap feedback p95 ≤100ms; during a fixed 30s timeline scroll, ≤5% of 60Hz frames exceed 33.3ms. Record trace and dropped-frame metric. |

Required data completeness wins over size targets; exceeding a budget triggers investigation/design review, not silent rejection of valid content. Optional photos use their disclosed download size and never delay text completion. Test interrupted transfer/cancellation for unnecessary bytes.

Use bounded backend load, fixed queries and query plans; do not benchmark shared public tiles or exhaust production quotas. A missing profiler/network rig is missing evidence, not a pass.
