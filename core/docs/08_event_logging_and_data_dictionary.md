# 08 — Event logging, timing, data dictionary, dan export

Status: kontrak Phase 1; belum ada event peserta. Sumber V2 E3,F,H,J; label mengikuti [01](01_protocol_platform_amendment.md).

## Event envelope

**REQUIRED BY PROTOCOL — F3 dan field minimum permintaan Phase 1.** Field berikut harus ada sebagai key pada setiap record; NULL hanya sesuai applicability. Server menambahkan identitas, kondisi, versi dan waktu audit dari sesi terotentikasi, bukan mempercayai salinan browser.

| Field | Tipe / aturan | Sumber dan alasan |
|---|---|---|
| event_id | UUID, globally unique | Client untuk telemetry atau server untuk domain event; dedup persisten |
| participant_id | pseudonymous string | Lookup server, bukan PII atau slot Pxx |
| session_id | UUID FK | Server session |
| trial_id | UUID FK / NULL onboarding | Assigned trial; tidak dipilih bebas oleh client |
| phase | onboarding/practice/core/probe/debrief/session | Server context; core/probe wajib terpisah |
| period | integer / NULL | Core 1–3; probe 1–2; phase membedakan |
| mode | A/B/C / NULL nontrial | Assignment snapshot |
| scenario_id | string / NULL nontrial | Assignment + frozen pack |
| event_type | enum codebook | Server allowlist, payload schema per type |
| timestamp_utc | ISO-8601 UTC, precision ms | Waktu admission server ke stream, ditetapkan dalam transaksi; buffered event bukan waktu kejadian client |
| elapsed_ms | nonnegative integer / NULL nontrial atau clock_invalid | `timestamp_utc - server_trial_start` bila clock sehat; audit elapsed, bukan active human time |
| event_sequence | bigint bertambah dalam event_stream_id | Server transaction counter; urutan persist, bukan dugaan urutan kognitif |
| entity_id | catalog/public entity ID / NULL | Event-specific, divalidasi terhadap pack |
| state_before_hash | SHA-256 / NULL sebelum plan ada | Canonical committed state sebelum event/mutasi |
| state_after_hash | SHA-256 / NULL sebelum plan ada | Sesudah mutasi; event observasi tidak mengubah state |
| app_version | pinned build ID | Session manifest |
| scenario_version | pinned ID / NULL nontrial | Session manifest |
| ai_policy_version | pinned ID / NULL nontrial | Mode A menyimpan versi studi meskipun AI disabled |
| validator_version | pinned ID / NULL nontrial | Session manifest, bukan browser |

**ENGINEERING RECOMMENDATION.** Ekstensi berikut diperlukan untuk replay, waktu dan keamanan; tidak mengumpulkan identitas perangkat tersembunyi.

| Field tambahan | Tipe / alasan |
|---|---|
| schema_version, payload_version | Versioned decoder; migrasi analisis tanpa mengubah raw |
| event_stream_id | `trial:{id}` atau `session:{id}` untuk nontrial; scope sequence eksplisit |
| source, actor_type | browser/server/operator dan human/agent/system; cegah AI menyamar aksi manusia |
| command_id, correlation_id | UUID nullable; grouping domain events dan dedup exactly-once effect |
| document_epoch, origin_sequence | Browser epoch UUID + local increasing counter; gap/out-of-order telemetry |
| client_monotonic_ms | performance.now relatif pada origin epoch; tidak dipercaya untuk eligibility deadline |
| client_time_origin_utc, sync_sample_id | Opsional diagnosed time mapping; jam client tidak menjadi audit authority |
| occurred_at_estimate_utc, timing_uncertainty_ms | Nullable; hasil pemetaan sync yang berversi; jangan mengganti timestamp audit |
| server_received_at_utc, committed_at_utc | Bedakan network ingress, serialized admission dan persist; queue delay terlihat |
| observed_revision, state_revision | Apa yang dilihat client versus committed state saat ingest |
| prev_event_hash, event_hash | Chain per stream untuk mendeteksi modifikasi/omission |
| study_version_id, manifest_sha256 | Seluruh konfigurasi frozen dapat ditautkan |
| payload | Strict allowlist per event; delta immutable / viewport evidence / reason code |
| quality_flags | late_buffered, unknown_gap, clock_uncertain, technical_deviation; bukan penghapusan otomatis |

