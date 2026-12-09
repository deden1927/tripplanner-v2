# 13 — Risiko, keputusan terbuka dan audit Phase 1

Tanggal: 18 November 2026. Status: desain belum dibekukan. Konvensi label/sumber di [01](01_protocol_platform_amendment.md). Dokumen ini menghubungkan risiko dengan owner keputusan dan gate; nama orang belum ditetapkan.

## Register keputusan yang memerlukan peneliti

**RESEARCHER DECISION REQUIRED.** Seluruh D di bawah OPEN. Proposed owner adalah peran, bukan asumsi bahwa approval sudah diberikan. Tutup keputusan dengan pilihan/alasannya, sumber, tanggal, approver, affected versions/docs/tests, bukan hanya mencentang checkbox.

| ID / owner | Keputusan dan sumber | Rekomendasi untuk ditinjau | Konsekuensi / gate |
|---|---|---|---|
| D01 / metodolog + scenario owner | Jam return/malam, local timezone dan endpoint semantics; V2 D4 menyebut usulan | Return ≤18:00 pada tanggal pack; malam [19:00,06:00), travel half-open; exact boundaries di 06 | Mengubah valid/invalid boundary; block final pack/validator freeze |
| D02 / scenario owner + auditor | Detail kapasitas/room allocation, meal metadata/required slots, chronological completeness | Kapasitas accessible rooms cukup untuk keluarga, unknown metadata fail, integer rupiah/all fees | Hindari tambahan constraint tersembunyi dan itinerary kosong lolos; block M2 freeze |
| D03 / metodolog + engineer | Core/probe timeout, trial onset, submit admission, clock/idle/visibility rule | Durasi hasil pilot sama lintas mode; serialized server receipt ≤deadline; idle30s/visible50%500ms/sync60s masih usulan | Network queue dan berpikir diam memengaruhi ukuran; block final timing/SAP |
| D04 / participant lead | Inclusion/comprehension/remediation; V2 D1,G1 usulan | ≥18, Bahasa Indonesia/smartphone; latihan semua mode; dua retry standar usulan | Seleksi sampel dan fairness; block recruitment |
| D05 / metodolog + QA | Batas gangguan minor/major, resume/technical missing, no retry outcome | Same-session reconcile, no clock reset; unrecoverable trial technical missing, original tetap | Mencegah teknis disamakan poor performance; block final recovery/analysis rules |
| D06 / metodolog | Schedule/gate probe, preemption/delivery failure/timeout analysis | T1–T4 di 07; BC/CB15 dan mode×variant15, remaining16/14; scheduled denominator2, timeout no-submit correction0 usulan | Tidak mengklaim all margins exact; preemption human berbeda teknis; block probe freeze |
| D07 / coding lead + metodolog | Detection evidence, B reject+replace, E2 predicate, false alarm, explicit intent control | Generic flag/intent semua mode, detail open bukan detection; E2 true fee+budget fixed | Metric berubah sesuai coding; need manual, example/adjudication; block RQ2 derivation freeze |
| D08 / instrument lead | NASA manual/form, Indonesian wording, rating resolution, Performance orientation | Enam item 0–100, step5 usulan, 0 good→100 poor untuk Performance; no double reversal | Translation belum validated; block TLX final/pilot qualification |
| D09 / device/QA lead | Lab devices vs BYOD, exact browser matrix, performance budget | Smartphone lab satu model/browser/OS utama, portrait; test Android Chrome dan Safari nyata | Heterogenitas/generalization berbeda; block device qualification |
| D10 / data steward + institution | Retensi, role, consent storage, expiry, hosting region, deletion/backups | Pseudonyms, vault terpisah; 5 tahun research/30 hari ops-backup hanya proposal | Tidak menganggap kewajiban hukum/etik terpenuhi; block deployment/data collection |
| D11 / AI/engineering lead + metodolog | Reachable-state coverage, nominal latency, visibility lease, takeover semantics | Deterministic prevalidated policy, no live fallback; takeover manual sampai akhir; lease5s/15s usulan | Controlled assistance, bukan autonomy live; block final treatment policy |
| D12 / analyst + metodolog | SESOI/N/power, primary family/gates, model fallback/CI settings | Pertahankan H2/H3 V2, Holm dua primary, participant clustering; N30 provisional | Tidak membuat sample sufficiency claim; block preregistration/main recruitment |
| D13 / ethics lead | Limited disclosure intentional errors, debrief/withdrawal/recording/compensation | General AI-can-err intro setelah core, full disclosure setelah probes | Jika tidak disetujui, amend disclosure/desain sebelum studi; block participant use |
| D14 / metodolog + recruitment lead | Withdrawal/partial/replacement/stopping dan analysis sets | Slot started immutable; replacement record/generation baru, no silent recycle; final counts reported | N complete vs randomized perlu transparansi; block recruitment SOP |
| D15 / PI/team | Owner skenario/dev/validator/operator/analyst/auditor, operasi hosting | Two-person review scoring/validator/SAP; lab host always-on dengan backup/restore owner | Belum ada owner bernama/hosting dipilih; block accountability/deploy |
| D16 / coding + analysis leads | Interval partition, unknown evidence, qualitative approach dan sensitivity | Priority rules 08, unknown≠0; thematic method/codebook eksplisit; fixed derivation versions | Active time hanya proxy; block analysis-readiness |

