# Keputusan terbuka setelah M1/M2

**RESEARCHER DECISION REQUIRED.** Register D01–D16 Phase 1 tetap OPEN; tidak ada keputusan peneliti ditutup oleh engineer, test atau draft generator. Tidak ada approval/pilot/freeze yang direkayasa. Di bawah adalah dampak implementasi aktual, bukan pengganti [register otoritatif Phase 1](../13_methodological_risks_and_decisions.md).

| ID | Dampak aktual M1/M2 | Prasyarat berikutnya |
|---|---|---|
| D01 | 18:00/19:00–06:00 adalah default kandidat UNAPPROVED; inclusive/strict return dan half-open/closed night dapat dikonfigurasi dan diuji | Pilih aturan final/tanggal/zone sebelum scenario freeze |
| D02 | Family 2/1/1, satu room-option per stay, rooms×nights, structured tags dan required slots. Resource guards 30/31 hari dan 20 rooms dinyatakan | Setujui kapasitas/meal completeness dan needs mixed rooms/other itinerary invariants sebelum schema final |
| D03 | Belum ada trial clock/deadline/idle/activity timing; C2 hanya deadline perjalanan | Praspesifikasi onset/receipt/timeout/recovery sebelum M3/M7 |
| D04 | Tidak ada screening/consent/comprehension implementation | Final eligibility/remediation dan approvals sebelum participant use |
| D05 | Data validation errors dibedakan incomplete/invalid; belum ada session technical-missing workflow | Aturan interruptions/resumption/major deviations sebelum M3 |
| D06 | X/Y hanya pack draft, belum injection/gates/exposure/timeout/correction semantics | Freeze schedule balancing dan denominator sebelum M6 |
| D07 | Tidak mengukur detection/false alarm/correction; C1 menghitung fee faktual meski acknowledgement kosong | Freeze coding evidence dan E2 correction predicate, jangan samakan C1 dengan correction |
| D08 | instrument_version=not-implemented-m7, tidak ada TLX UI/data | Review manual/terjemahan/orientation/resolution sebelum M7 |
| D09 | Desktop Chrome dengan viewport/touch emulation teruji; belum Android/iOS nyata/BYOD qualification | Tetapkan device study dan browser builds sebelum pilot/M4/M9 |
| D10 | Loopback-only developer routes, environment validation dan no-secret logging; belum consent vault/retention/deletion workflow | Persetujuan institusi/lokasi data/akses/retensi sebelum participant data |
| D11 | ai_policy_version=not-implemented-m5; no live/cached/scripted recommendation execution | Coverage/latency/authority dan treatment fidelity sebelum M5 |
| D12 | Tidak ada power simulation atau statistical analysis; N30 tidak diputuskan cukup | SESOI, N, SAP/preregistration sebelum main recruitment |
| D13 | Tidak ada deception/probe injection/recording/recruitment | Persetujuan etik, consent/limited disclosure/debrief sebelum pilot atau studi sesuai aturan institusi |
| D14 | Tidak ada allocation/replacement/stopping runtime | Aturan withdrawal/replacement dan audit counts sebelum M3 recruitment workflow |
| D15 | Tidak ada owner bernama atau production hosting. PostgreSQL portable hanya dev/QA | Tetapkan PI, operator, scenario owner, validator reviewer, analyst, auditor/operations |
| D16 | `evaluated_at` supplied caller dan hashes tersedia; belum activity coding/qualitative derivation | Freeze time partition/coding/missingness sebelum M7/analysis |

## Batas engineering yang perlu diketahui M3

**ENGINEERING RECOMMENDATION.** Gunakan validator result sebagai constraint assessment saja, bukan verified_task_success. M3 harus mem-pin actual scenario/hash/validator/manifest pada immutable first human final submit, mengatur deadline/terminal status dan append-only transaction. Tabel M1 tidak mendukung participant collection; buat schema baru yang sesuai kontrak V2, jangan memasukkan peserta ke validation_test_records.

Configuration loader sengaja tidak mempunyai approval workflow; `frozen` pada test hanyalah content freeze, bukan izin main study. Full signed manifest, exact application asset hashes, institutional keys/roles dan production pack loader adalah gate release study yang belum dibuat. Jangan menghapus guard untuk memudahkan demo peserta.

Independent two-person review scoring/validator/SAP belum dilakukan; self-check agent dan automated tests tidak menggantikan reviewer penelitian. Prototype sekarang dapat digunakan untuk **developer-level M3 work dengan draft fixtures**, bukan pengumpulan data.
