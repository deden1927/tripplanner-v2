# 12 — Roadmap implementasi setelah Phase 1

Status: rencana Phase 2+, tidak memberikan instruksi menjalankan implementasi sekarang. Label mengikuti [01](01_protocol_platform_amendment.md). Seluruh urutan/module di bawah **ENGINEERING RECOMMENDATION**; invarian penelitian tetap **REQUIRED BY PROTOCOL**.

## Aturan lintas milestone

**ENGINEERING RECOMMENDATION.** Path di bawah adalah calon file, belum dibuat. Setiap milestone selesai hanya jika objective/acceptance dan required tests PASS dengan report/version hash, dokumen terkait diperbarui, tidak ada fixture dilabel data peserta, serta reviewer mencatat research validity checks. Test schema/domain dapat dibuat sebelum keputusan researcher final dengan fixture provisional, tetapi freeze/build studi bergantung keputusan tersebut tidak boleh diaktifkan. Peneliti dapat meninjau desain dan menyetujui D terkait di [13](13_methodological_risks_and_decisions.md) sebelum pekerjaan dependent, bukan menyetujui ulang setiap edit rutin.

## M1 — Research foundations dan data schemas

**ENGINEERING RECOMMENDATION.** Objective: tetapkan typed contracts, monorepo boundary dan manifest agar integritas dapat diuji sebelum UI.

- Dependencies: Phase 2 diminta eksplisit; V2/Phase 1 dibaca, owner/reviewer ditunjuk; D01/D02/D04/D08/D10/D12 diputuskan untuk final study schema, draft eksplisit diperbolehkan sebelumnya.
- Files/modules: `packages/contracts/{scenario,plan,event,session,questionnaire,manifest}.schema.json`, `packages/contracts/README.md`, `study/decisions.md`, `study/version-manifest.schema.json`, dependency lock/CI config. Hidden truth contract tidak diekspor ke frontend package entry.
- Acceptance: schema strict, versioned, IDs/NULL/enum dijelaskan; public/private projection test tidak membawa expected answers; contoh fixture jelas `test_only`; dataset pilot/main namespace berbeda.
- Required automated tests: L01 contract subset, S01 schema/privacy fixtures, schema negative cases integer/date/ref/unknown fields; test import boundary melarang validator/private pack pada browser.
- Research validity checks: RQ→outcome→field di 02/08 utuh, proposal nilai jam tetap provisional hingga approved, tidak ada endpoint/metrik baru tanpa mapping.
- Definition of Done: reviewer menyetujui contracts dan sumber setiap field, report test tersimpan, manifest draft hash tersedia; belum ada recruitment atau klaim freeze.

## M2 — Scenario engine dan validator

**ENGINEERING RECOMMENDATION.** Objective: ground truth deterministik dan scenario fixtures yang dapat dibuktikan valid.

- Dependencies: M1; D01/D02 untuk boundary/tanggal/metadata final.
- Files/modules: `packages/scenario-engine/`, `packages/validator/`, `study/scenarios/{S1,S2,S3}.json`, `study/catalog/`, `tests/validator/`, `study/scenario-validation-report.md`.
- Acceptance: ≥1 valid solution per scenario, required slots/katalog/five constraints lengkap; score 0–5/verified success sesuai 06; all fee components termasuk yang tidak masuk displayed estimate; validator tidak memanggil model/policy/network; canonical input menghasilkan hash/output sama.
- Required automated tests: V01–V14, positive/negative per constraint, multi-day/night boundary, missing metadata/input, property tests canonical hash dan independent reference fixture.
- Research validity checks: jumlah alternatif/distraktor/steps/cost setara dan diinventaris; kesetaraan kesulitan empiris tetap menunggu pilot. Independent reviewer menghitung contoh biaya/waktu secara manual tanpa memakai policy code.
- Definition of Done: semua boundary tests pada rules approved PASS dan report checksum; ground truth dipisah public pack, tidak ada feedback peserta; sign-off reviewer validator.

## M3 — Session manager dan allocation

**ENGINEERING RECOMMENDATION.** Objective: assignment tetap, lifecycle server dan closure trial atomik.

