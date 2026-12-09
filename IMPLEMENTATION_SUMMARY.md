# TripPlanner V2 — hasil implementasi dan verifikasi

## JE Router dan pengaturan AI — 1 Desember 2026

**ENGINEERING RECOMMENDATION.** Dashboard peneliti mendukung tiga penyedia. JE Router memakai format Chat Completions, memperoleh pilihan model dari akun peneliti, dan menyimpan kunci dengan AES-256-GCM. Di instalasi lokal, master key berada dalam berkas privat yang terpisah dari PostgreSQL. Backend hanya mengirim kunci ke alamat HTTPS JE Router yang ditetapkan. Perubahan provider, model, dan kunci diblokir selama ada sesi aktif. Uji dashboard untuk S1–S3 memakai skenario sintetis dan rencana sementara tanpa mengambil slot peserta. [Referensi format Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create).

**REQUIRED BY PROTOCOL.** Mode A tetap manual. Mode B mempertahankan persetujuan peserta sebelum mutasi dan mode C memakai komit alat dengan otorisasi dan aturan rencana yang sudah berlaku. Pengiriman akhir tetap oleh peserta. Snapshot sesi dan CSV mencatat provider, model yang diminta, model yang dilaporkan jika tersedia, konfigurasi, dan versi kredensial tanpa nilai kunci. Pemetaan kontrak meliputi W04/S02, W08/S01, W09/X01–X03 dan W10/I04. Manifest runtime draf mem-pin sumber provider, penyimpanan, UI dan migrasi tambahan. Skenario, validator, dan alokasi yang dipakai ulang lolos pemeriksaan integritas.

Pemeriksaan TypeScript, format, build, **22 tes Vitest**, dan **6 tes Chrome** lulus. JE Router diuji dengan respons HTTPS tiruan dan PostgreSQL nyata untuk penyimpanan kunci, gagal rotasi, pergantian provider, guard sesi aktif, komit B/C dan ekspor. Laporan `artifacts/verification-jerouter-2026-12-01.json` memiliki SHA-256 `6264e47a4b574418fe3128188e6e6e60ffd7c4bd88a29912034cff0b03dcd41a`. Checkpoint sumber tersedia di `.local/backups/pre-jerouter-2026-12-01/source/`.

Aplikasi kembali aktif di `127.0.0.1:5175` dengan database lokal yang sama. Tiga sesi lama tetap selesai. Ollama tetap menjadi pilihan aktif dan menjawab satu uji langsung melalui dashboard dalam 6,755 detik. Kunci dan konfigurasi Gemini pada `.env` tetap sama. Pemeriksaan metadata `gemini-4-hydrogen` lulus. Tangkapan layar desktop dan ponsel tersedia di `artifacts/screenshots/jerouter-ai-settings-1440.png` dan `artifacts/screenshots/jerouter-ai-settings-390.png`. Hasil lokal tersedia di `artifacts/jerouter-browser.json`.

**RESEARCHER DECISION REQUIRED.** Koneksi, chat, agen, dan benchmark langsung JE Router berstatus **NOT RUN** sampai peneliti memasukkan kunci. Mekanisme native tool calling baru diverifikasi dengan respons tiruan. Kompatibilitas model dan routing penyedia belum dikualifikasi, dan studi utama tetap nonaktif.

## Penutupan administratif sesi uji

**ENGINEERING RECOMMENDATION.** Peneliti yang sudah login dapat menutup satu sesi QA aktif dari tab **Peserta**. Pilihan alasan tercatat pada **Gangguan teknis** dan log perubahan tahap. Sesi diakhiri sebagai penutupan administratif, dengan bukti yang sudah masuk tetap tersedia dan pekerjaan AI aktif dibatalkan. Pembersihan data memakai konfirmasi terpisah. Kode baru menghasilkan checksum runtime draf baru.

**REQUIRED BY PROTOCOL.** Penutupan administratif mempertahankan hasil pertama yang sudah tercatat, menandai tugas yang sedang berjalan sebagai berhenti teknis tanpa skor, dan menjaga alokasi tetap terpakai. Akses dibatasi pada enrollment QA sintetis. Perubahan mencakup W07/L04 untuk jejak audit serta bagian S02/S04 untuk kontrol akses lokal. Persetujuan dan kualifikasi studi utama tetap terbuka.

