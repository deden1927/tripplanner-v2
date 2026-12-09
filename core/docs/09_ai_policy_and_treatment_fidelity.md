# 09 — AI policy dan treatment fidelity

Status: rancangan; tidak ada integrasi LLM. Sumber V2 D2–D5,E,I,J; label mengikuti [01](01_protocol_platform_amendment.md).

## Perbandingan policy

**ENGINEERING RECOMMENDATION.**

| Kriteria | Deterministic prevalidated/cached trajectory | Live LLM/agent dengan konfigurasi frozen |
|---|---|---|
| Equivalent state B/C | Policy key yang sama → proposal/delta yang sama, dapat di-audit exhaustively | Frozen prompt/temperature tidak menjamin output identik |
| Core correctness | Seluruh output reachable dipravalidasi sebelum studi | Output baru dapat salah dan menjadi confound |
| Probe control | Tepat dua faults + decoy, jadwal/version eksplisit | Error tak terencana dapat menambah jumlah/type faults |
| Latency | Fixed nominal schedule dan actual delay dapat diuji | Queue/network/inference load bervariasi |
| Ecological validity | Terbatas pada controlled assistance/simulation | Lebih mirip agent live, tetapi kontrol kausal lebih sulit |
| Reproducibility/cost | Replay, tanpa biaya inference per peserta | Perlu provenance besar, immutable model access dan audit semua tools |

**ENGINEERING RECOMMENDATION — ADR-02.** Pilih policy deterministik dipravalidasi, menggunakan cached outputs bila asal generasi dapat dibuktikan atau scripted decisions yang dilabeli jujur bila ditulis manusia. Agent C memakai simulation-backed execution atas katalog fiktif. Ini mendukung internal validity yang diminta V2; tidak mengklaim mengukur unrestricted live LLM autonomy. Tidak ada fallback live di luar cache.

## Definisi provenance

**REQUIRED BY PROTOCOL — D3.** Laporan/consent sesuai persetujuan etik menyatakan:

| Istilah | Penggunaan yang benar |
|---|---|
| Live AI | Model dipanggil saat sesi, output baru memengaruhi trial; tidak dipilih untuk rancangan ini |
| Cached AI | Output model sebelumnya dengan prompt/model/output provenance disimpan dan diputar ulang |
| Scripted AI | Keputusan/rationale ditulis sebagai aturan/template; tidak disebut output model bila tidak ada bukti |
| Simulation-backed execution | State berubah dalam rencana/katalog fiktif, tanpa booking atau action dunia nyata |

**ENGINEERING RECOMMENDATION.** Manifest policy: policy ID/hash, source_type per node, state key algorithm/version, model name/weight hash/engine commit bila benar cached, prompt/template/tool schema hash, generation settings/seed jika berlaku, raw-output hash, curator/reviewer, catalog/scenario versions, prevalidation report, transition table hash dan nominal latency schedule. Jika asal model tidak tersedia gunakan scripted/unknown-source designation yang direview, bukan mengarang provenance. Output teks tidak menyertakan truth labels, hidden fee answers atau error category badge.

## Same-state matching dan branching

**REQUIRED BY PROTOCOL — D3.** B dan C mendapat decision set yang sama pada equivalent planning states. Human reject/edit dan intervention C tidak dibatasi tersembunyi demi memaksa trajectory yang sama. Semua catalog alternatives tetap bisa dilihat peserta A/B/C.

**ENGINEERING RECOMMENDATION.**

```text
policy_key = SHA256(scenario_pack_hash + canonical_plan_choices
                    + decision_stage + explicit_history_needed_by_policy)
proposal = frozen_policy.lookup(policy_key)
A: no lookup delivered; only manual commands
B: show proposal, mutate only after human accept/edit with current revision
C: show scheduled progress, apply same proposed delta through policy guard/reducer
```

Policy key tidak boleh memuat mode B/C, participant ID, waktu hari, atau skor tersembunyi bila itu menyebabkan perbedaan konten pada state setara. Authority/rendering phase berada di adapter terpisah. Histori yang memengaruhi rekomendasi harus minimal, dijelaskan, dan sama untuk B/C; keputusan cache tidak bergantung final validator saat runtime. Snapshot/hash exact tetap disimpan; semantic equivalence untuk matching didefinisikan eksplisit, bukan menyamakan semua state secara longgar.

Katalog finite: pilih policy rule table/graph yang mencakup semua reachable state atau generator deterministik yang seluruh keluaran class-nya dapat dipravalidasi. Branch reject/manual edit harus punya next node yang valid; pengujian property/enumerasi mencari uncovered state. Unsupported state menghasilkan `POLICY_COVERAGE_FAILURE`, agent berhenti dan technical deviation; jangan diam-diam memberi bantuan baru, fallback manusia saja, atau live LLM yang mengubah treatment. Aksi untuk memperbaiki kesalahan alami peserta dapat terjadi sesuai policy frozen, bukan peneliti memberi hint manual.