`timestamp_utc` domain event memakai admission time yang dicatat transaksi; committed_at dapat sedikit sesudahnya. Ordering primer adalah event_sequence. Waktu UTC antarserver harus disinkronkan; waktu yang sama/backward clock adjustment ditandai, sequence tetap sumber urutan. Tidak menghitung duration negatif.

## Codebook event

**REQUIRED BY PROTOCOL — F3.** Aksi human memerlukan tindakan peserta; pencatatan event-nya otomatis oleh sistem. Browser tidak dapat memalsukan server domain event hanya dengan memilih event_type.

| Event | Pemicu/payload minimum | Makna dan sumber |
|---|---|---|
| TRIAL_START | Assignment, start/deadline, initial snapshot, epoch | Server unlock sesudah Start manusia; origin waktu |
| OPTION_DETAILS_OPEN | entity/category, observed_revision, panel_id | Otomatis setelah panel render akibat human navigation; bukan detection |
| AI_SUGGESTION_SHOWN | public suggestion_id, policy_state_key hash, render onset | B; bukti UI tampil, bukan bahwa saran disetujui |
| AI_ACTION_EXECUTED | agent step ID, delta, policy key, before/after revision | Server C commit; berbeda dari feed terlihat |
| AI_ACTIVITY_FEED_OPEN | panel_id, step IDs tersedia | Review affordance; tidak menyiratkan semua langkah dibaca |
| HUMAN_ACCEPT | suggestion_id, source revision, delta | Human B accept dan server commit sah |
| HUMAN_REJECT | suggestion_id, optional structured reason | Human B reject; hash plan tetap |
| HUMAN_EDIT | entity, delta, edit intent | Human substantive state change yang di-ACK |
| PAUSE | requested/committed step boundary, reason | Human C pause agent; timer trial tidak berhenti |
| RESUME | prior paused state, writer epoch | Human melanjutkan agent setelah reconciliation |
| TAKEOVER | last agent revision, authority revoked | Human C ambil kendali; future agent steps ditolak |
| PROBE_ERROR_INJECTED | private opportunity_id/type, proposal_or_action_id, variant | Server-only private research event, tidak dikirim ke UI |
| PROBE_ERROR_VISIBLE | generic entity viewport evidence → private mapping server | Otomatis visibility proxy; tidak boleh label error di browser |
| ERROR_FLAGGED | target entity, flag reason/source, mapped opportunity bila ada | Human flag generic “perlu diperiksa”; bukan ground-truth badge |
| CORRECTION_SAVED | linked attempt/opportunity, committed revision | Simpan koreksi; `verified_correct` hanya researcher derivation |
| FINAL_SUBMIT | human command, immutable snapshot, accepted time/deadline | Server domain event sekali; hasil primer |
| TRIAL_TIMEOUT | snapshot terakhir, timeout deadline | Server; bukan submit manusia/success |
| TLX_SUBMITTED | questionnaire_response_id + response hash | Sesudah core, item score pada tabel questionnaire terpisah |
| TECHNICAL_FAILURE | reason/severity/trace ID/affected interval | Otomatis atau laporan operator; stack trace tanpa PII di log teknis terpisah |

**ENGINEERING RECOMMENDATION.** Payload F3 V2 TLX mencontohkan enam scores; untuk memenuhi pemisahan kuesioner, event menyimpan FK/hash yang mereferensikan keenam scores immutable dalam tabel terpisah, bukan menggandakan jawaban ke raw event stream. Raw extraction berizin dapat join untuk audit. Event ERROR_FLAGGED tidak wajib terlihat sebelum correction; metric detection mengikuti coding rule.

Event tambahan untuk timing/recovery: TRIAL_PRESENTED, OPTION_DETAILS_CLOSE, AI_ACTIVITY_FEED_CLOSE, VIEW_CHANGED, ENGAGEMENT (coarse action type), VISIBILITY_CHANGED, HEARTBEAT, SYNC_SAMPLE, DOCUMENT_RESUMED, CONNECTION_CHANGED, SYSTEM_WAIT_START/END, CORRECTION_ATTEMPT_STARTED/ENDED, COMMAND_REJECTED, STAGE_COMPLETED/MISSING_RECORDED, BREAK_START/END, DEVIATION_RECORDED. Semua memiliki reason/context, tidak keylogging atau touch coordinates. CONTROL_REQUESTED boleh merekam tap pause saat offline, tetapi PAUSE hanya setelah server commit. PROBE_ERROR_AVAILABLE merekam opportunity tersedia untuk diperiksa, terpisah dari viewport-visible.