Verifikasi memakai Node 24.22.3 portable dan database sintetis. TypeScript, format, build, pemeriksaan checkpoint V1, 14 tes Vitest, dan 6 tes Chrome lulus. Uji mencakup alasan penutupan, akses tanpa login, pembatalan AI yang masih berjalan, keutuhan first submit dan audit, serta pembersihan setelah penutupan. Laporan tersedia di `artifacts/verification.json` (SHA-256 `790ab31450a9578d4f08d69977e09a717ee9b11f03472b0a8a17e7100111dec9`). Layanan lokal dimulai ulang dan database terhubung.

## Identitas dan pengelolaan data QA — 25 November 2026

**REQUIRED BY PROTOCOL.** Identitas registrasi terpisah dari bukti eksperimen. Nama disimpan sekali di PostgreSQL dan dihubungkan lewat Participant ID di dashboard. Nama lama yang belum tercatat tetap kosong. Raw event, first submit, konteks, riwayat, dan payload Gemini berjalan melalui batas data pseudonim. Perubahan mencakup W08/S01, kontrol akses W04/S02, dan sebagian W07/L04/S03 serta S04 untuk QA lokal.

**ENGINEERING RECOMMENDATION.** Untuk satu baris atau beberapa baris bukti, invalidasi menyimpan alasan dan waktu, mengecualikan baris dari tampilan dan CSV biasa, serta menandai metrik terkait. Bukti asli tersedia di audit. Penghapusan permanen menghapus seluruh data peserta sintetis QA dalam satu transaksi, memerlukan sesi tertutup, dan mempertahankan slot sebagai sudah terpakai. Cohort baru menggunakan jadwal 30 slot yang sama dengan konfigurasi terpin. Tombol **Hapus Semua** berlaku pada seluruh kategori. **Pilih semua baris yang ditampilkan** mengikuti filter. Cadangan dingin database V2 dan checkpoint source tersedia di `.local/backups/pre-identity-management-2026-11-25/`.

**APPROVED PLATFORM CHANGE.** Launcher dan browser lokal tetap pada port V2 yang sama. Node 24.x didukung launcher, dengan versi aktual dicatat di manifest. Revisi aplikasi menghasilkan checksum runtime baru untuk enrollment baru. Sesi versi lama mengikuti perlindungan versi yang sudah ada dan hasilnya dapat dibaca di dashboard.

**RESEARCHER DECISION REQUIRED.** Retensi, penghapusan data manusia, pemulihan backup setelah withdrawal, review terjemahan TLX, dan freeze studi mengikuti persetujuan penelitian. Penghapusan permanen di dashboard dibatasi pada peserta QA sintetis. CSV default memakai ID pseudonim dan menghapus nama registrasi yang dikenali. Tanggapan bebas perlu diperiksa sebelum dipublikasikan.

Pemeriksaan lokal Chrome pada database V2 menemukan 7 registrasi lama tanpa nama, dengan 21 baris tugas dan 5 sesi selesai. Semua operasi destruktif dalam pengujian memakai database QA terpisah. Pemeriksaan kunci dapat menemukan model Hydrogen. Dua percobaan percakapan live terpisah berhenti karena endpoint model mengembalikan 503. Lihat `artifacts/hydrogen-identity-2026-11-25.json` dan `artifacts/hydrogen-identity-retry-2026-11-25.json`.

`node --import tsx scripts/verify.ts` lulus pemeriksaan TypeScript, format, build, integritas checkpoint V1, 13 tes Vitest, dan 6 tes Chrome dengan Gemini tiruan. Pengujian mencakup first submit, tiga kondisi A/B/C, TLX, alokasi, audit invalidasi, akses tanpa login, penghapusan satu peserta, sesi aktif, reset setelah restart, dan pendaftaran pada cohort baru. Laporan pembaruan identitas tersedia di `artifacts/verification-identity-2026-11-25.json` (SHA-256 `d91d3429d5d4ee73dd3700a2918760c8e14e2684eb54a46daa6ba021d90d1e6`). Tangkapan layar sintetis ada di `artifacts/screenshots/identity-*.png`. Perangkat fisik Android/iOS dan pilot manusia belum diuji untuk pembaruan ini.

## Catatan rilis 18 November 2026

18 November 2026. **Prototipe lokal tersedia; smoke langsung B/C dengan Gemini 4 Hydrogen sudah berhasil pada QA terpisah.** Tidak ada perekrutan, cloud deployment, aktivasi billing, atau pengumpulan data studi utama.

## Yang tersedia

