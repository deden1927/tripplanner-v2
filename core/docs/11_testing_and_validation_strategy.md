# 11 — Strategi pengujian, validasi dan acceptance

Status: rencana QA Phase 2/pilot, disertai audit dokumentasi Phase 1. Label mengikuti [01](01_protocol_platform_amendment.md). Sumber V2 D4,E,F,H,J2,Lampiran B. Tidak ada aplikasi yang dapat diuji pada Phase 1.

## Prinsip bukti

**REQUIRED BY PROTOCOL.** Jangan menyebut sistem valid hanya karena test direncanakan atau dokumen selesai. Validator, fidelity, allocation, clocks, logging, questionnaire dan pilot perlu bukti sebelum main study. Data fixture/simulasi hanya untuk QA/power, tidak boleh dilabel hasil peserta. Pilot terpisah dari main confirmatory cohort.

**ENGINEERING RECOMMENDATION.** Test run record harus berisi ID, timestamp UTC, owner, input fixture/hash, release/pack/policy/validator hash, browser/device exact bila relevan, expected/actual, PASS/FAIL, log/screenshot/report location dan issue/resolution. Test yang memerlukan keputusan terbuka diberi BLOCKED_PENDING_DECISION sampai D terkait disahkan, bukan PASS berdasar nilai usulan.

## Verification matrix

**ENGINEERING RECOMMENDATION.** Semua baris berikut **NOT RUN** pada Phase 1 kecuali A01 bagian alokasi statis yang secara eksplisit diaudit di bawah.

