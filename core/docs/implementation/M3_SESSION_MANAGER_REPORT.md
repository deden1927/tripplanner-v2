# M3 — session manager dan batas izin

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

**REQUIRED BY PROTOCOL.** Assignment, phase/mode/scenario, stage, revision, start dan deadline berasal dari server/DB. Browser hanya mengirim command dan expected revision. Tidak ada stage PATCH, parameter URL pengganti scenario atau endpoint penulis domain event.

## State machine

~~~text
CONSENT → SCREENING → BASELINE → TUTORIAL → COMPREHENSION_CHECK
→ CORE_1_READY → CORE_1_RUNNING → TLX_1
→ CORE_2_READY → CORE_2_RUNNING → TLX_2
→ CORE_3_READY → CORE_3_RUNNING → TLX_3
→ PROBE_1_READY → PROBE_1_RUNNING → PROBE_2_READY → PROBE_2_RUNNING
→ DEBRIEF → COMPLETE
~~~

Artefak consent ditolak → CLOSED_NO_CONSENT; screening tidak eligible → CLOSED_INELIGIBLE. Comprehension gagal tetap pada tahap yang sama. WITHDRAWN dan CLOSED_TECHNICAL adalah terminal alternatif. Terminal tidak bisa dibuka ulang. Unstarted rows tetap PLANNED/PREPARING dengan missing_reason; tidak diberi submission fiktif.

Consent, screening, baseline, tutorial, comprehension, TLX dan debrief memakai kontrak typed. Adapter hanya aktif jika environment runtime DAN NODE_ENV sama-sama test; tidak ada endpoint HTTP-nya. Semua artefak berlabel TEST_SIMULATION. Karena instrumen nyata belum ada, harness development sengaja tertahan pada onboarding. TLX hanya sesudah core, harus menunjuk trial core/period yang sudah tutup; COMPLETE memerlukan response_hash, REFUSED/TECHNICAL_MISSING memakai null. Tidak mengisi skor TLX atau menganggap missing=0.

Trial: PLANNED → PREPARING → RUNNING → SUBMITTED / TIMED_OUT / TECHNICALLY_ABORTED. PREPARING memeriksa pack tanpa memulai waktu. START menyimpan empty plan revision 0, UUID, hash dan deadline sekali. Agent status terpisah (DISABLED/NOT_IMPLEMENTED; STOPPED pada closure); scheduling_allowed selalu false. Network status dan technical_hold terpisah dari trial status.

## API lokal

Semua route di /api/developer/runtime; flag ENABLE_EXPERIMENT_RUNTIME default false, wajib DATABASE_URL dan operator token ≥32 karakter, production ditolak. Loopback IP/host, origin lokal yang diizinkan dan Bearer auth diperlukan. Body 64 KiB; rate 100 request/10 detik/token dengan map dibatasi. Tidak menggunakan credential di URL.

| Method / path | Otoritas / isi |
|---|---|
| POST /cohorts | Operator: cohort_id, pilot/main, optional strict draft policy; seed tidak diterima |
| POST /synthetic-participants | Operator: cohort_id, participant_id UUID; assignment stabil + credential HUMAN sintetis |
| POST /credentials | Operator: session_id, HUMAN/AGENT; token acak 256 bit, hanya hash tersimpan |
| GET /session?client_id=UUID | Credential sesi sendiri; stage, assignment, plan/revision/hash, deadline, receipts, status teknis |
| POST /commands | HUMAN: ACQUIRE_WRITER, PREPARE_TRIAL, START_TRIAL, SAVE_PLAN, FINAL_SUBMIT, WITHDRAW, REPORT_INTERRUPTION |
| GET /receipts/:command_id | Credential sesi sendiri, receipt immutable yang pernah committed |
| POST /technical | Operator: HOLD/RESOLVE/ABORT, controlled reason |
| POST /sweep | Operator: optional cohort_id; service juga sweep tiap 1 detik, tanpa overlap dalam instance |

Operator methods bukan hak peserta; direct SessionRuntime API hanya untuk server tepercaya. Credential AGENT dapat membaca sesi sendiri tetapi semua command mutation ditolak. Unknown mode/scenario/actor/timestamp/event fields ditolak strict schema. Log hanya error code dan request ID, tidak request body, token, query, laporan validator atau DB URL. Rate limit lokal bukan distribusi production.

## Lease dan recovery

ACQUIRE_WRITER memberi client UUID, epoch UUID dan expiry server. Client lain read-only / 423. Client sama dapat renew sebelum habis; sesudah expiry epoch baru menggugurkan writer lama. Default draft lease 15 detik; QA memakai policy test yang dinyatakan. Stage revision dan plan revision menjaga stale request; command ID + payload hash menjaga retry. Semua ini persistent, bukan authority browser storage.

Refresh/reconnect mengambil state committed tanpa reset. Deadline lewat ditutup timeout saat read/command/sweep. REPORT_INTERRUPTION menahan write dan mencatat aktivitas gap UNKNOWN; resolve operator tidak menambah waktu. Clock regression menahan sesi dan diaudit. Manifest runtime berubah: mutation ditolak, diagnostic read tetap tersedia dengan read_only/technical_hold dan audit; tidak menghasilkan success baru otomatis. Identical committed retry tetap mengembalikan receipt lama.

Withdrawal tetap diterima dengan credential HUMAN tanpa bergantung writer lease/stage revision lama. Jika deadline sudah lewat, timeout sah dipertahankan sebelum WITHDRAWN. Jika masih berjalan sebelum deadline, technical/withdrawal missing; accepted data sebelumnya tidak ditimpa. Ini penghentian sesi sintetis, bukan implementasi ethical deletion sesudah COMPLETE.

Hasil teruji: M3-C01–C04, D01–D02, H01–H08, G01–G04, I02; rinci [matrix](M3_CONCURRENCY_TEST_MATRIX.md). Tidak ada UI eksperimen M4, real consent/TLX atau delegated execution.