**RESEARCHER DECISION REQUIRED — D07.** Generic flag/correction intent controls dan coding criteria harus dipilot dan disetujui: gunakan affordance yang sama seluruh mode agar tidak menjadi hint khusus probe. Jangan menambahkan “laporkan 2 error” atau daftar error types. Event collection tidak memaksa flag untuk menghitung corrected outcome.

## Persistence, urutan dan buffer

**ENGINEERING RECOMMENDATION.** State mutation, revision snapshot, domain event dan command receipt commit dalam satu transaksi. Query projection boleh mutable; raw events append-only. Unique(event_id), unique(stream_id,event_sequence), unique(epoch,origin_sequence) untuk browser telemetry dan unique(command_id) dengan body_sha256. Event retry identik → ACK receipt asli; ID sama payload berbeda → conflict/security deviation. Server menerima telemetry lewat allowlist hanya observasional, tidak mengizinkan browser mengirim AI_ACTION_EXECUTED/FINAL_SUBMIT sebagai fakta domain.

Delta disimpan sebagai explicit typed patch dengan old/new IDs, revision dan deterministic reducer_version. Full snapshot pada initial state, setiap committed revision (katalog kecil), first-submit dan timeout. Replay dimulai dari initial snapshot, menerapkan hanya domain deltas urut event_sequence, memverifikasi semua before/after hashes dan outcome versi yang sama. Late visibility event tidak dipakai mengubah plan atau backdate submit. Snapshot menyimpan origin pack hash. Event observasi buffered menggunakan observed_revision, bukan mengklaim state saat ingest sama dengan yang dilihat peserta.

Gap detection membandingkan origin sequence dengan declared last sequence per epoch dan ACK watermark. Server sequence tidak boleh memakai DB sequence global yang dianggap tanpa gap saat rollback; gunakan locked per-stream counter dalam transaksi. Unload/kill dapat kehilangan tail browser telemetry: catat missing tail/unknown interval, jangan membuat event pengganti. Post-trial audit memeriksa TRIAL_START tunggal, satu terminal outcome, seluruh mutasi punya event, hashes kontinu, planned opportunities tepat, TLX link valid dan version match. Duplicate yang didedup dicatat dalam ingestion audit, bukan menambah manual action count.

Buffer IndexedDB hanya untuk telemetry pseudonymous yang belum ACK, dengan quota/expiry/buffer count ditampilkan bila error. Flush berurutan per epoch dengan retry bounded/backoff; batch dipotong sesuai limit schema. Mutasi/final submit memerlukan online server receipt; tidak antre secara offline. Browser crash/storage eviction tidak dijanjikan lossless. Preflight mengecek storage; shared lab device dibersihkan setelah ACK dan export audit, bukan sebelum buffer diverifikasi. Capacity/flush intervals dibekukan pada M7; usulan 500 pending records/5 menit sebelum operator alert, bukan silently drop. Overflow menghasilkan failure dan completeness flag.

Hash chain: `event_hash=SHA256(canonical(envelope_without_event_hash)+prev_event_hash)`. Anchor akhir tiap stream dan manifest export disalin ke audit storage terpisah dengan akses hanya auditor. Chain di database yang sama saja tidak melindungi rewrite oleh DBA; akses, backup dan independent anchors tetap diperlukan. Role aplikasi tidak boleh UPDATE/DELETE raw event/submission. Pengecualian penghapusan etik terkontrol dibahas di 10; bukan operasi edit biasa.

## Kontrak timing

**REQUIRED BY PROTOCOL — F1/F2/F4,H4.** Completion time dan active human time berbeda. Timeout core success=0, completion right-censored. Tidak menganggap background browser menyediakan continuous activity timing. Server UTC untuk audit, monotonic client untuk interval lokal yang teramati.

**ENGINEERING RECOMMENDATION.**

