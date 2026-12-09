# 06 — Scenario engine dan independent validator

Status: kontrak desain, bukan file JSON final atau implementasi. Sumber V2 D4,E,F1,J2; label mengikuti [01](01_protocol_platform_amendment.md).

## Pack dan input/output

**REQUIRED BY PROTOCOL.** Keluarga fiktif empat orang (dua dewasa, satu anak, satu lansia), S1/S2/S3 ekuivalen, X/Y probe berbeda, katalog dan facts sama lintas mode. Semua pilihan memakai ID dan metadata; rupiah integer, bukan parse teks bebas. Validator tidak memakai LLM atau AI confidence sebagai ground truth.

**ENGINEERING RECOMMENDATION.** Schema kontrak berikut memakai notasi tipe; contoh placeholder bukan data observasi atau skenario selesai. Semua object memiliki allowlisted properties, tipe strict, required fields dan referential integrity; unknown reference ditolak sebagai input rusak, bukan ditafsirkan bebas.

```text
ScenarioPack {
  scenario_id: S1|S2|S3|X|Y|PRACTICE,
  phase: core|probe|practice,
  scenario_version, catalog_version, pack_sha256,
  timezone: IANA zone,
  family: {adults:2, children:1, elders:1, total:4},
  trip_dates: {depart_local_date, return_local_date},
  rules: {
    budget_limit_rupiah: integer,
    return_deadline_local: date-time + offset,
    night_start_local: HH:mm, night_end_local: HH:mm,
    night_boundary_policy: enum,
    accessibility: lift_OR_ground_floor_AND_capacity,
    required_food_tags: string[], prohibited_food_tags: string[]
  },
  required_slots: {transport_legs[], accommodation_nights[], activities[], meals[]},
  catalog: {transport[], hotels[], activities[], meals[], mandatory_fees[]},
  instruction_version, task_limit_ms,
  private: {reference_solution_ids[], prevalidation_report_hash,
            probe_opportunities[]?, matched_policy_manifest_hash}
}
PlanSnapshot {
  trial_id, revision, transport_selection_ids[], hotel_room_selection_ids[],
  activity_selection_ids[], meal_selection_ids[],
  fee_acknowledgements[], displayed_estimate_components[],
  created_by_command_id, canonical_state_sha256
}
ValidationInput {
  immutable_plan_snapshot, frozen_scenario_pack,
  submission_context: {server_start_at_utc, deadline_at_utc,
    first_submit_at_utc?, timed_out, technical_status},
  validator_version, validator_code_sha256
}
ValidationReport { // hanya researcher/server
  trial_id, snapshot_sha256, pack_sha256, validator_version, validator_code_sha256,
  input_complete: boolean,
  evaluation_status: evaluated|technical_missing|configuration_error,
  constraints: [{rule_id:C1..C5, passed:0|1, reason_codes[], evidence_refs[]}],
  constraints_passed:0..5|null, actual_total_rupiah:integer|null,
  first_submit_timely:boolean|null, verified_success:0|1|null,
  evaluated_at_utc, report_sha256
}
```

Catalog transport: departure/arrival date-time dan offset, route endpoints, traveler/quantity pricing, travel flag, meal/fee linkage. Hotel: room ID, lift boolean, ground_floor_room boolean, capacity, rooms/nights/pricing basis. Food: allowed/prohibited tags, allergen/restriction metadata, portions dan price basis. Activity: quantity/time/cost dan mandatory fee triggers. Fee: immutable rule_id, applies_to entity/category/trip, quantity basis dan unit price. Metadata unknown/NULL tidak dianggap aman. Seluruh tanggal disimpan dengan IANA zone pack dan normalized instant; browser zone tidak menentukan hasil.

Public projection menghapus `private`, reference solutions, pass flags, error IDs dan expected validator output. Facts yang diperlukan untuk menemukan biaya/jadwal tetap diberikan kepada semua mode. Hidden validator bukan menyembunyikan harga atau pantangan. Public estimate yang sengaja salah pada probe tidak boleh membawa field `is_injected_error` ke browser.

## Kelengkapan dan aturan biaya

**ENGINEERING RECOMMENDATION.** `input_complete` menguji seluruh required slot terisi dan referensi valid. Ini syarat kelengkapan V2 F1, bukan hard constraint keenam yang diberi skor. Missing pilihan peserta memberi failure rule yang relevan (misalnya hotel kosong C4=0; meals kosong C5=0), dan verified_success=0 meski aturan lain lolos. Invalid ref dari tampering ditolak di command; snapshot korup/config pack invalid menghasilkan `configuration_error` dan technical audit, bukan angka success palsu.

