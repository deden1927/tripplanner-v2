# 01 — Amendemen platform TripPlanner

Tanggal: 18 November 2026. Status: spesifikasi Phase 1, bukan persetujuan studi utama atau bukti validitas empiris.

## Kedudukan dokumen

**REQUIRED BY PROTOCOL.** Sumber otoritatif adalah [Protokol V2](../PROTOKOL_REVISI_HCI_HUMAN_AI_TASK_DELEGATION_V2.md), seluruh A–N dan Lampiran A/B. Urutan sumber: V2 → proposal asli → permintaan Phase 1 → dokumentasi repositori → rekomendasi rekayasa. Konflik dicatat di [register keputusan](13_methodological_risks_and_decisions.md); jangan mengubah V2 untuk menyamakan implementasi.

**ENGINEERING RECOMMENDATION.** Label keputusan berlaku di semua dokumen:

| Label | Makna |
|---|---|
| REQUIRED BY PROTOCOL | Ketentuan V2 yang harus dipertahankan; sitasi bagian menyertai keputusan |
| APPROVED PLATFORM CHANGE | Perubahan Android menjadi mobile-first web yang disetujui dalam permintaan pengguna |
| ENGINEERING RECOMMENDATION | Rancangan teknis yang diusulkan, bukan peraturan metodologi baru |
| RESEARCHER DECISION REQUIRED | Keputusan operasional/etik yang harus disetujui dan dibekukan sebelum studi terkait |

Label paragraf/heading menaungi tabel dan aturan di bawahnya sampai label berikutnya. Ambang yang masih usulan tidak menjadi final hanya karena dicantumkan dalam contoh schema.

## Inspeksi sumber

**ENGINEERING RECOMMENDATION — rekaman inspeksi faktual.** Pemindaian rekursif termasuk entri tersembunyi menemukan satu berkas awal: `PROTOKOL_REVISI_HCI_HUMAN_AI_TASK_DELEGATION_V2.md` (57.821 byte, 698 baris menurut pembacaan PowerShell). Tidak ditemukan kode, dependency manifest, dokumentasi lain, atau AGENTS.md pada folder proyek dan direktori induk yang diperiksa. Folder bukan checkout Git. Proposal `Presentasi_Research Proposal Defense_6025252011_6025232025_Aldi_Deden_V1.pdf` disebut V2 tetapi tidak tersedia lokal; tidak diklaim telah dibaca. Permintaan Phase 1 dibaca dari lampiran teks pengguna.

SHA-256 V2 sebelum pekerjaan:

```text
9FE0C42F0A1BA3519B601C206179DA62EC2C83633DE720118E33A0CDC8F69CE1
```

Tidak ada data peserta. Angka alokasi adalah rencana desain, bukan observasi. Proposal yang tidak tersedia tidak menghalangi spesifikasi berdasarkan V2; klaim yang memerlukan pengecekan proposal harus menunggu berkas tersebut.

## PA-01: perubahan yang disetujui

**APPROVED PLATFORM CHANGE.** TripPlanner menjadi aplikasi web responsif, diakses melalui URL HTTPS di browser smartphone modern; tidak memerlukan APK. Antarmuka dioptimalkan untuk sentuhan. Tidak ada transaksi perjalanan nyata, pembayaran, atau reservasi. Platform web menggantikan asumsi implementasi Android di C2, D7, J, serta batas generalisasi, tanpa mengganti RQ, estimand, hipotesis, endpoint, atau SAP.

| Asumsi Android | Pengganti web | Dampak dan bukti yang diperlukan |
|---|---|---|
| State proses aplikasi lokal | Server sebagai sumber state; browser sebagai tampilan | Refresh/resume tidak mengubah assignment; uji transaksi dan browser |
| Activity lifecycle | visibility/page lifecycle, heartbeat, koneksi | Log background/unknown gap; jangan mengasumsikan waktu aktif berlanjut |
| APK/build tetap | Aset ber-hash + manifest + build yang dipin | Tolak build berbeda pada sesi aktif; tidak auto-update di tengah trial |
| Perangkat Android | Kebijakan perangkat laboratorium dan uji Safari terpisah | Validitas lintas OS tidak diasumsikan; lihat dokumen 05 |
| Penyimpanan lokal | PostgreSQL + buffer telemetry sementara | Mutasi offline tidak difinalisasi; kebijakan kegagalan di dokumen 07/08 |

## Invarian yang dipertahankan

**REQUIRED BY PROTOCOL — A, C–H, J, Lampiran A/B.**

1. Satu peserta menjalani tiga core trial, masing-masing A/B/C dan S1/S2/S3 sekali; keenam urutan mode tetap digunakan.
2. Core tidak memuat deliberate AI error. B/C menerima bantuan dipravalidasi yang sama pada state setara; seluruh mode memiliki katalog dan informasi faktual yang sama.
3. Dua probe sesudah seluruh core, hanya B/C, dua error terjadwal (night travel dan mandatory cost omission) dan satu decoy valid per probe. Data probe tidak masuk endpoint success core.
4. Endpoint primer core: verified success first-submit dan Raw NASA-TLX enam dimensi setelah setiap core. Correction probe adalah outcome utama RQ2/key secondary studi, bukan primary core ketiga.
5. Validator deterministik independen, skor C1–C5 0–5, snapshot first-submit immutable; tidak ada feedback ground truth sebelum submit.
6. Unit inferensi peserta; period/scenario/probe order/variant/error type tersedia dalam export. Pilot 5–8 terpisah; N=30 masih provisional.

**REQUIRED BY PROTOCOL — diterapkan bersama instruksi eksplisit Phase 1.** Final submit selalu tindakan manusia pada A/B/C. V2 D2 merekomendasikan hal ini dan permintaan pengguna menegaskannya. Auto-submit C memerlukan revisi protokol terpisah.

## Dampak validitas dan batas klaim

**APPROVED PLATFORM CHANGE.** Estimand kini bersyarat pada antarmuka web, perangkat/browser terkontrol, jaringan lab, katalog fiktif, dan AI yang dibekukan. Hasil tidak otomatis berlaku pada aplikasi Android native, semua browser/BYOD, booking nyata, atau agent LLM live. Authority tetap paket UI + automation; shared shell tidak mengisolasi autonomy murni.

**ENGINEERING RECOMMENDATION.** Threat baru: layar/scroll mengubah kesempatan review, browser suspend menghilangkan telemetry, latensi jaringan memengaruhi submit, aset stale mengubah treatment, dan double tap memicu duplikasi. Kontrol terukur: matriks 05, state machine 07, audit waktu/event 08, serta pengujian 11. Keberadaan spesifikasi bukan bukti kontrol tersebut bekerja.

**RESEARCHER DECISION REQUIRED.** Persetujuan akhir dibutuhkan untuk aturan boundary malam, deadline, timeout, idle/coding, kegagalan teknis, kebijakan perangkat, retensi/consent, wording TLX Indonesia, dan SESOI/N. Daftar lengkap D01–D16 di dokumen 13. Main study diblokir sampai keputusan dan Lampiran B dibekukan. Phase 1 boleh selesai dengan register keputusan terbuka; implementasi atau pengumpulan data belum diotorisasi.

## Kriteria verifikasi

**ENGINEERING RECOMMENDATION.** Hash V2 setelah pekerjaan harus sama; hanya 13 Markdown di `docs/` dan AGENTS.md boleh ditambahkan. Amendemen tidak mengklaim persetujuan etik atau hasil penelitian. Kegagalan: perubahan sumber, keputusan provisional diberi status final tanpa persetujuan, atau kode aplikasi dibuat dalam Phase 1.