Tidak semua keputusan perlu menunggu untuk menulis kode fixture pada Phase 2, tetapi tidak boleh memberi provisional config status study-ready atau memasukkan peserta sebelum gate yang relevan.

## Risiko metodologis dan engineering

**ENGINEERING RECOMMENDATION.** Severity: critical mengubah endpoint/treatment/integrity; high dapat membiaskan estimasi atau hak peserta; medium membatasi precision/generalization. Penilaian ini usulan risk triage, bukan hasil evaluasi empiris.

| Risiko / tingkat | Dampak | Mitigasi konkret / verifikasi | Residual dan owner |
|---|---|---|---|
| Core/probe contamination / critical | Success A/B/C dipengaruhi faults B/C | Phase guard, separate packs/exports, F03/P01 | Training/carryover tetap; metodolog |
| Validator leakage / critical | Jawaban berubah karena ground truth | Private projection, no pre-submit reports, S02 | Facts dapat dipelajari wajar; architect |
| AI mismatching/drift / critical | Perbedaan kualitas diklaim delegation | Same-state hash matching, frozen policy/provenance F02 | Human branch berbeda alami; AI lead |
| Duplicate/lost first result / critical | Endpoint tidak dapat diaudit | Transaksi/unique closure/I02/I03/replay | Full host loss perlu backup plan; data engineer |
| Ambiguous night/fee/access rules / high | Correctness bergantung implementer | D01/D02/D07, approved boundary fixtures | Definisi terbatas katalog fiktif; scenario owner |
| Order/scenario/carryover / high | Learning/difficulty mengacau mode | Exact Lampiran A, period/scenario covariates, pilot | Tidak hilang total; metodolog |
| Probe exposure inequality / high | C terlihat lebih buruk karena review berbeda | Gate/exposure traces/matched severity P02–P04 | Recommendation vs committed state melekat treatment; metodolog |
| Probe parity at N30 / medium | Salah mengklaim semua margin seimbang | T1–T4, actual margins, report16/14 variant-period | Tidak dapat sekaligus exact semua tiga margin biner; analyst |
| Viewport/scroll/browser / high | Review opportunity berubah | Lab device policy U/B tests, coarse viewport logs | Lab hasil tidak otomatis BYOD; QA |
| Suspend/network/clock skew / high | Latency/active time salah | Epoch/sync/unknown gap; T/E tests | Attention tidak dapat dibuktikan browser; engineer |
| TLX orientation/translation / high | Workload terbalik/berubah konstruk | Official form review, Q01–Q04, D08 | Self-report, bukan oversight objektif; instrument lead |
| Demand/fatigue / high | Peserta mencari faults tertentu/kelelahan | Disclosure ethically approved, breaks/pilot, no count hint | Tetap sadar diuji; participant lead |
| Missingness/attrition bias / high | Complete-case effect terlalu optimis | Planned rows, missing reasons/analysis sensitivities | MNAR mungkin; analyst |
| Pseudoreplication/multiplicity / high | CI/p terlalu optimistis | Participant clustering, H2/H3 Holm/paired plan | N30/error events sedikit; analyst |
| Ceiling/floor/low power / high | Tidak informatif, null overclaim | Pilot/revise pre-main, SESOI/power D12 | Pilot kecil tak membuktikan equivalence; PI |
| Privacy/withdrawal conflict append-only / high | Pelanggaran consent atau rewrite tersamar | Vault/role/deletion ledger/anchors S tests | Backup expiry dan aggregate limitations harus jelas; steward |
| Unqualified update / high | Version drift saat study | Pinned assets/manifest, no mid-session deploy, I04 | Security patch mungkin memerlukan pause/new cohort; operations |
| Proposal asli belum tersedia / medium | Tidak dapat audit klaim halaman asli | Utamakan V2; tandai secondary-source claims | Jangan klaim proposal dibaca; PI |

## Keputusan rancangan dan konsekuensinya

| Label / keputusan | Sumber | Konsekuensi yang diterima |
|---|---|---|
| APPROVED PLATFORM CHANGE: URL mobile-first web | Permintaan Phase 1 | Browser/network lifecycle menjadi validity threat; generalisasi native Android diubah |
| REQUIRED BY PROTOCOL: split core/probe dan primary endpoints | V2 A,C–H | Analisis/export terpisah, TLX hanya tiga core |
| REQUIRED BY PROTOCOL: human final submit | V2 D2 recommendation + instruksi pengguna eksplisit | C agent-led pada planning, tidak auto-finalize; mengurangi submit-authority confound |
| ENGINEERING RECOMMENDATION: Vite+React/TS, Fastify, PostgreSQL | Penilaian dokumen 04 | Authority API/transaksi jelas; perlu operasi DB dan dua artefak build |
| ENGINEERING RECOMMENDATION: deterministic scripted/cached | V2 D3 dan penilaian 09 | High control dengan ecological validity lebih sempit; provenance wajib |
| ENGINEERING RECOMMENDATION: telemetry-only offline buffering | V2 J2 dan penilaian web | Tidak kehilangan committed state, tetapi jaringan dapat menunda submit; clock/technical policy perlu approval |
| ENGINEERING RECOMMENDATION: no correctness feedback sampai kedua probe selesai | V2 D4 membolehkan setelah first submit; E4 larang leakage probe | Strategi konservatif mencegah learning feedback; disclosed dalam procedure |
| ENGINEERING RECOMMENDATION: per-stream chain+external anchor | Kebutuhan audit V2 J | Tamper evidence, bukan kebal DBA; ethical deletion tercatat |