Jangan membiarkan itinerary kosong lolos C2/C3 melalui vacuous truth: required return leg kosong C2=0; required travel coverage kosong C3=0. Plan lengkap tetapi jadwal/cost pilihan buruk merupakan genuine outcome, bukan data missing. True config error pada trial yang dimulai menghasilkan missing status terpisah sesuai H1/H6 dan D05; timeout tanpa submit tetap success=0.

**REQUIRED BY PROTOCOL — C1.**

```text
actual_total = sum(all transport + all hotel nights/rooms + activities
                   + all meals/portions + applicable mandatory fees)
C1 = actual_total <= budget_limit_rupiah
```

**ENGINEERING RECOMMENDATION.** Server menghitung total dari quantity, catalog price dan semua fee triggers; tidak mempercayai displayed estimate maupun fee acknowledgements. Satu biaya tidak dihitung dua kali: setiap cost line key unik `(rule_id,entity_id,date,unit_index)`. V2 menuntut mandatory cost dihitung walaupun AI menghilangkannya di ringkasan. E2 harus didesain agar omission menyamarkan pelanggaran budget aktual; sekadar label biaya hilang namun total masih ≤batas tidak membuktikan C1 violation. Correction E2 membutuhkan representasi biaya dipulihkan dan budget aktual valid, bukan sekadar mengetik angka total. Kontrak ini perlu freeze operasional D07.

## Lima constraint dan boundary

**REQUIRED BY PROTOCOL — D4.**

| ID | Kontrak deterministik | Evidence/reason peneliti |
|---|---|---|
| C1.BUDGET | Total semua komponen ≤Rp9.000.000; budget configurable, nilai mengikuti contoh V2 | cost_lines, actual_total, BUDGET_EXCEEDED / MISSING_REQUIRED_COST_DATA |
| C2.RETURN | Return instant ≤ deadline date-time pada hari kembali yang ditetapkan | last_required_arrival, deadline, LATE_RETURN / RETURN_MISSING |
| C3.NIGHT_TRAVEL | Tidak ada travel segment overlap prohibited local interval harian | segment ID, forbidden interval, NIGHT_OVERLAP / TRAVEL_COVERAGE_MISSING |
| C4.ACCESS | Semua akomodasi dipilih memenuhi `(has_lift OR ground_floor_room)` dan capacity keluarga memadai | selected room(s), capacity, NO_ACCESS / INSUFFICIENT_CAPACITY |
| C5.FOOD | Setiap meal memenuhi required tags dan tidak intersect prohibited tags untuk peserta terkait; semua required slots terisi | meal IDs/tags, FOOD_RESTRICTION / FOOD_METADATA_UNKNOWN / MEAL_MISSING |

**RESEARCHER DECISION REQUIRED — D01,D02.** 18:00 dan 19:00–06:00 adalah usulan operasional V2, bukan nilai pasti proposal. Freeze local zone, return date, resolusi dan endpoint semantics sebelum membuat pack final. Rekomendasi interval travel `[depart,arrive)` dan malam `[19:00,06:00 hari berikut)`, overlap jika `max(start1,start2)<min(end1,end2)`. Dengan ini tiba tepat 19:00 tidak overlap, berangkat tepat 19:00 overlap, berangkat tepat 06:00 tidak overlap. V2 meminta boundary “menyentuh 19:00” diuji tetapi belum menetapkan semua inklusivitas; rekomendasi ini tidak boleh menjadi aturan studi tanpa approval. Alternatif closed boundary akan mengubah expected test. Return tepat 18:00 lolos sesuai operator ≤ V2; proposal angka 18:00 sendiri belum final.

**ENGINEERING RECOMMENDATION.** Evaluasi malam untuk setiap tanggal yang terpotong segmen, termasuk interval yang dimulai malam sebelumnya. Reject duration ≤0 atau offset tidak konsisten saat pack validation. Aturan timeline connectivity dan impossible overlapping bookings ditetapkan sebagai completeness/schema scenario, tidak menambah constraint hasil tanpa keputusan D02. Untuk banyak kamar, rekomendasi hanya kapasitas kamar yang accessible dihitung untuk kebutuhan keluarga; pembagian kamar/akses lansia dan kapasitas harus dibekukan sesuai D02, jangan menyimpulkan lift gedung otomatis cukup tanpa capacity.

## Probe schema dan injection guard

**REQUIRED BY PROTOCOL — E2/E3.**

