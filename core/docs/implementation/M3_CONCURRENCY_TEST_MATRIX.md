# M3 — matrix pengujian aktual

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

Run final: 169/169 Vitest PASS, 5/5 Playwright PASS, 0 gagal/pending/flaky. 47 assertion M3 + 122 regresi Phase 2. Database nyata: PostgreSQL 18.6 on x86_64-windows, compiled by msvc-19.44.35228, 64-bit; mock_database=false. Tiap file integration runtime membuat cluster/port/kredensial QA terisolasi, menerapkan migrasi dan seed metadata; cluster dihentikan setelah test. Tidak memakai database peserta.

## Hasil setiap assertion M3

| Test aktual | File di tests/ | Status | Durasi ms |
|---|---|---|---:|
| M3-D01 persisted assignment has three unique core modes/scenarios and two separate probe variants | integration/runtime-core.test.ts | PASSED | 79.6 |
| M3-C01 simulated artifacts follow every required onboarding guard; illegal stage evidence is rejected | integration/runtime-core.test.ts | PASSED | 156.2 |
| M3-D02 prepare/start once and preserve deadline and initial hash on refresh | integration/runtime-core.test.ts | PASSED | 247.8 |
| M3-E01 atomic first HUMAN submit integrates unchanged validator, stores immutable original and no client ground truth | integration/runtime-core.test.ts | PASSED | 214.1 |
| M3-E02 incomplete plan closes first submit with success zero, rather than retry feedback | integration/runtime-core.test.ts | PASSED | 210.4 |
| M3-E03 complete constraint violation is a recorded failure, never a technical missing default | integration/runtime-core.test.ts | PASSED | 183.9 |
| M3-F01 committed event streams, state hashes and server event sequence replay consistently | integration/runtime-core.test.ts | PASSED | 211.7 |
| M3-F06 additive migration 001 + 002, idempotent up, M3-only down and re-up preserve foundation | integration/runtime-migration.test.ts | PASSED | 321.7 |
| M3-A01 exact N30 source, 90 core margins, templates and documented 16/14 imbalance | integration/runtime-safety.test.ts | PASSED | 4.1 |
| M3-B01 fixed test seed reproduces unbiased Fisher–Yates permutation and provenance | integration/runtime-safety.test.ts | PASSED | 1.8 |
| M3-B02 thirty simultaneous assignments consume each slot once; thirty-first fails and withdrawal never recycles | integration/runtime-safety.test.ts | PASSED | 536.6 |
| M3-B03 simultaneous retries of one participant produce one assignment/session; pilot/main remain separate | integration/runtime-safety.test.ts | PASSED | 70.6 |
| M3-C02 entire 20-stage lifecycle requires linked TLX evidence and keeps probe outcomes separate | integration/runtime-safety.test.ts | PASSED | 923.8 |
| M3-C03 negative consent/ineligible evidence closes without invented outcomes: eligible=false | integration/runtime-safety.test.ts | PASSED | 54.5 |
| M3-C03 negative consent/ineligible evidence closes without invented outcomes: eligible=true | integration/runtime-safety.test.ts | PASSED | 53.4 |
| M3-C04 failed comprehension evidence cannot advance or start a trial | integration/runtime-safety.test.ts | PASSED | 118.6 |
| M3-E04 concurrent different submit commands accept exactly one original closure/report/event | integration/runtime-safety.test.ts | PASSED | 211.5 |
| M3-E05 simultaneous same-command retries and lost ACK return identical receipt; changed payload is audited | integration/runtime-safety.test.ts | PASSED | 198.7 |
| M3-E06 stale save is rejected; concurrent save/final closes one consistent committed revision | integration/runtime-safety.test.ts | PASSED | 244.6 |
| M3-D03 deadline exact boundary is explicit: AT_OR_BEFORE | integration/runtime-safety.test.ts | PASSED | 218.9 |
| M3-D03 deadline exact boundary is explicit: STRICTLY_BEFORE | integration/runtime-safety.test.ts | PASSED | 183.4 |
| M3-D04 simultaneous overdue submit/timeout/retry close once without human FINAL_SUBMIT | integration/runtime-safety.test.ts | PASSED | 208.4 |
| M3-D05 accepted submit then retry versus later timeout preserves human outcome and receipt | integration/runtime-safety.test.ts | PASSED | 211.9 |
| M3-D06 real PostgreSQL lock wait crosses deadline; eligibility uses post-lock clock, not request arrival | integration/runtime-safety.test.ts | PASSED | 2049.6 |
| M3-H01 new runtime and database connection restore committed state, assignment, deadline and receipt | integration/runtime-safety.test.ts | PASSED | 266.0 |
| M3-H02 duplicate tab is read-only; expired lease changes epoch and rejects old writer | integration/runtime-safety.test.ts | PASSED | 192.0 |
| M3-H03 interruption holds writes, records unknown activity and never extends deadline; reconnect expires offline trial | integration/runtime-safety.test.ts | PASSED | 234.3 |
| M3-H04 clock regression records uncertainty and blocks mutation without inventing elapsed activity | integration/runtime-safety.test.ts | PASSED | 197.6 |
| M3-H05 withdrawal closes running trial as missing, retains assignment and marks unstarted trials | integration/runtime-safety.test.ts | PASSED | 179.4 |
| M3-H06 technical abort is missing; later technical exception cannot overwrite an accepted outcome | integration/runtime-safety.test.ts | PASSED | 364.7 |
| M3-H07 withdrawal after expired deadline preserves legitimate timeout rather than rewriting missing | integration/runtime-safety.test.ts | PASSED | 191.7 |
| M3-F02 injected AFTER_SUBMISSION_INSERT fault rolls back entire closure, event and receipt; uncertainty audit survives | integration/runtime-safety.test.ts | PASSED | 186.4 |
| M3-F02 injected AFTER_VALIDATOR_REPORT_INSERT fault rolls back entire closure, event and receipt; uncertainty audit survives | integration/runtime-safety.test.ts | PASSED | 189.5 |
| M3-F02 injected AFTER_DOMAIN_EVENT fault rolls back entire closure, event and receipt; uncertainty audit survives | integration/runtime-safety.test.ts | PASSED | 215.3 |
| M3-F02 injected BEFORE_RECEIPT fault rolls back entire closure, event and receipt; uncertainty audit survives | integration/runtime-safety.test.ts | PASSED | 203.7 |
| M3-F03 revision insert fault cannot leave an orphan revision or advanced pointer | integration/runtime-safety.test.ts | PASSED | 175.7 |
| M3-F04 database forbids immutable edits/deletes, reassignment, timer reset, reopening and orphan terminal state | integration/runtime-safety.test.ts | PASSED | 162.8 |
| M3-F05 event verifier rejects payload/hash/sequence tampering | integration/runtime-safety.test.ts | PASSED | 153.6 |
| M3-G01 actor/mode/scenario/event forgery, missing human confirmation and cross-session trial are rejected | integration/runtime-safety.test.ts | PASSED | 310.3 |
| M3-G02 test capabilities require isolated test mode; production runtime cannot be constructed | integration/runtime-safety.test.ts | PASSED | 0.4 |
| M3-G03 protected API authorizes own session, hides test artifacts/ground truth and redacts credentials | integration/runtime-safety.test.ts | PASSED | 406.4 |
| M3-G04 runtime routes absent by default/production, production flag fails closed and rate limit is bounded | integration/runtime-safety.test.ts | PASSED | 198.8 |
| M3-I02 changed runtime source is held and audited; diagnostic recovery cannot silently score with a different manifest | integration/runtime-safety.test.ts | PASSED | 250.9 |
| M3-H08 stale revision while running is rejected without changing the latest committed plan | integration/runtime-safety.test.ts | PASSED | 226.5 |
| M3-D07 immediately before/after deadline uses server time under AT_OR_BEFORE | integration/runtime-safety.test.ts | PASSED | 395.3 |
| M3-D07 immediately before/after deadline uses server time under STRICTLY_BEFORE | integration/runtime-safety.test.ts | PASSED | 392.2 |
| M3-I01 preserved protocol, Phase 1/2 reports, historical migration, validator and contracts retain baseline SHA-256 | integration/runtime-safety.test.ts | PASSED | 5.3 |

