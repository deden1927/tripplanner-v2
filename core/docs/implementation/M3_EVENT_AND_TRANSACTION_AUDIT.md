# M3 — audit event dan transaksi

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

**REQUIRED BY PROTOCOL.** Browser mengirim command; hanya server yang membuat domain event setelah otorisasi/guards. Tidak ada public POST event, FINAL_SUBMIT event langsung, atau client-controlled actor/time/sequence. Kontrak EventEnvelope M2 dan future taxonomy lama dipertahankan; runtime.ts shared-contract menambahkan payload M3 terkontrol.

Jenis M3: ASSIGNMENT_CREATED, SESSION_CREATED, CREDENTIAL_ISSUED, STAGE_ARTIFACT_RECORDED, SESSION_STAGE_CHANGED, LEASE_ACQUIRED, TRIAL_PREPARING, TRIAL_START, PLAN_REVISION_SAVED, FINAL_SUBMIT, TRIAL_TIMEOUT, TECHNICAL_FAILURE, TECHNICAL_HOLD_CLEARED, COMMAND_REJECTED, COMMAND_CONFLICT, SESSION_WITHDRAWN.

Envelope mencakup event UUID, pseudonym/session/trial, phase/period/mode/scenario, event type, UTC/elapsed, server sequence, entity, state-before/after SHA-256, app/scenario/AI policy/validator version; tambahan source server, actor provenance, command ID, stream/schema/payload version, study/parent/runtime manifest dan prev/event hash. Session-stream dan masing-masing trial-stream mempunyai sequence sendiri; tidak diklaim satu global causal order. elapsed negatif/uncertain menjadi null, tidak negative activity time.

## Atomicity aktual

| Operasi | Satu transaksi |
|---|---|
| Assignment | participant + assignment + session + 5 planned trial + assignment/session audit |
| Start | revision 0 + hash/start/deadline + stage + TRIAL_START + receipt |
| Save | next immutable revision + current pointer + before/after event + receipt |
| Human final | snapshot + validator original + closure + stop scheduling + FINAL_SUBMIT + next stage + receipt |
| Timeout | snapshot + validator + closure TIMEOUT/0 core + TRIAL_TIMEOUT + next stage; tanpa human FINAL_SUBMIT |
| Artifact test | immutable evidence + artifact event + guarded transition + receipt |
| Reused command ID | original receipt dipertahankan; conflict + technical deviation append-only |

Row lock session lalu trial menserialkan urutan mutasi dan stream counter. Event hash = SHA-256 canonical envelope tanpa event_hash, termasuk prev hash dan payload; plan hash = SHA-256 canonical committed plan. verifyEventChain memeriksa schema/payload, sequence dari 1, prev hash dan recomputed hash. F01/F05 menguji replay dan tamper detection; F02/F03 membuktikan tidak ada partial commit saat injected faults.

Unexpected transaction exception rollback seluruh command. Setelah rollback, transaksi terpisah mencatat TRANSACTION_ROLLED_BACK tanpa mengubah accepted outcome; bila audit kedua gagal, respons eksplisit TRANSACTION_FAILED_AUDIT_UNCONFIRMED. Error integritas 5xx yang diketahui menyebabkan technical hold dan audit. Auth/schema failures tidak diperlakukan sebagai event submit dan tidak menyimpan payload berpotensi rahasia. Saat database mati total, audit durable tidak dijamin sampai DB kembali; tidak ada fabricated confirmation.

Technical deviation mencatat code/severity/reason, UTC, version linkage dan UNKNOWN activity saat gap. Interruption tidak membuktikan apa yang dilakukan peserta; tidak menambahkan waktu atau mengganti hasil lama. Token dan jawaban private tidak terdapat pada payload domain yang diteruskan ke client.

## Batas bukti

Chain DB + immutable triggers bukan anchor independen, bukan tamper-proof terhadap superuser dan belum mendeteksi pemotongan suffix tanpa checkpoint eksternal. Full telemetry (visibility, interaction epochs, human active time, manual-action coding, AI provenance/exposure) belum dibuat. Domain events M3 tidak cukup untuk mengklaim seluruh perilaku manusia terukur atau treatment fidelity B/C sudah valid. Independent audit/reviewer dan backup/restore/power-loss qualification masih diperlukan sebelum studi.
