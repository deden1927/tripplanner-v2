# Phase 4 — implementasi prototipe TripPlanner lokal

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**PASS untuk prototipe development lokal M4.** Pilot/main study tetap BLOCKED. Frontend, Fastify dan PostgreSQL benar-benar dijalankan pada Windows ini dan diuji melalui browser/API/database nyata. Tidak ada cloud deployment, live LLM, rekrutmen, data peserta atau implementasi Phase 5.

## Inspeksi dan baseline

V2, AGENTS, seluruh spesifikasi Phase 1, laporan M1–M3, implementasi runtime/validator/scenario, konfigurasi PostgreSQL, scripts dan tests diperiksa. Ketentuan Phase 1 documentation-only di AGENTS merupakan batas historis; instruksi eksplisit Phase 4 memberi otorisasi pekerjaan ini. Proposal PDF asli tetap tidak tersedia. 45 sumber otoritatif/arsip diperiksa SHA-256, termasuk V2, 13 spesifikasi, laporan Phase 2/3, migrasi 001/002, validator, scenario engine dan allocation. Tidak ditimpa.

Baseline sebelum perubahan: **169/169 Vitest +5/5 browser PASS**, dijalankan ulang dan disimpan artifacts/phase4-baseline. Final: **191/191 Vitest** (169 regresi +22 M4), **5/5 foundation browser +15/15 M4 browser**, semua 10 check verify PASS. Scope hasil ini software QA sintetis, bukan temuan manusia.

## Arsitektur dan konfigurasi aktual

| Komponen | Aktual |
|---|---|
| Frontend | React 19.3.1 / TypeScript 5.9.3 / Vite 8.3.8; http://127.0.0.1:5174/planner |
| API | Fastify 5.12.8; http://127.0.0.1:3002; harness NODE_ENV=test terisolasi |
| Database | PostgreSQL 18.6 portable yang sudah tersedia; 127.0.0.1:55433, tripplanner_m4_qa, .local/m4/postgres |
| Runtime | M3 extended; runtime-m4-local-v1; plan-store bersama; validator-m2-v1 unchanged |
| Policy | local-scripted-m4-v1; scripted public-fact rules, offline, nominal 1000 ms, DRAFT |
| Tools | Node 24.22.1; npm lokal 12.2.3; tidak memasang dependensi baru |
| Browser QA | Chrome Windows 157.0.8103.79 melalui Playwright 1.65.1, konteks baru; touch/viewport emulation |

Migrasi 003 menambah empat tabel QA/control/decision dan memperluas CHECK actor/status; migrasi historis unchanged. Tabel M3, atomic first-final, independent validator dan exact N30 tetap digunakan. Default library migrator mempertahankan scope runtime M3 untuk regresi; CLI db:migrate dan supervisor memakai scope treatments yang menerapkan 001+002+003. Rollback 003 dengan data AGENT/ACTIVE bukan prosedur operasional yang telah dikualifikasi; tidak dilakukan pada database QA persisten.

## Perilaku yang diimplementasikan

13 layar yang diminta tersedia sebagai views/panels: entry, launcher, assigned instructions, dashboard, transport, penginapan, kegiatan/itinerary, makanan, anggaran, final review, confirmation dialog, closure result, restricted QA inspector. A manual; B Accept/Reject/Edit; C server execution/feed/Pause/Resume/Takeover/correction. Final selalu HUMAN dan first snapshot immutable. Semua perubahan substansial mendapat receipt server; client bukan authority.

Policy menggunakan katalog publik, tidak validator atau expected_solutions. Empty-plan trajectories S1/S2/S3 dipravalidasi dengan evaluator independen dalam test, bukan pada runtime untuk memberi hint. Human edits yang salah tidak diperbaiki diam-diam. Tidak ada fault injection core/probe, kuesioner resmi atau full behavioral telemetry.

## Perubahan berkas

Baru:
- packages/shared-contracts/src/treatments.ts
- packages/domain/src/trip-summary.ts
- packages/session-runtime/src/local-policy.ts
- packages/session-runtime/src/plan-store.ts
- packages/session-runtime/src/treatments.ts
- database/migrations/003_local_treatments.ts
- database/treatment-tables.ts
- apps/api/src/qa-routes.ts
- apps/web/src/planner/client.ts
- apps/web/src/planner/LocalPlanner.tsx
- apps/web/src/planner/planner.css
- scripts/local/config.ts
- scripts/local/control.ts
- scripts/local/supervisor.ts
- scripts/local/start-local.ps1
- scripts/local/stop-local.ps1
- scripts/local/check-local.ps1
- scripts/local/start-lan.ps1
- scripts/m4-preserved-hashes.json
- scripts/write-m4-reports.ts
- tests/integration/treatments.test.ts
- tests/unit/local-policy.test.ts
- tests/fixtures/m4-web-server.ts
- tests/e2e/m4.spec.ts
- playwright.m4.config.ts
- config/archive/phase3-runtime-manifest.json
- config/local-runtime-m4.draft.json

