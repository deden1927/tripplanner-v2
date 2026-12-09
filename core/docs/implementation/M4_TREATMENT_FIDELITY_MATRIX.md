# M4 — fidelity perangkat lunak dan review tersisa

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

Hasil di bawah adalah **software invariant checks dengan fixtures sintetis**, bukan hasil penelitian atau bukti kesetaraan difficulty manusia.

| Invariant | Evidence aktual | Status |
|---|---|---|
| Facts katalog sama A/B/C | M4-F01 tiap mode membandingkan public projection | PASS |
| C1–C5/validator identik | Validator SHA-256 unchanged; regresi 52 validator tests + runtime outcome tests | PASS |
| A tanpa usulan/auto action | M4-C01 server rejection; 3 viewport A tanpa panel | PASS |
| B Accept eksplisit | M4-D02 concurrent retry satu commit/receipt; 3 viewport B | PASS |
| B Reject tidak mutate | M4-D01 + browser membandingkan full plan sebelum/sesudah | PASS |
| B manual edit tersedia | Shared editor/reducer; no forced accept; manual A/C workflow executable | PASS software; reviewer usability diperlukan |
| Same-state B/C policy | M4-F02 tiap node empty trajectory S1/S2/S3; mode tidak masuk key | PASS untuk classes yang diuji |
| Core no seeded error | Policy source bukan injection/validator; 3 independent positive trajectory evaluations | PASS fixtures; exhaustive arbitrary-state audit belum selesai |
| C benar-benar server executes | M4-E01 revision actor AGENT, committed feed; browser C flows | PASS |
| Pause/Takeover efektif | M4-H01/H02 real PG races; E01 permanent takeover | PASS |
| Human correction tidak tertimpa | M4-E02/H03; browser C sesudah takeover memilih opsi manual dan refresh | PASS |
| Human final identik | M4-H04/H05 + semua mode browser final; AGENT credential regresi ditolak | PASS |
| First-final immutable/lost ACK | Regresi M3, M4-H04/G02 dan UI-G01/C02 | PASS |
| Ground truth tidak bocor | Public allowlist, result-before-close 403, source paths 403, production bundle boundary | PASS checks yang dijalankan |
| Deadline tidak reset | Semua mode refresh + actual G04 service restart | PASS |
| Tidak silently restart agent | Visibility expiry/recovery/server restart pause; G01/UI-G03 | PASS emulation/server tests |

**RESEARCHER DECISION REQUIRED.** Review D11 untuk reachable-state coverage/nominal vs actual latency/branching dan authority wording; D09 untuk physical device/scroll/readability/accessibility; D01/D02 untuk final metadata semantics dan pack difficulty; D03/D05 untuk interruption/timeout; D08/D13 untuk instrumen/disclosure. Independent two-person review belum dilakukan. Shared UI tidak membuat waiting/review opportunity B/C identik secara empiris. Tidak mengeklaim semua output untuk setiap arbitrary human state telah dipravalidasi atau policy study-ready.
