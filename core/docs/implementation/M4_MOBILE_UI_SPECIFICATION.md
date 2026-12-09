# M4 — antarmuka mobile yang diimplementasikan

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**APPROVED PLATFORM CHANGE.** Web smartphone portrait adalah sasaran; desktop hanya workspace/debug. Shared shell, navigation, facts, lima aturan, anggaran dan final review sama lintas mode. CSS lokal tanpa UI library/font remote; tampilan warm-paper/teal, kategori terstruktur dan status server eksplisit.

| No | Screen/view aktual | Implementasi |
|---|---|---|
| 01 | Entry lokal | Label QA, status non-study, password access form |
| 02 | Synthetic launcher | A/B/C dan predefined S1/S2/S3; tanpa browser override assignment |
| 03 | Assigned instructions | Mode/scenario/period assigned, prosedur, human final dan draft clock; katalog baru unlock saat START |
| 04 | Dashboard | Enam slot itinerary, committed revision, deadline, budget glance, mode panel |
| 05 | Transport | Metadata harga/basis, tanggal/jam, rute, choose/remove |
| 06 | Penginapan | Lift/ground-floor/capacity/configuration, jumlah kamar dan durasi malam |
| 07 | Kegiatan/itinerary | Pilihan kegiatan dan waktu katalog; urutan slot/tanggal M2 dipertahankan |
| 08 | Makanan | Compatible/prohibited tags dan kelengkapan metadata; tanpa validator badge |
| 09 | Anggaran | Komponen dan applicable fees, harga integer IDR, acknowledgment fee terpisah dari perhitungan |
| 10 | Final review | Snapshot/facts bersama, boleh incomplete/incorrect, tanpa hints evaluasi |
| 11 | Confirmation | Native dialog, fokus/Escape/return review, explicit human confirmation |
| 12 | Submitted/timed-out | Receipt server/immutable first outcome, tidak mengaktifkan retry koreksi |
| 13 | Restricted QA inspector | Manifest/revision/hash/deadline; report evaluator hanya sesudah closure |

M2 slot/date/time tetap authority; M4 tidak menambah tanggal bebas, drag-only ordering atau constraint itinerary baru. Mengatur itinerary berarti memilih aktivitas/transport untuk slot kronologis katalog. Source data tidak disalin ke constants frontend.

## Mobile dan accessibility aktual

Viewport 360/390/430×844, portrait/touch emulation, ketiga mode, tidak ada horizontal document overflow dan visible primary action target ≥44×44 px diuji. Kategori navigation membungkus grid pada mobile. Panel bantuan B/C ditempatkan sebelum itinerary pada dashboard mobile. C juga memiliki bar kontrol cepat yang fixed di bawah viewport, memperhitungkan safe area; posisi dan aksi Resume/Pause/Takeover bar ini diuji pada ketiga ukuran. Kontrol tetap terjangkau saat menggulir katalog. Body 16 px, facts 14 px, metadata lebih kecil; focus ring, semantic headings/labels, native buttons/selects dan skip link tersedia. Keyboard Tab pada entry dan Escape dialog diuji. Ini bukan audit WCAG penuh atau screen-reader qualification.

Dialog, errors, processing, pending ACK, read-only lease, source mismatch/hold dan immutable closure dibedakan. Tidak ada optimistic successful plan: baru server receipt yang memberi notice. Incoming polling tidak memindah fokus pengguna; hash navigation/back tidak mereset trial. Browser timestamp hanya perkiraan countdown; eligibility selalu server.

Screenshots nyata: artifacts/m4-ui-360-A/B/C.png, m4-ui-390-A/B/C.png dan m4-ui-430-A/B/C.png. [Test matrix](M4_LOCAL_TEST_MATRIX.md) memuat alur dan durasi aktual. Android Chrome/iOS Safari nyata, keyboard virtual, zoom/screen reader, physical lock/suspend dan real-device contrast/readability review **NOT RUN**. D09 tetap OPEN.