## Kekuatan dan batas evidence concurrency

- B02: 30 concurrent request, satu merupakan retry slot awal +29 participant baru; semua 30 slot tersimpan unik, ke-31 ditolak, withdrawal tidak recycle. B03: 10 request participant sama menghasilkan satu assignment/session. pg row/advisory locks dan unique constraints asli, tidak mock.
- E04: dua command final berbeda serentak, tepat satu fulfilled/closure/report/FINAL_SUBMIT. E05: command identik serentak memberi receipt identik; changed payload reuse diaudit. E06: save dan final serentak mengunci snapshot satu revision committed; bila save menang, submit revision lama ditolak dan final baru eksplisit diperlukan.
- D04: submit/sweep/retry berjalan serentak setelah deadline; hanya satu SYSTEM timeout dan tidak ada FINAL_SUBMIT. D05: accepted retry bersamaan sweep sesudah deadline tidak menimpa hasil.
- D06: transaksi eksternal menahan session row lock; submit menunggu; pg_sleep melampaui deadline asli; post-lock server clock menolak final. Ini uji contention PostgreSQL sesungguhnya, bukan hanya fake-clock comparison.
- D03/D07: server-side test clock terisolasi menguji exact/-1/+1 ms untuk ≤ dan <. Production/development tidak dapat memasang clock ini. Clock hanya untuk boundary deterministik; lock/uniqueness tetap DB nyata.
- F02/F03: fault hook internal khusus test membuktikan rollback setelah revision/submission/report/event dan sebelum receipt; original outcome tidak pernah partially committed.
- H01: rekonstruksi instance service + koneksi DB baru memulihkan assignment/deadline/revision/receipt. Tidak menjalankan OS crash, power loss, atau restore backup. H02: secondary tab dan pergantian epoch; H03: offline timeout/hold; H04: clock uncertainty.

