# 10 — Keamanan, privasi dan etika penelitian

Status: proposal operasional; persetujuan etik belum diketahui dan tidak diasumsikan. Label mengikuti [01](01_protocol_platform_amendment.md). Sumber V2 F3,G,H6,J,Lampiran B. Ini spesifikasi perlindungan, bukan pendapat kepatuhan hukum final.

## Minimisasi dan pseudonymization

**REQUIRED BY PROTOCOL.** Research log memakai participant_id pseudonymous. Nama/telepon/alamat/email tidak masuk event payload, plan, AI prompt atau analytic export. Consent dan mapping identitas dipisahkan dengan akses terbatas. Withdrawal, retensi, disclosure deliberate error dan hak peserta harus dijelaskan sebelum main recruitment.

**ENGINEERING RECOMMENDATION.** Buat random participant UUID/study code, berbeda dari slot P01–P30 dan invite secret. Consent vault terpisah database/key/access role; simpan identitas hanya bila institusi memerlukan, consent version/scope/signature reference dan withdrawal secret. Research DB hanya participant pseudonym serta consent status/reference opaque. Jangan memakai hash nama atau nomor telepon sebagai pseudonym karena mudah ditebak. Invite token single-use, masa berlaku terbatas, hashed-at-rest, tidak masuk URL analytics. Sesudah pairing gunakan secure cookie server session.

Baseline menggunakan age band/frequency, tidak tanggal lahir/riwayat medis. Device metadata dibatasi pada yang diperlukan di 05: viewport, browser/OS major, inventaris device lab, connectivity/timing; tidak hidden fingerprint atau GPS. Raw IP default tidak masuk research DB; operational access log yang memang diperlukan direduksi/dibatasi retensinya. Free text consent/interview dipisah dari payload eksperimen; redaksi identitas sebelum coding/export.

## Akses dan transport

**ENGINEERING RECOMMENDATION.**

| Role | Dapat | Dilarang |
|---|---|---|
| Participant | Current assigned session, facts, committed plan, own submission receipt | Arbitrary participant/trial access, private validation report, assignment edit |
| Operator | Preflight, session status, technical hold, deviation annotation, safe stop | Jawaban benar untuk membantu tugas, mengedit snapshot/outcome/assignment yang dimulai |
| Researcher/analyst | Restricted pseudonymous dataset/report dan approved export | Consent identity tanpa peran consent custodian, raw record rewrite |
| Consent custodian | Consent mapping, withdrawal verification, identity contact bila diperlukan | Mengubah trial results |
| Auditor | Read logs, anchors, manifests, export/access audit | Modify original data |
| Application DB role | INSERT events/submissions, update permitted projections | UPDATE/DELETE immutable research rows, DB owner privileges |
| Data steward privileged | Proses deletion yang disetujui, backup/restore | Penghapusan tanpa request/policy/audit atau memperbaiki hasil diam-diam |

HTTPS wajib produksi dan uji browser lab dengan certificate trusted; DB private network, bukan browser direct. Cookie Secure/HttpOnly/SameSite, session IDs random kuat, rotate saat pairing/resume berotorisasi, CSRF protection pada state-changing request, Origin check, access guard setiap request. Token/credentials tidak disimpan di localStorage/event/export/source tree. Usulan expiry: operator harus re-authenticate sebelum reclaim session setelah hold panjang; expiry tidak menghancurkan trial state. Exact idle/absolute lifetimes ditetapkan D10; jangan memaksa logout berbeda antarmode di tengah trial.

Admin memakai akun bernama dan MFA bila fasilitas tersedia; participant tidak membuat akun identitas. Restricted export memerlukan role, alasan/scope dan audit receipt; tidak perlu approval tambahan setiap klik jika role/scope telah disahkan kebijakan tim. Rate limits/body limits dan static payload allowlists menghindari abuse; production source maps/private files tidak terbuka. Sanitasi free text dan render escaped, parameterized SQL dan schema validation; schema aplikasi bukan schema upload peserta. Dependency/security review sebelum freeze dan incident handling jika update wajib.

## Storage, backup dan batas append-only

**ENGINEERING RECOMMENDATION.** Data disk/backup terenkripsi dengan key terpisah, secret melalui konfigurasi host yang dibatasi, DB least privilege. Backup dilakukan sebelum/sesudah blok lab dan restore drill sebelum pilot/main; audit checksum/row count/anchor sesudah restore. Export restricted disimpan pada lokasi institusi dengan akses terbatas dan checksum, bukan public repo/chat attachment. Tidak mengirim participant traces ke layanan analytics pihak ketiga atau LLM.