- Dependencies: M1/M2; D03/D04/D05/D14 untuk start/deadline/technical rules.
- Files/modules: `apps/api/session/`, `apps/api/assignment/`, `apps/api/commands/`, `db/schema/`, `study/assignment/counterbalance_N30.csv`, randomization manifest restricted, `tests/session/`.
- Acceptance: Lampiran A ditranskripsi exact, randomized identity mapping dipersist sekali, unique slots/participant; stage guards 07; first-submit/timeout unique dan immutable; persisted deadline/revision/lease; no preference-based condition.
- Required automated tests: A01–A04, I01–I04 transaction/assignment subset, T01, E02/E03 API subset; concurrent allocate/submit/timeout and crash rollback.
- Research validity checks: planned/realisasi counts terpisah, withdrawal/partial/technical categories tidak disamakan, slot started tidak ditukar. Replacement/stopping policy preregistered, bukan regenerate allocation otomatis.
- Definition of Done: restore/refresh/concurrency reports PASS; API cannot change assigned mode via request; source allocation hash dan session version traceable.

## M4 — Shared mobile web UI

**ENGINEERING RECOMMENDATION.** Objective: shell responsif dengan factual access setara sebelum memasang treatment.

- Dependencies: M1/M3; D09 untuk device/browser qualification, D08 wording questionnaire saat UI terkait.
- Files/modules: `apps/web/src/shell/`, `apps/web/src/screens/`, `apps/web/src/catalog/`, `apps/web/src/accessibility/`, `tests/browser/shared-shell/`.
- Acceptance: screen inventory 05, detail transport/hotel/meals/fees, manual editor dan review/final, ready/receipt/reconnect; touch ≥44px, minimum/breakpoints, no hidden validator. Participant UI tidak memuat stack/debug/hidden answer metadata.
- Required automated tests: U01/U02 accessibility/viewport, E03 navigation/refresh subset, S02 public bundle/response, same-state fixture comparisons; performance U03 qualification.
- Research validity checks: scroll/detail access dan navigation equivalent; tidak memperkenalkan visual advantage unrelated ke C/B; aksesibility accommodations disepakati.
- Definition of Done: supported viewports pass dengan screenshot evidence dan real-device smoke test; common component inventory menunjukkan hanya affordance authority yang berbeda nanti.

## M5 — Delegation treatments A/B/C

**ENGINEERING RECOMMENDATION.** Objective: otoritas berbeda dengan plan reducer/katalog yang sama.

- Dependencies: M2/M3/M4; policy coverage/latency D11.
- Files/modules: `packages/delegation-policy/`, `apps/api/ai-adapter/`, `apps/api/agent-scheduler/`, `apps/web/src/treatments/`, `study/ai-policy/`, `tests/fidelity/`.
- Acceptance: A tanpa AI; B suggestion tidak mutate tanpa human accept/edit; C commit agent dan feed inspectable, pause/resume/correct/takeover nyata; final human submit semua mode. State key B/C matching, tidak ada fallback live.
- Required automated tests: F01–F05, I04 stale writer/agent races, E04 lifecycle subset, U02 intervention reachability, deterministic same-key content/delta tests pada reachable states.
- Research validity checks: core zero seeded errors, manual reject/override bebas, tidak mengeksklusi noncompliant participant, waiting berbeda dari active review.
- Definition of Done: negative-authority tests PASS, policy provenance/matching report signed; idle/background behavior tercatat, cached vs scripted disebut jujur.

## M6 — Oversight probes dan controlled AI policy

**ENGINEERING RECOMMENDATION.** Objective: matched E1/E2 dan decoy delivered secara terpisah dari core.

- Dependencies: M2/M3/M5; D06/D07/D11/D13 untuk gate/delivery/coding/ethics disclosure.
- Files/modules: `study/probes/{X,Y}.json`, `study/probe-schedule.csv`, `packages/probe-engine/`, `apps/web/src/probe/`, `study/probe-coding-manual.md`, `tests/probes/`.
- Acceptance: satu B/satu C dengan varian berbeda; count/order allocation sesuai approved schedule; tepat dua faults dan satu decoy valid, tanpa truth hint; availability/visibility/detection berbeda; B reject+replace dan C repair dapat diselesaikan; no feedback probe1→probe2.
- Required automated tests: P01–P05, V12c/V13 repair checks, A04 margin checks, F02 probe matching, fixtures preempted delivery/technical failure/timeout/false alarm.
- Research validity checks: denominator dua scheduled, deliberate fault tidak masuk core, review opportunity/severity matched dan limitation recommendation vs execution dilaporkan.
- Definition of Done: delivery/fidelity/correction report PASS, reviewer menyetujui decoy dan disclosure; probe data grain terpisah dari core.

## M7 — Event logging dan NASA-TLX

**ENGINEERING RECOMMENDATION.** Objective: durable append-only/replay, defensible timing dan tiga questionnaire core yang benar.

