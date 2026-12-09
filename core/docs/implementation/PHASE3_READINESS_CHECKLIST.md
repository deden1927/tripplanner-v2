# Phase 3 — acceptance dan readiness

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

**Klasifikasi: PASS — software M3 sintetis.** Participant study/main freeze: **BLOCKED**. M4 development: **READY WITH OPEN DECISIONS**, memerlukan instruksi eksplisit berikutnya. Tidak ada klaim experimentally valid hanya dari automated tests.

| Acceptance pengguna | Status aktual | Implementasi / evidence |
|---|---|---|
| Regresi Phase 2 PASS | PASS — Baseline 122+5 dijalankan ulang; semua regresi final PASS | I01 + raw baseline/final |
| Semua N30 assignments valid | PASS — 30 slot exact, 90 core, probe16/14 dipertahankan | A01/B02 |
| Concurrent assignments tidak duplicate | PASS — cohort lock + persisted permutation + unique constraints | B02/B03 |
| Assigned conditions preserved | PASS — trial assigned fields pinned; forged client fields ditolak | D01/F04/G01 |
| Illegal stages rejected | PASS — typed evidence, stage revision, no HTTP bypass | C01–C04/G02/G03 |
| Deadline persistent saat refresh | PASS — START sekali; server deadline immutable | D02/H01 |
| Satu primary terminal closure | PASS — UNIQUE trial; row locks; deferred matching report | E04/D04/F04 |
| First-final immutable | PASS — snapshot/report/revision/receipt append-only | E01/E05/F04 |
| Human final server-authoritative | PASS — HUMAN token + confirmation + own trial + lease/revision | G01/E01 |
| Timeout tidak forge final | PASS — SYSTEM/TRIAL_TIMEOUT; FINAL_SUBMIT count=0 | D04/D06 |
| Verified success benar | PASS — timely human complete5pass=1; invalid/timeout0; technical null | E01–E03/C02/D03/H06 |
| Hash/event konsisten | PASS — canonical SHA-256 + typed stream sequence/hash verifier | F01/F05 |
| Reconnect preserves committed state | PASS — fresh runtime/DB connection; receipt recovery | H01/H03 |
| Unauthorized actions rejected | PASS — strict commands, session auth, local operator gate | G01–G04 |
| Real database concurrency PASS | PASS — PostgreSQL 18.6 + real locks, races, rollback | B02/B03/E04–E06/D04–D06/F02 |
| No production recruitment | PASS — flag false default; production enable rejected | G02/G04 |
| Versions traceable | PASS — parent + runtime hashes + immutable cohort policy/seed provenance | I01/I02/resources |
| Methodological decisions documented | PASS — D01–D16 OPEN, no forged approval | PHASE3_OPEN_DECISIONS |

Final actual checks: 169/169 Vitest, 5/5 Playwright, semua 9 verify checks PASS; 32 preserved hashes sama. Tabel ini merujuk run pada [matrix](M3_CONCURRENCY_TEST_MATRIX.md) dan [JSON hasil](PHASE3_VERIFICATION_RESULTS.json), bukan klaim penelitian.

## Yang belum siap

- BLOCKED: main-study freeze, recruitment, real participant data, ethics/consent/limited disclosure/retention approvals dan penutupan keputusan D yang relevan.
- NOT IMPLEMENTED (di luar M3): full A/B/C UI, actual instrument completion, live/cached AI execution/treatment fidelity, oversight error injection/coding, full TLX questionnaire, behavioral telemetry/derived measures, analysis/export pipeline.
- NOT RUN: Android Chrome/iOS Safari nyata, real-participant recovery/gestures, OS/power-loss/backup restoration, production security/load qualification, independent reviewer dan pilot/power.
- PARTIAL (fondasi): hash chain belum external anchor; credentials/local gates belum production identity/role system; runtime reconstruction test belum full operational disaster recovery.

**REQUIRED BY PROTOCOL.** Jangan merekrut atau menyebut draft scenario scientifically equivalent karena test lulus. Jangan mengubah N30/probe16/14, memasukkan PII, menimpa first-final atau memberi approval otomatis. Perubahan selanjutnya membutuhkan manifest/version baru dan regression relevan. Berhenti pada M3.
