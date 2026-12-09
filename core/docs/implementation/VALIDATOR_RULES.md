# Aturan validator aktual C1–C5

**REQUIRED BY PROTOCOL.** Definisi lima constraints dari V2 D4 dipertahankan. **ENGINEERING RECOMMENDATION** menaungi detail implementasi berikut. Threshold/boundary pada kandidat adalah **RESEARCHER DECISION REQUIRED**, khususnya D01/D02, bukan study freeze.

## Hasil dan precedence

PASS = data cukup dan rule terpenuhi; FAIL = pelanggaran diketahui; INCOMPLETE = selection/metadata rule tidak cukup; INVALID_INPUT = shape/reference/version/chronology/integrity salah. Invalid plan menghasilkan lima INVALID_INPUT, bukan score keberhasilan yang tampak sah. Unknown config/pack integrity tidak diperlakukan sebagai kesalahan peserta. `is_complete` memerlukan seluruh required slots dan tidak ada INCOMPLETE/INVALID_INPUT. `all_constraints_pass` hanya true jika complete dan kelima rule PASS. `constraints_passed` menghitung jumlah PASS, 0–5.

Jika satu rule mempunyai missing data dan known violation, implementation saat ini memberi INCOMPLETE pada rule tersebut; `all_constraints_pass` tetap false. Missing evidence tidak pernah menjadi PASS. Peneliti dapat meninjau reason dan observed values; bukan feedback peserta.

## C1 — Budget

True total dihitung dari selected transport, rooms×nights, activities, meals dan seluruh applicable catalog fees. PER_PERSON memakai empat traveler dari family scenario; PER_GROUP satu grup; PER_ROOM_NIGHT hanya hotel atau fee dengan target hotel. Mandatory TRIP fee selalu dihitung sekali walaupun acknowledged_fee_ids kosong. SELECTED_ITEM fee dihitung sekali per applicable selection slot; room-night fee memakai rooms×nights pada slot tersebut. Cost line key unik berdasarkan slot/fee; duplicate selection slots/fee acknowledgements adalah invalid input.

Semua money input integer IDR nonnegative safe; BigInt arithmetic menghindari float rounding. Output di luar Number.MAX_SAFE_INTEGER menghasilkan COST_SAFE_INTEGER_OVERFLOW/INVALID_INPUT. Price `null` adalah unknown, bukan 0. Missing required slot/price menghasilkan COST_OR_SELECTION_INCOMPLETE. Known complete total≤budget = BUDGET_WITHIN_LIMIT/PASS, di atasnya BUDGET_EXCEEDED/FAIL.

Omission fee di UI tidak menurunkan true total. M2 belum menguji E2 corrected-before-submit atau representasi displayed-estimate; itu bagian probe/session M6, bukan disamakan dengan C1.

## C2 — Return

Required return slot harus satu dan paling akhir di antara transport slots. Plan transport array mengikuti slot order, tersambung via endpoint IDs dan tidak arrival setelah next departure. Unknown/unsupported selection, duplicate slot, atau impossible order → INVALID_INPUT. Return selection kosong → RETURN_LEG_MISSING/INCOMPLETE.

Compare return arrival instant dengan scenario.rules.return_deadline; AT_OR_BEFORE memakai ≤, STRICTLY_BEFORE memakai <. Boundary kedua alternatif diuji; penggunaan strict dalam fixture bukan mengubah aturan V2 secara diam-diam. Arrival pada hari berikutnya tidak dapat lolos hanya karena jam lebih kecil. Explicit offsets dinormalisasi, device timezone tidak dipakai.

**RESEARCHER DECISION REQUIRED.** Pilihan comparison final/cutoff, termasuk 18:00 usulan, harus mengikuti persetujuan peneliti. Ini deadline **perjalanan C2**, berbeda dari deadline **pengerjaan trial** yang belum diimplementasikan.

## C3 — Prohibited night travel

Untuk setiap selected transport, buat prohibited interval pada seluruh tanggal terkait, termasuk malam yang dimulai sehari sebelumnya. Bila night_end≤night_start, end berada pada hari berikutnya. HALF_OPEN `[departure,arrival)` terhadap `[night_start,night_end)` overlap jika `max(start)<min(end)`. CLOSED memakai `≤`, sehingga boundary menyentuh pun melanggar. Tidak hanya memeriksa departure.

Usulan HALF_OPEN dengan 19:00–06:00: tiba 19:00 tidak overlap, berangkat 19:00 overlap, berangkat 06:00 tidak overlap; 05:59–06:01 overlap. CLOSED menandai touching boundary. Midnight, multi-day, multiple legs dan contoh DST-zone diuji. Missing required travel → TRAVEL_COVERAGE_INCOMPLETE, bukan vacuous PASS. Interval invalid ditolak loader. Travel facts adalah kategori TRANSPORT; aktivitas fiktif saat ini tidak menyembunyikan segmen perjalanan sebagai activity.

## C4 — Accommodation

Tiap selected stay harus mempunyai `(has_lift===true OR ground_floor_room===true)`, capacity_per_room×rooms≥family size, serta required_room_configuration jika disyaratkan. Known true pada satu sisi OR cukup walau sisi lainnya unknown; kedua sisi tidak terbukti accessible tidak boleh dianggap true. Unknown capacity/required configuration/accessibility → INCOMPLETE. Neither accessible, kapasitas kurang atau room configuration berbeda yang diketahui → FAIL. Required stay hilang → INCOMPLETE.

Schema M2 memilih satu room-option per stay dengan room count; seluruh rooms diperlakukan sesuai atribut option tersebut. Mixed room configurations belum didukung dan tidak diklaim tercakup. Definisi final pembagian kamar/kapasitas lansia harus diputuskan D02.

## C5 — Food

Tiap required meal tersedia, `metadata_complete=true`, seluruh required_food_tags ada di compatible_tags, dan prohibited_food_tags tidak muncul di prohibited_tags_present. Violation diketahui → FAIL. Metadata incomplete atau meal kosong → INCOMPLETE. Tidak menafsirkan label menu/teks bebas, confidence AI atau informasi yang tidak dinyatakan sebagai aman.

## Provenance dan penggunaan

Input state hash adalah canonical plan, scenario checksum mem-pin aturan/katalog, validator version `validator-m2-v1`, dan validation trace hash mengikat input/scenario/version/evaluated_at. Input sama dengan context sama → output sama dan immutable. Tidak ada Date.now/random di evaluator. Input non-JSON yang tidak dapat di-hash diberi invalid sentinel hash dan status INVALID_INPUT; jangan memperlakukan sentinel sebagai state rencana sah.

Tidak ada FINAL_SUBMIT handler, trial timeout, final authority atau outcome verified task success di modul ini. M3 harus menulis first accepted human snapshot dan terminal/deadline context sebelum menggabungkan constraint result; tidak boleh menggunakan all_constraints_pass sebagai outcome primer sendirian.