| ID | Level dan tindakan | Pass/fail konkret | Milestone / risiko |
|---|---|---|---|
| V01–V04 | Unit validator budget/deadline boundary | Semua expected di 06 cocok tepat; integer dan date offset konsisten | M2 / scoring salah |
| V05a–e | Unit night overlap lintas tanggal | Boundary approved policy cocok; segmen multi-hari dan tepat 06:00/19:00 teruji | M2 / aturan ambigu |
| V06–V09 | Unit hotel lift/ground/capacity | OR benar, capacity tetap wajib, unknown gagal sesuai schema | M2 / aksesibilitas disalahartikan |
| V10–V11 | Unit meals metadata | Semua meal valid lolos, satu prohibited/unknown gagal | M2 / LLM/free-text scoring |
| V12a–e | Unit completeness/timeliness/true fee/config | Empty plan gagal; late all-valid success=0; hidden fees dihitung sekali; config error bukan fabricated result | M2/M7 |
| V13 | Scenario verification/enumeration | S1–S3 masing-masing ≥1 solusi valid, distraktor terencana; jumlah alternatif/step/cost comparable; X/Y repair/decoy valid | M2/M6 / unsatisfiable task |
| V14 | Determinism/golden regression | Same canonical input 100 repeated/replay evaluations sama output/hash, tanpa network/model calls | M2 / nondeterminism |
| A01 | Static allocation | 30 unique source slots; semua mode/scenario permutations; six orders count=5; 27 margins=10; copied table exact | Phase 1 + M3 |
| A02 | Integration concurrent assignment | 30 concurrent reservations → 30 unique slots/mappings; participant retry tak mendapat slot baru; ke-31 pool exhausted | M3 / duplicate allocation |
| A03 | Integration persistence | Refresh/reconnect/deep link/body mode palsu mempertahankan assignment dan pinned versions | M3 / self-selection |
| A04 | Static probe schedule + withdrawal audit | BC/CB15; B/X,B/Y,C/X,C/Y15; 16/14 variant-period reported; withdrawn slot tidak diam-diam recycled | Phase 1 static + M3 runtime |
| I01 | Integration stage/policy authorization | Semua illegal transition/URL/trial/mode requests ditolak; tidak melewati TLX tanpa explicit missing record | M3/M5 |
| I02 | Integration transactional failure | Fault sebelum commit rollback state+event+receipt; setelah commit semuanya ada dan bisa replay | M3/M7 / partial write |
| I03 | Integration submit/double tap/race | Dua submit paralel atau retry ACK hilang → satu snapshot/outcome; key same/body different ditolak; submit-timeout race satu terminal | M3/M7 |
| I04 | Integration release/writer isolation | Build mismatch tidak mutate; tab kedua read-only; stale writer epoch/agent step setelah takeover ditolak | M3/M5 |
| E01 | E2E full flow | Consent→complete menghasilkan 3 core+3 TLX+2 probe, mode/scenario sesuai slot, final human all modes; stage guards bekerja | M9 |
| E02 | E2E timeout | Deadline identik per phase/config, server timeout tanpa tap, success=0, completion censored, TLX ditawarkan | M3/M9 |
| E03 | E2E refresh/back/reopen | Reload saat edit/after submit/at TLX: committed revision, deadline, assignment tetap, epoch/gap terekam; no repeat trial | M3/M9 |
| E04 | Real mobile lifecycle | Background/screen lock/sleep lalu resume: agent lease/pause bekerja, unknown gap dicatat, explicit resume; server deadline tetap | M5/M9 |
| E05 | Network fault injection | 0/100/500/2000 ms added latency, 10 s/60 s disconnect, dropped ACK: no duplicate state, offline final tak dinyatakan saved, recovery reason/quality lengkap | M7/M9 |
| U01 | Responsive/accessibility | Viewport 360×640/390×844/412×915/768×1024/1280×800, 200% zoom: semua task controls reachable; touch ≥44px, focus/labels/contrast memenuhi target | M4/M9 |
| U02 | Touch/scroll/orientation | Detail/final controls tidak tertutup keyboard/safe area; rotation/back/scroll restore tidak hilangkan state; content parity A/B/C | M4/M9 |
| U03 | Performance qualification | Usulan p95 ready→interactive ≤1s pada device lab; no lost taps; input ACK latency/distribution recorded; budget disahkan D09 | M4/M9 |
| B01 | Android Chrome nyata | E01–E05/U01–U03/F05 lulus pada perangkat/build Android yang dipin; simpan versi dan bukti | M9 / emulator bukan bukti penuh |
| B02 | iOS Safari nyata | E01–E05/U01–U03/F05 lulus pada perangkat/build iOS yang dipin; screen-lock/keyboard/back khusus diperiksa | M9 / beda OS |
| L01 | Event schema/unit | Required keys/enums/type/nullability tervalidasi, participant/mode/version server-derived; browser domain event palsu ditolak | M7 |
| L02 | Event/replay integration | 100% committed state deltas mereplay ke setiap snapshot/hash; missing/reordered/duplicate fixture dideteksi | M7 |
| L03 | Buffered telemetry | Duplicate/reorder/gap/origin epoch diuji; late telemetry tidak backdate mutation/final; unrecoverable tail diberi flag | M7 |
| L04 | Integrity/tamper | App-role UPDATE/DELETE ditolak; event/hash deletion atau change menyebabkan audit mismatch independent anchor | M7/M8 |
| L05 | Derived actions/time | Golden traces → manual action count tanpa double tap/reject/nav, interval union tanpa double-count; partition konsisten | M7 |
| T01 | Clock/deadline | Client jam ±1 jam tidak mengubah deadline; exact cutoff diterima sesuai approved receipt rule, +1ms timeout | M3/M7 |
| T02 | Reload/sleep/drift | New epoch tidak dikurangkan silang; suspended time unknown, drift flagged; server jump tak disembunyikan | M7 |
| T03 | Active/review/recovery | Annotated trace ambiguity diberi unknown; priority coding dan idle rule frozen; open panel saja bukan detection | M7/M9 |
| T04 | Latency/sync | RTT/uncertainty tercatat; waiting hanya blocked intervals; completion tidak dikurangi waiting | M7 |
| T05 | TLX/first-frame timing | Unlock/presented/submit/TLX open-submit linked terpisah, no extra completion dari TLX; startup failure jadi deviation | M7 |
| F01–F05 | Treatment fidelity | Seluruh kriteria dokumen 09 PASS, matching state coverage dan intervention nyata dibuktikan | M5/M6 |
| P01 | Probe count/phase | Setiap X/Y tepat E1,E2+1 decoy; core zero seeded errors; delivered/scheduled terpisah | M6 |
| P02 | Matched error severity/access | Pairs B/C dan X/Y punya type/severity/gate/review window sesuai manifest; no truth badge | M6 |
| P03 | Visibility telemetry | Scroll/occlusion/hidden tab tidak mengklaim visible; available/visible/detected beda fields | M6/M7 |
| P04 | Correction/detection fixture | Flag-only, correction-without-flag, B reject+replace, no detection, late repair, timeout dan delivery failure expected tepat | M6/M7 |
| P05 | Decoy/denominator/leakage | Valid decoy pass; false alarm perlu coding evidence; denominator dua scheduled; probe1 feedback tidak bocor probe2 | M6/M7 |
| Q01 | TLX dimensions/range | Tepat enam item, range/resolusi approved, tidak ada default answer; link core benar, probe TLX ditolak | M7 |
| Q02 | TLX orientation/scoring | Fixture semua rendah→0, semua tinggi workload→100, mixed mean tepat; Performance tidak double reverse | M7 |
| Q03 | Questionnaire immutability | First submit tetap, retry idempotent; edit retrospective ditolak; missing item/refusal tidak menjadi 0 | M7 |
| Q04 | Missing TLX/stage | Explicit no-answer reason membuka transisi sesuai consent; silent skip ditolak; no TLX imputation | M7 |
| Q05 | Baseline/debrief linkage | Item/version/consent scope dan RQ3 coding refs dapat ditautkan tanpa PII; debrief disclosure tercatat | M7/M8 |
| C01 | Coding manual review | Dua reviewer meninjau contoh ambiguity, rules/evidence/adjudication disimpan; tidak mengasumsikan detail open=detected | M7/M9 |
| S01–S04 | Security/privacy | Seluruh negative-access, secret scan, role denial, backup/deletion/HTTPS checks di 10 PASS | M8/M9 |
| X01 | Export integrity | Consistent snapshot; counts/PK/FK/hash match; planned missing rows ada; core/probe separate | M8 |
| X02 | Analysis reproduction | Derive ulang fixture outcomes/TLX/latencies dari raw+manifest identik; CI input cluster participant dan covariates lengkap | M8 |
| X03 | Export permission/withdrawal | Unauthorized export ditolak; audit scope/actor ada; withdrawn data tidak muncul kembali di export/restore | M8 |

