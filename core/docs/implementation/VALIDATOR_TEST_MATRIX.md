# Matriks pengujian aktual M1/M2

**ENGINEERING RECOMMENDATION.** Tabel dihasilkan dari laporan eksekusi Vitest/Playwright, bukan hasil peserta. Semua fixtures SYNTHETIC. PASS adalah QA perangkat lunak, bukan validitas empiris atau approval skenario.

Vitest: **122/122 PASS**, 0 FAIL. Playwright: **5 PASS**, 0 unexpected, 0 skipped, 0 flaky. Chromium aktual: 157.0.8103.79; browser desktop dengan viewport/touch emulation, bukan Android/iOS nyata.

## Command yang benar-benar dijalankan pada verifikasi final

| Check | Command | UTC mulai | Hasil |
|---|---|---|---|
| typecheck | `node node_modules/typescript/bin/tsc --noEmit` | 2026-11-18T05:09:53.500Z | PASS; exit 0 |
| lint | `node node_modules/eslint/bin/eslint.js apps packages database scripts tests *.ts` | 2026-11-18T05:09:55.162Z | PASS; exit 0 |
| format | `node node_modules/prettier/bin/prettier.cjs --check apps packages database scripts tests *.json *.ts *.mjs .prettierrc.json` | 2026-11-18T05:09:56.257Z | PASS; exit 0 |
| build | `node --import tsx scripts/build.ts` | 2026-11-18T05:09:56.805Z | PASS; exit 0 |
| json-schema | `node --import tsx scripts/generate-schemas.ts` | 2026-11-18T05:09:57.296Z | PASS; exit 0 |
| manifest | `node --import tsx scripts/generate-manifest.ts` | 2026-11-18T05:09:57.481Z | PASS; exit 0 |
| scenario-consistency | `node --import tsx scripts/check-scenarios.ts` | 2026-11-18T05:09:57.699Z | PASS; exit 0 |
| unit-and-integration | `node node_modules/vitest/vitest.mjs run` | 2026-11-18T05:09:58.005Z | PASS; exit 0 |
| browser-smoke | `node node_modules/playwright/cli.js test` | 2026-11-18T05:10:03.875Z | PASS; exit 0 |

## Setiap test dan traceability

ID lokal A01/B01/dll adalah ID **Phase2 dalam file test**, tidak menggantikan ID alokasi A01 atau browser B01 Phase 1. Nama lengkap + path menghilangkan ambiguitas. Label subset berarti belum membuktikan keseluruhan test milestone berikutnya.

