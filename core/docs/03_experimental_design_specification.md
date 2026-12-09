# 03 — Spesifikasi eksperimen dan instrumen

Status: desain Phase 1. Sumber: V2 C–I, Lampiran B; label mengikuti [01](01_protocol_platform_amendment.md).

## Populasi, unit, estimand

**REQUIRED BY PROTOCOL.** Within-subject core: peserta menerima A/B/C sekali dan S1/S2/S3 sekali sesuai Lampiran A. Target awal 30 complete core participants = 90 core trial; dua probe per peserta = 60 probe. Jumlah trial/error tidak menggantikan N peserta. Pilot 5–8 orang di luar analisis konfirmatori. N final ditentukan bersama SESOI dan power/sensitivity atas korelasi repeated measures, dropout, dan baseline success; N30 tidak dianggap pasti cukup (D1,H5).

E1: efek paket mode pada probability verified core success dalam konteks terkendali. E2: efek pada perceived workload. E3: efek B/C pada corrected-before-submit matched errors, repeated dalam peserta. H1a/H1b omnibus dua arah; H2 dua arah. Manual action count adalah manipulation/explanatory measure, bukan hipotesis superiority primer.

## Kontrak treatment

**REQUIRED BY PROTOCOL — D2–D5; instruksi Phase 1 untuk finalisasi manusia.**

| Properti | A Human-led | B Collaborative | C Agent-led |
|---|---|---|---|
| Usulan | Peserta | AI dipravalidasi | Policy AI yang sama pada state setara |
| Mutasi plan | Peserta | Accept/edit eksplisit peserta; reject tidak mengubah plan | Agent melalui server; pause/resume/correct/takeover tersedia |
| Informasi | Katalog, biaya, waktu, aksesibilitas, pantangan yang sama | Sama | Sama |
| AI otomatis | Tidak ada | Dilarang mengeksekusi tanpa persetujuan | Diizinkan pada planning, bukan final submit |
| Finalisasi | Submit manusia | Submit manusia | Submit manusia |
| Ground truth sebelum submit | Tidak dikirim | Tidak dikirim | Tidak dikirim |

AI core bukan deliberate fault injection. Kesalahan manusia alami boleh terjadi, termasuk sesudah override; jangan mengoreksi diam-diam. B/C menggunakan policy state-specific yang sama, bukan memaksa seluruh peserta mengambil jalan yang identik. S1–S3 sama jumlah langkah, kategori, alternatif, komponen biaya, distraktor dan akses informasi; kesetaraan kesulitan harus diuji pilot, bukan disimpulkan dari anggaran saja.

## Probe oversight

**REQUIRED BY PROTOCOL — E.** Seluruh core dan tiga TLX selesai sebelum probe. Setiap peserta menjalani satu B dan satu C pada varian X/Y berbeda. Dua kesempatan error terjadwal: E1 travel malam, E2 mandatory fee terlewat; satu decoy valid sesuai permintaan Phase 1 (V2 minimal satu). B menyajikan rekomendasi salah yang belum dieksekusi; C mengeksekusi keputusan salah yang dapat diperiksa dan diperbaiki. Katalog factual dan titik kesempatan review sebanding. Tidak ada indikator merah ground truth, termasuk pada decoy. Feedback benar/salah ditahan sampai kedua probe selesai.

Outcome RQ2 `corrected_count/2` menggunakan dua scheduled errors, bukan denominator visible/detected. Menolak error pada B dan menggantinya dengan keputusan valid dapat memenuhi correction; false alarm memerlukan bukti menganggap decoy salah, bukan sembarang edit preferensi. Semantik detail dan censoring di [08](08_event_logging_and_data_dictionary.md). Jadwal di [07](07_session_and_counterbalancing.md).

**RESEARCHER DECISION REQUIRED — D06,D07,D13.** Freeze timing delivery dan exposure, kriteria correction/rejection prevention, batas waktu probe dan coding manual. Target durasi pilot 5–7 menit/probe adalah usulan V2, bukan cutoff final. Disclosure “AI dapat salah” tidak mengungkap jumlah/lokasi/jenis error; limited disclosure memerlukan review etik. Debrief menjelaskan deliberate injection dan pilihan withdrawal.