## Asumsi dan batas sumber

**ENGINEERING RECOMMENDATION.** Tidak ada server, database, app, model atau data peserta yang diasumsikan sudah berjalan. Ketersediaan smartphone lab, institutional host, staffing, consent approval dan TLX terjemahan bukan fakta; semuanya gate D. Stack belum dipin versi/di-benchmark; official docs Vite/Next/Fastify/PostgreSQL/NASA/MDN/W3C yang dikonsultasikan ditautkan dekat klaim di 03–05/08. Literatur V2 tidak diaudit ulang dalam Phase 1; tidak mengklaim novelty baru atau memverifikasi seluruh DOI. Proposal PDF yang disebut V2 tidak tersedia.

**REQUIRED BY PROTOCOL.** Researcher harus menutup Lampiran B dan preregistration sebelum main study. Peneliti tidak boleh menyesuaikan difficulty/timing/analysis setelah melihat main effects tanpa mendeklarasikan exploratory amendment. Tidak ada angka temuan atau participant data buatan dalam paket ini.

## Acceptance checklist Phase 1

**ENGINEERING RECOMMENDATION — audit deliverable.** PASS di sini berarti spesifikasi tersedia dan audit statis yang disebut dijalankan; bukan implementasi, approval keputusan, pilot atau validitas eksperimen. Peta ini mengikuti seluruh 20 kriteria permintaan pengguna.

| No | Kriteria | Status Phase 1 / evidence |
|---|---|---|
| 1 | V2 dibaca utuh A–N dan Lampiran A/B | PASS — inspeksi/source hash 01 |
| 2 | Platform amendment | PASS — 01 |
| 3 | RQ ke measurable outcomes | PASS — 02,03,08 |
| 4 | Core/oversight separated | PASS — 03,06,09 |
| 5 | Six-order allocation diverifikasi | PASS — 07,11: actual static counts 30/90 dan 27×10 |
| 6 | Mobile web confounders | PASS — 05 matriks standard/log/test/limitations |
| 7 | Satu rekomendasi arsitektur | PASS — 04, alternatives dan boundaries |
| 8 | Session transitions fully specified | PASS — 07, guard/terminal/hold/missing |
| 9 | Lima deterministic constraint contracts | PASS — 06, boundary proposal diberi status D01/D02; engine belum dibuat |
| 10 | AI policy/treatment fidelity | PASS — 09, state matching dan probe gate decisions |
| 11 | Event taxonomy/data dictionary | PASS — 08 |
| 12 | First-submit integrity | PASS — 06–08, transaction/unique/immutable |
| 13 | NASA-TLX handling | PASS — 03/08, official wording review masih gate D08 |
| 14 | Failure/recovery | PASS — 07/08, interruption/missing policy proposal eksplisit |
| 15 | Exports support SAP | PASS — 02/08, paired/clustered/covariates/CI/missing/fidelity |
| 16 | Security/ethics risks | PASS — 10/13, approval tidak diasumsikan |
| 17 | Concrete test pass/fail | PASS — 06/11; aplikasi NOT RUN |
| 18 | Milestones independently testable | PASS — 12 M1–M9 objective/deps/files/acceptance/tests/validity/DoD |
| 19 | AGENTS.md | PASS — repository root, developer guardrails |
| 20 | Tidak ada production code Phase 1 | PASS — hanya 13 docs Markdown+AGENTS ditambahkan; V2 unchanged |

## Batas penyelesaian dan tindak lanjut

**RESEARCHER DECISION REQUIRED.** D01–D16, official form/translation review, ethics/consent, scenario assets/pilot/power, staffing dan main freeze belum selesai. Tidak ada kriteria dokumentasi Phase 1 yang mengharuskan mengarang keputusan tersebut. Study readiness **FAIL / NOT READY** sampai gate diselesaikan dan required tests benar-benar lulus. Testing aplikasi/pilot/power **NOT RUN**, bukan FAIL test yang pernah dieksekusi.

**ENGINEERING RECOMMENDATION.** Urutan Phase 2: M1 contracts → M2 scenario/validator → M3 session/allocation → M4 shared mobile shell → M5 A/B/C → M6 probes → M7 logs/TLX → M8 admin/export → M9 QA/pilot/freeze. Phase 1 berhenti pada dokumen; tidak otomatis melanjutkan pembangunan atau deployment.