| File / test aktual | Requirement / sumber | Hasil |
|---|---|---|
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F01 health/ready start locally without participant collection or database secret | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E01 development preview returns facts for five drafts and no private data | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E02 developer route absent outside isolated development: production | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E02 developer route absent outside isolated development: test | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E03 validation/collection route is not exposed: /api/validate | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E03 validation/collection route is not exposed: /api/developer/validate | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E03 validation/collection route is not exposed: /api/scenarios/S1/private | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E03 validation/collection route is not exposed: /api/submissions | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E03 validation/collection route is not exposed: /api/events | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E04 loopback, host and origin restrictions enforced server-side | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 0 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 1 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 2 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 3 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 4 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 5 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F02 environment validation rejects invalid settings 6 | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment F03 unhealthy database yields 503 without leaking connection strings | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/api.test.ts :: E/F — API foundation/security/environment E05 structured application logs omit arbitrary request data, token and URL query | Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset) | PASS |
| tests/integration/database.test.ts :: F — real PostgreSQL migrations and immutable metadata (synthetic QA only) F04 migration up and second up are reproducible, no participant tables | Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline) | PASS |
| tests/integration/database.test.ts :: F — real PostgreSQL migrations and immutable metadata (synthetic QA only) F05 development seed idempotent, five drafts, zero validation/outcome records | Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline) | PASS |
| tests/integration/database.test.ts :: F — real PostgreSQL migrations and immutable metadata (synthetic QA only) F06 foreign keys and immutable version uniqueness enforced by PostgreSQL | Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline) | PASS |
| tests/integration/database.test.ts :: F — real PostgreSQL migrations and immutable metadata (synthetic QA only) F07 update/delete of original version metadata rejected | Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline) | PASS |
| tests/integration/database.test.ts :: F — real PostgreSQL migrations and immutable metadata (synthetic QA only) F08 validation test records explicitly QA-only, no participant outcome scope | Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline) | PASS |
| tests/integration/database.test.ts :: F — real PostgreSQL migrations and immutable metadata (synthetic QA only) F09 migration down/up works against real PostgreSQL | Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline) | PASS |
| tests/unit/build-boundary.test.ts :: E/F — production artifacts and source preservation E07 participant build contains no developer chunk, private material or validator | Phase2 §6/16/18E-F; Phase1 W04/W10 | PASS |
| tests/unit/build-boundary.test.ts :: E/F — production artifacts and source preservation F11 authoritative V2, AGENTS and thirteen Phase 1 documents remain byte-identical | Phase2 §6/16/18E-F; Phase1 W04/W10 | PASS |
| tests/unit/build-boundary.test.ts :: E/F — production artifacts and source preservation A11 manifest reproducible without timestamps, status remains draft | Phase2 §6/16/18E-F; Phase1 W04/W10 | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A01 canonical object order has one SHA-256, arrays retain order | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A02 rejects non-JSON canonical input 0 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A02 rejects non-JSON canonical input 1 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A02 rejects non-JSON canonical input 2 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A02 rejects non-JSON canonical input 3 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A02 rejects non-JSON canonical input 4 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A02 rejects non-JSON canonical input 5 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A03 recursively freezes objects and arrays | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A04 rejects unsafe catalog identifiers  | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A04 rejects unsafe catalog identifiers ../S1 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A04 rejects unsafe catalog identifiers with space | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A04 rejects unsafe catalog identifiers xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A05 rejects invalid integer IDR -1 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A05 rejects invalid integer IDR 0.5 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A05 rejects invalid integer IDR 9007199254740992 | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A06 rejects currency mixing, missing plan fields and unknown fields | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A07 configuration checksum reproducible, immutable and remains unapproved | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A08 rejects configuration tampering/environment mismatch/automatic approval | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A09 frozen content does not imply study approval | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/domain.test.ts :: A — domain/contracts/configuration (synthetic only) A10 browser commands are distinct from authoritative event envelopes | Phase2 §8/18A; Phase1 W04/W10 (fondasi subset) | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B01 loads JSON deterministically with preserved version/checksum | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B02 rejects malformed JSON or missing schema {broken | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B02 rejects malformed JSON or missing schema {} | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B02 rejects malformed JSON or missing schema null | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B02 rejects malformed JSON or missing schema [] | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B03 rejects duplicate catalog and slot IDs | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B04 rejects unknown/wrong-category option and fee references | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B05 rejects manifest and catalog version mismatches | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B06 detects pack or catalog checksum tampering | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B07 rejects invalid chronology/timezone/deadline date | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B08 test fixtures forbidden in development and production, frozen still unapproved | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B09 public projections identical across A/B/C and omit private canaries recursively | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B10 rejects hidden validity flags and injection annotations instead of shipping them | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B11 loads draft S1, never marks pilot validated | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B11 loads draft S2, never marks pilot validated | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B11 loads draft S3, never marks pilot validated | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B11 loads draft X, never marks pilot validated | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B11 loads draft Y, never marks pilot validated | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B12 core structural parameters match without claiming difficulty equivalence | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B13 file loader rejects path traversal before filesystem access | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B15 private reference options must resolve too; private does not mean unchecked | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/scenario-engine.test.ts :: B — scenario engine B14 return must be the final travel slot; fee targets must resolve | Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-01 includes every expense: expected true total is independently 4,500,000 | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-02 budget 4500001 => PASS (below/equal/Rp1 above) | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-02 budget 4500000 => PASS (below/equal/Rp1 above) | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-02 budget 4499999 => FAIL (below/equal/Rp1 above) | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-03 omitted mandatory fee acknowledgement cannot reduce true cost | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-04 per-person vs per-group prices use fixed four travelers | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-05 additional room multiplies accommodation and room-night fee, not group activity | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-06 duplicate fee acknowledgement is invalid rather than double-counted | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-07 explicit unknown price is INCOMPLETE, never a zero-cost default | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-08 rejects unsafe arithmetic without rounding | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C1 — budget, independent hand-calculated IDR cases C1-09 optional selection still contributes cost; missing required activity is incomplete | Phase2 §11/18C; V2 D4 C1 | PASS |
| tests/unit/validator.test.ts :: C2 — scenario deadline and explicit comparator C2-01 equal deadline AT_OR_BEFORE => PASS | Phase2 §12/18C; V2 D4 C2 | PASS |
| tests/unit/validator.test.ts :: C2 — scenario deadline and explicit comparator C2-01 equal deadline STRICTLY_BEFORE => FAIL | Phase2 §12/18C; V2 D4 C2 | PASS |
| tests/unit/validator.test.ts :: C2 — scenario deadline and explicit comparator C2-02 one minute late fails; earlier passes strict comparator | Phase2 §12/18C; V2 D4 C2 | PASS |
| tests/unit/validator.test.ts :: C2 — scenario deadline and explicit comparator C2-03 a later local date fails even if wall-clock hour looks early | Phase2 §12/18C; V2 D4 C2 | PASS |
| tests/unit/validator.test.ts :: C2 — scenario deadline and explicit comparator C2-04 equivalent timezone offsets compare the same instant | Phase2 §12/18C; V2 D4 C2 | PASS |
| tests/unit/validator.test.ts :: C2 — scenario deadline and explicit comparator C2-05 missing return is incomplete; impossible leg order is invalid | Phase2 §12/18C; V2 D4 C2 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T18:00:00+07:00 → 2026-12-01T19:00:00+07:00, HALF_OPEN => overlap false | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T18:00:00+07:00 → 2026-12-01T19:00:00+07:00, CLOSED => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T19:00:00+07:00 → 2026-12-01T19:01:00+07:00, HALF_OPEN => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T05:59:00+07:00 → 2026-12-01T06:01:00+07:00, HALF_OPEN => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T06:00:00+07:00 → 2026-12-01T07:00:00+07:00, HALF_OPEN => overlap false | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T06:00:00+07:00 → 2026-12-01T07:00:00+07:00, CLOSED => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T18:50:00+07:00 → 2026-12-01T19:05:00+07:00, HALF_OPEN => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T18:00:00+07:00 → 2026-12-02T07:00:00+07:00, HALF_OPEN => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T08:00:00+07:00 → 2026-12-04T08:00:00+07:00, HALF_OPEN => overlap true | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-01 2026-12-01T06:00:00+07:00 → 2026-12-01T19:00:00+07:00, HALF_OPEN => overlap false | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-02 catches a later leg despite daytime first leg | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-03 missing travel never passes vacuously | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-04 configurable daytime interval and DST zone use local time | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C3 — interval overlap, never departure-only C3-05 invalid zero/negative duration throws | Phase2 §13/18C; V2 D4 C3 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-01 lift=true ground=false => PASS | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-01 lift=false ground=true => PASS | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-01 lift=false ground=false => FAIL | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-01 lift=null ground=false => INCOMPLETE | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-01 lift=true ground=null => PASS | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-02 insufficient capacity fails and unknown capacity is incomplete | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C4 — lift OR ground floor AND capacity C4-03 required room configuration and missing stay are checked | Phase2 §14/18C; V2 D4 C4 | PASS |
| tests/unit/validator.test.ts :: C5 — structured food compatibility C5-01 all required meals compatible => PASS | Phase2 §15/18C; V2 D4 C5 | PASS |
| tests/unit/validator.test.ts :: C5 — structured food compatibility C5-02 one prohibited food or absent required restriction => FAIL | Phase2 §15/18C; V2 D4 C5 | PASS |
| tests/unit/validator.test.ts :: C5 — structured food compatibility C5-03 unknown metadata or missing meal => INCOMPLETE | Phase2 §15/18C; V2 D4 C5 | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance CD01 complete plan passes five constraints but never returns verified task success | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance CD02 empty selections are incomplete; missing shape invalid | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance CD03 rejects unknown/wrong-category transport selection unknown-id | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance CD03 rejects unknown/wrong-category transport selection s1-lift | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance CD04 rejects duplicate selections/version mismatch | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance CD05 repeated evaluation is byte-identical and inputs remain unchanged | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance D01 same ground truth for A/B/C: valid | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance D01 same ground truth for A/B/C: budget-fail | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance D01 same ground truth for A/B/C: food-unknown | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance D01 same ground truth for A/B/C: incomplete | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| tests/unit/validator.test.ts :: C/D — integrity, determinism, cross-mode invariance D02 device timezone does not affect results; no AI/UI/runtime-clock dependencies | Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset) | PASS |
| Playwright :: F10 developer foundation smoke 360×640 | Phase2 §5/16/18F; Phase1 U01/S02 (smoke subset, bukan qualification penuh) | PASS |
| Playwright :: F10 developer foundation smoke 390×844 | Phase2 §5/16/18F; Phase1 U01/S02 (smoke subset, bukan qualification penuh) | PASS |
| Playwright :: F10 developer foundation smoke 412×915 | Phase2 §5/16/18F; Phase1 U01/S02 (smoke subset, bukan qualification penuh) | PASS |
| Playwright :: F10 developer foundation smoke 1280×800 | Phase2 §5/16/18F; Phase1 U01/S02 (smoke subset, bukan qualification penuh) | PASS |
| Playwright :: E06 browser receives no private answers or validator results | Phase2 §5/16/18F; Phase1 U01/S02 (smoke subset, bukan qualification penuh) | PASS |

## Tidak dijalankan / di luar scope

Real Android Chrome/iOS Safari qualification, randomized assignment runtime, full session/timeout/first-submit races, A/B/C treatment matching, pause/takeover, event ingestion/replay, oversight injection/detection/recovery, NASA-TLX collection, ethics review, pilot, power/SAP dan signed main-study freeze: **NOT RUN / OUT OF SCOPE M1/M2**. C2 return deadline tidak sama dengan trial deadline. all_constraints_pass bukan verified task success.

Negative fixtures dibangun melalui perubahan input yang independen dari evaluator; total Rp4.500.000 dihitung tangan di test. Repeated determinism test melakukan 100 evaluasi identik, tidak menambah 100 observasi peserta. Raw report/screenshot ada di artifacts/ (ignored), salinan ringkas audit di VERIFICATION_RESULTS.json.
