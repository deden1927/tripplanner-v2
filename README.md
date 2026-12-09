# TripPlanner V2 — prototipe penelitian lokal

React + TypeScript + Vite, Fastify, PostgreSQL lokal, dan integrasi resmi `@google/genai` 3.6.0. Semua sesi masih **DEVELOPMENT_QA / AUTOMATED_QA**, bukan data studi utama. Tidak ada hosting, database cloud, tunnel, atau perubahan firewall.

## Jalankan di komputer ini

Dependensi V2 sudah tersedia. Launcher lokal memerlukan Node.js 24.x. Pengujian terbaru memakai Node 24.22.3 portable. Jika `node --version` belum tersedia atau bukan 24.x, ikuti **Langkah 0** pada [panduan launch lengkap](PANDUAN_LAUNCH_TRIPPLANNER_V2.md). Jalankan perintah di folder ini.

```powershell
node --import tsx scripts/control.ts start
```

Peserta: [http://127.0.0.1:5175](http://127.0.0.1:5175). Peneliti: [http://127.0.0.1:5175/research](http://127.0.0.1:5175/research).

Kata sandi peneliti dibuat otomatis di `.local/tripplanner-v2/researcher-password.txt`. Masukkan melalui formulir login. Dashboard dapat membaca, mengekspor, dan mengelola data QA. Keluar membatalkan sesi login tersebut.

```powershell
node --import tsx scripts/control.ts check
node --import tsx scripts/control.ts stop
```

Stop mempertahankan database. Database V2 bernama `tripplanner_v2_dev` di `.local/tripplanner-v2/postgres`, port 55434, hanya `127.0.0.1`. API hanya `127.0.0.1:3003`. Port V1 dan data V1 tidak dipakai V2. Jangan menghapus folder data untuk mengulang QA; buat lingkungan QA baru bila diperlukan. Dependensi V2 dipasang sendiri, bukan menyalin `node_modules` atau `.env` V1.

Jika muncul `ECONNREFUSED`, jalankan kembali perintah `start` di atas. Ketika halaman/API masih hidup tetapi PostgreSQL berhenti, perintah ini memulihkan database yang sama. `check` sekarang menguji koneksi SQL dan identitas direktori database, bukan hanya respons halaman. Pada Windows, startup melepaskan PostgreSQL dari konsol launcher melalui `pg_ctl`; `stop` juga menutup layanan database tersebut. Tidak ada reset sesi, perubahan alokasi, atau perpanjangan waktu tugas. Log database lokal tersedia di `.local/tripplanner-v2/postgres-service.log`.

## Aktifkan Gemini

Dapatkan kunci melalui **Get API key** di [Google AI Studio](https://aistudio.google.com/) setelah membaca [panduan resmi API key](https://ai.google.dev/gemini-api/docs/api-key). Pilih proyek dan kuota yang sesuai; tidak perlu mengaktifkan billing secara otomatis. Isi `GEMINI_API_KEY` sendiri di berkas `.env` lokal. Jangan menempelkan kunci ke chat, frontend, Git, atau laporan. Berkas contoh `.env.example` tidak berisi kunci. Restart aplikasi setelah mengubah konfigurasi.

Model aktif yang disetujui pengguna: **`gemini-4-hydrogen`**, untuk B dan C. Hydrogen memakai thinking LOW, maksimum keluaran sesuai `.env` (saat verifikasi 2048 token), dan timeout 45 detik. Nilai temperature 0.2 pada berkas dipertahankan sebagai konfigurasi, tetapi tidak dikirim untuk Hydrogen. Ketersediaan model pada API key baru telah berhasil diperiksa. Tidak ada pergantian model atau penyedia otomatis. Gemini Flash tetap didukung untuk konfigurasi lama.

```powershell
node --env-file-if-exists=.env --import tsx scripts/check-gemini.ts
```

Tanpa kunci, pemeriksaan menghasilkan `NOT_RUN / GEMINI_KEY_MISSING`. Pengecekan dengan kunci hanya memeriksa akses model; itu belum membuktikan percakapan dan komit tool B/C berhasil. Lakukan smoke B beberapa giliran dan C dengan tindakan nyata, jeda, takeover, serta final manusia sebelum pilot manusia. Jangan mengaktifkan billing otomatis. Kuota, biaya, dan kelayakan layanan harus diperiksa pada akun sendiri.

Katalog fiktif dan pesan percakapan dikirim melalui HTTPS ke Gemini. Nama dari registrasi disimpan terpisah di database lokal dan tidak dikirim ke Gemini. Hindari informasi pribadi dalam chat dan tanggapan bebas. Persetujuan, tata kelola data, dan pilihan layanan perlu ditinjau sebelum merekrut manusia. [Dokumentasi SDK](https://aistudio.google.com/docs/libraries), [model Hydrogen](https://aistudio.google.com/docs/models/gemini-4-hydrogen), [ketentuan layanan](https://aistudio.google.com/docs/terms).

## Pilih Ollama lokal

Buka **Ruang peneliti → Pengaturan AI**, pilih **Ollama — Lokal**, jalankan **Uji Koneksi**, lalu klik **Simpan Pengaturan**. Mode B dan C pada pendaftaran berikutnya memakai model `qwen3.5:4b-q4_K_M` melalui Ollama di komputer peneliti. Sesi yang sudah terdaftar tetap memakai konfigurasi awalnya. Lihat [panduan Ollama](PANDUAN_LAUNCH_TRIPPLANNER_V2.md#16-menyiapkan-dan-memilih-ollama-lokal) untuk pemeriksaan Windows dan uji inferensi.

## Pilih JE Router

Untuk **JE Router**, buka **Ruang peneliti → Pengaturan AI → JE Router — Online**. Masukkan kunci pada formulir, ambil daftar model dari akun Anda, lalu uji dan simpan pengaturan. Lihat [panduan JE Router](PANDUAN_LAUNCH_TRIPPLANNER_V2.md#17-menyiapkan-je-router-dari-dashboard).

## Alur yang tersedia

Beranda → panduan A/B/C → persetujuan uji, Nama Peserta, dan baseline singkat → pembagian urutan otomatis dari alokasi N30 → tiga tugas inti → feedback hasil pertama → koreksi opsional → NASA-TLX setelah setiap tugas → enam pertanyaan akhir → selesai.

- A: seluruh pilihan manual, tanpa panggilan AI.
- B: percakapan beberapa giliran; tools menghasilkan usulan. Terima menyimpan perubahan sebagai HUMAN, Tolak tidak mengubah rencana, Edit dilakukan melalui katalog.
- C: native Gemini function calling ke allowlist server. Pilihan benar-benar disimpan sebagai AGENT. Tidak ada tool untuk mengirim hasil akhir. Jeda membatalkan giliran aktif. Lanjutkan AI mengaktifkan izin untuk pesan berikutnya; kirim permintaan baru agar model membaca rencana terkini. Jeda/ambil alih membatalkan izin saat ini; hasil panggilan yang terlambat tidak boleh mengubah rencana. Izin harus diaktifkan secara eksplisit dan diperbarui saat halaman terlihat. Maksimum 12 tool, 8 putaran, 120 detik per giliran, satu giliran aktif per tugas. Batas permintaan lokal dan retry HTTP dibatasi; tidak mengulang seluruh rangkaian komit.

Katalog dan validator C1–C5 memakai fondasi lama yang independen. API tidak mengirim jawaban benar tersembunyi. Harga/tanggal kartu berasal dari katalog server, bukan teks bebas AI. Referensi opsi dan slot divalidasi, keluaran angka bebas ditolak; kebenaran semua saran alami tetap memerlukan pemeriksaan langsung.

Hanya peserta dapat menekan **Selesaikan rencana**. Hasil pertama, snapshot, hash, waktu, laporan validator, dan keberhasilan tidak dapat ditimpa koreksi. Rencana tidak lengkap boleh dikirim. Timeout peserta berbeda dari gangguan teknis AI yang belum terselesaikan. Gangguan AI yang belum pulih saat first human submit juga membuat outcome utama null/TECHNICAL_MISSING, sambil mempertahankan snapshot, waktu first submit mentah, dan laporan validator. Koreksi dibatasi dua percobaan/tiga menit dan disimpan di tabel berbeda; tanpa Gemini setelah feedback, sama untuk A/B/C.

Urutan **koreksi opsional dahulu, lalu TLX** mengikuti keputusan pengguna. `tlx_scope=CORE_AND_OPTIONAL_RECOVERY`: TLX mencakup pengalaman tugas beserta koreksi, bukan tugas utama saja. Performance 0 = sempurna/sangat berhasil, 100 = gagal/sangat buruk; seluruh dimensi tinggi berarti lebih buruk. Raw TLX adalah rata-rata enam dimensi tanpa pembobotan. Terjemahan Indonesia masih draf, **belum divalidasi**. Penolakan menjawab disimpan sebagai REFUSED dengan skor null. [NASA-TLX resmi](https://www.nasa.gov/human-systems-integration-division/nasa-task-load-index-tlx/).

Probe kesalahan terkontrol tidak dijalankan dalam varian core-only ini. Alokasi asal tetap diarsipkan, probe ditandai `NOT_IN_CORE_VARIANT`; jangan menafsirkan data ini sebagai eksperimen error detection terkontrol.

## Akses dari ponsel melalui Wi-Fi yang sama

Mode LAN bersifat opt-in, hanya frontend. Hentikan layanan terlebih dahulu. Lihat IP privat yang benar-benar terpasang:

```powershell
node --import tsx scripts/control.ts addresses
$env:DEV_ACCESS_MODE='lan'
$env:ENABLE_LOCAL_LAN='true'
$env:LOCAL_FRONTEND_HOST='192.168.1.10' # ganti dengan IP hasil addresses
node --import tsx scripts/control.ts start
```

Buka alamat IP dan port 5175 yang dicetak aplikasi di ponsel. Backend dan PostgreSQL tetap loopback. Aplikasi tidak membuat aturan firewall; koneksi perangkat fisik belum terbukti hanya dengan pengujian browser. Untuk kembali ke localhost: stop, hapus tiga variabel LAN di atas atau set `localhost`, `false`, dan `127.0.0.1`, lalu start. HTTP LAN ini hanya untuk lingkungan uji tepercaya; tidak untuk perekrutan atau data sensitif.

## Verifikasi

```powershell
node --import tsx scripts/verify.ts
```

Vitest memakai PostgreSQL nyata di folder QA tersendiri. Playwright memakai Chrome, API port 3004, frontend 5176, PostgreSQL 55435, database `tripplanner_v2_test`, data `.local/e2e`. Penyedia tiruan hanya dapat diaktifkan dengan `NODE_ENV=test` dan `V2_MOCK_GEMINI=true`, terlihat jelas sebagai **TEST_ONLY_MOCK**. Ketiadaan kunci tidak pernah mengaktifkan mock.

Smoke langsung Hydrogen: B dua giliran/accept manusia serta C native tool commit/pause/koreksi/takeover berhasil pada database QA terpisah. Ringkasan bukti: `artifacts/hydrogen-verification.json`; kualitas semua saran dan kesiapan studi manusia belum divalidasi.

Hasil aktual, keterbatasan, dan tangkapan layar: [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md). Sumber riset: [amendemen cakupan](../research/V2_SCOPE_AMENDMENT.md). Sumber V1 utuh: [arsip](../legacy/tripplanner-v1/README.md).
