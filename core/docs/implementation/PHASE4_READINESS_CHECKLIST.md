# Phase 4 — acceptance dan readiness

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**PASS — local development prototype only.** Main study/pilot: **BLOCKED**. Physical smartphone: **REAL DEVICE TEST — NOT RUN**. Phase 5 development dapat dimulai setelah instruksi eksplisit baru; belum dimulai.

| Acceptance | Status | Evidence |
|---|---|---|
| Frontend berjalan lokal | PASS dalam scope software lokal | Live health/proxy dan 15 E2E |
| Backend berjalan lokal | PASS dalam scope software lokal | API health/ready, actual restart G04 |
| PostgreSQL lokal | PASS dalam scope software lokal | QA 55433; pg/Kysely real integration dan E2E |
| Tidak bergantung cloud | PASS dalam scope software lokal | Local policy/assets; all observed browser HTTP same-origin |
| Startup reproduksibel | PASS dalam scope software lokal | start/check/stop/restart aktual, tracked ownership |
| Default hanya loopback | PASS dalam scope software lokal | Tiga listener 127.0.0.1 |
| LAN memerlukan opt-in | PASS dalam scope software lokal | Config/host guard dan start-lan; phone execution NOT RUN |
| Backend/database tidak public | PASS dalam scope software lokal | Listener evidence dan literal host constraints |
| Regresi M3 tetap PASS | PASS dalam scope software lokal | 169 tests +5 foundation E2E |
| Shared TripPlanner UI | PASS dalam scope software lokal | 13 views/panels, same factual components |
| A manual works | PASS dalam scope software lokal | C01 dan full manual C02 browser |
| B Accept/Reject works | PASS dalam scope software lokal | D01/D02 +3 viewport flows |
| C execution works | PASS dalam scope software lokal | E01/E02 +3 viewport flows |
| Pause/Resume/Takeover authoritative | PASS dalam scope software lokal | H01/H02 real row-lock races dan browser |
| Katalog fakta sama | PASS dalam scope software lokal | F01 compares public projection |
| Lima constraints sama | PASS dalam scope software lokal | Same M2 pack/rules dan server evaluator |
| Validator unchanged | PASS dalam scope software lokal | SHA-256 +52 regression evaluator tests |
| Tidak hidden ground-truth leakage | PASS dalam scope software lokal | Projection, result guard, source/prod boundaries |
| Final selalu HUMAN | PASS dalam scope software lokal | M3 role/confirmation; H04/H05; browser final |
| First submission immutable | PASS dalam scope software lokal | M3 constraints/receipts dan H04 |
| Refresh/reconnect preserve | PASS dalam scope software lokal | All mode refresh, UI-G01/G03/G04 |
| Synthetic harness works | PASS dalam scope software lokal | Isolated marker/database + typed simulations |
| Real PG integration PASS | PASS dalam scope software lokal | M3 concurrency +17 M4 integration |
| Local browser E2E PASS | PASS dalam scope software lokal | 5 foundation +15 M4 |
| Mobile viewport PASS | PASS dalam scope software lokal | 360/390/430 portrait/touch; no overflow, target size |
| Tidak live LLM | PASS dalam scope software lokal | Versioned scripted policy, no API/model call |
| Tidak participant data | PASS dalam scope software lokal | Synthetic flags/labels/QA database |
| Main study disabled | PASS dalam scope software lokal | Flags/schema/config guards |
| Keputusan traceable | PASS dalam scope software lokal | D01–D16 OPEN; pinned source/policy/manifest |
| Exact evidence tercatat | PASS dalam scope software lokal | Raw artifacts, JSON snapshot, test matrix |

Final: 191/191 Vitest, 5/5 foundation E2E, 15/15 M4 E2E, 10/10 verify checks; 45 preserved hashes identik. [Matrix](M4_LOCAL_TEST_MATRIX.md) dan [JSON](PHASE4_VERIFICATION_RESULTS.json) memuat hasil aktual. URL live saat pemeriksaan: http://127.0.0.1:5174/planner.

**Batas acceptance:** optional LAN support adalah configuration/script/security boundary, bukan klaim phone/Wi-Fi nyata. Android Chrome/iOS Safari, real background/lock, LAN/firewall, full accessibility/performance/load/security/power-loss/backup restoration dan independent two-person review NOT RUN. Policy exhaustive arbitrary-state qualification PARTIAL. Full consent/TLX/behavioral telemetry/oversight faults di luar M4. Main-study freeze, recruitment dan empirical validity tetap BLOCKED oleh keputusan dan approvals.

Jangan memperlakukan test fixtures sebagai temuan, mengganti core/probe allocation atau memberi approval otomatis. Semua original first-submit dan scientific source tetap dipertahankan. Berhenti pada Phase 4.
