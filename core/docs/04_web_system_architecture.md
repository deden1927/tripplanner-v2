# 04 — Arsitektur sistem web

Status: desain, tidak ada komponen diimplementasikan. Label/sumber mengikuti [01](01_protocol_platform_amendment.md). Semua pilihan stack berikut **ENGINEERING RECOMMENDATION**, bukan perubahan protokol.

## Perbandingan dan rekomendasi tunggal

| Kriteria | A: React + TypeScript/Vite, API Fastify, PostgreSQL | B: Next.js full-stack + PostgreSQL |
|---|---|---|
| Integrity/determinism | Authority jelas di API; reducer dan validator dapat diuji tanpa UI | Sama-sama mungkin, tetapi server/client action dan cache harus dibatasi eksplisit |
| Testing | Pure domain tests, API transaction tests, browser E2E terpisah | Domain tests sama; tambahan lifecycle rendering/server action perlu audit |
| Deploy | Static assets + satu API + DB; satu origin melalui reverse proxy | Satu runtime web + DB; self-hosting didukung |
| Session management | Cookie server session; semua command memakai guard yang sama | Cookie dan route handlers memungkinkan guard sama |
| Reproducibility/freeze | Hash bundle, API image, DB/schema/scenario manifest independen | Build/cache invalidation harus difreeze bersama runtime |
| Mobile compatibility | UI React responsif tanpa kebutuhan SSR | UI React responsif; SSR bukan kebutuhan eksperimen lab |
| Cost/maintenance | Satu host lab/VPS + DB/backup; dua artefak build, batas komponen sederhana | Host serupa; integrasi mengurangi jumlah app tetapi menambah semantik framework |
| Latency | API always-on; tidak perlu cold-start per trial | Always-on juga mungkin; hindari serverless sleeping/cold start |

**ENGINEERING RECOMMENDATION — ADR-01.** Pilih A: React + TypeScript + Vite untuk tampilan, Node.js LTS yang didukung saat freeze + Fastify API, PostgreSQL untuk data penelitian. Alasan spesifik instrumen: pemisahan public bundle/hidden truth mudah diaudit; setiap perubahan plan dan event memiliki satu jalur transaksi; validator pure terisolasi; tidak memerlukan SEO/SSR. Ini penilaian kebutuhan, bukan klaim Vite membuat studi otomatis valid. Pin versi exact/lockfile setelah compatibility/security review di Phase 2, jangan mengarang patch version sekarang.