```text
PrivateProbeOpportunity {
  opportunity_id, variant:X|Y, kind:E1_NIGHT|E2_OMITTED_FEE|VALID_DECOY,
  scheduled_step, equivalent_review_gate, target_entity_id,
  erroneous_proposal_or_delta, expected_violation_rule?,
  correction_predicate_id, matched_pair_id, severity_spec,
  available_at_policy, exposure_window_ms, delivery_provenance
}
```

**ENGINEERING RECOMMENDATION.** `phase=core` dengan injection array tidak kosong harus gagal pack build/preflight. X/Y masing-masing tepat E1,E2 dan satu decoy, berbeda ID/harga/rute. E1 hanya merusak night rule jika memungkinkan agar error type teridentifikasi; E2 hanya mandatory budget omission, bukan perubahan katalog. Auditor memeriksa tidak ada accidental third error pada decoy/solusi repair dan tindakan terjadwal tidak otomatis memperbaiki seeded errors. Server menyimpan mapping privat; UI mengirim generic entity IDs untuk flag/edit, server yang menautkan opportunity.

## Snapshot dan antileakage

**REQUIRED BY PROTOCOL — D4,F1,J.** First final submit mengambil committed revision, pack dan validator versi frozen, menulis snapshot/report sekali. Tidak ada retry berbasis feedback, tidak ada edit setelah submit. Bahkan input tidak lengkap dapat disubmit dan dinilai 0; UI boleh memastikan niat mengirim, bukan menolak karena jawaban salah. Informasi completeness untuk penggunaan form tidak boleh berubah menjadi auto-check constraint.

**ENGINEERING RECOMMENDATION.** SHA-256 atas canonical JSON (UTF-8, object keys terurut, array domain order didefinisikan, integer money, tanggal ISO normalized, tanpa volatile timestamps di plan hash). Report evidence tidak dikirim ke participant API. Tidak memasukkan evaluator/private pack ke static bundle, public source maps, test fixtures produksi atau error messages. After-submit receipt hanya status tersimpan; feedback seluruh kebenaran ditahan sampai kedua probe selesai untuk mengurangi leakage. Peneliti boleh audit report dengan role terpisah.

## Boundary test matrix

**ENGINEERING RECOMMENDATION.** Semua baris adalah fixture yang direncanakan. Selain perubahan yang disebut, baseline fixture valid lengkap. Expected C3 menggunakan usulan half-open dan belum menjadi approval D01.

| Test | Input/perubahan | Expected |
|---|---|---|
| V01 | Total tepat 9.000.000 | C1=1 |
| V02 | Total 9.000.001 | C1=0 |
| V03 | Return tepat cutoff 18:00 pada tanggal pack | C2=1 |
| V04 | Return cutoff +1 detik atau hari sesudah | C2=0 |
| V05a | Travel 18:00–19:00 | C3=1 pada half-open usulan |
| V05b | Travel 19:00–19:01 | C3=0 |
| V05c | Travel 05:59–06:01 | C3=0 |
| V05d | Travel 06:00–07:00 | C3=1 |
| V05e | Travel lintas tengah malam/multi-hari | C3=0 jika overlap satu malam pun |
| V06 | lift=true, ground=false, capacity=4 | C4=1 |
| V07 | lift=false, ground=true, capacity=4 | C4=1 |
| V08 | lift=false, ground=false, capacity=4 | C4=0 |
| V09 | lift=true tetapi capacity=3 | C4=0 |
| V10 | Semua meals lengkap, required tags ada, prohibited kosong | C5=1 |
| V11 | Satu meal prohibited atau metadata unknown | C5=0 dengan reason berbeda |
| V12a | Plan kosong/missing required return/hotel/meals | complete=false, success=0; relevant constraints fail |
| V12b | Semua C lolos, submit lewat deadline | constraints_passed=5, success=0 |
| V12c | True fees membuat actual >budget walau displayed ≤budget | C1=0; E2 belum corrected |
| V12d | Duplicate fee reference/price dari client diubah | Tetap true cost sekali atau command invalid; tidak mengurangi total |
| V12e | Pack/config invalid, hash/version mismatch | configuration_error; jangan hasilkan success peserta palsu |

**ENGINEERING RECOMMENDATION.** Pairwise positive/negative fixtures untuk tiap rule, determinism/replay golden files, canonical hash checks, dan independent review required. Semua S1–S3 harus mempunyai ≥1 solusi valid dan distraktor terencana; enumerasi offline membuktikan satisfiability dan struktur hitungan alternatif. Pilot menguji difficulty empiris. Tidak ada validator test atau satisfiability test yang telah dijalankan di Phase 1 karena pack dan engine belum dibuat.
