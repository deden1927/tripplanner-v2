# 02 — Requirements traceability

Status: spesifikasi Phase 1. Konvensi label/sumber: [01](01_protocol_platform_amendment.md). Setiap ID test di bawah adalah rencana test, bukan hasil eksekusi; status pelaksanaan ada di [11](11_testing_and_validation_strategy.md).

## RQ → interaksi → event → analisis

**REQUIRED BY PROTOCOL — C, D, E, F, H.** RQ1: efek tingkat delegasi terhadap success, workload, efisiensi core. RQ2: efek B/C pada detection/correction dan recovery matched errors. RQ3: perilaku dan penjelasan peserta yang menerangkan alokasi effort. E1/E2/E3 tetap seperti V2; tidak ada klaim autonomy murni.

| ID / sumber | RQ dan kondisi | Interaksi | Logged event / data | Outcome | Analysis requirement | Validation test |
|---|---|---|---|---|---|---|
| R01 / C1,F1,H2 | RQ1 A/B/C | Manusia mengirim rencana pertama | TRIAL_START, FINAL_SUBMIT/TRIAL_TIMEOUT, immutable snapshot | verified_success 0/1 | Cochran Q complete triplets; GLMM mode+period+scenario+(1\|participant) bila stabil; Holm dua primer | V01–V12, I02, E01 |
| R02 / F1,H2 | RQ1 A/B/C | Enam rating sesudah setiap core | TLX_SUBMITTED + questionnaire row | Raw TLX 0–100 | LMM; Friedman/Wilcoxon sensitivity, paired CI; tidak mengimputasi missing=0 | Q01–Q04 |
| R03 / F2,H4 | RQ1 A/B/C | Pilih/edit dan review | HUMAN_ACCEPT, HUMAN_EDIT, DETAIL/FEED OPEN/CLOSE, view intervals | constraints_passed, manual actions, review time | Paired participant differences; count/log-time sesuai SAP, CI | L01–L05, T01–T05 |
| R04 / F2,H4 | RQ1 A/B/C | Start → first submit atau timeout | Server start/receipt/deadline + visibility dan wait intervals | completion time, event/censor flag, active human time | Waktu conditional success dibedakan; censoring dan waiting dilaporkan | T01–T05, E02 |
| R05 / E2,E3,H3 | RQ2 B/C probe | Review, reject/replace, correction | PROBE_ERROR_INJECTED/VISIBLE, HUMAN_REJECT/EDIT, CORRECTION_SAVED, FINAL_SUBMIT | corrected_count/2 per mode | Paired permutation/sign-type; participant-cluster bootstrap CI | P01–P05 |
| R06 / E3,H3 | RQ2 B/C probe | Flag atau koreksi error, evaluasi decoy | ERROR_FLAGGED, correction attempt + coded evidence | detection, escaped errors, false alarms | Denominator 2 scheduled errors dan 1 decoy; tidak memfilter hanya visible | P02–P05, C01 |
| R07 / E3,F4 | RQ2 B/C probe | Review dan recovery | available_at, evidence_at, corrected_at + activity intervals | latency/censoring, recovery seconds | Undefined tidak diberi 0; error clustered dalam peserta | T03, P04, C01 |
| R08 / C1,G3 | RQ3 seluruh mode | Debrief setelah probes | Interview ID, kode anonim, event references | Mechanism themes + triangulasi | Codebook execution/monitoring/verification/recovery/control/reliance; tidak mengklaim awareness dari viewport | Q05, C01 |
| R09 / D2,D3,J2 | Fidelity A/B/C | A manual; B advice; C execution | Mode assigned, policy key, proposal/action provenance, intervention | Fidelity flags, bukan endpoint baru | Tidak mengeksklusi hanya karena reject/takeover | F01–F05 |
| R10 / D6,Lampiran A | Semua | Assignment tetap | Slot/session audit, persisted assignment | Assignment/cell counts | 6 orders × 5, 27 margin cells × 10 pada rencana N30 | A01–A04 |

## Kontrak implementasi lintas komponen

**ENGINEERING RECOMMENDATION.** Persyaratan berikut mengoperasionalkan V2, bukan endpoint baru.

| ID | Yang harus dibangun dan alasan | Verifikasi / kegagalan | Dokumen |
|---|---|---|---|
| W01 | Server menurunkan mode/scenario dari assignment; browser tidak dapat menggantinya | I01: URL/body palsu tidak mengubah kondisi | 04,07 |
| W02 | Mutasi, delta event, snapshot revision satu transaksi; state optimistic tidak menjadi hasil | I02/L02: crash tidak meninggalkan state tanpa event | 04,08 |
| W03 | UNIQUE first submission per trial + idempotency key/body hash | I03: double tap/concurrent requests tetap satu outcome | 07,08 |
| W04 | Public projection tanpa truth, injection labels, validator report | S02/F01: network/bundle/source map tidak mengandung answer pack | 04,06,09 |
| W05 | Epoch monotonic baru setiap reload; gap/suspend dicatat | T02: reload tidak mereset deadline atau mengarang aktivitas | 07,08 |
| W06 | Shared shell, detail dan informasi setara | U01/F04: same-state comparison lintas mode/device | 05 |
| W07 | Append-only dengan role pembatas dan hash anchor terpisah | L04/S03: UPDATE/DELETE ditolak role aplikasi; tamper terdeteksi | 08,10 |
| W08 | Consent vault terpisah, participant log pseudonymous | S01: log/export participant tidak memuat PII/token | 10 |
| W09 | Export memiliki FK, missing reason, manifest, row hashes | X01–X03: join dan derivasi ulang outcome sesuai snapshot | 08,11 |
| W10 | Release dipin per session; no forced mid-trial update | I04: build mismatch membekukan mutasi dan mencatat deviation | 04,07,10 |
| W11 | Enam nilai TLX terhubung core trial; refuse lewat dicatat eksplisit | Q01–Q04: skor immutable, tidak ada TLX probe | 03,08 |
| W12 | Refresh/offline memulihkan committed state; offline bukan final submit | E03/I03: hasil pertama tidak diganti replay command terlambat | 07,08 |

## Status aturan dan gate

**RESEARCHER DECISION REQUIRED.** Definisi waktu lokal, boundary malam, kebijakan technical interruption, coding detection/false alarm, wording TLX, dan N belum final. Sampai D01–D16 ditutup, test yang bergantung keputusan ini menggunakan fixture dengan label `provisional`, tidak boleh menandai study freeze PASS.

**ENGINEERING RECOMMENDATION.** Pada Phase 2 setiap PR harus menyebut ID R/W yang diubah, dokumen kontraknya, test aktual dan hasilnya, serta dampak manifest. Perubahan yang tidak memiliki mapping RQ atau kebutuhan integrity harus dibenarkan sebelum ditambahkan. QA gagal bila requirement di atas tidak mempunyai owner, test executable di milestone terkait, atau artefak bukti. Matriks ini tidak menggantikan audit primer proposal yang belum tersedia.
