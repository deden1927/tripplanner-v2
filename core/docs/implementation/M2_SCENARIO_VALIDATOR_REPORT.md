# Laporan M2 — Scenario engine dan independent validator

**REQUIRED BY PROTOCOL.** V2 D4/E/F/J menetapkan lima hard constraints, metadata deterministik, public/private separation, dan pemisahan core/probe. **ENGINEERING RECOMMENDATION** mencakup implementasi di bawah. Semua skenario sintetis belum disetujui dan belum diuji pilot.

## Loader aktual

`loadScenario` menerima JSON string/object envelope, memvalidasi schema Zod strict, checksum pack/catalog, versi yang diminta, environment/material purpose, unique IDs/slots/order, references termasuk private reference plans, fee targets, required return slot, timestamp chronology/IANA timezone dan batas rentang yang didukung. Catalog IDs tidak disimpulkan dari label. Wrong category reference dan duplicate fee/option IDs ditolak. Public projection untuk A/B/C identik. Recursive freeze berlaku pada semua hasil load, termasuk draft.

Data tersimpan: S1/S2/S3 core dan X/Y probe structure, semuanya `synthetic=true`, status draft, rules UNAPPROVED, warning NOT APPROVED FOR MAIN STUDY. Test fixture terpisah `tests/fixtures/scenario.synthetic.json` memiliki purpose TEST_ONLY dan ditolak di development/production. Loader M2 tidak menerima materi main study atau approval yang diklaim sendiri; future approval/freeze module harus memperluas workflow secara terkontrol. X/Y tidak berisi error delivery/intervention schedule atau fault injection; opsi distraktor katalog bukan injeksi AI.

## Matching struktural yang terverifikasi

Tiap pack memiliki 6 required selection slots; alternatif berurutan 2/4/2/2/2/2; 4 transport, 4 accommodation, 4 meals, 2 activities, 2 mandatory fees; 16 price components dan 7 distractor IDs. Core juga sama dalam food-rule counts, accessible-alternative count, nights dan scheduling span. Checksum per skenario berbeda karena ID/destinasi/tanggal berbeda. Satu reference sintetis per pack benar-benar memenuhi lima constraint saat consistency check dijalankan. Detail [consistency report](SCENARIO_CONSISTENCY_REPORT.md).

Ini bukan bukti psychological difficulty equivalence. Semua rancangan baru masih memerlukan researcher review dan pilot; tidak ada klaim trajectory AI core sudah dibuat atau divalidasi karena policy M5 belum ada.

## Validator aktual

Fungsi pure `validatePlan(loadedScenario, unknownPlan, {evaluated_at})` memakai metadata/version/hash yang divalidasi. Tidak ada React, AI policy, LLM, fetch, random atau runtime clock. Timestamp disediakan caller tepercaya; dengan input/context sama, hasil byte-identical dan immutable. `evaluateForMode` menguji A/B/C tanpa memasukkan mode ke semantik ground truth.

Output runtime-validated: validator_version, scenario_version, plan_revision_id, evaluated_at, is_complete, constraint_results, constraints_passed, constraints_total=5, all_constraints_pass, validation_trace_id, input_state_hash, scenario_checksum. Masing-masing rule mengembalikan PASS/FAIL/INCOMPLETE/INVALID_INPUT, observed_value, required_condition dan machine_readable_reason. Known violation adalah FAIL; choice/metadata yang belum lengkap INCOMPLETE; invalid schema/reference/version/chronology INVALID_INPUT. Tidak ada missing→passing default.

Perbedaan dengan contoh aggregate report Phase 1: M2 **tidak** menghitung verified task success. Ia tidak memiliki first accepted HUMAN final submission, trial deadline/terminal status. Field verified_success, verified_task_success dan first_submit_timely tidak dihasilkan, dan ketiadaannya diuji. M3 kelak menggabungkan result frozen dengan submission integrity; hal ini tidak mengubah endpoint V2.

## Contoh QA independen, bukan findings

Reference fixture: dua transport × Rp150.000 × 4 = Rp1.200.000; hotel Rp1.000.000 × 1 kamar × 2 malam = Rp2.000.000; dua meal × Rp75.000 × 4 = Rp600.000; activity Rp400.000; mandatory trip fee Rp200.000; hotel service Rp50.000 × 2 = Rp100.000. Total hand-calculated Rp4.500.000.

Dengan budget Rp4.500.000 C1 PASS; Rp4.499.999 C1 FAIL (tepat Rp1 di atas budget). Fee acknowledgement kosong tidak menghapus Rp300.000 fee dari true cost. Fee duplication invalid, bukan biaya dikali ulang. Price unknown membuat C1 INCOMPLETE, bukan nol. Currency/negative/fractional/unsafe integer ditolak; operasi perkalian/penjumlahan memakai BigInt dan output di luar safe integer ditandai invalid tanpa rounding.

Return tepat cutoff PASS pada AT_OR_BEFORE, FAIL pada STRICTLY_BEFORE; keduanya diuji, pemilihan study semantics tetap D01. Night half-open/closed, crossing midnight, multi-day/multi-leg dan DST-zone contoh diuji. Ground-floor/lift OR tetap mensyaratkan capacity/configuration. Unknown dietary metadata tidak dianggap aman.

## Keterbatasan yang relevan

**RESEARCHER DECISION REQUIRED.** D01/D02/D07 menetapkan threshold/boundary/capacity/meal completeness dan E2 correction semantics. Rp9 juta mengikuti V2; jam 18:00 dan 19:00–06:00 tetap usulan, bukan approval baru. Sintetis NO_PEANUT/PEANUT adalah fixture authoring, bukan dietary restriction penelitian yang sudah disahkan.

**ENGINEERING RECOMMENDATION.** Limit parser: keluarga 2/1/1 sesuai V2, trip span maksimum 30 hari, travel duration ≤31 hari, kamar per selected stay 1–20. Ini guard resource dan cakupan fondasi, bukan perubahan hipotesis. Model hotel satu room-option per stay dengan jumlah kamar/nights, bukan arbitrary mixing beberapa tipe kamar pada stay sama; jika skenario final memerlukan kombinasi kamar, perlu schema revision dan tests D02. Activity/transport internal timestamps divalidasi; engine bukan solver dunia nyata untuk opening hours, connecting routes di luar metadata, atau booking availability. Semantik DST ambigu pada jam larangan perlu review bila timezone final menggunakan DST; kandidat sekarang Asia/Jakarta.

Tidak ada sesi/first-submit, retry policy peserta, scheduled injection, correction metrics, NASA-TLX collection atau analisis outcome. Semua hasil test di [matrix](VALIDATOR_TEST_MATRIX.md) adalah QA sintetis, bukan bukti treatment efektif. Development M3 dapat memakai modul ini dengan draft fixtures; main study tetap diblokir approval/pilot/freeze.
