# M4 — hasil verifikasi lokal aktual

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

Baseline M3 ulang: 169/169 Vitest +5/5 browser. Final: 191/191 Vitest (169 regresi +22 baru), 5/5 foundation +15/15 M4 E2E, 0 failed/pending/skipped/flaky. Seluruh 10 check PASS. PostgreSQL 18.6 nyata, bukan mock, pada cluster test terisolasi dan persistent local QA untuk E2E.

## Command dan actual checks

~~~powershell
& .\scripts\local\start-local.ps1
& .\scripts\local\check-local.ps1
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
node node_modules/vitest/vitest.mjs run tests/unit/local-policy.test.ts tests/integration/treatments.test.ts
node node_modules/playwright/cli.js test --config playwright.m4.config.ts
node --import tsx scripts/verify.ts
~~~

Targeted first policy/DB run: 22/22 PASS. Mobile iteration: 14/14 sebelum restart test ditambahkan. G04 targeted actual restart: 1/1 PASS. Run final lengkap di bawah adalah acceptance evidence; raw JSON disalin ke artifacts/phase4. Baseline ada artifacts/phase4-baseline; [JSON portabel](PHASE4_VERIFICATION_RESULTS.json) memuat assertion dan waktu aktual.

| Check | Status | Command |
|---|---|---|
| typecheck | PASS, exit 0 | node node_modules/typescript/bin/tsc --noEmit |
| lint | PASS, exit 0 | node node_modules/eslint/bin/eslint.js apps packages database scripts tests *.ts |
| format | PASS, exit 0 | node node_modules/prettier/bin/prettier.cjs --check apps packages database scripts tests *.json *.ts *.mjs .prettierrc.json |
| build | PASS, exit 0 | node --import tsx scripts/build.ts |
| json-schema | PASS, exit 0 | node --import tsx scripts/generate-schemas.ts |
| manifest | PASS, exit 0 | node --import tsx scripts/generate-manifest.ts |
| scenario-consistency | PASS, exit 0 | node --import tsx scripts/check-scenarios.ts |
| unit-and-integration | PASS, exit 0 | node node_modules/vitest/vitest.mjs run |
| browser-smoke | PASS, exit 0 | node node_modules/playwright/cli.js test |
| local-m4-e2e | PASS, exit 0 | node node_modules/playwright/cli.js test --config playwright.m4.config.ts |

## Unit/integration M4

| Assertion aktual | Status | Durasi ms |
|---|---|---:|
| M4-A01 additive 003 migration and isolated QA marker; historical 001/002 unchanged | PASSED | 16.0 |
| M4-F01 mode A gets identical public facts and independent version, exact first-period assignment | PASSED | 780.9 |
| M4-F01 mode B gets identical public facts and independent version, exact first-period assignment | PASSED | 762.0 |
| M4-F01 mode C gets identical public facts and independent version, exact first-period assignment | PASSED | 551.8 |
| M4-C01 manual A persists edits through M3; A cannot request suggestions or agent actions | PASSED | 525.7 |
| M4-D01 B recommendation is delayed/versioned/stable; reject cannot change plan and no scheduler execution | PASSED | 557.8 |
| M4-D02 B explicit human accept commits one revision/event/receipt; stale suggestion cannot apply | PASSED | 525.0 |
| M4-E01 C server commits AGENT action and feed, pause holds next boundary; resume explicit; takeover permanent | PASSED | 914.9 |
| M4-E02 human correction requires pause; resumed policy preserves the corrected choice | PASSED | 704.3 |
| M4-H01 real concurrent agent step versus pause cannot commit after pause receipt | PASSED | 618.2 |
| M4-H02 real concurrent agent step versus takeover revokes all later mutation authority | PASSED | 652.5 |
| M4-H03 agent action versus HUMAN edit serializes; active edit rejected, paused edit retained | PASSED | 706.4 |
| M4-H04 agent versus human final closes one immutable snapshot and can never auto-finalize | PASSED | 705.8 |
| M4-H05 agent versus timeout closes only SYSTEM timeout and no HUMAN final | PASSED | 521.5 |
| M4-G01 document recovery/restart/visibility expiry pauses and never silently resumes or extends deadline | PASSED | 591.1 |
| M4-G02 original chain replay and terminal inspector only; no pre-final validator leakage | PASSED | 286.8 |
| M4-J01 authenticated proxy-only QA routes, HTTP-only cookies, no tokens in JSON or LAN admin exposure | PASSED | 260.2 |
| M4-F02 S1: equivalent B/C states yield same policy key and delta; empty-plan trajectory independently passes all five | PASSED | 29.5 |
| M4-F02 S2: equivalent B/C states yield same policy key and delta; empty-plan trajectory independently passes all five | PASSED | 10.7 |
| M4-F02 S3: equivalent B/C states yield same policy key and delta; empty-plan trajectory independently passes all five | PASSED | 7.5 |
| M4-F03 policy source has no validator, private solution, external API or random dependency | PASSED | 0.9 |
| M4-B01 default binding loopback and LAN requires explicit assigned private interface | PASSED | 4.0 |

