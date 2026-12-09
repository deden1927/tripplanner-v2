# Deploy TripPlanner V2 ke cPanel (Setup Node.js App)

Paket ini sudah berisi backend yang dibundel (`server.mjs`) dan frontend jadi (`web/`). **Tidak perlu `npm install` di server.**

## 1. Database PostgreSQL
cPanel → **PostgreSQL Databases**:
1. Buat database, misalnya `tripplanner` (nama lengkapnya jadi `userCpanel_tripplanner`).
2. Buat user dengan password kuat.
3. Tambahkan user ke database dan beri **ALL PRIVILEGES**.

Tabel dibuat otomatis saat aplikasi pertama kali jalan.

## 2. Subdomain + HTTPS
1. cPanel → **Domains/Subdomains**: buat subdomain, misalnya `trip.domainmu.com`.
2. cPanel → **SSL/TLS Status**: pastikan subdomain punya sertifikat (AutoSSL/Let's Encrypt). HTTPS **wajib**.

## 3. Ambil kode dari GitHub (branch `hosting`)
1. cPanel → **Git™ Version Control → Create**:
   - Clone URL: `https://github.com/USERNAME/REPO.git` (repo publik, tanpa SSH key; untuk repo private perlu Deploy key + URL `git@github.com:...`)
   - Repository Path: `tripplanner` (folder **di luar `public_html`**, harus belum ada/kosong)
2. Setelah clone, klik **Manage → Checked-Out Branch** → pilih **`hosting`** → Update.

   Alternatif tanpa Git: upload `tripplanner-hosting.zip` lewat File Manager ke `/home/userCpanel/tripplanner`, lalu Extract.
3. Salin `.env.example` menjadi `.env`, lalu isi:
   - `PUBLIC_ORIGIN` = `https://trip.domainmu.com` (persis, tanpa `/` di akhir)
   - `DB_USER`, `DB_NAME`: nama lengkap dengan awalan user cPanel; `DB_HOST=localhost`, `DB_PORT=5432`
   - `DB_PASSWORD='password'`: **bungkus dengan tanda kutip tunggal** (tanpa kutip, `#` dianggap komentar). Tidak perlu encode karakter khusus.
     (Alternatif: satu baris `DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/NAMA_DATABASE`, dengan karakter khusus di-encode.)
   - `HOSTING_SECRET` dan `JEROUTER_ENCRYPTION_KEY`: buat di PowerShell laptop:
     ```powershell
     $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })   # HOSTING_SECRET
     $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)   # JEROUTER_ENCRYPTION_KEY
     ```
   **Simpan cadangan `.env`** di tempat aman. Tanpa `JEROUTER_ENCRYPTION_KEY` yang sama, kunci JE Router tersimpan tidak bisa dibuka; `HOSTING_SECRET` jangan diganti setelah ada peserta.

## 4. Setup Node.js App
cPanel → **Setup Node.js App** → **Create Application**:
- Node.js version: **24.22.3**
- Application mode: Production
- Application root: `tripplanner`
- Application URL: `trip.domainmu.com`
- Application startup file: `app.cjs`

Klik **Create**. **Jangan klik "Run NPM Install"**: semua dependensi sudah ada di `server.mjs`.
Setiap kali `.env` diubah, klik **Restart**.

## 5. Cek
- Buka `https://trip.domainmu.com/api/health` → harus `"ok":true`.
- Halaman peserta: `https://trip.domainmu.com`
- Peneliti: `https://trip.domainmu.com/research`. Password ada di File Manager:
  `tripplanner/private-data/researcher-password.txt`.
- Atur JE Router lagi di **Pengaturan AI** (database server baru, terpisah dari laptop).

Kalau error, lihat log di folder aplikasi (`stderr.log`) atau tombol log di Setup Node.js App.

## Penting
- **Satu proses saja.** Status agen AI, kunci uji sementara, dan antrean pendaftaran disimpan di memori proses. Jika hosting menjalankan lebih dari satu instance Node untuk aplikasi ini, minta penyedia hosting membatasinya ke 1.
- **Backup**: rutin backup database lewat cPanel → Backup / phpPgAdmin, plus `.env` dan `private-data/`.
- **Update kode**: commit perubahan, jalankan `npm run deploy:hosting` di laptop, lalu cPanel → Git™ Version Control → **Manage → Pull or Deploy → Update from Remote**, lalu **Restart** di Setup Node.js App. `.env` dan `private-data/` tidak ada di Git, jadi tidak tertimpa.
- Data di server terpisah dari database di laptop; data lokal tidak ikut terupload.
