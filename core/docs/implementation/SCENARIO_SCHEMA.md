# Schema skenario, domain dan konfigurasi yang diimplementasikan

**ENGINEERING RECOMMENDATION.** Sumber schema executable: `packages/shared-contracts/src/public.ts` dan `index.ts`. JSON Schemas di `packages/shared-contracts/json-schema/` dihasilkan oleh `npm run schemas:generate`, tidak diedit manual. Target default Zod adalah JSON Schema draft 2020-12. Additional properties ditolak; projection publik memakai allowlist schema, bukan menyebarkan private object.

## Domain

| Entity | Kontrak aktual |
|---|---|
| ID | String 1–96 karakter `[A-Za-z0-9][A-Za-z0-9_.:-]*`, bukan teks bebas/URL/file path |
| Hash | Lowercase SHA-256 hex 64 karakter |
| Price | currency literal IDR, amount_idr integer nonnegative safe atau explicit null, basis PER_PERSON/PER_GROUP/PER_ROOM_NIGHT |
| TransportOption | id/label/price, departure_at/arrival_at ISO instant dengan offset, from/to location IDs |
| AccommodationOption | id/label/room-night price, lift/ground-floor boolean atau null, capacity per room positive integer atau null, room_configuration ID atau null |
| MealOption | id/label/price, compatible_tags/prohibited_tags_present arrays, metadata_complete boolean |
| ActivityOption | id/label/price, start_at/end_at offset timestamps |
| MandatoryFee | id/label/price, scope TRIP atau SELECTED_ITEM, applies_to_item_id nullable sesuai scope |
| TripCatalog | versioned fictional/synthetic/purpose metadata dan lima option collections; IDs globally unique termasuk fees |
| Slot | slot_id, kind, unique order, required, allowed option_ids, local_date, nights, is_return |
| TripPlan/PlanRevision | plan_revision_id/revision, immutable scenario/version/catalog_checksum reference, category selections dan acknowledged_fee_ids |
| ConstraintDefinition | budget/return comparison/night boundaries/timezone context/accessibility/room/dietary rules dan approval state |
| ValidationResult | Runtime schema output internal, lima statuses dan provenance; tanpa primary success |

Selection transport/meal/activity = `{slot_id, option_id}`; hotel menambahkan `rooms`. Nights berasal dari slot, family count dari scenario, harga dari catalog, sehingga client tidak dapat menurunkan multiplier dengan mengirim jumlah orang atau harga palsu. Optional slot ditandai `required=false`, tetapi setiap selected optional item tetap dihitung biayanya. Plan boleh memiliki arrays kosong untuk mewakili selections incomplete, sedangkan field hilang/wrong shape INVALID_INPUT.

## Pack envelope

```text
ScenarioEnvelope { checksum, content: PrivateScenario }
PrivateScenario = PublicScenario + private {
  expected_solutions: TripPlan[], distractor_ids: ID[], researcher_notes: string,
  main_study_approved: false
}
PublicScenario {
  schema_version:'scenario-1', scenario_id:S1|S2|S3|X|Y,
  scenario_version, catalog_version, catalog_checksum,
  status:draft|frozen, purpose:DRAFT_CANDIDATE|TEST_ONLY|APPROVED_STUDY,
  synthetic, warning, approval_record_hash,
  experiment_phase:core|probe, title, timezone:IANA,
  family:{adults,children,elders}, departure_date, return_date,
  rules, slots[], required_fee_ids[], catalog
}
```

Schema memiliki reserved vocabulary untuk status/purpose, tetapi **loader M2 menolak APPROVED_STUDY, production material dan self-claimed approval**. Semua kandidat tetap draft/UNAPPROVED. Frozen object adalah content immutability, tidak otomatis study approval. TEST_ONLY hanya diterima dengan environment test. Core/probe ID/phase harus cocok. Tidak ada injection schema aktif; unknown probe annotations ditolak sekarang, bukan diinterpretasi sebagai intervention.

Timestamp ber-offset diubah menjadi instant lalu dikonversi ke IANA-zone skenario untuk rule local time. Contoh `10:00Z` dan `17:00+07:00` pada hari yang sama identik di Asia/Jakarta. Return deadline local date harus sesuai return_date; arrival-before-departure/zero duration ditolak. Resolusi comparisons instant nanosecond Temporal, bukan jam perangkat.

## Hash dan versi

`checksum=SHA256(canonicalJson(content))`; catalog checksum dihitung terpisah dari object catalog. Object keys canonical terurut, array order dipertahankan, UTF-8; NaN/Infinity/undefined/BigInt/function/Date object ditolak dari canonical JSON. BigInt hanya dipakai internal operasi biaya dan dikonversi setelah safe-range check. Whitespace JSON tidak memengaruhi checksum. Unknown keys tidak dibuang diam-diam dari accepted pack.

Perubahan harga/metadata/threshold/order/private reference mengubah checksum. Version compatibility memakai explicit expectedScenarioVersion/expectedCatalogVersion dan plan references; DB unique version identity mencegah overwrite konten pada versi sama. CLI authoring menghasilkan ulang draft, bukan mengubah sumber protokol atau memberikan approval.

## Research configuration dan future contracts

`research-configuration.schema.json` memuat seluruh version fields yang diminta, experiment_phase, draft/frozen, environment, approval status/record hash, protocol hash dan main_study_enabled=false. Loader memeriksa checksum/environment dan recursive freeze; main study/approval workflow belum ada.

`future-event.schema.json` memuat 19 required envelope keys dari Phase 1, 19 event types, stream/source/actor/command/schema/payload untuk compatibility. `future-command-intent.schema.json` memisahkan browser action intent dari event domain. Tidak ada event factory, ingestion, log records peserta, stage transitions atau session implementation. Payload-specific event refinements dan enforced ordering/idempotency adalah pekerjaan M3/M7; shared schema bukan bukti event yang dikirim browser authoritative.
