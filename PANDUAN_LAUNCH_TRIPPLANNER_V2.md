# Panduan lengkap menjalankan TripPlanner V2

**Untuk Windows dan PowerShell — diperbarui 1 Desember 2026.**

TripPlanner V2 dibuka melalui browser komputer atau HP. Program dan database berjalan di komputer peneliti. Mode B dan C dapat memakai Gemini, Ollama lokal, atau JE Router. Gemini adalah pilihan awal, dan mode A selalu berjalan tanpa AI.

Status aplikasi masih **prototipe pengembangan / QA**, dengan studi utama nonaktif. Pengujian fungsional tidak sama dengan persetujuan penelitian manusia. Model Gemini, kunci akun, dan koneksi HP fisik perlu diuji pada lingkungan pengguna sendiri.

## Daftar isi

1. [Mulai cepat di komputer ini](#1-mulai-cepat-di-komputer-ini)
2. [Persiapan dan lokasi berkas](#2-persiapan-dan-lokasi-berkas)
3. [Memasang dependensi jika belum tersedia](#3-memasang-dependensi-jika-belum-tersedia)
4. [Mengatur kunci Gemini](#4-mengatur-kunci-gemini)
5. [Memulai dan memeriksa layanan](#5-memulai-dan-memeriksa-layanan)
6. [Menggunakan halaman peserta](#6-menggunakan-halaman-peserta)
7. [Memeriksa mode B dan C dengan Gemini](#7-memeriksa-mode-b-dan-c-dengan-gemini)
8. [Masuk ke dashboard peneliti](#8-masuk-ke-dashboard-peneliti)
9. [Mengakses dari HP melalui Wi-Fi](#9-mengakses-dari-hp-melalui-wi-fi)
10. [Menghentikan, restart, dan menjalankan setelah reboot](#10-menghentikan-restart-dan-menjalankan-setelah-reboot)
11. [Menjaga sesi dan data](#11-menjaga-sesi-dan-data)
12. [Mencadangkan data lokal](#12-mencadangkan-data-lokal)
13. [Menangani error](#13-menangani-error)
14. [Menjalankan pengujian](#14-menjalankan-pengujian)
15. [Ringkasan perintah dan checklist](#15-ringkasan-perintah-dan-checklist)
16. [Menyiapkan dan memilih Ollama lokal](#16-menyiapkan-dan-memilih-ollama-lokal)
17. [Menyiapkan JE Router dari dashboard](#17-menyiapkan-je-router-dari-dashboard)

## 1. Mulai cepat di komputer ini

Dependensi proyek sudah tersedia. Launcher membutuhkan **Node 24.x**. Instalasi Node pada PATH komputer ini menampilkan v26.13.1. Gunakan Node 24.22.3 portable yang sudah tersedia untuk menjalankan TripPlanner.

### Langkah 0 — sediakan Node pada PowerShell ini

Jika `node --version` belum dikenali atau menampilkan versi di luar 24.x, jalankan:

```powershell
$tripPlannerNodeDirectory = Join-Path $env:USERPROFILE 'node-v24.22.3-win-x64'
$env:Path = "$tripPlannerNodeDirectory;$env:Path"
node --version
```

Hasil yang diperiksa adalah `v24.22.3`. Perubahan PATH ini berlaku untuk jendela PowerShell tersebut. Di komputer lain, gunakan lokasi Node 24.x yang terpasang di sana.

Setelah Node dikenali, lanjutkan langkah berikut di jendela yang sama. Tidak perlu memasang ulang paket proyek setiap kali membuka aplikasi.

### Langkah 1 — buka PowerShell di folder V2

Gunakan jendela PowerShell baru, lalu jalankan:

```powershell
Set-Location -LiteralPath 'D:\Mata Kuliah S2\IMK\Human AI Task Delegation\tripplanner-v2'
```

Semua perintah pada panduan ini dijalankan dari folder tersebut. Folder induknya masih memuat aplikasi V1; menjalankan perintah dari folder induk dapat membuka versi yang berbeda.

### Langkah 2 — mulai aplikasi

```powershell
node --import tsx scripts/control.ts start
```

Tunggu sampai alamat aplikasi dicetak. Jika layanan sudah hidup, perintah dapat menampilkan `Sudah berjalan`. Perintah ini juga mencoba memulihkan PostgreSQL yang berhenti ketika layanan aplikasi masih aktif, menggunakan database yang sama.

### Langkah 3 — pastikan koneksi database berhasil

```powershell
node --import tsx scripts/control.ts check
```

Bagian hasil yang perlu diperhatikan:

```json
{
  "phase": "READY",
  "frontend_url": "http://127.0.0.1:5175",
  "database": "connected",
  "api_proxy": "PASS",
  "main_study_enabled": false
}
```

Output asli memuat beberapa kolom tambahan. Halaman yang terbuka saja belum membuktikan database tersambung; perintah `check` melakukan pemeriksaan SQL.

### Langkah 4 — buka browser

| Keperluan | Alamat pada mode standar                                         |
| --------- | ---------------------------------------------------------------- |
| Peserta   | [http://127.0.0.1:5175](http://127.0.0.1:5175)                   |
| Peneliti  | [http://127.0.0.1:5175/research](http://127.0.0.1:5175/research) |

Gunakan alamat lengkap dengan `http://`. Untuk mode standar, gunakan `127.0.0.1` secara konsisten. Jangan mengganti alamat dengan `localhost` jika aplikasi menolak origin permintaan.

Mode A dapat digunakan tanpa kunci AI. Untuk mode B dan C, ikuti bagian 4 untuk Gemini, bagian 16 untuk Ollama, atau bagian 17 untuk JE Router.

## 2. Persiapan dan lokasi berkas

### Kebutuhan

| Komponen          | Ketentuan implementasi saat ini                                                          |
| ----------------- | ---------------------------------------------------------------------------------------- |
| Sistem operasi    | Windows; pengelolaan layanan PostgreSQL saat ini memakai utilitas Windows                |
| Node.js           | **24.x** untuk launcher lokal, diuji dengan 24.22.3                                      |
| npm               | **12.2.3**, versi yang dipin proyek                                                      |
| Browser pengujian | Google Chrome; browser/perangkat studi lain perlu diuji tersendiri                       |
| Internet          | Diperlukan untuk pemasangan paket yang belum tersedia dan panggilan Gemini               |
| PostgreSQL        | Bawaan dependensi proyek; tidak perlu memasang database cloud atau Docker untuk alur ini |

Cek versi:

```powershell
node --version
node ..\.tools\npm\bin\npm-cli.js --version
```

Launcher lokal menerima Node 24.x. Proyek memakai npm 12.2.3. Jika `node` tidak dikenali, ikuti Langkah 0 di atas atau pasang Node 24.x dan buka ulang PowerShell. [Unduhan resmi Node.js](https://nodejs.org/en/download).

### Berkas dan folder penting

Semua lokasi berikut relatif terhadap folder V2, kecuali baris V1.

| Lokasi                                          | Fungsi                                                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `.env`                                          | Kunci dan konfigurasi Gemini lokal; tidak untuk dibagikan                                       |
| `.env.example`                                  | Contoh konfigurasi tanpa kunci                                                                  |
| `.local/tripplanner-v2/researcher-password.txt` | Kata sandi dashboard peneliti, dibuat saat startup                                              |
| `.local/tripplanner-v2/postgres/`               | Database V2 yang harus dipertahankan                                                            |
| `.local/tripplanner-v2/runtime-secrets.json`    | Kredensial internal lokal; jangan diedit atau dibagikan                                         |
| `.local/tripplanner-v2/supervisor.log`          | Log launcher, API, dan frontend                                                                 |
| `.local/tripplanner-v2/postgres-service.log`    | Log layanan PostgreSQL independen Windows, tersedia setelah layanan dijalankan melalui `pg_ctl` |
| `artifacts/`                                    | Hasil pemeriksaan, pengujian, dan tangkapan layar                                               |
| `.local/e2e/`                                   | Database dan kredensial browser QA; terpisah dari penggunaan standar                            |
| `../legacy/tripplanner-v1/`                     | Checkpoint sumber V1                                                                            |
| `../.local/m4/`                                 | Data aplikasi V1; jangan dicampur dengan V2                                                     |

### Port standar

| Layanan       | Alamat            | Akses                                                          |
| ------------- | ----------------- | -------------------------------------------------------------- |
| Halaman V2    | `127.0.0.1:5175`  | Browser komputer; dapat diubah menjadi IP LAN secara eksplisit |
| API V2        | `127.0.0.1:3003`  | Tetap loopback, diakses frontend melalui proxy                 |
| PostgreSQL V2 | `127.0.0.1:55434` | Tetap loopback                                                 |

Nama database penggunaan standar adalah `tripplanner_v2_dev`. HP hanya perlu mengakses port halaman, bukan port API atau database.

## 3. Memasang dependensi jika belum tersedia

**Lewati bagian ini jika langkah mulai cepat sudah berhasil.** Jangan memasang ulang paket ketika ada sesi yang berjalan.

Periksa keberadaan dependensi:

```powershell
Test-Path -LiteralPath '.\node_modules\tsx'
Test-Path -LiteralPath '.\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe'
```

Keduanya seharusnya menghasilkan `True`. Jika dependensi belum dipasang, hentikan aplikasi terlebih dahulu apabila masih berjalan, lalu gunakan lockfile V2:

```powershell
node ..\.tools\npm\bin\npm-cli.js ci --ignore-scripts --cache ..\.tools\npm-cache
```

Perintah ini memasang ulang dependensi folder V2 sesuai `package-lock.json`; jangan menjalankannya dari folder V1. Internet diperlukan bila paket belum ada di cache. Jangan menyalin `node_modules` V1 ke V2 atau menjalankan pembaruan paket sembarang.

Jika memindahkan proyek ke komputer lain dan folder `..\.tools\npm` tidak tersedia, siapkan Node/npm dengan versi yang dipin. Dengan npm 12.2.3 yang tersedia pada PATH Windows, alternatifnya:

```powershell
npm.cmd --version
npm.cmd ci --ignore-scripts
```

Pemakaian `npm.cmd` menghindari pemanggilan skrip `npm.ps1` yang mungkin dibatasi kebijakan PowerShell. Prosedur pemasangan bersih pada komputer baru tetap perlu diverifikasi; lingkungan yang sudah diuji adalah komputer pengembangan ini.

Pada salinan proyek yang belum memiliki folder hasil pemeriksaan, buat folder tersebut sebelum menjalankan `check`:

```powershell
New-Item -ItemType Directory -Force -Path '.\artifacts' | Out-Null
```

Jika lokasi proyek di komputer lain berbeda, sesuaikan semua perintah `Set-Location`. Pertahankan struktur proyek dan folder pendukung yang diperlukan; jangan menganggap satu salinan frontend saja sudah mencakup backend, katalog, dan database.

## 4. Mengatur kunci Gemini

### 4.1 Dapatkan kunci pada akun sendiri

1. Buka [halaman API Keys Google AI Studio](https://aistudio.google.com/apikey).
2. Masuk dengan akun yang berhak mengelola proyek tersebut, lalu buat atau pilih kunci untuk Gemini API.
3. Periksa izin proyek, akses model, dan kuota akun. Jangan mengaktifkan billing hanya untuk melewati error tanpa memeriksa konsekuensinya.

Tampilan dan persyaratan akun dapat berubah. Gunakan [panduan resmi pengelolaan API key](https://aistudio.google.com/docs/api-key) bila pembuatan kunci atau izin proyek bermasalah.

### 4.2 Buka berkas konfigurasi lokal

Buat `.env` dari contoh hanya jika belum ada:

```powershell
if (!(Test-Path -LiteralPath '.\.env')) {
    Copy-Item -LiteralPath '.\.env.example' -Destination '.\.env'
}
notepad .\.env
```

Isi konfigurasi berikut di editor:

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=gemini-4-hydrogen
GEMINI_TEMPERATURE=0.2
GEMINI_MAX_OUTPUT_TOKENS=2048
GEMINI_TIMEOUT_MS=45000
MAIN_STUDY_ENABLED=false
```

Tempel kunci asli **setelah tanda `=` pada baris `GEMINI_API_KEY` di editor lokal**, lalu simpan. Jangan mengirim kunci melalui chat, memasukkannya ke frontend, menyimpan screenshot kunci, atau mencetak isi `.env` ke log. Pastikan nama berkas benar-benar `.env`, bukan `.env.txt`.

`gemini-4-hydrogen` adalah exact model aktif yang telah disetujui pengguna. Akses metadata model dengan kunci baru sudah berhasil diperiksa. Hydrogen menggunakan thinking LOW; temperature pada `.env` tidak dikirim untuk model ini. B dan C harus memakai model dan pengaturan yang sama. Mengubah model atau pengaturan inferensi dapat menahan sesi lama karena konfigurasi studi dipin; jangan menggantinya di tengah sesi.

Jika sebelumnya Anda menyetel `GEMINI_*` sebagai variabel environment Windows atau PowerShell, nilainya dapat mengalahkan isi `.env`. Untuk melihat **nama variabel saja**, tanpa mencetak kunci:

```powershell
Get-ChildItem Env: | Where-Object Name -Like 'GEMINI_*' | Select-Object Name
```

Jika ingin memakai kunci dari `.env` untuk proses yang akan dimulai dari PowerShell ini, hapus override kunci pada jendela tersebut:

```powershell
Remove-Item Env:GEMINI_API_KEY -ErrorAction SilentlyContinue
```

Perintah itu tidak menghapus kunci di `.env` atau mengubah pengaturan environment permanen Windows.

### 4.3 Periksa akses model

```powershell
node --env-file-if-exists=.env --import tsx scripts/check-gemini.ts
```

| Hasil                              | Makna                                                                             |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| `NOT_RUN` dan `GEMINI_KEY_MISSING` | Kunci belum terbaca; tidak ada pengujian Gemini langsung                          |
| `MODEL_LOOKUP_PASS_ONLY`           | Akun dapat memperoleh metadata model; percakapan dan tindakan agen belum terbukti |
| `FAIL`                             | Periksa kode error, izin kunci, akses model, koneksi internet, atau kuota         |

Hasil disimpan di `artifacts/gemini-live-check.json`. Pengecekan ini tidak menjalankan percakapan B atau menyimpan itinerary C.

### 4.4 Restart setelah perubahan `.env`

```powershell
node --import tsx scripts/control.ts stop
node --import tsx scripts/control.ts start
node --import tsx scripts/control.ts check
```

Menjalankan `start` pada layanan yang sudah aktif tidak memuat ulang `.env`; gunakan urutan stop lalu start. Jangan melakukan restart saat peserta sedang menjalankan tugas, kecuali untuk pemulihan gangguan yang memang diperlukan. Waktu tugas tidak direset atau diperpanjang.

## 5. Memulai dan memeriksa layanan

Untuk penggunaan standar, pakai PowerShell baru tanpa variabel QA/LAN dari percobaan sebelumnya. Kemudian:

```powershell
Set-Location -LiteralPath 'D:\Mata Kuliah S2\IMK\Human AI Task Delegation\tripplanner-v2'
node --import tsx scripts/control.ts start
node --import tsx scripts/control.ts check
```

Launcher menyiapkan layanan lokal, memakai database V2 yang tersimpan, dan menjalankan API serta frontend. Pada Windows, PostgreSQL dijalankan melalui layanan independen setelah startup agar tidak bergantung pada konsol launcher sementara.

Tidak perlu menjalankan frontend, API, atau PostgreSQL secara manual di tiga terminal berbeda. Jangan mengganti perintah ini dengan `vite` saja; halaman bisa terbuka meskipun layanan lain belum siap.

Jika `check` menghasilkan `database: connected` dan `api_proxy: PASS`, buka alamat peserta atau peneliti yang dicetak. Jangan menjadikan respons `/api/health` saja sebagai bukti lengkap koneksi database.

Jika terlihat label **TEST ONLY MOCK — BUKAN GEMINI**, Anda sedang memakai lingkungan pengujian. Gunakan PowerShell baru dan alamat penggunaan standar. Jangan menganggap respons tersebut berasal dari Gemini.

## 6. Menggunakan halaman peserta

1. Buka `http://127.0.0.1:5175`.
2. Pilih **Kenali cara kerjanya** dan baca perbedaan tiga mode.
3. Nyatakan pemahaman, lalu lanjutkan ke persetujuan uji prototipe.
4. Pilih pengalaman menggunakan AI dan baca pemberitahuan tentang pemrosesan percakapan sesuai layanan yang dipakai sesi.
5. Jika setuju, lanjutkan. Identitas peserta dan urutan mode/skenario dibagikan otomatis.
6. Tekan **Mulai tugas**. Batas waktu tugas inti adalah 15 menit berdasarkan waktu server.
7. Pilih transport berangkat/pulang, penginapan, kegiatan, dan makanan; periksa anggaran, biaya wajib, serta halaman Review.
8. Tekan **Selesaikan rencana** dan konfirmasi sebagai manusia.
9. Baca feedback. Pilih koreksi opsional atau lewati koreksi.
10. Setelah koreksi diakhiri atau dilewati, isi NASA-TLX atau pilih tidak bersedia menjawab.
11. Ulangi untuk tiga tugas inti, lalu isi enam tanggapan akhir atau lewati tanggapan.
12. Pastikan halaman selesai tampil.

Peserta tidak memilih urutan sendiri. Setiap sesi mendapat mode A/B/C dan skenario S1/S2/S3 masing-masing satu kali melalui alokasi N30.

### Perbedaan mode

| Mode                  | Cara menggunakan                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| A — Susun sendiri     | Semua pilihan dilakukan manual; tidak ada chat AI                                                                                            |
| B — Bersama AI        | Kirim preferensi; periksa usulan; pilih Terima, Tolak, atau edit sendiri. Perubahan masuk setelah keputusan manusia                          |
| C — Delegasikan ke AI | Tekan Lanjutkan AI untuk memberi izin, kirim permintaan, lalu pantau tindakan yang tersimpan. Jeda atau Ambil alih sebelum mengoreksi manual |

Pada C, Jeda membatalkan giliran aktif. Lanjutkan AI memberi izin untuk pesan berikutnya; kirim permintaan baru agar AI membaca state terbaru. Ambil alih berlaku sampai tugas tersebut selesai. Hanya manusia yang boleh mengirim hasil akhir.

Hasil pertama boleh berisi kekurangan atau kesalahan; hasil itu tetap disimpan dan dinilai. Koreksi opsional tidak mengganti hasil pertama. Batas koreksi adalah dua percobaan/tiga menit. Urutan aplikasi ini adalah **feedback → koreksi opsional → NASA-TLX**.

NASA-TLX menilai tugas beserta koreksi opsional. Keenam dimensi bernilai 0–100. Khusus Performance, 0 berarti sangat berhasil/sempurna dan 100 berarti gagal/sangat buruk. Terjemahan masih draf.

## 7. Memeriksa mode B dan C dengan Gemini

Lakukan bagian ini sebagai **QA teknis**, setelah kunci dan akses model diperiksa. Jangan merekrut peserta untuk sekadar mencoba koneksi.

Urutan ditetapkan otomatis; jalankan sesi uji sampai mode yang dimaksud muncul. Pesan contoh dapat menggunakan kebutuhan perjalanan fiktif berikut.

### Mode B

1. Mulai tugas B.
2. Kirim: `Bandingkan penginapan yang sesuai untuk lansia berdasarkan katalog.`
3. Kirim pertanyaan lanjutan: `Bagaimana perbandingan biaya dan kapasitasnya?`
4. Periksa kartu fakta dan penjelasannya terhadap katalog.
5. Pastikan chat saja tidak mengganti pilihan.
6. Coba Terima satu usulan dan pastikan pilihan tersimpan.
7. Coba Tolak usulan lain dan pastikan pilihan tidak berubah karena penolakan.

### Mode C

1. Mulai tugas C, lalu tekan **Lanjutkan AI**.
2. Kirim: `Susun perjalanan keluarga sesuai kebutuhan lansia, pantangan makanan, jadwal pulang, dan anggaran pada skenario. Pilih hanya opsi katalog.`
3. Periksa perubahan pada rencana dan bagian tindakan AI yang tersimpan; teks itinerary dalam chat saja belum membuktikan komit.
4. Tekan Jeda, lalu lakukan koreksi manual.
5. Bila ingin kembali memberi tugas AI, tekan Lanjutkan AI dan kirim arahan baru.
6. Coba Ambil alih dan pastikan AI tidak kembali menimpa pengeditan manual.
7. Periksa rencana dan kirim hasil akhir sendiri.

Jangan mengirim nama, NIM, nomor telepon, email, alamat, atau informasi sensitif. Pemeriksaan akses model Hydrogen telah berhasil, dan percakapan B dua giliran telah diuji langsung. Tes C langsung juga berhasil menyimpan perubahan AGENT dan menguji pause, koreksi manusia, serta takeover pada database QA terpisah. Bukti gabungan ada pada `artifacts/hydrogen-verification.json`; laporan setiap percobaan tetap diarsipkan. Hasil mock dan metadata model saja bukan bukti live B/C berhasil.

## 8. Masuk ke dashboard peneliti

1. Buka `http://127.0.0.1:5175/research`.
2. Buka kata sandi lokal di editor:

   ```powershell
   notepad .\.local\tripplanner-v2\researcher-password.txt
   ```

3. Masukkan kata sandi melalui formulir login.
4. Tekan **Perbarui data** untuk mengambil data terbaru.
5. Gunakan **Cari nama atau Participant ID**, atau pilih **Filter peserta**. Peserta baru mengisi **Nama Peserta** saat persetujuan. Registrasi lama menampilkan **Belum ada nama** beserta kode peserta.
6. Unduh CSV sesuai kebutuhan. Secara default CSV memakai ID pseudonim. Aktifkan **Sertakan nama untuk penggunaan internal** atau **Ekspor audit termasuk invalidasi** bila diperlukan.
7. Tekan **Keluar** setelah selesai.

Kata sandi dibuat saat startup pertama dan berbeda dari kunci Gemini. Jika berkas belum ada, jalankan aplikasi terlebih dahulu. Jangan menghapus berkas kata sandi atau `runtime-secrets.json` sebagai cara memperbaiki login.

Untuk menghapus satu baris, klik ikon tempat sampah. Untuk beberapa baris, centang lalu pilih **Hapus Terpilih**. Checkbox pada kepala tabel hanya memilih baris yang tampil. **Hapus Semua** mencakup seluruh kategori, termasuk baris di luar filter. Tinjau jumlah dan alasan di dialog sebelum mengonfirmasi.

Jika pengujian ditinggalkan dan sesi asal sudah tidak tersedia, buka tab **Peserta**, cari baris dengan tombol **Tutup sesi QA**, pilih alasan, lalu konfirmasi **Tutup sesi**. Hasil yang sudah tersimpan tetap tersedia. Alasan penutupan tercatat di tab **Gangguan teknis**. Setelah sesi ditutup, pembersihan data dapat dilakukan melalui konfirmasi terpisah.

Log yang terkait hasil disembunyikan melalui invalidasi, dengan alasan dan waktu tercatat. Aktifkan **Tampilkan data yang diinvalidasi** untuk meninjaunya. Penghapusan permanen peserta QA menghapus seluruh relasinya dari database aktif. Tutup sesi QA yang masih aktif sebelum pembersihan. Di **Kelola Data Penelitian**, unduh CSV bila diperlukan, pilih **Bersihkan seluruh data QA**, tinjau jumlahnya, lalu ketik `HAPUS`. **Buat cohort QA baru** menyiapkan 30 slot seimbang untuk pendaftaran berikutnya. Konfigurasi dan alokasi lama tetap tersimpan.

Ekspor yang tersedia:

| Nama CSV        | Isi utama                                                    |
| --------------- | ------------------------------------------------------------ |
| `participants`  | Identitas pseudonim, tahap sesi, dan metadata                |
| `trial_results` | Hasil pertama, metrik tugas, serta informasi koreksi/deviasi |
| `tlx`           | Respons enam dimensi, status respons, dan Raw TLX            |
| `events`        | Peristiwa dan provenance sesi/tugas                          |
| `chat`          | Giliran percakapan, panggilan model, serta receipt tool      |
| `qualitative`   | Tanggapan akhir peserta                                      |
| `recovery`      | Percobaan koreksi                                            |
| `exclusions` dan `management_audit` | Invalidasi dan ringkasan tindakan pengelolaan |

Seluruh data saat ini ditandai QA. Interval review adalah proksi tampilan, bukan bukti perhatian. Waktu menunggu AI dicatat terpisah. CSV bukan cadangan lengkap database dan bukan hasil studi manusia yang telah divalidasi.

## 9. Mengakses dari HP melalui Wi-Fi

Komputer dan HP harus berada pada jaringan yang dapat saling mengakses. Komputer harus tetap menyala dan tidak tidur. Kunci Gemini tetap berada di komputer; tidak dipasang pada HP.

### 9.1 Hentikan mode komputer saja

```powershell
node --import tsx scripts/control.ts stop
```

### 9.2 Lihat IP privat komputer yang tersedia

```powershell
node --import tsx scripts/control.ts addresses
```

Contoh hasil, **bukan IP yang wajib Anda pakai**:

```json
{ "private_ipv4": ["192.168.1.10"] }
```

Pilih alamat yang sesuai dengan jaringan Wi-Fi/LAN komputer Anda. Jika daftar kosong, sambungkan komputer ke jaringan lokal terlebih dahulu. Jangan memakai alamat contoh bila tidak tercantum pada hasil komputer Anda.

### 9.3 Aktifkan mode LAN secara eksplisit

Di PowerShell yang sama, ganti IP pada contoh berikut dengan IP hasil langkah sebelumnya:

```powershell
$env:DEV_ACCESS_MODE='lan'
$env:ENABLE_LOCAL_LAN='true'
$env:LOCAL_FRONTEND_HOST='192.168.1.10'
node --import tsx scripts/control.ts start
node --import tsx scripts/control.ts check
```

Pengaturan LAN ini dibaca dari environment PowerShell launcher, bukan dari `.env` Gemini. Jangan mengubah `LOCAL_API_HOST` atau `LOCAL_DATABASE_HOST`; keduanya tetap `127.0.0.1`.

### 9.4 Buka alamat yang dicetak pada HP

Jika IP yang benar adalah `192.168.1.10`, buka:

```text
http://192.168.1.10:5175
```

Alamat `127.0.0.1` di HP merujuk ke HP sendiri, sehingga tidak dapat digunakan untuk membuka aplikasi yang berjalan di komputer.

Untuk meninjau dashboard dari perangkat yang memang diizinkan, tambahkan `/research` pada alamat LAN dan gunakan login peneliti. Jangan membagikan kata sandi peneliti kepada peserta.

Jika HP belum dapat mengakses, periksa Wi-Fi yang sama, IP yang dicetak, mode LAN, VPN, dan isolasi perangkat pada guest Wi-Fi. Windows dapat membatasi koneksi masuk; minta bantuan administrator jaringan bila diperlukan. Aplikasi tidak mengubah firewall secara otomatis. Jangan membuka port API/PG atau menggunakan tunnel publik untuk mengatasi masalah ini.

Mode ini memakai HTTP pada jaringan uji tepercaya. Koneksi HP fisik belum dinyatakan terverifikasi hanya berdasarkan emulasi viewport browser.

### 9.5 Kembali ke mode komputer saja

Hentikan layanan selagi masih memakai konfigurasi LAN, kemudian set kembali:

```powershell
node --import tsx scripts/control.ts stop
$env:DEV_ACCESS_MODE='localhost'
$env:ENABLE_LOCAL_LAN='false'
$env:LOCAL_FRONTEND_HOST='127.0.0.1'
node --import tsx scripts/control.ts start
node --import tsx scripts/control.ts check
```

Buka lagi `http://127.0.0.1:5175`. Jika IP Wi-Fi berubah, hentikan mode LAN dan mulai lagi memakai IP baru; alamat lama tidak otomatis mengikuti perubahan jaringan.

## 10. Menghentikan, restart, dan menjalankan setelah reboot

### Menghentikan layanan

```powershell
node --import tsx scripts/control.ts stop
```

Tunggu pesan bahwa layanan dihentikan dan database dipertahankan. Menutup tab browser atau jendela PowerShell bukan pengganti perintah stop.

### Restart layanan

```powershell
node --import tsx scripts/control.ts stop
node --import tsx scripts/control.ts start
node --import tsx scripts/control.ts check
```

Restart diperlukan setelah mengganti kunci `.env`. Jangan menghapus data atau mengubah port sebagai langkah pertama ketika koneksi bermasalah.

### Setelah komputer dinyalakan kembali

Aplikasi tidak dipasang sebagai layanan autostart Windows. Buka PowerShell baru, masuk ke folder V2, lalu jalankan `start` dan `check` seperti bagian 1. Untuk akses HP, aktifkan lagi variabel LAN di jendela PowerShell tersebut.

Tidak perlu mengisi ulang `.env` atau memasang ulang dependensi pada setiap reboot. Browser yang berbeda atau penyimpanan sesi browser yang dihapus tidak otomatis memperoleh kembali kredensial sesi peserta sebelumnya.

## 11. Menjaga sesi dan data

- Gunakan satu tab pengendali untuk satu sesi peserta. Jika tab menjadi hanya-baca, periksa tab lain sebelum menekan Ambil kontrol sesi.
- Setelah refresh, izin menulis mungkin perlu diambil lagi. Lease penulis draf sekitar 15 detik; jangan terus membuka tab baru untuk mengatasi izin.
- Jika konfirmasi penyimpanan belum diterima, gunakan mekanisme periksa/kirim ulang perubahan yang sama pada aplikasi. Jangan menganggap klik saat offline telah tersimpan.
- Waktu server terus berjalan selama refresh, offline, atau restart. Pemulihan koneksi tidak memberi tambahan waktu tugas.
- Pada C, perpindahan ke latar belakang dapat mencabut izin AI. Jangan menganggap AI otomatis melanjutkan setelah halaman terlihat kembali.
- Jangan menghapus `.local`, database, `.env`, atau kredensial internal untuk memperbaiki error.
- Jangan melakukan pembaruan kode, model, atau dependensi di tengah sesi. Perubahan versi dapat memicu technical hold yang memerlukan peninjauan peneliti.
- Kapasitas cohort adalah 30 slot; peserta ke-31 ditolak. Jangan mengedit tabel alokasi atau menghapus sesi untuk mendaur ulang slot. Lingkungan/cohort QA baru perlu disiapkan secara terpisah.

## 12. Mencadangkan data lokal

Ekspor CSV melalui dashboard untuk kebutuhan pemeriksaan/analisis. Untuk cadangan folder database, hentikan aplikasi terlebih dahulu agar penyalinan dilakukan ketika database tidak aktif.

Contoh cadangan lokal di dalam folder `.local` yang diabaikan Git:

```powershell
node --import tsx scripts/control.ts stop
$backupStamp=Get-Date -Format 'yyyyMMdd-HHmmss'
New-Item -ItemType Directory -Force -Path '.\.local\backups' | Out-Null
Copy-Item -LiteralPath '.\.local\tripplanner-v2' -Destination ".\.local\backups\tripplanner-v2-$backupStamp" -Recurse
```

Setelah penyalinan selesai, aplikasi dapat dimulai lagi. Cadangan ini juga memuat kredensial lokal, sehingga harus disimpan privat. Ini cadangan pada disk yang sama, bukan perlindungan terhadap kerusakan disk. `.env` dan sumber proyek tidak termasuk dalam penyalinan folder data tersebut.

Pemulihan cadangan ke database aktif tidak dicakup oleh langkah salin di atas. Jangan menimpa folder database yang sedang berjalan atau memulihkan data withdrawn tanpa peninjauan. Mintalah bantuan untuk prosedur restore yang sesuai bila diperlukan.

## 13. Menangani error

### 13.1 `Permintaan belum diterima: ECONNREFUSED`

Error ini berarti suatu layanan tujuan menolak koneksi; halaman browser dapat tetap tampil meskipun database atau API berhenti.

Lakukan secara berurutan:

```powershell
Set-Location -LiteralPath 'D:\Mata Kuliah S2\IMK\Human AI Task Delegation\tripplanner-v2'
node --import tsx scripts/control.ts start
node --import tsx scripts/control.ts check
```

Setelah `database: connected`, muat ulang halaman dan coba kembali. Jika belum pulih, hentikan dan mulai ulang memakai bagian 10. Jangan menghapus data atau memakai instalasi PostgreSQL lain sebagai pengganti database V2.

### 13.2 Error lain yang mungkin muncul

| Pesan/gejala                                                                              | Tindakan                                                                                                                                              |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node` tidak dikenali                                                                     | Periksa pemasangan Node dan PATH, lalu buka PowerShell baru                                                                                           |
| `NODE_24_REQUIRED`                                                                        | Gunakan Node 24.x                                                                                                                                     |
| Modul `tsx` tidak ditemukan                                                               | Pastikan folder kerja V2 dan dependensi terpasang                                                                                                     |
| `ENOENT` saat mencari script                                                              | Jalankan `Set-Location` ke folder V2; jangan menambahkan `tripplanner-v2` dua kali pada path                                                          |
| `LOCAL_DATABASE_UNAVAILABLE`                                                              | Coba `start`, lalu `check`; jika tetap gagal, periksa log tanpa menghapus data                                                                        |
| `LOCAL_DATABASE_START_FAILED` / `LOCAL_START_FAILED_SEE_SUPERVISOR_LOG`                   | Periksa log startup dan konflik layanan; jangan mencoba menginisialisasi ulang folder database                                                        |
| `LOCAL_SESSION_ALREADY_TRACKED` / `LOCAL_CONTROL_UNAVAILABLE` / `LOCAL_TRACKING_MISMATCH` | Ada penanda/proses layanan yang perlu direkonsiliasi; jangan menghapus `supervisor.lock` atau menghentikan semua proses Node/PostgreSQL secara massal |
| `LOCAL_SESSION_MODE_DIFFERS_STOP_FIRST`                                                   | Hentikan layanan sebelum mengganti mode localhost/LAN                                                                                                 |
| `LOCALHOST_BINDING_REQUIRED`                                                              | Mode localhost memerlukan host `127.0.0.1` dan LAN nonaktif                                                                                           |
| `EXPLICIT_ASSIGNED_PRIVATE_LAN_INTERFACE_REQUIRED`                                        | Pilih IP dari hasil `addresses`, dengan kedua pengaturan mode LAN yang sesuai                                                                         |
| `EADDRINUSE` / port sudah dipakai                                                         | Pastikan bukan V2 yang sudah berjalan; jangan menjalankan dua V2 pada port yang sama atau menghentikan proses yang belum diidentifikasi               |
| `ORIGIN_REJECTED`                                                                         | Gunakan alamat frontend yang dicetak launcher, konsisten dengan mode yang aktif                                                                       |
| `GEMINI_KEY_MISSING`                                                                      | Isi `.env` lokal, simpan, lalu stop/start                                                                                                             |
| `GEMINI_AUTH_FAILED`                                                                      | Periksa kunci, izin akun/proyek, dan environment override tanpa mencetak kunci                                                                        |
| `GEMINI_MODEL_UNAVAILABLE`                                                                | Exact model tidak tersedia untuk kunci ini; peneliti perlu menentukan konfigurasi berikutnya, bukan mengganti model diam-diam di tengah sesi          |
| `GEMINI_RATE_LIMIT` / `LOCAL_RATE_LIMIT`                                                  | Tunggu, periksa kuota, dan hindari mengirim pesan berulang; jangan mengaktifkan billing otomatis                                                      |
| `GEMINI_TIMEOUT` / `GEMINI_SERVICE_FAILED`                                                | Periksa internet dan layanan penyedia; baca state terbaru sebelum meminta tindakan lagi                                                               |
| `WRITER_LEASE_HELD` / `WRITER_LEASE_INVALID`                                              | Periksa tab pengendali, tunggu lease bila perlu, lalu gunakan Ambil kontrol sesi                                                                      |
| `PROPOSAL_STALE` / `STALE_PLAN_REVISION`                                                  | Muat state terbaru; minta usulan baru atau ulangi pilihan berdasarkan rencana terbaru                                                                 |
| `CONFIG_VERSION_MISMATCH` / `RUNTIME_VERSION_INCOMPATIBLE` / technical hold               | Jangan melanjutkan dengan memaksa perubahan; versi sumber/config perlu direkonsiliasi oleh peneliti                                                   |
| `ALLOCATION_POOL_EXHAUSTED`                                                               | Cohort sudah menggunakan 30 slot; siapkan lingkungan QA/cohort baru tanpa mereset cohort lama                                                         |
| Login peneliti ditolak                                                                    | Gunakan berkas password dari folder data yang benar; password `.local/e2e` berbeda dari penggunaan standar                                            |
| Respons diberi label TEST ONLY MOCK                                                       | Gunakan lingkungan standar untuk Gemini; label ini bukan error kunci dan bukan bukti live API                                                         |

### 13.3 Membaca log

```powershell
Get-Content -LiteralPath '.\.local\tripplanner-v2\supervisor.log' -Tail 50
Get-Content -LiteralPath '.\.local\tripplanner-v2\postgres-service.log' -Tail 50
```

Log kedua mungkin belum ada sebelum PostgreSQL dijalankan melalui layanan independen. Bila perlu meminta bantuan, sebutkan perintah yang dijalankan dan kode error. Tinjau log terlebih dahulu sebelum membagikannya; jangan menyertakan `.env`, password, token sesi, nonce, atau isi `runtime-secrets.json`.

## 14. Menjalankan pengujian

Penggunaan harian cukup memakai `start` dan `check`. Bagian ini ditujukan untuk pemeriksaan pengembangan, tidak dijalankan saat sesi manusia berlangsung.

### Verifikasi lengkap

```powershell
node --import tsx scripts/verify.ts
```

Perintah memeriksa integritas reuse V1, TypeScript, format, build, integrasi PostgreSQL, browser E2E, dan status akses model Gemini.

### Pengujian terpisah

```powershell
node node_modules/typescript/bin/tsc --noEmit
node --import tsx scripts/build.ts
node node_modules/vitest/vitest.mjs run
node node_modules/@playwright/test/cli.js test
```

`build` hanya membuat keluaran frontend; bukan pengganti launcher tiga layanan. Browser E2E dikonfigurasi memakai Chrome di `C:\Program Files\Google\Chrome\Application\chrome.exe`. Jika lokasinya berbeda, atur path Chrome yang benar sebelum pengujian:

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\lokasi\Chrome\chrome.exe'
```

Vitest menggunakan direktori PostgreSQL QA tersendiri. Browser E2E memakai frontend 5176, API 3004, PostgreSQL 55435, database `tripplanner_v2_test`, dan data `.local/e2e`. Penyedia AI tiruan hanya untuk automated QA dan dilabeli TEST_ONLY_MOCK; jangan membuka port 5176 sebagai pengganti aplikasi peserta standar.

Bukti pengujian terbaru setelah dukungan Hydrogen: **13 tes integrasi/unit dan 5 tes browser lulus**. Pengujian tersebut tidak membuktikan Gemini langsung atau HP fisik sudah lulus. Periksa timestamp setiap artefak; hasil verifikasi lengkap dan pengujian perbaikan terpisah dapat berasal dari waktu berbeda.

| Artefak                                    | Keterangan                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------ |
| `artifacts/verification.json`              | Hasil rangkaian verifikasi lengkap                                             |
| `artifacts/vitest-results.json`            | Hasil integrasi terbaru                                                        |
| `artifacts/playwright-results.json`        | Hasil browser terbaru                                                          |
| `artifacts/gemini-live-check.json`         | Status pemeriksaan metadata model, bukan bukti live chat/tool commit           |
| `artifacts/connection-recovery-check.json` | Pemeriksaan pemulihan koneksi, data tersimpan, dan manifest yang tidak berubah |
| `artifacts/local-restart-check.json`       | Bukti restart dengan data yang dipertahankan pada waktu pengujian tersebut     |
| `artifacts/screenshots/`                   | Tangkapan layar QA                                                             |

Audit terakhir juga menyisakan advisori pada tooling pengembangan; rincian ada di [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md). Jangan memperlakukan prototype development server sebagai layanan publik siap produksi.

## 15. Ringkasan perintah dan checklist

### Perintah harian

```powershell
# Folder aplikasi
Set-Location -LiteralPath 'D:\Mata Kuliah S2\IMK\Human AI Task Delegation\tripplanner-v2'

# Mulai atau pulihkan database yang berhenti
node --import tsx scripts/control.ts start

# Periksa frontend, API, dan SQL database
node --import tsx scripts/control.ts check

# Periksa akses exact model Gemini
node --env-file-if-exists=.env --import tsx scripts/check-gemini.ts

# Lihat IP privat untuk mode HP/LAN
node --import tsx scripts/control.ts addresses

# Hentikan layanan dengan mempertahankan database
node --import tsx scripts/control.ts stop
```

### Sebelum uji teknis lokal

- [ ] Folder kerja adalah V2 dan versi Node sesuai.
- [ ] `check` menunjukkan database tersambung dan proxy berhasil.
- [ ] Halaman peserta dan login peneliti dapat dibuka.
- [ ] Jika memakai Gemini, kunci terbaca, model dapat diakses, dan B/C langsung diuji terpisah dari mock.

## 16. Menyiapkan dan memilih Ollama lokal

Ollama dan model `qwen3.5:4b-q4_K_M` sudah tersedia di komputer ini. Pada komputer lain, pasang Ollama dari [panduan Ollama untuk Windows](https://docs.ollama.com/windows), lalu jalankan `ollama pull qwen3.5:4b-q4_K_M` apabila model tersebut belum tercantum. Unduhan awal membutuhkan internet.

```powershell
ollama --version
ollama list
Invoke-RestMethod 'http://127.0.0.1:11434/api/version'
```

Jika `ollama` belum dikenali, buka ulang PowerShell atau panggil `& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" list`. Jika pemeriksaan alamat lokal gagal, buka aplikasi Ollama dari menu Start atau jalankan `ollama serve` di jendela PowerShell tersendiri. TripPlanner mengakses Ollama di `127.0.0.1:11434` dari komputer peneliti. Setelah model tersedia, inferensi Ollama dapat berjalan tanpa internet.

1. Dari folder TripPlanner V2, jalankan `node --import tsx scripts/control.ts start`, lalu `node --import tsx scripts/control.ts check`.
2. Buka [Ruang peneliti](http://127.0.0.1:5175/research), masuk, lalu pilih **Pengaturan AI**.
3. Pilih **Ollama — Lokal**. Gunakan **Uji Koneksi** untuk memeriksa layanan dan model. **Uji Percakapan** dan **Uji Agent** melakukan inferensi langsung dengan data sintetis. Uji agen dapat memerlukan beberapa menit pada CPU.
4. Setelah semua sesi aktif selesai atau ditutup, klik **Simpan Pengaturan** untuk memakai Ollama pada pendaftaran berikutnya. Sesi lama mempertahankan konfigurasi awalnya.
5. Untuk kembali ke Gemini, pilih **Gemini**, lalu simpan. Kunci Gemini yang sudah ada tetap dipakai.

Pemeriksaan launcher menampilkan pilihan aktif serta status layanan/model ketika Ollama dipilih. Jika Ollama berhenti, model tidak tersedia, atau versi/digest model sesi berubah, TripPlanner menampilkan kegagalan dan mencatatnya. Peserta masih dapat menyusun rencana sendiri. Rencana akhir tetap dikirim peserta.

Pengaturan awal Ollama memakai konteks 8192 token, maksimum 1024 token keluaran, temperature 0,2, thinking nonaktif, dan batas 120 detik per panggilan model. Opsi server ada di `.env.example`. Jika opsi berubah, mulai ulang server lalu simpan ulang pilihan Ollama agar opsi baru diterapkan pada pendaftaran berikutnya. Perlakukan pembaruan model atau Ollama sebagai konfigurasi QA baru.

Untuk mengulang uji sintetis Ollama dengan database terpisah, gunakan `node --import tsx scripts/benchmark-ollama.ts`. Hasil tersimpan di `artifacts/ollama-benchmark.json`. Pengujian C memeriksa komit rencana dan hasil validator secara terpisah.
- [ ] Jika memakai HP, mode LAN aktif, IP benar, dan perangkat fisik telah dicoba.
- [ ] Data uji diberi scope QA dan tidak dicampur dengan hasil studi manusia.
- [ ] Data penting dicadangkan sesuai kebutuhan.

### Batas penggunaan saat ini

Main study tetap nonaktif. Smoke langsung B/C Hydrogen telah berhasil; pilot manusia masih memerlukan evaluasi yang lebih luas dan persetujuan penelitian. Etik, persetujuan peserta penelitian, retensi, validasi skenario/instrumen, dan keputusan analisis perlu diselesaikan sebelum perekrutan manusia. Scope TLX mencakup koreksi opsional; probe kesalahan terkontrol tidak dijalankan dalam varian ini.

Referensi proyek: [README](README.md), [ringkasan implementasi](IMPLEMENTATION_SUMMARY.md), [amendemen cakupan penelitian](../research/V2_SCOPE_AMENDMENT.md), dan [arsip V1](../legacy/tripplanner-v1/README.md).

## 17. Menyiapkan JE Router dari dashboard

1. Jalankan TripPlanner V2 seperti biasa. Buka [Ruang peneliti](http://127.0.0.1:5175/research), masuk, lalu pilih **Pengaturan AI → JE Router — Online**. Gunakan dashboard di komputer peneliti. Formulir kunci dibatasi pada alamat lokal atau HTTPS.
2. Masukkan kunci sendiri di kotak **API Key JE Router**. Klik **Ambil Daftar Model** atau **Uji Koneksi**. Kotak kunci langsung dikosongkan. Kunci yang lolos pemeriksaan tersedia sementara selama 10 menit di server untuk pengujian dan penyimpanan.
3. Cari dan pilih ID model dari daftar akun Anda. Gunakan `qwen3.8-27b` sebagai kandidat awal jika tersedia. Default QA memakai temperature 0,2, batas keluaran 4096 token dan timeout 120 detik per panggilan.
4. Pilih skenario S1, S2, atau S3. Gunakan **Uji Percakapan** untuk melihat contoh jawaban, durasi, model yang dilaporkan penyedia, serta token jika tersedia. Gunakan **Uji Agent** untuk memeriksa panggilan alat, kelengkapan rencana, dan hasil C1–C5. Pengujian agen memakai rencana fiktif sementara dan tidak mengambil slot peserta. Uji percakapan dan agen dapat memakai kuota.
5. Setelah semua sesi peserta selesai, klik **Simpan Pengaturan**. Kunci tersimpan terenkripsi dan pilihan provider berlaku pada pendaftaran berikutnya. Konfigurasi yang dicatat pada sesi lama tetap dapat dibaca.
6. Untuk rotasi, klik **Ganti API Key**, masukkan kunci baru, uji, lalu simpan. Kunci lama baru diganti setelah kunci baru terverifikasi. Untuk menghapus, klik **Hapus API Key** dan konfirmasi. Jika JE Router masih dipilih, AI B/C membutuhkan kunci baru atau pemilihan provider lain oleh peneliti.

Calon model untuk pengukuran QA adalah `qwen3.8-27b`, `deepseek-v4.1-flash-1017`, dan `glm-5.3-flash`. Gunakan pengaturan yang sama saat membandingkan hasil per skenario. Jalankan pengulangan secara sengaja sesuai kuota akun. Dashboard menyimpan hasil uji sementara untuk dibandingkan di panel yang sama. ID model yang dilaporkan JE Router berasal dari respons layanan dan belum mengonfirmasi bobot model yang dijalankan.

Cadangan database yang memuat kunci terenkripsi dan berkas privat `ai-secret-private/jerouter-encryption.key` harus diperlakukan sebagai data sensitif. Berkas tersebut dibuat oleh TripPlanner ketika kunci JE Router pertama kali disimpan. Untuk konfigurasi lingkungan server, backend juga mendukung master key 32 byte dalam Base64 melalui `JEROUTER_ENCRYPTION_KEY`. Gunakan master key yang sama ketika memulihkan ciphertext.