Beranda dan panduan, consent uji, identitas peserta otomatis tanpa nama/email, pembagian N30, tiga tugas A/B/C dan skenario S1/S2/S3, katalog bersama, rencana tersimpan, final manusia, validator C1–C5 independen, feedback, koreksi opsional, tiga NASA-TLX, enam pertanyaan akhir, dan halaman selesai. Ruang peneliti memakai autentikasi backend dan menyediakan hasil, metrik, respons, event, percakapan, gangguan teknis, serta enam CSV.

Urutan yang disetujui pengguna: **koreksi opsional dahulu → NASA-TLX**. Scope TLX adalah `CORE_AND_OPTIONAL_RECOVERY`; hasil dan completion time utama tidak ditimpa koreksi. Performance tinggi berarti kinerja lebih buruk. Terjemahan TLX masih draf.

Integrasi resmi `@google/genai` **3.6.0** tersedia di backend. Konfigurasi B/C aktif sama: **`gemini-4-hydrogen`**, thinking LOW, 2048 token, timeout 45 detik. Temperature 0.2 dicatat tetapi tidak dikirim pada Hydrogen. Kunci hanya dibaca backend dari environment lokal. Model dipilih secara eksplisit oleh pengguna dan aksesnya pada kunci baru sudah diperiksa. Model/configuration changes menahan sesi lama; tidak ada fallback model atau penyedia.

B memakai multi-turn chat dan proposals: Accept melakukan komit HUMAN, Reject tidak mengubah plan. C memakai native function declarations, allowlist server, validasi ID/argumen, komit AGENT dan receipt tool. Pause/takeover membatalkan otoritas, visibility lease mengakhiri izin yang tidak diperbarui, dan tidak ada tool final submit. Resume mengaktifkan izin untuk pesan baru dengan state terbaru. Katalog dan jadwal pada kartu fakta dirender dari data lokal.

## Bukti aktual

| Pemeriksaan                                                                                                                        | Hasil                                                 | Bukti                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------- |
| V1 checkpoint 170 berkas dan reuse validator, kontrak publik, alokasi, lima skenario byte-identik                                  | PASS                                                  | `artifacts/verification.json`, `../legacy/tripplanner-v1/checkpoint.json` |
| TypeScript, format, build frontend                                                                                                 | PASS                                                  | `artifacts/verification.json`                                             |
| 13 tes unit/integrasi, termasuk Hydrogen, native history, PostgreSQL, dan TEST_ONLY_MOCK                                           | 13/13 PASS                                            | `artifacts/vitest-results.json`                                           |
| 5 browser E2E, Chrome, backend/PG sungguhan, TEST_ONLY_MOCK                                                                        | 5/5 PASS                                              | `artifacts/playwright-results.json`                                       |
| A/B/C lengkap pada 390, 820, 1440 px; interaksi sentuh; recovery sebelum TLX; enam jawaban akhir                                   | PASS dalam QA mock                                    | Browser E2E dan `artifacts/screenshots/`                                  |
| Login peneliti, proteksi data/source, enam CSV, logout                                                                             | PASS                                                  | Browser E2E                                                               |
| Refresh/offline/reconnect: hash plan, revision, deadline bertahan; writer tab lain ditolak                                         | PASS                                                  | Browser E2E                                                               |
| Jalur aplikasi asli, provider GEMINI, tanpa kunci: error B/C tercatat, tidak ada jawaban palsu, manual → TLX → selesai → dashboard | PASS untuk penanganan kunci hilang                    | `artifacts/local-real-missing-key-smoke.json`                             |
| Stop/start nyata PG/API/frontend: hash peserta QA, hasil pertama, dan TLX tetap sama                                               | PASS                                                  | `artifacts/local-restart-check.json`                                      |
| Live B dua giliran, accept manusia, native history; live C komit AGENT, pause, koreksi manusia, takeover                           | **PASS pada smoke terbatas dan database QA terpisah** | `artifacts/hydrogen-verification.json` dan dua laporan smoke yang dirujuk |
| Kualitas seluruh saran, stabilitas jangka panjang, dan kesiapan studi manusia                                                      | **NOT VERIFIED**                                      | Smoke teknis tidak menggantikan validasi penelitian                       |
| Ponsel fisik melalui Wi-Fi/LAN                                                                                                     | **NOT VERIFIED**                                      | Konfigurasi LAN opt-in tersedia; belum diuji antarperangkat               |