## Perintah dan status

~~~powershell
node node_modules/vitest/vitest.mjs run tests/integration/runtime-core.test.ts tests/integration/runtime-safety.test.ts
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
node --import tsx scripts/verify.ts
~~~

Run terarah awal: 42/42 assertion sebelum tambahan migration/version/boundary tests. Run intermediate sesudah tambahan tests: 169/169 Vitest PASS tetapi browser 4/5, karena Vite siap sebelum API (ECONNREFUSED). Bukti gagal dipertahankan di artifacts/phase3-startup-failure. Perbaikan: Playwright menunggu /api/health melalui proxy, sehingga frontend DAN API harus siap; assertion lama tidak dilonggarkan. Run final yang menjadi dasar tabel di atas adalah full verify setelah perbaikan. Raw results: artifacts/phase3/verification.json, vitest-results.json, playwright-results.json dan m3-postgres-evidence.json. [Snapshot portabel](PHASE3_VERIFICATION_RESULTS.json) menyimpan command, status, timestamp dan assertion aktual. Baseline awal 122+5 disimpan terpisah; seluruh 122 assertion lama juga PASS dalam suite final.

Belum dijalankan: perangkat Android/iOS nyata, real participant gestures/network suspend, full crash/power-loss/backup restore, distributed rate limiting, production penetration/load test, independent two-person scoring review, pilot/power. Status ini tidak menghalangi penerimaan lingkup software M3 tetapi menghalangi main-study readiness.
