# Laporan M1 — Research foundations

Tanggal: 18 November 2026. **ENGINEERING RECOMMENDATION** untuk seluruh pilihan teknis dokumen ini. Invarian penelitian **REQUIRED BY PROTOCOL** merujuk V2 D–J. Implementasi dibatasi M1/M2 oleh instruksi Phase 2; batas Phase 1 di dokumen historis tidak menghalangi otorisasi baru ini. Tidak mengubah AGENTS, protokol atau 13 dokumen Phase 1.

## Yang benar-benar dibuat

Monorepo npm workspace dengan `apps/web`, `apps/api`, serta `packages/domain`, `shared-contracts`, `scenario-engine`, `validator`. Seluruh dependensi dipin tanpa rentang dan dicatat di package-lock. TypeScript strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes; ESLint dan Prettier. Build API memakai esbuild ke `dist/api/server.mjs`; Vite menghasilkan shell produksi di `dist/web`.

Stack yang dipilih Phase 1 dipertahankan: React/TypeScript/Vite, Node/Fastify, PostgreSQL. Zod menjadi sumber executable contracts dan JSON Schema; Kysely + pg menangani query/migrasi yang type-safe. Tambahan `@js-temporal/polyfill` diperlukan untuk instant/IANA-zone yang tidak bergantung device timezone. `embedded-postgres` hanya alat lokal/test karena Docker tidak aktif di host; database yang diuji tetap PostgreSQL nyata, bukan mock SQLite/in-memory.

| Komponen | Versi dipin |
|---|---|
| Node / npm | 24.22.1 / 12.2.3 |
| React / React DOM | 19.3.1 / 19.3.1 |
| TypeScript / tsx | 5.9.3 / 4.23.15 |
| Vite / plugin React | 8.3.8 / 6.3.0 |
| Fastify / Zod | 5.12.8 / 4.6.7 |
| Kysely / pg | 0.29.9 / 8.23.1 |
| Temporal polyfill / esbuild | 0.5.1 / 0.28.2 |
| Vitest / Playwright | 5.1.0 / 1.65.1 |
| ESLint / typescript-eslint / Prettier | 10.15.0 / 8.73.0 / 3.10.1 |
| embedded-postgres (QA/dev only) | 18.6.0-beta.19; binary PostgreSQL 18.6 |

TypeScript 5.9.3 dipertahankan sebagai pilihan konservatif dibanding mengganti ke major terbaru saat registry diperiksa. Semua versi aktual lengkap, termasuk typings dan transitif, ada di package-lock. Tidak ada paid infrastructure.

## Bootstrap dan lingkungan

`createApp` dapat di-inject tanpa membuka socket, sekaligus dapat dijalankan server lokal. Environment schema menolak port/URL/flag tidak valid, host selain loopback, dan developer preview pada production. Kesalahan konfigurasi tidak meng-echo input/secret. Structured logging memakai Pino bawaan Fastify dan LogController; automatic request logging dimatikan, log error hanya code/request ID, bukan body/query/authorization atau validator trace.

Endpoint aktual: GET `/api/health` menyatakan scope M1_M2_FOUNDATION dan participant_collection_enabled=false; GET `/api/ready` memeriksa DB bila dikonfigurasi dan mengembalikan not_configured/connected/unavailable, bukan status kelayakan studi. GET `/api/developer/scenarios` hanya diregistrasikan pada development dengan flag, loopback remote address, host dan origin lokal; response melewati public schema. Tidak ada HTTP validator/debug-answer endpoint.

## UI developer

Shell mobile-first: identitas instrumen, ringkasan M1/M2, preview lima kandidat sintetis dan status API/configuration. Viewport 360/390/412/1280 diperiksa melalui Playwright, tanpa horizontal overflow pada pemeriksaan utama; navigasi preview/status berjalan. Screenshot mobile dan desktop ditinjau. Shell ini bukan treatment A/B/C, bukan consent atau questionnaire peserta, dan belum qualification aksesibilitas antarmuka eksperimen M4.