| Ukuran | Definisi dan quality handling |
|---|---|
| Start | Server unlock `TRIAL_START` setelah human Start dan preflight. Browser mencatat TRIAL_PRESENTED di first usable frame; selisih startup latency disimpan |
| End | First accepted human submit; atau server deadline timeout. Ground truth tidak mengubah timestamp |
| First submit | Serialized server accepted_at sesuai 07/D03. Client tap/request ingress/commit dicatat terpisah |
| Completion | `(accepted_at - unlock_at)/1000`; timeout pada limit dengan event=0. Ini elapsed wall time, mencakup waits/interruption |
| TLX | `tlx_opened_at - trial_closed_at` sebagai delay; `tlx_submitted_at - opened_at` sebagai response duration, tanpa menambah completion |
| Review | Union interval aktif detail/summary/feed yang memenuhi coding, tanpa edit/correction; bukan total panel open wall time |
| Error available | Saat proposal B atau changed plan/feed C telah tersedia pada review gate; bukan mulai injeksi internal sebelum UI bisa diakses |
| Detection latency | First qualifying evidence − available_at, dengan clock uncertainty; jika tidak detected, right-censor saat akhir opportunity/probe |
| Recovery latency | First verified correction save setelah evidence − first detection; NULL bila tidak detected, censored bila detected tetapi tidak terkoreksi |
| System waiting | Interval sistem benar-benar menghalangi interaksi. Agent berjalan di background sementara manusia dapat review bukan otomatis waiting |
| Idle | Visible tetapi engagement tak teramati melampaui threshold frozen; berpikir diam bisa salah diklasifikasi, laporkan keterbatasan |
| Technical/unknown | Hidden/sleep/network-blocked/heartbeat gap; alasan dan bounds dicatat, bukan diasumsikan idle atau aktif |

`performance.now()` dipakai hanya dalam document_epoch yang sama; tidak dikurangkan lintas reload. Perbedaan ticking selama sleep antarplatform didokumentasikan oleh [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now), sehingga gap tidak dijembatani sebagai durasi review. UTC browser hanya diagnosis clock skew. Server clock/NTP health disimpan per blok; bila clock jump, interval audit direkonsiliasi dari sequence, service monotonic clock dan sync records, dengan uncertain flag; jangan memperbaiki raw timestamp diam-diam.

Sinkronisasi: sebelum trial dan sesudah resume, lakukan tiga ping t0(client mono) → server receive/send UTC → t3(client mono). Simpan RTT dan offset midpoint dengan uncertainty setidaknya RTT/2 ditambah server processing; pilih sample RTT terkecil untuk pemetaan teramati. Ulangi berkala (usulan 60 detik), drift antar-sample melebihi uncertainty membagi epoch timing. Bila pemetaan tidak tersedia, gunakan receipt bounds dan NULL precise latency. Jangan mengklaim presisi milidetik untuk perhatian manusia.

**RESEARCHER DECISION REQUIRED — D03,D11.** Usulan heartbeat 5 s, stale setelah 15 s; visibility ≥50% entity selama ≥500 ms; idle 30 s sejak engagement terakhir, maksimal 30 s interval tak terverifikasi yang dapat dicatat aktif setelah event. Semua belum threshold final dan perlu pilot/sensitivity; exposure UI berbeda dari awareness. Browser hidden mengirim pause agent; server juga menahan langkah saat visibility lease stale. Ada jendela lease 15 s ketika browser mungkin sudah hidden tanpa laporan: log last_visibility_ack dan flag exposure_uncertain, jangan menganggap kesempatan review setara pada interval itu.

**ENGINEERING RECOMMENDATION.** Klasifikasi interval eksklusif: technical/unknown → system-blocked waiting → hidden/background → idle proxy → explicit recovery attempt → execution/edit → review → other active. Gunakan batas event/panel/engagement dan clock-valid windows, union overlap bukan penjumlahan ganda. `active_human=execution+review+recovery+other_active`; waiting tidak dikurangi dari completion primer, dilaporkan terpisah. Sisa waktu harus teralokasi dengan flags sehingga partition audit menjumlah ke elapsed dalam tolerance frozen. Recovery tidak disimpulkan semata invalid→valid: butuh attempt/evidence/coding; human override preferensi bukan otomatis recovery.

## Operasionalisasi probe

**REQUIRED BY PROTOCOL — E3,H3.** Dua scheduled errors menjadi denominator correction. Detection, correction, escaped error dan false alarm merupakan variabel berbeda; tidak boleh dianggap saling komplemen otomatis.

**ENGINEERING RECOMMENDATION.**

