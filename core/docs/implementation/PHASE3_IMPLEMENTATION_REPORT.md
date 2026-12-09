# Phase 3 — implementasi dan verifikasi M3

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

**PASS untuk lingkup perangkat lunak M3. Studi utama tetap BLOCKED.** M3.1–M3.9 diimplementasikan sebagai runtime server-authoritative di atas fondasi M1/M2. Tidak memulai M4.

## Baseline dan sumber

Sebelum perubahan, seluruh baseline Phase 2 dijalankan ulang: 122/122 Vitest dan 5/5 Playwright PASS. Bukti awal disalin ke artifacts/phase3-baseline. Setelah M3: 169/169 Vitest (122 regresi + 47 M3) dan 5/5 Playwright PASS. Kesembilan pemeriksaan verify PASS. Ini hasil eksekusi aktual, bukan penyalinan klaim laporan lama.

Protokol V2, AGENTS, 13 dokumen Phase 1, laporan Phase 2, migrasi 001, validator dan kontrak lama termasuk dalam 32 berkas yang diperiksa SHA-256. Protokol tetap 9fe0c42f0a1ba3519b601c206179da62ec2c83633de720118e33a0cdc8f69ce1. Proposal asli tidak tersedia dan tidak diklaim telah dibaca. Manifest fondasi sebelum perubahan disimpan di config/archive/phase2-version-manifest.json.

## Implementasi aktual

| Area | Berkas utama / perubahan |
|---|---|
| Kontrak M3 | packages/shared-contracts/src/runtime.ts; kontrak lama tidak ditimpa |
| Session manager | packages/session-runtime/src/runtime.ts; lifecycle, lease, recovery, closure |
| Allocation | config/allocation-n30.v2.json; allocation.ts; verifikasi exact terhadap docs/07 |
| Provenance | resources.ts; config/runtime-manifest.draft.json; manifest runtime tersimpan immutable per cohort |
| Audit | audit.ts; payload typed, sequence/hash per stream dan verifier |
| Database | 002_experimental_runtime.ts; runtime-tables.ts; perluasan client/migration runner |
| API | runtime-routes.ts; environment.ts dan app.ts memakai flag default false |
| Test | runtime-core, runtime-safety, runtime-migration; fixture runtime dan adapter testing.ts |
| Regresi migrasi | Test historis database memakai scope foundation agar assertion lima tabel M1 tetap bermakna; migrasi 001 unchanged |
| Operasi | .env.example, README, package-lock workspace internal, verify scope dan script laporan ini |

Tidak menambah dependensi pihak ketiga. Runtime workspace versi 0.3.0, runtime_version=runtime-m3-v1, validator-m2-v1, Node 24.22.1. App shell/foundation tetap 0.2.0; study-development-m1m2-v1 adalah parent metadata, bukan klaim bahwa semua modul berikut sudah dibuat. Runtime manifest checksum 9c3c4b25ca3ba680dfdd7e9d162f709de13039c91cf4f249c8538a17dcb0aa4e; parent 3fa925313f2413688130f83c38422c243ab367f44b34dd7e307c7002e408bbc8. Lockfile berubah untuk workspace M3 dan manifest fondasi diregenerasi; arsip historis dipertahankan.

## Pemeriksaan aktual

~~~powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
node --import tsx scripts/verify.ts
node --import tsx scripts/write-m3-reports.ts
~~~

| Check | Hasil |
|---|---|
| typecheck | PASS, exit 0 |
| lint | PASS, exit 0 |
| format | PASS, exit 0 |
| build | PASS, exit 0 |
| json-schema | PASS, exit 0 |
| manifest | PASS, exit 0 |
| scenario-consistency | PASS, exit 0 |
| unit-and-integration | PASS, exit 0 |
| browser-smoke | PASS, exit 0 |

Database aktual: PostgreSQL 18.6 on x86_64-windows, compiled by msvc-19.44.35228, 64-bit; mock_database=false. Bukti tersimpan pada [verification JSON](PHASE3_VERIFICATION_RESULTS.json), artefak raw di artifacts/phase3, serta [matrix lengkap](M3_CONCURRENCY_TEST_MATRIX.md). Test baru dijalankan terlebih dahulu secara terarah, lalu suite penuh setelah perbaikan. Tidak ada test gagal/pending dalam run final.

## Batas dan rekomendasi

Hanya data sintetis; seed development tetap tidak membuat sesi/outcome. Auth HUMAN + confirmation membuktikan command berwenang, bukan identitas biologis atau perhatian orang. Test restore memakai instance runtime dan koneksi DB baru; bukan eksperimen mematikan mesin/OS. Browser smoke memakai desktop Chrome dengan viewport/touch emulation; Android Chrome/Safari iOS nyata belum dikualifikasi. Production roles, TLS, vault, retensi/deletion/backup recovery dan audit anchor independen belum tersedia.

**RESEARCHER DECISION REQUIRED.** D01–D16 tetap OPEN, terutama D03/D05/D14 untuk timing dan missing/replacement. M3 cukup untuk pengembangan M4 setelah instruksi baru; tidak cukup untuk participant pilot/main study. Lihat [readiness](PHASE3_READINESS_CHECKLIST.md) dan [decisions](PHASE3_OPEN_DECISIONS.md).
