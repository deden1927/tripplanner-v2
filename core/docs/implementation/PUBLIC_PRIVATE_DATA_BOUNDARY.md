# Batas data publik dan privat yang diterapkan

**REQUIRED BY PROTOCOL.** Factual access sama di A/B/C dan hidden ground truth tidak bocor sebelum submission. **ENGINEERING RECOMMENDATION.** Implementasi M2 memakai schema allowlist dan pemisahan bundle/route, bukan menyembunyikan field dengan CSS.

| Data | Lokasi aktual | Boleh ke browser |
|---|---|---|
| Harga/jadwal/aksesibilitas/dietary facts, threshold tugas tertulis | Catalog + PublicScenario | Ya, pada preview developer terisolasi; future participant projection setara semua mode |
| expected_solutions, distractor_ids, researcher_notes | `private` pada server/draft pack | Tidak |
| Private probe annotations/hidden validity flags | Tidak ada schema aktif M2; unknown keys ditolak | Tidak |
| Validator implementation/results/reasons/trace | Package server dan QA CLI/test | Tidak ada route HTTP yang mengekspornya |
| Config checksum/UNAPPROVED/main-study-disabled | Response development allowlist | Ya, untuk status fondasi |
| DATABASE_URL/password/token | Environment server/local QA | Tidak, tidak masuk log/response |
| Event/session/first-submit records peserta | Belum diimplementasikan | Tidak dibuat |

`publicScenario` menggunakan PublicScenarioSchema allowlist dan public checksum atas proyeksi tersebut; mode hanya diverifikasi, tidak mengubah facts. Field `private` tidak ikut response. Catalog schema strict menolak hidden nested flags. Ground truth tidak dibundel ke frontend. Type import dari public.ts tidak mengimpor evaluator atau private pack.

## Isolasi developer

GET `/api/developer/scenarios` hanya ada jika NODE_ENV=development dan ENABLE_DEVELOPER_PREVIEW=true. API bind loopback; remote address, Host dan Origin diperiksa. Tidak mengaktifkan CORS publik. Pengguna lokal yang diotorisasi menjalankan development workspace dapat melihat facts kandidat, bukan jawabannya. Ini isolation development, bukan sistem login/role researcher produksi.

Production/test server tidak meregistrasikan route developer; production+flag true ditolak sebelum startup. Loader menolak main-study material dan semua pack produksi M2. Public health hanya menyatakan versi/scope/collection disabled. Validation, submissions dan event ingestion routes tidak ada; request mendapat 404.

Frontend memakai `import.meta.env.DEV` untuk dynamic import DeveloperPreview. Production build membuang nav/route/module preview. Test memindai JS/CSS hasil build untuk developer endpoint, katalog ID, answer-key fields dan validator reason/version markers; Playwright memeriksa payload aktual dan POST validator 404. UI tidak memperlihatkan hidden correctness via warning warna atau badge per option.

## Log dan metadata

Request logging otomatis dinonaktifkan via LogController; centralized handler hanya menulis structured code/request_id. Arbitrary query/body/header authorization tidak dicetak. Semua dev records/fixtures diberi synthetic purpose, tidak ada nama/nomor kontak/participant outcomes. Pseudonymous EventEnvelope hanya kontrak masa depan, bukan collection route atau bukti browser event authoritative.

## Bukti dan batas

Test B09/B10, E01–E07, A08 dan build-boundary tests dicantumkan dengan nama lengkap/status aktual dalam [matrix](VALIDATOR_TEST_MATRIX.md). Ketiadaan private data pada lima payload draft dibuktikan untuk schema/build saat ini, bukan jaminan semua perubahan masa depan. Static Vite development server adalah alat developer dan tidak boleh dipakai sebagai participant deployment. Produksi membutuhkan session/auth/permissions, TLS, least-privilege DB dan audit sesuai milestone berikutnya; belum diklaim tersedia.