Append-only berarti role aplikasi tidak mengubah/menghapus raw event. Ini tidak membatalkan hak withdrawal/deletion: privileged controlled workflow dapat menghapus atau cryptographically erase subject-scoped data bila policy mengharuskan. Buat deletion audit minimal yang tidak mengandung jawaban/PII; chain lama ditutup dengan tombstone berizin dan manifest baru menjelaskan redaction, bukan membuat seolah chain selalu lengkap. Backup restore wajib menerapkan deletion ledger agar data yang ditarik tidak muncul kembali. Hash bukan anonimisasi dan hash chain bukan proteksi dari semua perubahan DBA; independent anchors/role separation tetap perlu.

## Retensi dan withdrawal

**RESEARCHER DECISION REQUIRED — D10.** Institusi/etik menentukan masa simpan dan batas penarikan sebelum data dianonimkan/agregasi. Proposal untuk ditinjau: consent/mapping disimpan terpisah selama kebutuhan verifikasi yang disetujui; raw pseudonymous research selama 5 tahun setelah publikasi atau sesuai kewajiban institusi; operational access log 30 hari; cache browser dihapus setelah ACK/audit; backup berotasi 30 hari dengan deletion ledger. Angka ini rekomendasi, bukan kewajiban hukum dan belum disetujui. Jangan menjanjikan penghapusan data agregat yang tidak lagi dapat ditautkan; batasnya ditulis di consent.

**ENGINEERING RECOMMENDATION.** Alur withdrawal: verifikasi study/withdrawal code melalui custodian → stop session/agent dan catat requested scope → revoke writer/session → tandai data excluded/restricted sambil verifikasi → steward menghapus data/key pada research store, interview, export terkelola dan backups sesuai policy → catat completion/remaining backup expiry dan beri confirmation melalui prosedur penelitian. Tidak memulihkan primary outcome dari peserta replacement. Tidak mengirim email/pesan otomatis dari Phase 1.

## Etika dan limited disclosure

**REQUIRED BY PROTOCOL — E4,G,Lampiran B.** Consent dan institutional approval sebelum studi utama; pilot juga harus memenuhi aturan review institusi sebelum rekrutmen. Partisipasi sukarela, boleh berhenti, fatigue/break dan kompensasi sesuai approval. Informasi studi mencakup durasi provisional, data yang dicatat, risiko ringan, kontak peneliti, retensi, akses, recording optional dan consent kutipan. Deliberate errors/disclosure dipertimbangkan komite; jangan mengasumsikan deception telah diizinkan. Setelah kedua probe jelaskan injeksi dan alasan metodologis, tawarkan hak withdrawal sesuai consent.

**RESEARCHER DECISION REQUIRED — D04,D08,D10,D13,D15.** Peneliti menetapkan owner consent/data, eligibility final, wording Indonesia, recording dan quotation scope, compensation, lokasi hosting/transfer data, prosedur incident notification dan approval institusi. Dokumen Phase 1 tidak menggantikan formulir etik atau legal review. Jika izin limited disclosure ditolak, desain disclosure/probe harus direvisi dan di-preregister, bukan disembunyikan.

## Study manifest dan technical deviation

**REQUIRED BY PROTOCOL — J,Lampiran B.** Freeze versi sebelum main N pertama; simpan deviasi dan missing data secara terpisah dari hasil asli.

**ENGINEERING RECOMMENDATION.** Manifest berisi hash V2/amendment/approved decision log/SAP, scenario+catalog+probe schedule, AI policy/provenance, validator, app/API/container/lockfile, DB schema, questionnaire wording/orientation, assignment permutation, timing/device policy dan timestamp approval/owner. Role operator dapat membuat deviation dengan reason/severity/affected trial/event IDs, reviewer dan resolution; annotation baru tidak menimpa yang lama. Emergency patch menutup recruitment, preserve evidence, new version + requalification; sesi aktif tidak diupgrade diam-diam. Jangan rollback/migrate raw data untuk menyembunyikan treatment drift.

## Verifikasi keamanan yang direncanakan

**ENGINEERING RECOMMENDATION.** S01: scan fixture log/export bebas PII/secrets; S02: negative cross-session/mode/private-report requests dan browser bundle inspection; S03: app role tidak bisa UPDATE/DELETE immutable tables; S04: HTTPS/cookie/CSRF checks, backup restore/deletion drill. PASS memerlukan bukti, bukan sekadar memasang header. Fail jika token tercetak, anonymous request memperoleh hidden truth, export dapat dilakukan tanpa role, atau withdrawn data muncul kembali setelah restore. Tidak ada security test aplikasi atau approval etik yang telah selesai dalam Phase 1.
