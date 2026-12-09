# Phase 2 implementation report — M1/M2

Tanggal: 18 November 2026. **Classification: PASS untuk fondasi perangkat lunak M1/M2. Main study: NOT READY.** Semua angka di laporan QA adalah test perangkat lunak sintetis, bukan participant outcomes atau hasil eksperimen.

**ENGINEERING RECOMMENDATION.** Laporan ini mencatat implementasi aktual berdasarkan instruksi Phase 2, bukan mengulang spesifikasi Phase 1. **REQUIRED BY PROTOCOL.** Tidak mengubah RQ, endpoint, treatment, SAP atau Protokol V2; final human submit dan split core/probe tetap menjadi kontrak milestone berikutnya. Semua keputusan metodologis yang belum disahkan tetap **RESEARCHER DECISION REQUIRED**.

## 1. Temuan repositori dan sumber

Inspeksi awal menemukan V2, AGENTS.md dan 13 dokumen Phase 1; tidak ada source code, dependency manifest, database, test infrastructure atau Git repository. Seluruh V2 A–N/Lampiran A/B dan docs dibaca. Proposal PDF yang dirujuk V2 tidak tersedia; tidak diklaim dibaca. Semua 15 berkas baseline dipertahankan byte-identical dan diuji melalui SHA-256 snapshot `scripts/authoritative-hashes.json`. V2 hash tetap `9fe0c42f0a1ba3519b601c206179da62ec2c83633de720118e33a0cdc8f69ce1`.

Arsitektur Phase 1 sudah terpilih: React/TypeScript/Vite + API Fastify + PostgreSQL. Tidak diganti. Node tersedia, npm belum ada dan Docker daemon tidak aktif; npm lokal berintegrity-check dan portable PostgreSQL development/QA digunakan. Ini tidak memerlukan akun cloud, paid service atau live LLM.

## 2. Arsitektur dan fitur yang selesai

```text
React/Vite developer shell ── loopback /api ── Fastify foundation
                                        ├─ environment/configuration guards
                                        ├─ public-only scenario projection
                                        └─ pg/Kysely metadata connection
shared-contracts (Zod + generated JSON Schemas)
domain (canonical hashes, immutable config, IANA time operations)
scenario-engine (JSON loader, schema/reference/version/hash checks)
independent validator C1–C5 (server/CLI only; no validation HTTP route)
PostgreSQL metadata + reproducible up/down migrations
Vitest / real PostgreSQL integration / Playwright smoke / reproducible reports
```

Fondasi mencakup strict TypeScript, lint/format/build scripts, validated environments, error handling, structured no-secret logs, health/readiness, typed domain/contracts, versioned draft manifest/checksums, mobile-first developer shell, five synthetic draft scenario packs, separate TEST_ONLY fixture, deterministic validator, database migrations/seeds dan automated tests.

Browser tidak membawa private answer keys atau evaluator. Preview lazy module hanya di development; production build membuangnya dan production API tidak mempunyai route developer. Konfigurasi/pack main study tidak diaktifkan. Event taxonomy/command intent hanya typed schema compatibility, bukan event ingestion atau session runtime.

## 3. Berkas dan database

Source baru berada di `apps/`, `packages/`, `database/`, `scenarios/drafts/`, `config/`, `scripts/`, `tests/`, dan `docs/implementation/`, beserta README/package/lock/config root. Daftar setiap berkas baru tersedia pada [FILE_INVENTORY.md](FILE_INVENTORY.md); berkas baseline tidak dimodifikasi.

Lima tabel diimplementasikan: catalog_packs, scenario_packs, study_versions, version_manifests dan validation_test_records. PK/checksum, FK/version identity uniqueness dan indexes aktif. Trigger mencegah UPDATE/DELETE metadata; history/locking migrasi dikelola Kysely. Migration up, repeat up, down dan up ulang diuji pada PostgreSQL **18.6 nyata**. Tidak ada tabel peserta, assignment, sesi, immutable participant submission atau raw interaction events di phase ini.

