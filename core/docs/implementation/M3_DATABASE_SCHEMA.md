# M3 — schema database dan invariants

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

Migrasi baru **002_experimental_runtime** menambahkan 15 tabel. Migrasi 001 tidak diedit. Semua FK merujuk metadata fondasi/pseudonym; tidak ada nama, email, consent identity vault atau PII fixture. Identitas/consent vault nyata belum dibuat.

| Tabel | Kunci / fungsi | Mutability |
|---|---|---|
| runtime_manifests | checksum PK; parent/slot/policy/source hashes | Append-only |
| runtime_cohorts | cohort UUID, pilot/main, seed/provenance/permutation/policy | Append-only; synthetic=true |
| allocation_slots | PK cohort+slot; unique cohort+position | Append-only |
| participants | UUID, FK cohort; status ACTIVE/WITHDRAWN | Status withdrawal |
| assignments | UUID; composite participant/cohort dan slot/cohort FK; kedua UNIQUE | Append-only, tidak recycle |
| sessions | UUID; unique assignment; stage/revision/lease/network/hold; version FKs | State mutable dengan assignment/version/terminal guards |
| session_credentials | UUID; unique token_hash; HUMAN/AGENT, expiry/revocation | Credential lifecycle, raw token tidak disimpan |
| trials | UUID; participant/session/period/mode/scenario/version/hash | Guard lifecycle/deadline/terminal; stream counter |
| plan_revisions | UUID; unique trial+revision dan trial+revisionUUID | Append-only canonical JSON, SHA-256, before hash, actor, command/time |
| submissions | UUID; unique trial; FK trial+revisionUUID | Append-only snapshot, closure actor/deadline/reason/success/scope |
| validator_reports | UUID; unique submission dan trial | Append-only laporan asli + version/input hash |
| domain_events | UUID; unique stream+sequence; metadata/version FKs | Append-only payload/envelope/hashes/time |
| command_receipts | PK session+command; body hash, original receipt | Append-only |
| stage_artifacts | UUID; unique session+command; content hash | Append-only; TEST_SIMULATION dan synthetic=true |
| technical_deviations | UUID; FK session/trial, code/severity/details/time | Append-only |

## Database enforcement

- Trial unique(session,phase,period), unique(session,phase,mode), unique(session,phase,scenario) dan partial unique satu RUNNING per sesi. Core hanya A/B/C, S1–S3; probe hanya B/C, X/Y dan period 1/2.
- Current revision composite FK deferred ke plan_revisions; insert revision dan pointer berpindah dalam transaksi sama.
- Guard trial menolak assigned-field edit, start/deadline reset, illegal lifecycle transition serta perubahan isi terminal. Counter audit tetap dapat bertambah sesudah closure untuk rejected operations.
- Guard session menolak replacement assignment/version dan membuka terminal stage. Transition evidence yang lebih rinci dijaga service/strict command, bukan klaim semua transition graph dijaga trigger.
- Deferred constraint triggers trial/submission/report menuntut matching closure kind, current revision/snapshot/hash, original report/version, pinned deadline, dan boundary HUMAN. Primary success=1 memerlukan core/HUMAN/complete/five pass; timeout core wajib 0; probe wajib null.
- Immutable trigger menolak UPDATE/DELETE pada original revisions, submission/report/events/receipts/artifacts/deviations dan provenance allocation. FK/unique menjadi lapisan tambahan di bawah row lock.
- Partial unique TRIAL_START/FINAL_SUBMIT per trial. Event stream ID harus sesuai session/trial dan content event ID/sequence harus sama dengan indexed columns. Payload/hash chain lengkap diverifikasi service dan verifier.
- Index running deadline, trial participant, domain-event session/time, credential session, technical-deviation session/time.

PostgreSQL owner/superuser tetap mampu menonaktifkan trigger atau merusak DB; M3 tidak mengklaim perlindungan terhadap administrator jahat. Role produksi least privilege, signed manifests dan anchor independen adalah gate berikutnya.

## Migrasi dan seed

db:migrate default menerapkan 001+002. Test historis foundation memakai scope eksplisit agar dapat menguji 001 sendiri. F06 menguji up kedua migrasi, second-up kosong, rollback hanya M3 ke 001, memastikan foundation masih ada, lalu reapply 002 pada PostgreSQL nyata. db:rollback CLI menghapus KEDUA migrasi pada database development; jangan gunakan pada database penelitian. Seed tetap metadata saja; participant/outcome hanya dibuat oleh fixture/harness berlabel sintetis.

Versi database teramati: PostgreSQL 18.6 on x86_64-windows, compiled by msvc-19.44.35228, 64-bit. Lihat PHASE3_VERIFICATION_RESULTS.json untuk bukti dan source checksum. Snapshot DB bukan dataset analisis studi.
