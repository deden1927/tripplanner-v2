# M4 — runbook Windows dan LAN opt-in

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

## Cara Menjalankan TripPlanner Secara Lokal

**Prasyarat aktual:** Windows, Node 24.22.1, npm 12.2.3 (.tools/npm/bin/npm-cli.js tersedia), dependency lock terpasang dan embedded PostgreSQL 18.6 lokal. Tidak perlu Docker, akun hosting, internet saat runtime atau API key AI. Dependensi baru pada M4: **tidak ada**.

### Setup pertama

Di PowerShell pada folder proyek:

~~~powershell
Set-Location 'D:\Mata Kuliah S2\IMK\Human AI Task Delegation'
node --version
node .tools/npm/bin/npm-cli.js --version
~~~

Jika dependency belum ada, gunakan npm ci sesuai lockfile (setup, bukan setiap start): node .tools/npm/bin/npm-cli.js ci --cache .tools/npm-cache. Jika npm lokal belum ada, ikuti scripts/bootstrap-npm.ps1. Install/setup ini memerlukan registry bila cache belum lengkap; runtime aplikasi memakai aset lokal. M4 tidak memasang package tambahan atau mengubah instalasi sistem.

Tidak perlu memasukkan credential ke .env untuk jalur M4. start-local menghasilkan credential development acak di .local/m4/runtime-secrets.json, membuat database **tripplanner_m4_qa** pada cluster QA miliknya, menerapkan migrasi 001–003 dan seed metadata. Tidak mereset database existing. Jangan arahkan jalur ini ke database penelitian. .env.example menjelaskan flag; default ENABLE_DEV_HARNESS=false untuk jalur API biasa.

### Mulai dan periksa

~~~powershell
& .\scripts\local\start-local.ps1
& .\scripts\local\check-local.ps1
~~~

Hasil aktual yang sudah diamati: frontend http://127.0.0.1:5174/planner; API http://127.0.0.1:3002/api/health; database 127.0.0.1:55433/tripplanner_m4_qa; readiness database connected dan api_proxy PASS. Tiga listener default hanya 127.0.0.1. Script berjalan background dengan window tersembunyi; log supervisor di .local/m4/supervisor.log. Jangan menaruh token di log atau chat.