Seed transaksional/idempotent mengisi hanya metadata development; test membuktikan lima katalog/lima skenario/satu config/satu manifest dan **nol** validation test records sesudah seed. Scope validation_test_records hanya SYNTHETIC_QA_NOT_RESEARCH_OUTCOME; tidak boleh dipakai sebagai dataset hasil peserta.

## 4. Scenario engine dan validator

Loader menerima JSON strict, memeriksa duplicate/unknown/wrong-category IDs, versions/checksums, timestamps dan required return configuration, fee targets dan private reference selection refs, kemudian recursive freeze. Public projection facts identik A/B/C. S1/S2/S3 mempunyai parameter struktural yang sama; X/Y hanya draft struktur tanpa fault injection. Satu reference sintetis tiap pack diuji memenuhi C1–C5. Tidak mengklaim psychological equivalence atau pilot validation.

| Rule | Perilaku aktual / contoh QA |
|---|---|
| C1 | Integer IDR + BigInt arithmetic, semua applicable fee dihitung; true total fixture Rp4.500.000, exact budget PASS, limit Rp4.499.999 FAIL |
| C2 | Required return instant, configurable AT_OR_BEFORE/STRICTLY_BEFORE, timezone offsets dan local dates; equal boundary diuji kedua semantik |
| C3 | Semua travel intervals terhadap local prohibited interval harian; half-open/closed, midnight/multi-day/multi-leg; bukan departure-only |
| C4 | Lift OR qualifying ground floor, capacity dan room configuration; unknown/missing tidak dianggap safe |
| C5 | Required/prohibited structured food tags, semua required meals; unknown compatibility INCOMPLETE |

Output PASS/FAIL/INCOMPLETE/INVALID_INPUT dibedakan dan machine-readable, memuat provenance/hash/version. Fungsi tidak memakai LLM, UI, policy AI, clock acak atau jaringan. Repeated evaluations dengan input/context sama byte-identical; metadata mode A/B/C tidak mengubah constraint results.

**Pemisahan outcome:** `all_constraints_pass` bukan `verified_task_success`. M2 tidak mempunyai first accepted human submit, trial deadline dan terminal status; field primary success tidak dikembalikan. C2 deadline perjalanan berbeda dari timeout pengerjaan trial. Ini penajaman batas implementasi contoh report Phase 1, bukan revisi endpoint V2.

Detail: [M2 report](M2_SCENARIO_VALIDATOR_REPORT.md), [schema](SCENARIO_SCHEMA.md), [rules](VALIDATOR_RULES.md), [public/private boundary](PUBLIC_PRIVATE_DATA_BOUNDARY.md).

## 5. Commands yang dijalankan dan hasil

Hasil final: **122 Vitest tests PASS, 0 FAIL; 5 Playwright tests PASS**, dengan build/typecheck/lint/format/schema/manifest/consistency checks PASS. PostgreSQL integration termasuk pada Vitest, bukan mock. Browser adalah Google Chrome desktop yang diluncurkan Playwright pada isolated context, dengan viewport/touch emulation; bukan perangkat Android/iOS nyata. Versi browser aktual dan timestamp UTC setiap check direkam dalam [VERIFICATION_RESULTS.json](VERIFICATION_RESULTS.json).