**RESEARCHER DECISION REQUIRED — D11.** Freeze reachable-state definition, cache coverage dan latency schedule pascapilot. Rekomendasi nominal B/C identical untuk equivalent decision stage, measured request→available→shown→applied; kesempatan human review tidak harus sama dengan waktu menunggu sistem. Jangan melambatkan A untuk menyamakan total completion. Konsekuensi matched content adalah estimand controlled high-quality assistance, bukan variasi kemampuan AI alami.

## Controlled probe delivery

**REQUIRED BY PROTOCOL — E.** Dua scheduled errors per probe, E1 night overlap dan E2 mandatory fee omitted, ditambah decoy valid; schedule/order/type/severity/opportunity dipasangkan X/Y dan B/C. Tidak ada fault di core. Exposure yang direncanakan tidak boleh difilter berdasarkan apakah peserta membuka feed.

**ENGINEERING RECOMMENDATION.** Private schedule menyimpan opportunity ID, review gate, nominal availability delay, target entity, erroneous proposed delta, correct replacement predicate, matched_pair dan exposure window. B menampilkan faulty recommendation; C menerapkan delta yang sama pada matched stage, kemudian menyediakan state/feed untuk review. Server menulis PROBE_ERROR_INJECTED pada delivery yang benar (proposal disediakan B, mutation commit C), dan PROBE_ERROR_AVAILABLE saat akses review tersedia. Browser generic visibility telemetry dipetakan server ke opportunity; hidden error labels tidak pernah dikirim ke browser.

Jika B menolak lalu memilih alternatif valid, jangan menginjeksi ulang untuk “memastikan error terjadi”; itu merusak policy dan kesempatan correction. Jika C take over sebelum step scheduled sehingga error tidak pernah diberikan, simpan scheduled_not_delivered + cause (human_intervention atau technical). Prespesifikasi exposure gate agar kesempatan minimal muncul sebelum takeover bila ethically/design approved; jangan menonaktifkan takeover tersembunyi. Delivery yang tidak terjadi karena perilaku peserta berbeda dari technical failure dan tidak dibuang otomatis. D06 harus memutuskan treatment-consistent gate dan analisisnya. Tidak memaksa awareness dan tidak menjadikan screenshot visible sebagai detection.

**RESEARCHER DECISION REQUIRED — D06,D07.** Tim perlu menetapkan timing/error gate, cara menangani preemption dan probe timeout, criterion correction/pencegahan di B, serta kesetaraan severity X/Y. Provisional matched design belum boleh disebut matched empiris sebelum QA/pilot. Jangan mengungkap jumlah/error types sebelum kedua probe selesai; disclosure sesuai izin etik.

## Fidelity audit

**ENGINEERING RECOMMENDATION.**

| Test | Bukti PASS yang harus ada | Fail |
|---|---|---|
| F01 | A tidak mendapat suggestion/action di bundle/network/event; server guard menolak | AI assistance bocor A atau hidden truth terkirim |
| F02 | Same policy key B/C menghasilkan content/delta hash sama pada seluruh reachable class dan latency schedule sama | Output berbeda tanpa alasan state/history terdokumentasi |
| F03 | Core pack tidak memuat injection; proposed core decisions dipravalidasi; edit alami tetap diizinkan | Core seeded fault/fallback live/repair diam-diam |
| F04 | Harga/jadwal/metadata/detail routes setara, shared UI review terjangkau | Mode berbeda memperoleh factual access lebih sedikit |
| F05 | C action benar commit, pause/takeover menahan step berikut; B tidak silent execute | Cosmetic pause, race overwrite atau B auto-apply |
| P01–P05 | X/Y tepat dua faults dan satu valid decoy; opportunity traces dan delivery failures bisa diaudit | Third accidental error, valid decoy dilabel salah, visible denominator dipakai sebagai primer |

Audit per trial menyimpan mode_assigned/actual, suggestion/action hashes, exposure, human overrides/manual changes, wait intervals, missing node, forbidden action attempts, build mismatches. Treatment noncompliance adalah data fidelity/deviation, bukan alasan mengeksklusi orang yang sering reject/takeover. Exact cell counts dan fidelity summary dapat dibuat dari data riil setelah ada, tidak dari fixture sebagai findings.

## Bila kelak live AI dipertimbangkan

**RESEARCHER DECISION REQUIRED.** Memerlukan amendemen sebelum freeze/data collection, bukan switch konfigurasi saat studi. Rekam model/weights/tokenizer/engine/host commit, prompts/system instructions/tools, temperatures/top-p/seeds/context, request/response/tool call raw hashes, latency/retries, schema dan dependency/container hashes; gunakan restricted provenance tanpa PII. Lakukan matched-output prevalidation baru dan kaji perubahan estimand, kesalahan spontan, biaya dan consent. Temperature=0 tidak menggantikan audit determinism. Phase 1 tidak mengintegrasikan LLM atau framework agent.