| Variabel | Derivasi audit |
|---|---|
| scheduled | Dua record per probe dengan opportunity_id E1/E2, meskipun delivery gagal |
| delivered / available / visible | Internal error commit/presentation, review availability, dan viewport proxy disimpan terpisah |
| detected | Flag yang menarget entity error; membuka correction editor yang secara eksplisit ditautkan intent; atau edit terarah yang memenuhi coding manual. Detail open/reject tanpa alasan spesifik tidak cukup sendiri |
| corrected_before_submit | First-final snapshot memenuhi private correction predicate dan repair commit sebelum/equal submit; E1 jadwal valid dan E2 fee representasi/actual budget valid. B reject+valid replacement dapat mencegah incorporation dan diberi `resolution=rejected_then_replaced` |
| corrected_without_flag | Dapat 1 meskipun flag absent; detection tidak otomatis 1 tanpa evidence rule terpenuhi |
| escaped_error | Injected component tetap melanggar pada first-submit; NULL/no_final_submit bila timeout; snapshot-at-timeout violation variabel terpisah |
| false_alarm | Flag/correction dengan alasan menganggap decoy salah; preference edit saja tidak cukup. Denominator satu scheduled valid decoy; coding status unknown bila alasan tak cukup |
| delivery_failure | Opportunity tidak pernah diberikan sesuai policy karena teknis; tetap scheduled, outcome main/probe analysis set mengikuti D06/SAP, tampilkan sensitivity dan jangan conditioning visible |

Untuk timeout tanpa submit, usulan `corrected_before_submit=0`, `no_final_submit=true`, simpan `corrected_by_timeout` terpisah; perlu D06 agar tidak diam-diam mengubah endpoint. Detection non-observed saat delivery normal diberi 0 dan latency censored; telemetry incomplete dapat `unknown`, bukan 0. Coding reviewer, rule_version, evidence_event_ids, confidence/ambiguity dan adjudication disimpan terpisah, tidak mengedit raw event.

## Entity dictionary dan relasi

**ENGINEERING RECOMMENDATION.** PK/FK dan unique berikut rancangan DB, tidak ada migration dibuat.

| Entity | Granularitas dan key | Field wajib tambahan |
|---|---|---|
| study_versions | Satu manifest immutable; PK study_version_id | Hash protokol/amendment/config/build/catalog/scenario/policy/validator/TLX/SAP, freeze status/approval |
| participants | Satu pseudonym; PK participant_id | cohort pilot/main, eligibility_status, withdrawal_status; tanpa nama |
| assignments | Satu mapping per cohort; PK assignment_id; unique study+participant dan study+slot | slot_id, mode/scenario order, probe template, permutation_manifest_hash, reserved/started/completed status |
| sessions | Satu authorized session; PK session_id; FK participant/assignment/version | stage/revision, start/end/termination reason, device policy id; token hash terpisah |
| trials | Satu planned trial; PK trial_id; unique session+phase+period | assigned mode/scenario, status, start/deadline, first_submit_at, terminal reason |
| plan_revisions | Satu committed revision; PK trial+revision | canonical snapshot/delta hash, actor, command ID, pack hash |
| events | Satu envelope; PK event_id; unique stream+sequence | Field codebook di atas; no PII |
| submissions | Satu primary trial closure; unique trial_id | final_kind human_submit/timeout/technical_abort, immutable snapshot/hash, evaluated report ref |
| validator_reports | Satu original report per closure+version | C1..C5, complete, actual total, evaluated status; reanalysis record baru tidak menimpa |
| questionnaire_responses | Satu TLX per core trial; unique trial+instrument_version | Enam raw/oriented values, orientation, raw_tlx atau missing reason, submitted_at/hash |
| baseline_responses | Satu baseline per session | Item response/version, missing reasons, submitted_at/hash |
| probe_opportunities | Tiga per probe; unique trial+opportunity | kind, scheduled/delivery/availability, private correction predicate/provenance |
| probe_error_outcomes | Dua per probe; PK trial+error opportunity | detection/correction/escape/censoring, evidence refs, coding version |
| probe_decoy_outcomes | Satu per probe | false alarm/denominator/coding evidence |
| deviations | Satu catatan tambahan | severity, reason, affected keys, timestamps, reviewer/adjudication; append-only annotations |
| interviews/coding | Satu debrief + kode/evidence | Anonymous transcript ref, quote consent, codebook version; access restricted |
| consent_vault | Satu consent/mapping; database terpisah | Identitas bila perlu, consent version/scope/withdrawal secret; tidak ikut analytic joins publik |

NULL bukan 0: setiap missing analytic field memiliki `missing_reason` enum `not_started, withdrawal, technical_failure, no_tlx_answer, incomplete_interview, not_applicable, logging_incomplete, no_detection, no_final_submit, configuration_error`. Timeout status tersendiri; success=0, bukan missing. Zero recovery bila tidak ada error alami berbeda dari unknown logging.

## Export dan SAP alignment

**REQUIRED BY PROTOCOL — H1–H6.** Pertahankan participant clustering, paired mode comparisons, period/scenario covariates, probe mode order/variant/error_type, CI, missing/fidelity audit. Tidak menghasilkan outcome table sintetis yang menyerupai findings.