`import.meta.env.DEV` mengendalikan lazy import preview; build produksi tidak memuat chunk preview, katalog, private answer keys atau validator. Server produksi tidak mendaftarkan route developer. Tidak ada source maps produksi yang membawa source privat.

## Research configuration/versioning

Schema memuat study_version_id, app/scenario/catalog/AI policy/validator/instrument versions dan experiment_phase. Config serta manifest memiliki checksum SHA-256 canonical JSON, status draft/frozen terpisah dari approval_status. Loader mengembalikan recursive freeze; perubahan hash atau versi/environment ditolak. Seluruh material tersimpan tetap draft, UNAPPROVED, main_study_enabled=false. Frozen content pada test tidak berubah menjadi persetujuan penelitian.

`config/research.draft.json` dan `config/version-manifest.draft.json` direproduksi oleh generator tanpa timestamp acak; manifest memuat checksum pack, lockfile, sumber validator/engine/contracts/domain/migration dan hash protokol. Ini manifest fondasi, belum full signed study manifest untuk M9. Workflow approval/main-study loader sengaja belum diaktifkan.

## PostgreSQL yang diimplementasikan

| Tabel | Isi / constraints |
|---|---|
| catalog_packs | PK checksum, UNIQUE(catalog_id,catalog_version), JSONB, status/purpose/synthetic checks |
| scenario_packs | PK checksum, UNIQUE(scenario_id,scenario_version), FK catalog_checksum, index catalog |
| study_versions | PK study_version_id, unique config checksum, status/environment checks |
| version_manifests | PK checksum, FK study_version_id, index study |
| validation_test_records | UUID PK, FK scenario_checksum, validator/input hashes, JSONB, scope wajib SYNTHETIC_QA_NOT_RESEARCH_OUTCOME, index scenario+validator |

Migration Kysely 001 memiliki up/down, history/lock tables yang dikelola Kysely, serta trigger menolak UPDATE/DELETE pada kelima tabel. Tidak ada participant assignments/sessions/submissions/events table atau collection logic. Tidak ada klaim bahwa role admin/DBA tidak dapat menonaktifkan trigger; least-privilege deployment dan signed anchors adalah gate milestone berikutnya.

Seed development transaksional dan idempotent, menambahkan 5 catalog packs, 5 scenario packs, satu study config dan satu manifest tanpa validation test records/outcome. Validation record QA hanya ditulis oleh test database terisolasi untuk menguji constraint, diberi label sintetis, dan bukan penelitian peserta. Mengubah isi versi yang sama menyebabkan konflik unique, bukan overwrite.

## Verifikasi dan batas

Instalasi bersih `node .tools/npm/bin/npm-cli.js ci --offline --cache .tools/npm-cache` benar-benar dijalankan dan berhasil (223 packages), lalu build/test lokal. Hasil akhir seluruh command dan checklist ada di [laporan gabungan](PHASE2_IMPLEMENTATION_REPORT.md), [rekaman aktual](VERIFICATION_RESULTS.json), dan [matrix](VALIDATOR_TEST_MATRIX.md).

**RESEARCHER DECISION REQUIRED.** Keputusan D01–D16 belum ditutup. Tidak ada ethics approval, pilot, qualification perangkat nyata atau production database operations yang diklaim selesai. M1 menyediakan fondasi untuk development M3; bukan izin deployment atau recruitment.

Sumber implementasi teknis: [Zod JSON Schema](https://zod.dev/json-schema), [Kysely migrations](https://kysely.dev/docs/migrations), [Fastify server options](https://fastify.dev/docs/latest/Reference/Server/). Penggunaan generator/schema dan migration mengikuti kemampuan yang didokumentasikan; pemilihan stack tetap penilaian kebutuhan instrumen.
