# M3 — allocation dan randomization

Tanggal pengujian: 2026-11-18T06:27:01.487Z. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.

**REQUIRED BY PROTOCOL.** config/allocation-n30.v2.json memuat exact 30 baris docs/07. runtimeResources membandingkan checksum daftar dengan tabel sumber pada setiap pembentukan manifest; verifyAllocation menolak duplikasi atau margin salah. Tidak membuat jadwal alternatif.

| Invariant | Hasil aktual |
|---|---|
| Slot / planned core | 30 unique / 90 |
| ABC, ACB, BAC, BCA, CAB, CBA | Masing-masing 5 |
| mode × period | 9 sel, masing-masing 10 |
| scenario × period | 9 sel, masing-masing 10 |
| mode × scenario | 9 sel, masing-masing 10 |
| T1/T2/T3/T4 | 8/7/8/7 |
| Probe BC/CB | 15/15 |
| B/X, B/Y, C/X, C/Y | Masing-masing 15 |
| X period 1/2 | 16/14 |
| Y period 1/2 | 14/16 |

Checksum slot-list: ffb659290cd3895b88ed85a43272b5dccb77e2841555dd40cd972c57087d9746. T1=BX,CY; T2=BY,CX; T3=CX,BY; T4=CY,BX. Imbalance 16/14 dipertahankan dan tidak disebut exact balance semua margin. Angka adalah **planned synthetic allocation**, bukan observasi studi.

## Algoritme dan transaksi

**ENGINEERING RECOMMENDATION.** Seed 32 byte dari crypto.randomBytes dibuat sekali per cohort. Fisher–Yates memakai HMAC-SHA256(seed,counter) sebagai deterministic stream; rejection sampling membuang word di atas kelipatan range agar pemilihan indeks tidak modulo-biased. Nama algorithm HMAC_SHA256_COUNTER_FISHER_YATES_V1, seed_version SEED_256_BIT_V1. Fixed seed hanya dapat diberikan melalui internal isolated test; HTTP tidak menerimanya.

Seed, permutation, posisi slot, algorithm/seed version, slot checksum, policy dan manifest tersimpan immutable dalam cohort/slot rows. Advisory transaction lock melindungi pembuatan ulang cohort yang sama; existing cohort mengembalikan seed/permutation asal. Seed/permutation tidak masuk public state/receipt/log atau laporan ini. Akses DB lokal adalah trusted operator; production least-privilege role belum dikonfigurasi.

Assignment mengambil row lock cohort, memeriksa participant existing, memilih posisi unused pertama dari permutation persisten, lalu menyimpan participant/assignment/session/lima trial/event dalam satu transaksi. UNIQUE(cohort,participant), UNIQUE(cohort,slot) dan UNIQUE session assignment menjadi pertahanan tambahan. Participant UUID terikat satu cohort; pilot/main mempunyai pool dan provenance terpisah. Tidak memakai preference, perilaku, skor, URL atau urutan browser untuk mengganti slot.

Retry participant yang sama mengembalikan assignment/session asal. Slot tidak didaur ulang, termasuk sesudah withdrawal; ke-31 mendapat ALLOCATION_POOL_EXHAUSTED. Tidak ada replacement policy otomatis. D14 tetap OPEN.

## Bukti

M3-A01 membaca dan membandingkan semua baris sumber, menguji 27 sel margin core, seluruh probe margins dan negative duplicate. B01 membuktikan fixed-seed reproducibility/permutation uniqueness. B02 mengirim 30 request serentak (satu retry assignment awal +29 baru), memverifikasi 30 slot unik dan exhaustion sebelum/sesudah withdrawal. B03 mengirim 10 request participant yang sama serentak dan menghasilkan satu assignment/session; cohort pilot diuji terpisah. Semua memakai PostgreSQL nyata untuk persistence/uniqueness/locks. Lihat [matrix](M3_CONCURRENCY_TEST_MATRIX.md).