Command final yang benar-benar dijalankan pada host:

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
node --import tsx scripts/verify.ts
```

Subcommands persis dan exit codes disalin otomatis dari run ke [VALIDATOR_TEST_MATRIX.md](VALIDATOR_TEST_MATRIX.md), termasuk setiap test individual dan mapping requirement. Script `verify.ts` menjalankan berurutan:

1. `node node_modules/typescript/bin/tsc --noEmit`
2. `node node_modules/eslint/bin/eslint.js apps packages database scripts tests *.ts`
3. `node node_modules/prettier/bin/prettier.cjs --check apps packages database scripts tests *.json *.ts *.mjs .prettierrc.json`
4. `node --import tsx scripts/build.ts`
5. `node --import tsx scripts/generate-schemas.ts`
6. `node --import tsx scripts/generate-manifest.ts`
7. `node --import tsx scripts/check-scenarios.ts`
8. `node node_modules/vitest/vitest.mjs run`
9. `node node_modules/playwright/cli.js test`

Instalasi bersih dari lockfile juga benar-benar dijalankan: `node .tools/npm/bin/npm-cli.js ci --offline --cache .tools/npm-cache` → exit 0, 223 packages. npm bootstrap dan install dependency dilakukan dari registry resmi, exact versions dicatat; script esbuild/platform PostgreSQL diperiksa lalu diizinkan secara spesifik. Report/matrix generation: `node --import tsx scripts/write-test-matrix.ts`, membaca raw run, tidak membuat hasil simulasi.

### Kegagalan awal yang ditangani

- Koneksi PostgreSQL pada eksekusi terbatas awal menghasilkan EACCES ke loopback; tidak dihitung lulus. Pengujian diulang dengan izin koneksi lokal dan berhasil pada PostgreSQL nyata.
- Test pertama mengira Kysely introspection menampilkan migration tables secara default; assertion diperbaiki dan history diperiksa melalui SQL eksplisit. Migrasi/FK/unique/immutable/down-up kemudian lulus.
- Smoke test heading awal tidak memberi spasi pada accessible name antara dua baris; locator role/name diperbaiki mengikuti nama aksesibel aktual. Empat viewport kemudian lulus.
- Strict typecheck dan lint awal menemukan test helper readonly mismatch dan unused variable; diperbaiki. Opsi logging deprecated diganti LogController. Tidak ada kegagalan yang dibiarkan lalu diberi label PASS.

Tidak dijalankan: real-device qualification, pilot, power/sensitivity, ethical review, treatment UI/full lifecycle, participant ingestion/replay, injection atau outcome analysis. Semua ini **NOT RUN / OUT OF SCOPE**, bukan seolah-olah test sudah berhasil.

## 6. Acceptance dan keputusan

[Checklist lengkap](PHASE2_READINESS_CHECKLIST.md): **M1 11/11 PASS; M2 14/14 PASS** pada scope implementasi draft. PASS didasarkan pada eksekusi builds, DB/browser dan tests di atas, bukan compilation saja. [Keputusan terbuka](PHASE2_OPEN_DECISIONS.md) memetakan seluruh D01–D16 yang masih OPEN.

Yang terutama perlu peneliti: batas/semantik waktu dan kapasitas/food rules final, timeout/receipt/technical recovery, probe delivery/coding, wording TLX, device policy, consent/limited disclosure/retensi, SESOI/N/SAP, replacement dan owner reviewer. Angka 18:00/19:00–06:00 tetap usulan; successful test atas konfigurasi usulan tidak menyetujui konfigurasi penelitian.

## 7. Risiko dan readiness M3

**ENGINEERING RECOMMENDATION.** Implementasi **siap sebagai fondasi development M3 dengan draft fixtures**. M3 wajib mem-pin assignment/session/scenario/manifest, mengatur state machine dan transaksi first human submission, menggabungkan deadline/terminal state dengan C1–C5, dan menjaga core/probe terpisah. Belum ada M3 code atau participant lifecycle dibuat.

Risiko yang masih ada: synthetic structural equality belum equivalence empiris; validator independent review dua orang belum dilakukan; model hotel belum arbitrary mixed-room allocation; dev-only PostgreSQL package beta bukan production hosting; full signed study manifest/least-privilege deployment belum ada; browser smoke emulation tidak membuktikan OS/device equivalence. Framework/dependency updates harus melalui version/compatibility review. Detail batas teknik ada di laporan M1/M2.

**RESEARCHER DECISION REQUIRED.** Main study tetap **NOT READY** sampai keputusan, ethics/consent, final materials, full treatments/session/logging QA, official instruments, pilot/power/SAP dan freeze diselesaikan. Tidak ada participant data atau fictional empirical findings yang dibuat. Setelah laporan ini, pekerjaan berhenti pada M1/M2; tidak otomatis menjalankan M3, deploy atau recruitment.