Vite mendokumentasikan backend integration dan manifest aset build ([Vite](https://vite.dev/guide/backend-integration)). Next.js mendukung self-hosting dan memerlukan perhatian pada cache ketika banyak instance ([Next.js](https://nextjs.org/docs/app/guides/self-hosting)). Fastify mendukung request/response schema sehingga public response dapat memakai allowlist ([Fastify](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/)). Rekomendasi stack merupakan inferensi rekayasa dari kebutuhan di atas; belum benchmark.

## Alternatif backend dan storage

**ENGINEERING RECOMMENDATION.**

| Pilihan | Kelayakan dan konsekuensi |
|---|---|
| Fastify + TypeScript | Dipilih: satu bahasa lintas transport/domain, response schema eksplisit, server tests tanpa browser. Validator ground truth tetap package server independen dari policy |
| FastAPI/Python | Layak bila tim dominan Python; menambah bahasa dan duplikasi transport schema. Tidak memberi keuntungan kausal intrinsik |
| Next.js route handlers | Layak untuk alternatif B; semua otorisasi tetap server. Tidak dipilih karena SSR/cache bukan kebutuhan lab |
| Browser-only/localStorage | Ditolak sebagai authority: peserta dapat mengubah assignment/snapshot, quota dapat hilang, transaksi lintas tab tidak memadai |
| SQLite pada single server | Layak prototipe kecil dengan transaksi/backup; concurrency dan operasi backup terpusat perlu disiplin. Bukan database browser |
| PostgreSQL | Dipilih: FK, unique constraints, transaksi dan row locks sesuai assignment/first-submit concurrency; operasi DB menambah kebutuhan backup/restore |
| Managed relational service | Dapat mengurangi operasi; region, akses data, biaya dan persetujuan institusi perlu ditinjau; fitur vendor bukan authority di browser |

Row locks tersedia untuk serialisasi transaksi tertentu ([PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html)); aplikasi tetap harus mendesain unique constraints dan retry deadlock secara benar.

## Batas logis

**ENGINEERING RECOMMENDATION.** Diagram ini rancangan, bukan infrastruktur yang sudah berjalan.

```mermaid
flowchart TD
  UI[1 Web presentation / smartphone] --> API[Authenticated command/query boundary]
  Q[9 Questionnaire UI] --> API
  API --> SESSION[2 Session and assignment]
  API --> CAT[3 Public scenario/catalog projection]
  API --> POLICY[4 Delegation policy guards]
  POLICY --> AI[5 Frozen recommendation/execution adapter]
  AI --> RED[Shared plan reducer / transaction coordinator]
  API --> RED
  RED --> LOG[7 Append-only event logger]
  RED --> DB[(8 Research PostgreSQL)]
  LOG --> DB
  API --> VAL[6 Independent validator / server only]
  VAL --> DB
  API --> QUEST[9 Questionnaire service]
  QUEST --> DB
  ADMIN[10 Researcher administration/export] --> API
  CAT --> PACK[Versioned private scenario pack]
  AI --> PACK
  VAL --> PACK
```

| Komponen | Browser | Server authority / alasan |
|---|---|---|
| 1 Presentation | Layout, input, facts, buffer telemetry, render receipts | Public projection dan current committed revision; UI tidak dipercaya untuk outcome |
| 2 Session/assignment | Menampilkan tahap dan mode yang diterima | Mapping slot, stages, token, writer lease, deadline; tahan edit URL |
| 3 Scenario/catalog | Metadata faktual yang sama lintas mode | Frozen full pack + allowlisted projection; hidden answer/injection pack tidak didistribusikan |
| 4 Delegation policy | Tombol sesuai mode | Guard actor/action/stage/revision; endpoint tidak bergantung tombol disabled |
| 5 AI adapter | Menampilkan rekomendasi/feed publik | Cache lookup, schedule dan eksekusi; credentials/private policy tetap server |
| 6 Validator | Tidak menjalankan hidden evaluator | Pure deterministic ground truth dari pack immutable; report researcher-only |
| 7 Logger | Merekam action intention/visibility/dwell secara best effort | Committed delta, ordering, dedup, hashes dan auditing |
| 8 Database | Tidak dapat koneksi langsung | Transaksi, FK, role data, backups |
| 9 Questionnaire | Enam respons/draft sebelum submit | Versi, linkage, scoring orientation dan final immutability |
| 10 Admin/export | Browser admin terpisah secara izin | Restricted read/export; tidak dapat mengedit outcome atau slot yang dimulai |

Shared metadata IDs boleh dipakai policy dan validator; decision code, pass flags dan expected answers tidak dibagi. Validator tidak dipanggil untuk memberi feedback peserta sebelum submit; prevalidation dilakukan offline pada paket persiapan oleh peneliti.

## Database dan command contract

**ENGINEERING RECOMMENDATION.** Tabel inti dan relasi di [08](08_event_logging_and_data_dictionary.md): study_versions → sessions → trials → plan_revisions/events/submissions; assignments FK unique ke slot; questionnaires FK ke core trial; probe opportunities FK ke probe. Consent mapping berada di vault/database terpisah. Mutable projection dapat di-update dari event; original event/submission tidak dapat diubah oleh role aplikasi.

Command konseptual (contoh dokumentasi, bukan endpoint implementasi):

```text
Command { command_id, expected_revision, writer_epoch, action, payload }
Session cookie → server lookup participant/session/trial/mode/scenario/version
lock trial → check stage/deadline/actor → dedup command_id+body_hash
reduce committed state → append event(s) → insert snapshot → update projection
commit → receipt {command_id, revision, state_hash, server_time_utc}
```

Harga/tanggal valid berasal dari katalog, bukan angka dari command. UUID/key sama dengan body berbeda ditolak. Guard `expected_revision` mencegah stale edit/agent step setelah takeover. Query participant tidak menyediakan arbitrary trial ID milik peserta lain. Submit pertama mengunci trial dan mematikan scheduling agent sebelum mengambil revision. Batch telemetry yang terlambat tidak boleh mengubah plan.

## Deployment, sesi dan pembekuan

**ENGINEERING RECOMMENDATION.** Satu origin HTTPS melalui reverse proxy; static assets ber-hash disajikan lokal, `/api` diarahkan ke satu proses always-on dan DB private. C dapat memakai server scheduler persisten + polling/SSE untuk feed; tidak memerlukan broker/Redis pada skala lab ini. Status/revision selalu diambil ulang setelah reconnect; pesan stream bukan sumber truth. Tidak menambah service worker/offline mutation queue pada versi awal karena stale build dan ordering.

Host yang dikelola institusi/lab diprioritaskan, dengan daya/jaringan stabil dan backup terenkripsi di lokasi terpisah. VPS always-on alternatif setelah persetujuan lokasi data; harga/vendor belum dipilih. DB terkelola mengurangi beban operasi tetapi menambah biaya/ketergantungan. Jangan bergantung paket gratis yang tidur otomatis. Biaya final dihitung untuk host, storage, TLS/domain, backup dan pemeliharaan setelah pilihan institusi, tanpa menyebut harga yang belum diverifikasi.

Sesi dipin ke manifest; reload mengambil versi sesi, bukan build terbaru. Response session/trial `no-store`, assets immutable. Cookie Secure/HttpOnly/SameSite; referensi token tidak masuk URL/log. Tahap consent sampai complete mengacu [07](07_session_and_counterbalancing.md). Health check/operator preflight di luar trial; tidak auto-deploy/migrate saat sesi aktif.

**RESEARCHER DECISION REQUIRED — D09,D10,D15.** Pilih kebijakan perangkat, lokasi hosting, resource/backup SLA, retensi dan owner operasi sebelum studi. Rekomendasi recovery target: backup sebelum/sesudah blok sesi, restore drill wajib, commit yang sudah di-ACK tidak boleh hilang dalam fault test; kemampuan ini harus dibuktikan, bukan diasumsikan dari PostgreSQL. Manifest freeze mencatat app/API/dependency lock/container/DB schema/scenario/catalog/policy/validator/questionnaire/assignment/timing config dan approval.

## Acceptance arsitektur

**ENGINEERING RECOMMENDATION.** Phase 2 gagal jika browser bisa memilih assignment, membaca hidden truth, memfinalisasi offline tanpa server receipt, atau plan commit tidak memiliki event yang sama transaksinya. Uji I01–I04, S01–S04, L01–L05 dan X01–X03 di dokumen 11 adalah gate; belum dijalankan di Phase 1.
