# M3 — first human submission dan timeout

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

**REQUIRED BY PROTOCOL.** Satu trial mempunyai tepat satu primary terminal closure setelah ditutup. Constraint assessment M2 tidak diubah menjadi skor client. Runtime hanya memberi verified_task_success=1 untuk core dengan HUMAN final diterima tepat waktu, plan complete dan semua C1–C5 lulus. Report validator asli disimpan immutable dengan input hash dan versi.

## Transaksi first-final

1. Parse command strict; authenticate token hash, expiry dan HUMAN role. Lock session, lalu trial milik sesi yang sama.
2. Setelah lock, ambil waktu PostgreSQL clock_timestamp yang dinormalisasi milidetik; jangan memakai timestamp browser atau transaction-start now(). Periksa payload-hash receipt yang sudah committed.
3. Verifikasi runtime manifest, stage/revision, trial RUNNING, writer lease/epoch, expected plan revision dan deadline policy immutable cohort. Duplicate ID berbeda payload ditolak dan diaudit.
4. Ambil snapshot revision terakhir, verifikasi SHA-256 dan pack/version immutable; jalankan validator M2 independen AI.
5. Insert immutable submission dan original validator report; set trial terminal, agent STOPPED dan scheduling false; append FINAL_SUBMIT dengan actor human dan hashes; pindah ke TLX/probe-ready/debrief yang tepat.
6. Insert immutable receipt dan commit seluruhnya. Respons tidak berisi jawaban, constraint flags atau success score. Retry command identik mengembalikan receipt tersimpan, termasuk ketika ACK sebelumnya hilang.

**ENGINEERING RECOMMENDATION.** Session row lock menyerialkan mutasi satu sesi dan semua worker memakai urutan lock yang sama; unique trial closure dan event index mencegah double commit. Lock PostgreSQL bertahan sampai transaksi berakhir. [PostgreSQL row locking](https://www.postgresql.org/docs/current/explicit-locking.html). Transaksi Kysely otomatis commit/rollback pada callback. [Kysely transaction reference](https://kysely.dev/docs/examples/transactions/controlled-transaction).

| Closure | actor/event | Core success | Probe primary core |
|---|---|---|---|
| Complete + five pass + timely HUMAN | HUMAN / FINAL_SUBMIT | 1 | null |
| Incomplete atau constraint fail, timely HUMAN | HUMAN / FINAL_SUBMIT | 0 | null |
| Legitimate deadline expiry | SYSTEM / TRIAL_TIMEOUT | 0 | null |
| Technical abort / withdrawal tanpa valid outcome | SYSTEM / TECHNICAL_FAILURE | null (missing) | null |
| Unstarted terminal session | Tidak membuat closure palsu | missing_reason pada planned trial | terpisah |

Tidak ada silent C auto-submit. AGENT credential tidak boleh final/save/start. HUMAN credential + human_confirmation=true adalah batas otorisasi harness; belum ada participant UI yang merekam gesture nyata.

## Deadline DRAFT — D03 belum selesai

Default: core 900000 ms, probe 420000 ms, clock POSTGRES_SERIALIZED_ADMISSION, interruption CONTINUE, AT_OR_BEFORE (≤). STRICTLY_BEFORE (<) juga dikonfigurasi dan diuji pada -1/0/+1 ms. Policy disimpan dan di-hash per cohort; status DRAFT, researcher_approved=false, main_study_enabled=false. Tidak ada grace/automatic extension/clock reset.

Waktu penentu adalah admission sesudah row lock, bukan kedatangan HTTP atau akhir proses validator. clock_timestamp merefleksikan waktu aktual saat dipanggil; transaction timestamp bisa lebih awal saat menunggu. [PostgreSQL date/time functions](https://www.postgresql.org/docs/current/functions-datetime.html).

Command overdue, reconnect, dan sweep mengambil lock sama lalu timeout pada snapshot committed terakhir. Tidak memalsukan FINAL_SUBMIT. Bila submit telah committed sebelum deadline, retry sesudah deadline tetap receipt yang sama dan sweep tidak menimpa. Bila deadline lewat saat request menunggu lock, yang tersimpan TIMEOUT/0. Technical hold mempertahankan clock berjalan menurut draft ini; D05 wajib memutuskan kebijakan gangguan untuk studi.

## Bukti transaksi

E01–E06 memeriksa valid/incomplete/constraint failure, dua command submit serentak, same-command retries, payload reuse dan save-versus-submit. D03/D07 menguji kedua boundary; D04 submit/timeout/retry serentak; D05 accepted retry/sweep; D06 memakai row lock nyata serta pg_sleep sampai melewati deadline. F02 menyuntikkan error setelah submission/report/event dan sebelum receipt: seluruh closure/report/FINAL_SUBMIT/receipt rollback, trial tetap RUNNING, deviation terpisah mencatat ketidakpastian. F03 menguji revision rollback. Hash dan original closure dibandingkan dengan immutable revision, bukan nilai client.