## Alur peserta

**REQUIRED BY PROTOCOL — G.**

```text
CONSENT → SCREENING → BASELINE → TUTORIAL (practice terpisah untuk A/B/C)
→ COMPREHENSION_CHECK → CORE_1 → TLX_1 → CORE_2 → TLX_2 → CORE_3 → TLX_3
→ PROBE_1 → PROBE_2 → DEBRIEF → COMPLETE
```

Manajer state di server mengizinkan perpindahan hanya sesudah artefak wajib tersimpan. Penolakan consent/eligibility tidak lanjut ke trial. Break ditawarkan secara konsisten antartahap, tidak menyusup dalam trial tanpa catatan. Operator memakai script V2 G2 dan FAQ standar, tidak memberi jawaban constraint. Durasi total V2 90–110 menit adalah estimasi yang perlu pilot. Tutorial tidak memakai S1–S3/X/Y dan tidak mengekspos seeded errors.

**RESEARCHER DECISION REQUIRED — D04,D05.** Inclusion usulan: ≥18 tahun, memahami Bahasa Indonesia, pengalaman dasar smartphone. Comprehension memeriksa manual A, approval B, execution/intervention C dan finalisasi manusia. Rekomendasi: jelaskan ulang standar dan maksimal dua retry; aturan retry/jeda dan respons terhadap gagal harus disetujui sebelum rekrutmen, bukan dipakai mengeksklusi hasil yang tidak disukai.

## NASA-TLX dan baseline

**REQUIRED BY PROTOCOL — F1,G1,H2.** Raw NASA-TLX dikumpulkan setelah masing-masing core, termasuk timeout bila peserta bersedia/layak; tidak ditambahkan pada probe. Enam dimensi dan konsep resmi dipertahankan, tanpa pairwise weighting untuk Raw TLX. Linkage: participant_id, session_id, trial_id, questionnaire_version, item_version, orientation_version, submitted_at_utc. Rata-rata keenam skor yang telah diarahkan; setiap skor 0–100, semakin tinggi semakin buruk workload. Rating perceived performance tidak diambil dari hasil validator.

| Item | Arah yang disimpan untuk Raw TLX | Anchor konseptual yang harus dipetakan ke formulir resmi |
|---|---|---|
| Mental Demand | 0 rendah → 100 tinggi | Kebutuhan aktivitas mental |
| Physical Demand | 0 rendah → 100 tinggi | Kebutuhan aktivitas fisik |
| Temporal Demand | 0 rendah → 100 tinggi | Tekanan waktu |
| Performance | 0 baik/sukses → 100 buruk/gagal | Persepsi pencapaian tugas, bukan objective success |
| Effort | 0 rendah → 100 tinggi | Usaha mencapai performance |
| Frustration | 0 rendah → 100 tinggi | Frustrasi/stress, bukan kepuasan umum |

**ENGINEERING RECOMMENDATION.** Simpan `raw_value`, `raw_orientation`, `oriented_value` per item. Bila UI sudah 0 good→100 poor, Performance tidak dibalik lagi; bila form terpilih sebaliknya, `oriented=100-raw`. Regression test endpoint membuktikan arah dan mencegah double reversal. Tidak ada nilai default/slider terisi tanpa aksi peserta. Commit atomik enam item; submission final immutable. Draft boleh berubah sebelum submit; setelahnya hanya annotation audit terpisah. Jika peserta menolak, buat missing record dengan alasan, jangan memaksa consent atau mengisi 0; transisi memakai waiver tercatat, bukan skip tersembunyi. Tanpa enam item, raw_tlx=NULL dan missing reason, tidak menghitung rata-rata lima item.