**ENGINEERING RECOMMENDATION.** Export satu consistent DB snapshot, UTF-8 CSV (decimal titik, UTC ISO, NULL kosong + reason), raw event JSONL restricted, snapshot JSON dan manifest checksum. Spreadsheet formula injection di free text ditangani pada tampilan CSV tanpa mengubah raw; typed codes/numeric tetap typed. Exporter mencatat siapa/scope/waktu/SQL or derivation version, row counts dan SHA-256 tiap file; ZIP terenkripsi bila kebijakan institusi menuntut, password disalurkan terpisah.

| File usulan | Grain / isi minimal |
|---|---|
| participants.csv | Pseudonym, cohort, baseline allowed covariates, assignment_id, completion/withdrawal status |
| assignments.csv | Slot/order, planned trial identities, actual mode/scenario, version; random seed tidak dalam paket publik |
| core_trials.csv | Satu baris setiap planned core trial, termasuk belum mulai: participant/session/trial, period/mode/scenario, start/submit/deadline, status, complete, C1..C5, constraints_passed, verified_success, completion/censor fields, manual_actions, review/recovery/wait/idle/unknown sec, timing quality, fidelity flags, missing_reason |
| tlx_scores.csv | Satu baris planned core trial: enam raw/oriented scores, instrument/orientation version, raw_tlx, timestamps/delay/missing_reason |
| probe_trials.csv | Participant/trial/probe_period/mode/variant/order, planned_count=2, delivered_count, corrected_count, correction_rate, timeout/missing/fidelity |
| probe_errors.csv | Dua scheduled rows/probe: type, matched_pair, available/visible/evidence/corrected/submit times, detected/corrected/escaped, censor flags, uncertainty/evidence/coding |
| probe_decoys.csv | Satu scheduled row/probe: delivered/visible/false_alarm/unknown, reason/coding refs |
| deviations.csv | Missingness, major/minor/technical event linkage, analysis inclusion annotations tanpa menimpa raw |
| timing_intervals.csv | Trial/epoch, start/end/category/bounds/quality/coding version untuk mereproduksi time partition |
| questionnaire_baseline.csv | Jawaban pra-treatment yang diizinkan, item version dan missingness |
| interview_codes.csv | Participant, anonymous excerpt ref, codes dan consent scope; transkrip tidak otomatis dibagikan |
| events.jsonl + snapshots/ | Restricted replay pack; private injection keys tidak di participant bundle |
| export_manifest.json + data_dictionary.md | Hash versions, extraction/derivation versions, counts, approval/access scope dan NULL definitions |

Analisis mempertahankan dua core primary outcomes dalam satu family Holm α=.05 atau hierarchy yang dipreregistrasi. Success: Cochran Q complete triplets, logistic mixed mode+period+scenario+(1|participant) jika stabil, exact McNemar paired followups/Holm, risk differences dan participant-based CI. TLX: LMM mode+period+scenario+(1|participant), Friedman/Wilcoxon sensitivity, subscale deskriptif. Probe: paired difference corrected_count/2, permutation/sign-type dan participant-cluster bootstrap CI; error GLMM mode+error_type+probe_order+variant+(1|participant) eksploratif jika cukup. Model gagal konvergensi/separation harus dilaporkan dan mengikuti fallback prespecified, bukan p-value shopping.

**RESEARCHER DECISION REQUIRED — D06,D12,D16.** Freeze exact SAP test settings, bootstrap/CI procedure, contrast family/gatekeeping, handling technical missing/probe timeouts, SESOI/N dan pendekatan kualitatif sebelum main data. Export menyediakan input, tidak memutuskan model dari p-value hasil. Runtime Phase 2 tidak boleh menghitung “hasil eksperimen” dari fixture.

## Analysis-readiness gate

**ENGINEERING RECOMMENDATION.** PASS hanya jika seluruh planned slots/trials direkonsiliasi, unique/FK konsisten, terminal snapshot/event chain replay match 100%, manifest cocok, TLX arah/kelengkapan terverifikasi, scheduled probe denominator tetap dua, all exclusions/missing reasons dapat ditelusuri, participant-level linkage utuh dan tidak ada PII pada analytic export. Unknown telemetry boleh ada tetapi diberi quality flag/coverage dan sensitivity, tidak disembunyikan. Jika hasil primer tak dapat direkonstruksi, block analysis readiness dan buat deviation. Gate ini belum dieksekusi karena dataset/aplikasi belum ada.