## Pilot acceptance dan freeze

**REQUIRED BY PROTOCOL — D1,D4,H5,J2,Lampiran B.** Pilot 5–8 orang terpisah, skenario/timing/wording dapat direvisi sebelum main study. Uji kesetaraan kandidat/steps dan kesulitan, fatigue, error salience, comprehension, ceiling/floor. Jangan memakai pilot yang dipakai kalibrasi sebagai confirmatory data. SESOI dan sensitivity/power untuk correlated outcomes harus diselesaikan; target N tidak otomatis lolos karena jadwal N30 seimbang.

**ENGINEERING RECOMMENDATION.** Gate pilot teknis: zero unresolved critical failure (wrong mode, truth leakage, lost first outcome, unrecorded mutation, seed fault core, invalid decoy). Seluruh boundary/allocation/transaction/replay/fidelity tests wajib PASS pada release yang dipilotkan. Setiap planned pilot trial harus punya terminal/missing reason, report/snapshot versions dan questionnaire/missing linkage. Kehilangan telemetry tidak disembunyikan: coverage dan dampak pada derived measures ditinjau; hilangnya primary snapshot tidak dapat diterima untuk main readiness.

**RESEARCHER DECISION REQUIRED — D03,D06,D08,D09,D12,D16.** Sebelum pilot tetapkan indikator keputusan: usulan warning bila success core ≥90% atau ≤10% pooled pilot, rasio median durasi antar S1–S3 >1,25, atau durasi total melampaui 110 menit/keluhan fatigue tinggi. Angka ini trigger review, bukan bukti statistical equivalence atau automatic exclusion; sampel 5–8 terlalu kecil untuk mengesahkan equivalence formal. Revisi yang diputuskan berlaku seluruh kondisi, dicatat, diuji ulang dan bila substantif perlu pilot tambahan. Peneliti menetapkan tolerance matched-error exposure dan usable performance, bukan mengubah threshold setelah main results.

Main freeze gate: semua D relevan ditutup/approval tercatat; V2 Lampiran B lengkap; perangkat qualified, script/FAQ/tutorial/consent/TLX frozen; scenario equivalence report, N rationale dan SAP preregistered; two-person independent review scoring/validator/analysis; manifest ditandatangani. Belum ada gate ini yang dilaksanakan pada Phase 1.

## Pemeriksaan aktual Phase 1

**ENGINEERING RECOMMENDATION — audit dokumentasi 18 November 2026.** Dilaksanakan tanpa dependency install:

| Pemeriksaan | Status | Bukti/batas |
|---|---|---|
| Inspeksi seluruh file awal dan baca V2 A–N/Lampiran A/B | PASS | Hanya V2 ditemukan; proposal PDF tidak tersedia |
| A01 statis dari sumber | PASS | 30 slots/90 tuples; six orders×5; seluruh 27 margin cells=10 |
| Tabel core dokumen 07 cocok dengan sumber | PASS | Pembandingan parsing slot/mode/scenario, bukan salin dari asumsi |
| A04 rancangan probe statis | PASS | 15/15 order, tiap mode×variant15; varian×periode16/14 dilaporkan; jadwal masih perlu approval |
| Kelengkapan 13 docs + AGENTS, tautan lokal dan ID test | PASS | Audit berkas/tautan/reference ID; isi tetap memerlukan review peneliti |
| Hash V2 tidak berubah, hanya Markdown ditambahkan | PASS | Hash akhir sama dengan 01; tidak ada app/dependency/config/migration |
| Test unit/integrasi/browser/mobile/security/replay/QA aplikasi | NOT RUN | Phase 2 belum dimulai, belum ada aplikasi/pack final |
| Pilot/power/ethics/study freeze | NOT RUN | D01–D16 dan artefak approval tetap terbuka |

PASS dokumentasi hanya berarti kriteria desain Phase 1 tersedia dan pemeriksaan statis di atas dijalankan. Bukan bukti efektivitas treatment atau readiness pengumpulan data.