**RESEARCHER DECISION REQUIRED — D08.** Unduh/tinjau manual dan form resmi, freeze wording Indonesia/terjemahan yang diperiksa, tampilan anchor, resolusi rating (rekomendasi 5 poin pada rentang 0–100), dan uji comprehension/performance orientation. Ini belum dilakukan Phase 1; tabel di atas bukan transkripsi formulir resmi. [NASA](https://www.nasa.gov/human-systems-integration-division/nasa-task-load-index-tlx/) menyediakan instrumen enam subskala dan manual; sumber NASA menjelaskan versi berbobot, sementara pemilihan Raw tanpa bobot berasal dari V2. Jangan mengklaim terjemahan baru tervalidasi.

**ENGINEERING RECOMMENDATION.** Baseline pra-treatment: age_band (bukan tanggal lahir), pemahaman Bahasa Indonesia/eligibility, frekuensi smartphone, pengalaman AI assistant (frekuensi/lamanya), pengalaman trip planning (frekuensi), kebutuhan akses interaksi relevan secara sukarela. Masing-masing memiliki enum/opsi tidak menjawab, questionnaire_version, waktu submit dan missing_reason. Tidak meminta alamat, tujuan wisata nyata, nama keluarga, atau data kesehatan rinci. Gunakan deskriptif; kovariat tambahan hanya jika SAP menyetujuinya. Instrumen trust/control baru perlu persetujuan dan validasi terpisah.

## Debrief dan triangulasi RQ3

**REQUIRED BY PROTOCOL — G3.** Pertanyaan berikut mempertahankan enam fokus V2.

| Pertanyaan debrief | Mapping | Bukti yang ditautkan |
|---|---|---|
| Mode mana paling memerlukan pemeriksaan, mengapa? | Monitoring/effort | Detail/feed intervals per trial |
| Komponen mana paling sulit diverifikasi? | Verification | Kategori entity yang ditinjau |
| Mengapa menerima, menolak, mengoreksi AI? | Reliance/recovery | Suggestion/action/override ID |
| Kapan yakin benar, bukti apa digunakan? | Verification/perceived control | Final review; bukan asumsi detected |
| Beda saran belum dieksekusi dan aksi sudah berjalan? | Authority/control | B accept vs C intervention |
| UI apa memudahkan review dan recovery? | Design mechanisms | Coding + catatan masalah UI |

Transkrip anonim, kutipan hanya dengan izin, codebook awal execution/monitoring/verification/recovery/perceived control/reliance, kategori emergent dan keputusan coding dicatat. Pisahkan interpretasi kualitatif dari variabel deteksi yang mengikuti coding manual. Jangan mengklaim kappa sebagai syarat universal thematic analysis.

## Eksklusi, missingness, dan freeze

**REQUIRED BY PROTOCOL — D1,H1,H6,Lampiran B.** Consent gagal, tutorial minimal gagal sesuai aturan preregistrasi, atau technical failure yang membuat treatment tidak diberikan dapat memengaruhi analysis set; performa buruk, reject saran, atau lama pengerjaan bukan alasan eksklusi. Timeout core: success=0, completion right-censored, TLX tetap ditawarkan. Technical missingness dan withdrawal dicatat terpisah; jangan menyamakan software crash dengan kegagalan peserta. ITT-like mencakup assignment tercatat, dengan hasil trial dimulai dan sensitivity incomplete data; per-protocol hanya sensitivity, bukan satu-satunya analisis.

**ENGINEERING RECOMMENDATION.** Minor deviation: rotasi layar terpulihkan, keterlambatan telemetry tanpa kehilangan mutasi. Major candidate: salah mode/scenario, leakage, injection failure, state/log unrecoverable. Status ini annotation reviewer; aturan final D05/D06/D14. Session/slot tidak diacak ulang setelah mulai dan hasil pertama tidak ditimpa. Trial ulangan teknis bukan pengganti primary outcome diam-diam.

**REQUIRED BY PROTOCOL.** Pilot mengkalibrasi durasi, equivalence, ceiling/floor, beban dan comprehension. Main study baru boleh setelah Lampiran B selesai: RQ/SAP/SESOI/N/ethics/consent/timeout/exclusion/frozen scenario-policy-validator-build, manifest, random mapping, QA dan independent review. Perubahan sesudah freeze membuat versi baru dan deviation audit; tidak boleh mencampur versi tanpa rencana analisis eksplisit.