- Dependencies: M1/M3–M6 untuk integrasi lengkap; kontrak event minimal sudah dipasang transaksional sejak M3. D03/D07/D08/D11/D16 untuk timing/coding/instrument final.
- Files/modules: `packages/event-codebook/`, `apps/api/event-ingest/`, `apps/api/questionnaires/`, `apps/web/src/telemetry/`, `apps/web/src/questionnaires/`, `analysis/derivations/`, `tests/logging/`, `tests/questionnaires/`.
- Acceptance: semua fields 08, domain event satu transaksi dengan mutation, raw chain/anchor, IndexedDB telemetry-only/reconciliation, first snapshot/replay, time partition dengan unknown gaps; enam TLX skor oriented, no defaults, refusal/missing bukan zero, no probe TLX.
- Required automated tests: L01–L05, T01–T05, Q01–Q05, P03/P04, C01 fixtures, I02/I03 fault tests, E05 network/dropped ACK.
- Research validity checks: UI visible bukan awareness; manual action bukan tap count; completion tidak dipotong waiting; Performance tidak double reversed; no retrospective outcome/questionnaire editing.
- Definition of Done: golden trace replay/hash/derived measures match 100%, questionnaire fixture scores expected, all corrupt/gap cases flagged; independent scoring review recorded.

## M8 — Research admin dan export

**ENGINEERING RECOMMENDATION.** Objective: researcher mengaudit sesi/data tanpa dapat menulis ulang hasil.

- Dependencies: M3/M6/M7; D10/D12/D14/D15/D16 untuk akses/retensi/missingness/SAP/owners.
- Files/modules: `apps/admin/`, `apps/api/admin/`, `apps/api/export/`, `analysis/data-dictionary.md`, `study/security-and-withdrawal-runbook.md`, `tests/export/`, `tests/security/`.
- Acceptance: role-based session monitoring/deviation, restricted private validator report, consistent-snapshot exports 08, planned trial/missing rows lengkap, participant clustering/covariates, manifest/hashes/permission audit, consent vault terpisah dan deletion ledger.
- Required automated tests: S01–S04, X01–X03, L04 role/tamper, backup restore and withdrawal drill, CSV escaping/no PII, deterministic derivation fixtures.
- Research validity checks: dashboard tidak memperlihatkan solusi ke peserta/operator yang memberi bantuan, raw tidak diedit, exclusions annotations transparent, core/probe tidak dipool.
- Definition of Done: auditor dapat reproduce fixture outcomes dari export, unauthorized access negative tests PASS, recovery/deletion reports dan dictionary tersedia; tidak ada fictional results page.

## M9 — Automated QA dan pilot readiness

**ENGINEERING RECOMMENDATION.** Objective: membuktikan release layak dipilot, kemudian memenuhi study freeze, tanpa menyamakan keduanya.

- Dependencies: M1–M8; keputusan D relevan closed, ethics/procedure sebelum pilot/recruitment; device access nyata untuk B01/B02.
- Files/modules: `tests/e2e/`, `tests/mobile/`, `study/qa-report.md`, `study/pilot-plan.md`, `study/freeze-checklist.md`, `study/version-manifest.json`, `study/power-sensitivity-report.md`, preregistration artifact.
- Acceptance: seluruh critical tests 11 PASS pada pinned release; E01 full flow, B01 Chrome Android/B02 Safari iOS nyata; all missing/failure paths auditable. Pilot 5–8 terpisah menjalankan script dan fatigue/equivalence review; final N/SESOI/SAP ditetapkan dengan laporan yang sungguh dijalankan.
- Required automated tests: regression seluruh V/A/I/E/U/B/L/T/F/P/Q/S/X yang relevan, replay/export against seed fixtures; power simulation QA dengan simulated label dan model assumption checks saat diotorisasi.
- Research validity checks: tidak mengklaim equivalence dari pilot kecil; ceiling/floor/perbedaan scenario ditinjau sebelum main; no post hoc tuning atau stopping berdasar p. Lampiran B selesai dan independent reviewer menandatangani validator/scoring/SAP/freeze.
- Definition of Done: readiness pilot dan readiness main ditulis dua keputusan terpisah; unresolved critical=0, ethics dan consent approved, manifest freeze signed dan all reports dapat ditelusuri. Jika fail, block main recruitment, perbaiki versi dan uji ulang bagian terdampak.

## Urutan yang direkomendasikan

**ENGINEERING RECOMMENDATION.** Jalankan M1→M2→M3→M4→M5→M6→M7→M8→M9, dengan event transaction skeleton sejak M3 agar instrumentation tidak ditempel sesudah state engine selesai. Milestone boleh diuji secara independen memakai fixture/dummy session yang jelas test-only; pengguna nyata hanya setelah kebijakan consent/etik siap. Tidak memulai tahap ini otomatis: mandat saat ini berhenti pada dokumentasi Phase 1.
