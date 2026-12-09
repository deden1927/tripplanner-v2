# Checklist kesiapan Phase 2 — M1/M2

**ENGINEERING RECOMMENDATION.** PASS di bawah untuk verifikasi perangkat lunak M1/M2 sesuai instruksi Phase 2. Tidak berarti instrumen studi utama valid atau disetujui. Bukti command/status aktual: [VERIFICATION_RESULTS.json](VERIFICATION_RESULTS.json), [test matrix](VALIDATOR_TEST_MATRIX.md).

## M1

| Kriteria | Status / bukti |
|---|---|
| Web project runs locally | PASS — Playwright menjalankan Vite/API dan membuka shell/navigasi |
| Backend starts | PASS — HTTP health saat browser smoke dan app.inject integration |
| Frontend builds | PASS — Vite production build; preview module dikeluarkan |
| Database migrations work | PASS — PostgreSQL 18.6 nyata, up/idempotent up/down/up |
| Shared TypeScript contracts compile | PASS — strict tsc |
| Environment configuration validated | PASS — invalid URL/port/host/production flags ditolak |
| Research manifest implemented | PASS — version fields, checksums, immutable draft, reproducible generation |
| Test runner executes | PASS — Vitest unit/integration dan Playwright |
| Mobile viewport smoke | PASS — 360×640,390×844,412×915; desktop1280×800; emulation, bukan perangkat nyata |
| No real participant data | PASS — synthetic drafts/test-only fixtures, no collection routes/tables |
| Authoritative files preserved | PASS — 15 baseline file hashes byte-identical |

## M2

| Kriteria | Status / bukti |
|---|---|
| Valid JSON packs load | PASS — lima draft dan test fixture |
| Invalid packs rejected | PASS — schema/ID/reference/checksum/version/chronology tests |
| Drafts clearly marked | PASS — warning NOT APPROVED FOR MAIN STUDY, synthetic/purpose/status |
| Version/checksum reproducible | PASS — canonical hashes dan repeated loader/config/manifest tests |
| Five validators implemented | PASS — C1–C5 pure server module |
| Required boundary tests pass | PASS — budget, return comparisons, night semantics, accessibility, dietary tests |
| Missing data never silently passes | PASS — INCOMPLETE/INVALID_INPUT; no empty-plan vacuous pass |
| Same semantics A/B/C | PASS — complete, fail, unknown dan missing-state fixtures |
| No AI runtime dependency | PASS — module dependency/source checks; no model calls |
| Private truth not public | PASS — allowlist payload, absent routes, production bundle checks |
| Machine-readable results | PASS — Zod result schema/status/reason/provenance |
| Constraint satisfaction separate from verified success | PASS — absence of verified success/submission fields tested |
| Reproducible tests | PASS — pinned deps, hand-calculated synthetic cases, supplied evaluation context |
| No fabricated experimental outcomes | PASS — QA only; development seed zero outcomes |

## Classification dan batas berikutnya

**PASS — M1/M2 software foundation.** Seluruh mandatory acceptance pada scope ini diverifikasi; exact jumlah test final dan commands ada pada laporan/rekaman aktual. Initial environment/test failures dan koreksinya didokumentasikan, tidak diberi label berhasil sebelum rerun.

**M3 development readiness: YA, dengan draft fixtures.** Session manager, randomized assignment dan counterbalancing runtime belum diimplementasikan. Keputusan D03/D05/D14 harus diselesaikan sebelum menggunakan kebijakan sesi untuk peserta; M3 tidak dimulai otomatis.

**Main study readiness: NOT READY.** D01–D16 tetap terbuka; official TLX handling/translation, ethics/consent, final catalogs, independent review, pilot, power/SAP, real-device qualification, full treatment/session/log integrity dan signed freeze belum selesai. Status ini tidak mengurangi bukti PASS implementasi draft M1/M2, dan tidak diubah menjadi klaim validitas eksperimen.
