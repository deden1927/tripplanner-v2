# M4 — perlakuan A/B/C dan batas otoritas

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**REQUIRED BY PROTOCOL.** Katalog, public facts, C1–C5, server deadline, manual editor, review dan human first-final sama. Perbedaan hanya authority/proposal/execution affordances yang diminta; ini tetap paket UI+authority, bukan eksperimen autonomy murni.

| Aspek | A Human-led | B Collaborative | C Agent-led |
|---|---|---|---|
| Sumber pilihan | Manusia | Scripted proposal, human accept/reject/edit | Scripted proposal yang sama, server executes |
| Mutasi | HUMAN SAVE_PLAN | HUMAN_ACCEPT / manual SAVE_PLAN | Internal server tick AGENT, atau HUMAN edit saat paused/takeover |
| Reject | Tidak ada AI | Keputusan tersimpan, plan/revision tidak berubah | Tidak ada B-style auto accept |
| Pause/resume | Tidak ada agent | Tidak ada autonomous execution | Server receipt/authority epoch/visibility lease |
| Takeover | Manual sepanjang trial | Manual sepanjang trial | Permanent sampai trial berakhir; tidak bisa resume |
| Final | HUMAN | HUMAN | HUMAN; agent dilarang final |

C dimulai PAUSED secara efektif dan memerlukan Resume/mulai agent; tindakan nyata hanya dari scheduler server. PAUSE/TAKEOVER lock session→trial→control yang sama dengan step; step yang commit sebelum kontrol tetap terlihat, tidak di-rollback diam-diam. Sesudah receipt pause/takeover tidak ada step baru. Manual edit saat ACTIVE ditolak backend; setelah pause/takeover edit dapat disimpan tanpa silent overwrite. Resume membaca current committed plan dan mempertahankan pilihan yang sudah diisi manusia.

Scheduling default policy: 1000 ms/step dan visibility lease 5000 ms; heartbeat client yang sama memperpanjang lease, tidak trial clock. Lease habis, dokumen berganti, technical uncertainty atau restart menyebabkan pause; reconnect tidak mengaktifkan agent otomatis. Angka ini **ENGINEERING RECOMMENDATION / DRAFT D03,D11**, bukan hasil pilot atau frozen treatment timing.

Software evidence: M4-C01/D01–D02/E01–E02, H01–H05, F01–F03 dan 9 browser mode×viewport flows; manual full-flow dan koreksi C diuji. Core tidak memiliki deliberate error injection. X/Y tetap data probe M2/M3 tanpa UI/injection baru. Tidak ada booking/pembayaran/LLM. Actual interaction telemetry dan questionnaire outcomes belum lengkap; jangan menurunkan inferensi perilaku dari feed saja.