Tes integrasi membuktikan alokasi 30 slot serentak tanpa duplikasi, enam urutan masing-masing lima slot, peserta ke-31 ditolak, tiga mode/skenario per sesi, B beberapa giliran dan accept/reject, C menulis revision AGENT, pembatalan panggilan saat pause, takeover permanen, lease visibility kedaluwarsa, immutable first submit, technical missing, response TLX, serta rantai hash event. Tes regresi tersebut memakai provider tiruan. Bukti langsung terpisah kini mencatat Hydrogen memanggil `select_transport`, komit AGENT revision 1, dan balasan final native.

Percobaan awal menemukan masalah pemanggilan fungsi UUID di browser, bukti TLX REFUSED, penandaan probe yang dikecualikan, locator tes, lifecycle launcher QA, dan penghentian PG Windows. Perbaikan akhir telah diuji ulang. PG V2 sekarang memakai penghentian normal `pg_ctl fast`; penanda lama yang terbukti milik proses mati dipulihkan tanpa menghapus database. Pool connection errors dicatat tanpa mencetak objek koneksi. Tidak ada tes fungsional akhir yang gagal; pemeriksaan live tetap tidak dijalankan.

Audit dependensi produksi mencatat **0 advisori** (`artifacts/dependency-audit-production.json`). Audit seluruh dependensi mencatat **12 high** pada rantai tooling pengembangan, berasal dari advisori picomatch (`dependency-audit.json`); belum diselesaikan. Tidak melakukan downgrade paksa atau mengklaim audit keamanan lulus. Ini masih risiko terbuka ketika memakai development server, khususnya akses jaringan.

Perbaikan koneksi lanjutan: PostgreSQL sempat berhenti sementara API/frontend masih aktif, sehingga permintaan menghasilkan `ECONNREFUSED`. Database yang sama dipulihkan melalui `pg_ctl`. Launcher Windows kini menjalankan layanan database secara independen, `start` dapat memulihkan database yang berhenti, dan `check` menguji SQL beserta identitas direktori database. Pemeriksaan ulang: 9 tes integrasi dan 5 browser lulus. Dashboard kembali merespons 200, empat sesi sebelumnya tetap COMPLETE, dan manifest penelitian tidak berubah; bukti di `artifacts/connection-recovery-check.json`. Tidak membuat peserta baru atau mereset data saat perbaikan.

## Lokasi dan kondisi akhir

- Peserta: [http://127.0.0.1:5175](http://127.0.0.1:5175).
- Peneliti: [http://127.0.0.1:5175/research](http://127.0.0.1:5175/research).
- Kata sandi lokal: `.local/tripplanner-v2/researcher-password.txt`.
- Database V2: `tripplanner_v2_dev`, `.local/tripplanner-v2/postgres`, loopback port 55434; API loopback 3003. Database browser QA terpisah, `tripplanner_v2_test`, `.local/e2e`, port 55435.
- V1: original tetap di root, checkpoint di `../legacy/tripplanner-v1/`, database lama dipertahankan. Baseline V1 ulang: 191 Vitest + 5 foundation browser + 15 M4 browser, 10 pemeriksaan lulus. Dua perbaikan lifecycle test V1 dicatat dalam README arsip.

Lihat [beranda desktop](artifacts/screenshots/home-1440.png), [beranda ponsel](artifacts/screenshots/home-390.png), [workspace ponsel QA](artifacts/screenshots/workspace-390.png), dan [dashboard QA](artifacts/screenshots/researcher.png).

**Siap untuk QA lokal pengembang; smoke teknis B/C Hydrogen sudah berhasil. Studi manusia tetap belum siap.** Kunci baru telah dimuat melalui restart. Selesaikan audit tooling, uji HP fisik, evaluasi kualitas saran lebih luas, dan tinjau aspek penelitian sebelum pilot manusia. Studi utama tetap nonaktif. Keputusan metodologis, peninjauan bahasa TLX, kesetaraan/validasi skenario, error probe yang dikecualikan, analisis, etik, retensi, dan ketentuan penggunaan Gemini masih memerlukan persetujuan peneliti; lihat [amendemen cakupan](../research/V2_SCOPE_AMENDMENT.md).

Hydrogen dipilih atas persetujuan eksplisit pengguna pada 18 November 2026. Percobaan langsung pertama membuktikan B dua giliran tetapi C berakhir `GEMINI_SERVICE_FAILED`. Percobaan C lanjutan berhasil dengan dua panggilan model; error awal tetap diarsipkan. Model tidak diganti diam-diam. Kedua percobaan memakai database QA tersendiri dan tidak menambahkan peserta ke database penggunaan standar. Lihat `artifacts/hydrogen-live-smoke-first.json`, `artifacts/hydrogen-live-smoke.json`, dan ringkasan gabungannya.