Buka [TripPlanner lokal](http://127.0.0.1:5174/planner). Buka file .local/m4/access-token.txt di editor lokal, salin token ke form akses, lalu pilih A/B/C dan S1/S2/S3. Token bukan URL parameter dan tidak dikembalikan sebagai JSON browser. Jangan membagikan file credential. Tombol Buat sesi sintetis mempersiapkan typed simulation artifacts dalam database QA; tidak ada consent/TLX produksi yang dilewati.

Port dapat diganti sebelum start memakai LOCAL_FRONTEND_PORT, LOCAL_API_PORT dan LOCAL_DATABASE_PORT; semuanya harus berbeda dan kosong. Untuk cluster existing di .local/m4, gunakan konfigurasi port yang konsisten. URL actual dicetak script, jangan mengasumsikan 5174 jika override. npm run local:start/local:check/local:stop adalah alias Node; wrapper start-local.ps1 secara eksplisit memaksa mode localhost.

### Demonstrasi A/B/C

- A: Mulai trial → Transport/Penginapan/Kegiatan/Makanan → Pilih opsi → Anggaran → Review final → konfirmasi manusia. Pilihan salah atau kosong tetap dapat disubmit. Tidak ada AI panel.
- B: tunggu usulan → Accept menyimpan perubahan server; Reject tidak mengubah plan; Edit manual memakai katalog yang sama. ID/policy version stabil untuk state/history setara.
- C: Resume/mulai agent → lihat tindakan yang benar-benar committed → Pause atau Takeover → edit manual → review/submit manusia. Takeover permanen sampai trial berakhir. Pause tidak menghentikan timer. Refresh/reconnect/restart tidak me-resume agent otomatis.
- Sesudah closure, inspector QA dapat menampilkan original validator report. Tidak ada resubmission untuk mengganti snapshot. TLX/probe sesudah core belum dijalankan oleh UI M4; buat fixture baru dari launcher untuk demonstrasi lain.

### Smartphone melalui LAN — pilihan operator

Tidak aktif pada run verifikasi akhir. **Actual phone/LAN test NOT RUN.** PC dan telepon harus berada pada Wi-Fi privat tepercaya yang sama. Temukan alamat PC:

~~~powershell
node --import tsx scripts/local/control.ts addresses
~~~

Alamat yang teramati pada PC ketika inspeksi: 172.31.240.1 dan 10.113.167.20. Ini kandidat adapter, bukan asumsi keduanya Wi-Fi tepercaya atau URL yang sudah diuji. Pilih alamat interface Wi-Fi yang benar dari konfigurasi jaringan Windows; jangan memilih VPN/virtual adapter sembarang.

Hentikan sesi localhost terlebih dahulu, lalu aktifkan LAN secara eksplisit:

~~~powershell
& .\scripts\local\stop-local.ps1
& .\scripts\local\start-lan.ps1 -Address '<IPv4-privat-PC-yang-dipilih>'
~~~

Buka URL persis yang dicetak script pada telepon, dengan /planner. Frontend bind ke alamat privat tersebut; API/database tetap 127.0.0.1. Semua browser API menggunakan /api relatif dan proxy PC, sehingga tidak menuju localhost milik telepon. Origin dan host harus sesuai URL yang dicetak; jangan mengganti nama/IP ketika sesi berjalan. Script menolak wildcard/public/unassigned address dan mode tanpa opt-in.

**Tidak ada perubahan firewall otomatis.** Jika koneksi terblokir, periksa profil Private dan guest/AP isolation. Perubahan aturan firewall memerlukan persetujuan operator terlebih dahulu; batasi hanya frontend/port/jaringan tepercaya. Jangan mematikan firewall/antivirus atau membuat router port forwarding. HTTP LAN bukan saluran untuk data peserta nyata; TLS/production security belum dikualifikasi. Tidak memakai tunnel publik. Browser UUID memakai getRandomValues, sehingga tidak bergantung randomUUID yang memerlukan secure context; fitur secure-context lain tidak diwajibkan. [MDN randomUUID](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID), [getRandomValues](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues).

### Gangguan dan troubleshooting

| Gejala | Tindakan |
|---|---|
| Port terpakai | Jalankan check-local; jangan bunuh proses lain. Stop sesi milik launcher atau pilih tiga port kosong sebelum start |
| Database tidak tersedia/migrasi gagal | Periksa supervisor.log dan database/port QA; jangan reset data atau mengubah historical migration |
| API salah/koneksi gagal | Pakai URL frontend persis dari script; browser tidak perlu API localhost hardcoded |
| Host/origin ditolak | Cocokkan alamat dengan konfigurasi startup; host/origin allowlist sengaja ketat |
| LAN tidak tersambung | Pastikan Wi-Fi yang sama, subnet/guest isolation, interface PC dan izin firewall operator; tidak ada tunnel fallback |
| Mode LAN/localhost berbeda sudah aktif | Stop sesi tracked dulu; start menolak perubahan mode diam-diam |
| Tab hanya baca | Tab utama masih memegang writer lease; tutup tab duplikat atau tunggu expiry lalu Ambil kontrol sesi |
| Lost ACK | Jangan menganggap sukses/gagal dari animasi. Gunakan Periksa penerimaan/retry identik; receipt server menentukan hasil |
| Refresh/offline/background | State dipulihkan dari server; waktu tidak direset. C memerlukan Resume eksplisit setelah reconciliation/pause |
| Runtime/source berubah | Mutasi di-hold karena manifest berbeda. Jangan menambal sesi lama; gunakan fixture baru setelah release QA stabil |
| Stale supervisor lock setelah crash OS | Rekonsiliasi file tracking/PID dan port oleh operator; jangan menghapus lock atau membunuh PID yang belum diverifikasi kepemilikannya |

### Hentikan dan verifikasi ulang

~~~powershell
& .\scripts\local\stop-local.ps1
~~~

Stop hanya layanan sesi tracked; data .local/m4/postgres dipertahankan. G04 menguji actual stop/start ketiga layanan dan membandingkan committed plan/revision/deadline sesudah browser refresh. Backup/power-loss/OS-crash recovery belum diuji.

~~~powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
node --import tsx scripts/verify.ts
node --import tsx scripts/write-m4-reports.ts
~~~

verify menjalankan typecheck/lint/format/build/schema/manifest/scenario checks, Vitest, lima foundation browser tests dan lima belas M4 E2E. Playwright memakai profil baru, backend/DB nyata. Jika M4 services belum berjalan, fixture test memulai sesi sendiri; jika sudah berjalan, digunakan kembali. Laporan hanya dapat ditulis bila bukti PASS lengkap dan listener lokal sudah diverifikasi.

**Batas:** no live AI, no real participant data, no cloud deploy, no official TLX/consent, no Phase 5 faults, no empirical findings. **REAL DEVICE TEST — NOT RUN.** Main-study readiness tetap BLOCKED; D01–D16 belum disahkan.