## Browser E2E M4 — actual API/DB

| Assertion aktual | Status | Durasi ms |
|---|---|---:|
| M4-UI-C02 full manual A workflow across every catalog category, budget and immutable verified first final | PASS | 3979 |
| M4-UI-G01 lost SAVE acknowledgment restores exact committed revision through receipt, not duplicate mutation | PASS | 2437 |
| M4-UI-G02 duplicate tab becomes read-only and cannot replace active writer | PASS | 2355 |
| M4-UI-G03 offline C visibility lease pauses server; reconnect and refresh never auto-resume | PASS | 8173 |
| M4-UI-G04 actual tracked stop/start of PostgreSQL, API and Vite preserves running committed state and deadline | PASS | 6363 |
| M4-UI-J01 same-origin requests, no private source access and protected anonymous launcher | PASS | 638 |
| M4-UI-360-A real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 3425 |
| M4-UI-360-B real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 5828 |
| M4-UI-360-C real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 5145 |
| M4-UI-390-A real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 3288 |
| M4-UI-390-B real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 6024 |
| M4-UI-390-C real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 5115 |
| M4-UI-430-A real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 2862 |
| M4-UI-430-B real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 5560 |
| M4-UI-430-C real API/DB flow, factual catalog, controls, human final and no overflow | PASS | 5163 |

A manual lengkap memilih semua enam slot melalui UI dan menghasilkan verified_task_success=1. Incomplete/incorrect human final juga diperbolehkan dan tetap locked. B Accept dan Reject dibandingkan dengan committed state. C action, pause, permanent takeover, manual correction dan human final diuji pada 360/390/430 px portrait/touch. DOM overflow/target ≥44 px, keyboard entry/Escape dialog, refresh, duplicate tabs, lost SAVE ACK, offline visibility lease dan actual service restart diuji.

Concurrency H01–H05 memakai Promise.all terhadap transaksi/row lock PostgreSQL sebenarnya: step versus pause/takeover/human edit/submit/timeout. Regresi M3 tetap menguji assignment 30 concurrent requests, submit-submit, timeout races, slow lock admission, immutable triggers, event chain dan fault rollback. No mocks sebagai bukti transaksi.

Network live akhir: [{"LocalAddress":"127.0.0.1","LocalPort":55433},{"LocalAddress":"127.0.0.1","LocalPort":5174},{"LocalAddress":"127.0.0.1","LocalPort":3002}]. check-local mengembalikan phase READY, database connected, api_proxy PASS dan main false. Host/IP palsu, unauthenticated launcher, pre-final report, source privat dan AGENT final ditolak sesuai tests. Frontend requests yang diamati same-origin; tidak memanggil cloud.

**NOT RUN:** actual LAN phone access, physical Android/iOS, physical background/screen lock, OS/power-loss/backup restoration, performance/load/security penetration, full WCAG/screen-reader audit dan exhaustive human-state policy coverage. Tidak ditandai PASS. Self-check/test agent tidak menggantikan independent reviewer atau pilot.