Diubah:
- .env.example
- README.md
- package.json
- playwright.config.ts
- scripts/verify.ts
- apps/web/vite.config.ts
- apps/web/src/main.tsx
- apps/api/src/environment.ts
- apps/api/src/app.ts
- database/client.ts
- database/migrate.ts
- database/runtime-tables.ts
- packages/shared-contracts/src/runtime.ts
- packages/session-runtime/src/runtime.ts
- packages/session-runtime/src/resources.ts
- packages/session-runtime/src/audit.ts

Tambahan keluaran: 13 laporan di bawah, PHASE4_VERIFICATION_RESULTS.json, source-pinned local-runtime-m4.draft.json dan screenshots artifacts/m4-ui-*.png. Manifest runtime 36875d224ac3d1bc52331d7f79bca3add2a37d6fb803c235dadaae131c3fd81b; allocation ffb659290cd3895b88ed85a43272b5dccb77e2841555dd40cd972c57087d9746. Metadata fondasi tetap parent versi historis 0.2.0; trial M4 mem-pin app 0.4.0 dan policy M4. Manifest M3 sebelumnya diarsipkan config/archive/phase3-runtime-manifest.json. Jangan menjalankan script laporan M3 untuk menimpa arsip lama.

## Verifikasi dan batas

Uji nyata meliputi agent versus pause/takeover/edit/submit/timeout, atomicity/idempotency regresi, final manual semua kategori, lost ACK, duplicate tabs, offline lease, dan **stop/start PostgreSQL+API+Vite** yang mempertahankan plan/revision/deadline. Pemeriksaan listener akhir: ketiganya 127.0.0.1. Startup/check/stop/restart scripts berhasil dieksekusi; tidak mengubah firewall atau menghentikan proses tak terkait.

QA iteratif menemukan login-wait race pada test, extra metadata dalam payload selections, BroadcastChannel self-collision saat StrictMode/refresh, dan filter file privat yang semula terlalu luas. Semuanya diperbaiki; assertion regresi lama tidak dilonggarkan. Bukti regression-filter failure disimpan artifacts/phase4-filter-failure. Check format sempat menolak satu berkas dan diperbaiki sebelum run final.

**REAL DEVICE TEST — NOT RUN.** LAN phone/physical Wi-Fi/screen-lock qualification NOT RUN. LAN configuration tersedia opt-in; jaringan tepercaya harus dipilih operator. Full policy reachable-state audit, accessibility review, performance/load, TLS/roles/backup/power-loss dan independent researcher review belum selesai. D01–D16 tetap OPEN. M4 cukup untuk pengembangan Phase 5 setelah instruksi baru, bukan pilot/studi.

## Dokumen detail

[M4_LOCAL_ARCHITECTURE](M4_LOCAL_ARCHITECTURE.md) · [M4_LOCAL_RUNBOOK](M4_LOCAL_RUNBOOK.md) · [M4_MOBILE_UI_SPECIFICATION](M4_MOBILE_UI_SPECIFICATION.md) · [M4_DELEGATION_TREATMENTS](M4_DELEGATION_TREATMENTS.md) · [M4_LOCAL_AI_POLICY](M4_LOCAL_AI_POLICY.md) · [M4_SESSION_INTEGRATION](M4_SESSION_INTEGRATION.md) · [M4_EVENT_COVERAGE](M4_EVENT_COVERAGE.md) · [M4_TREATMENT_FIDELITY_MATRIX](M4_TREATMENT_FIDELITY_MATRIX.md) · [M4_LOCAL_TEST_MATRIX](M4_LOCAL_TEST_MATRIX.md) · [M4_NETWORK_SECURITY_REVIEW](M4_NETWORK_SECURITY_REVIEW.md) · [PHASE4_OPEN_DECISIONS](PHASE4_OPEN_DECISIONS.md) · [PHASE4_READINESS_CHECKLIST](PHASE4_READINESS_CHECKLIST.md)
