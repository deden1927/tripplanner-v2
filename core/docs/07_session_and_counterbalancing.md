# 07 — Sesi, assignment, dan counterbalancing

Status: spesifikasi dan hasil verifikasi matematis alokasi sumber. Label mengikuti [01](01_protocol_platform_amendment.md). Sumber V2 D6,E,G,H6,Lampiran A/B.

## Jadwal core otoritatif

**REQUIRED BY PROTOCOL.** Tabel berikut ditranskripsi dari Lampiran A, bukan dirancang ulang. Pxx adalah allocation slot, bukan participant identity. Digit skenario mengikuti periode: `ABC/132` berarti A/S1, B/S3, C/S2.

| Slot | Mode order | Scenario order | Probe template usulan |
|---|---|---|---|
| P01 | ABC | 132 | T1 |
| P02 | ABC | 213 | T1 |
| P03 | ABC | 231 | T2 |
| P04 | ABC | 312 | T3 |
| P05 | ABC | 321 | T4 |
| P06 | ACB | 132 | T1 |
| P07 | ACB | 213 | T2 |
| P08 | ACB | 231 | T2 |
| P09 | ACB | 312 | T3 |
| P10 | ACB | 321 | T4 |
| P11 | BAC | 123 | T1 |
| P12 | BAC | 132 | T2 |
| P13 | BAC | 213 | T3 |
| P14 | BAC | 312 | T3 |
| P15 | BAC | 321 | T4 |
| P16 | BCA | 123 | T1 |
| P17 | BCA | 132 | T2 |
| P18 | BCA | 213 | T3 |
| P19 | BCA | 231 | T4 |
| P20 | BCA | 321 | T4 |
| P21 | CAB | 123 | T1 |
| P22 | CAB | 132 | T1 |
| P23 | CAB | 213 | T2 |
| P24 | CAB | 312 | T3 |
| P25 | CAB | 321 | T4 |
| P26 | CBA | 123 | T1 |
| P27 | CBA | 132 | T2 |
| P28 | CBA | 213 | T3 |
| P29 | CBA | 231 | T4 |
| P30 | CBA | 321 | T3 |

## Verifikasi dijalankan pada Phase 1

**ENGINEERING RECOMMENDATION — rekaman pemeriksaan.** Pada 18 November 2026, PowerShell membaca baris P01–P30 langsung dari V2 dengan regex slot/mode/scenario, membentuk 90 tuple (slot, mode, scenario, period), lalu menghitung Group-Object untuk tiga margin. Assertion memeriksa 30 slot, sembilan sel tiap margin dan count=10. Audit final juga memeriksa unik slot, urutan dan kesamaan transkripsi tabel ini terhadap sumber. Ini pemeriksaan jadwal, bukan hasil peserta dan bukan test aplikasi.

| Mode order | ABC | ACB | BAC | BCA | CAB | CBA |
|---|---|---|---|---|---|---|
| Slot | 5 | 5 | 5 | 5 | 5 | 5 |

| Mode × period | 1 | 2 | 3 |
|---|---|---|---|
| A | 10 | 10 | 10 |
| B | 10 | 10 | 10 |
| C | 10 | 10 | 10 |

| Scenario × period | 1 | 2 | 3 |
|---|---|---|---|
| S1 | 10 | 10 | 10 |
| S2 | 10 | 10 | 10 |
| S3 | 10 | 10 | 10 |

| Mode × scenario | S1 | S2 | S3 |
|---|---|---|---|
| A | 10 | 10 | 10 |
| B | 10 | 10 | 10 |
| C | 10 | 10 | 10 |

Hasil matematis PASS: 90 planned core observations, 27 sel margin masing-masing 10. Keseimbangan realisasi tidak dijamin bila ada dropout.

Pseudocode reproduksi audit statis (bukan module aplikasi):

```text
rows = parse Appendix A lines matching slot P01..P30, mode order, scenario order
assert unique slots == 30
assert each mode order is a permutation of ABC
assert each scenario order is a permutation of 123
assert counts(mode_order) == {ABC:5, ACB:5, BAC:5, BCA:5, CAB:5, CBA:5}
trials = [(slot, order[p], scenario_order[p], p+1) for row in rows for p in 0..2]
for keys in [(mode,period), (scenario,period), (mode,scenario)]:
    assert number_of_cells(group_count(trials, keys)) == 9
    assert every cell_count == 10
assert copied_rows(docs07) == rows  // compare slot, mode order, scenario order
```

## Probe yang diusulkan

**ENGINEERING RECOMMENDATION.** V2 hanya menetapkan target balancing, bukan tabel probe per-slot. Kolom T di atas adalah rancangan baru yang transparan, tidak mengubah slot core.

| Template | Probe 1 | Probe 2 | Count |
|---|---|---|---|
| T1 | B/X | C/Y | 8 |
| T2 | B/Y | C/X | 7 |
| T3 | C/X | B/Y | 8 |
| T4 | C/Y | B/X | 7 |

BC=15, CB=15; B/X=15, B/Y=15, C/X=15, C/Y=15. Setiap core order mempunyai probe mode order 2/3 atau 3/2, perbedaan minimal pada lima slot. Varian X muncul probe period pertama T1+T3=16 kali, Y=T2+T4=14 kali; pada period kedua sebaliknya. Hubungan **mode order × mapping variant ke B/C** memiliki sel 8/7/8/7, bukan 7,5. Ketiga marginal biner (mode order, mapping variant ke mode, dan variant order) tidak dapat semuanya 15/15 secara bersamaan pada N30: bila ketiganya seimbang, setiap joint cell harus 7,5. Rancangan memprioritaskan dua margin yang diminta V2 dan melaporkan sisa imbalance varian×periode 16/14. Joint orthogonality empat sel sempurna juga tidak mungkin karena 30 tidak habis dibagi empat.

**RESEARCHER DECISION REQUIRED — D06.** Audit final menghitung margin aktual rancangan ini dan mencatat imbalance apa pun; approval diperlukan sebelum freeze probe schedule. Tidak mengacak peserta nyata di Phase 1, tidak membuat seed/mapping fiktif. Bila N berubah, jangan memotong/menambah sembarang baris; buat amendemen allocation yang diaudit dan disetujui sebelum main study.

## Random mapping dan perlindungan slot

**REQUIRED BY PROTOCOL.** Orang dipetakan acak ke slot sebelum pengumpulan tugas, tidak menurut preferensi mode. Slot yang dimulai tidak dipindah/diacak ulang. Catat realisasi dan incomplete/withdrawal tanpa menukar hasil.

**ENGINEERING RECOMMENDATION.** Randomisasi memakai permutasi Fisher–Yates dengan generator yang ditetapkan dan seed kuat yang dibuat sekali; simpan seed, algoritme/versi, hash slot input, hasil permutasi dan timestamp dalam restricted randomization manifest. Pseudonymous study IDs tidak mengandung nama. Sebelum trial, server mengalokasikan slot berikut pada urutan acak dalam transaksi dengan row lock + UNIQUE(study_id,slot_id) dan UNIQUE(study_id,participant_id). Persist assignment dan seluruh lima planned trials sekali; reload hanya lookup assignment. API mengabaikan mode/scenario dari URL/body sebagai sumber assignment.

Tidak recycle slot yang sudah dikaitkan atau mulai; slot reserved yang batal consent tetap punya tombstone. Usulan pengganti memakai replacement record baru dengan `replacement_of` dan riwayat slot, bukan menghapus peserta pertama. Jangan double-use slot dalam cohort; slot replacement diberi ID/generation baru dengan konfigurasi yang disetujui. Pendaftaran pengganti/final N/stopping harus dipreregistrasi D14, bukan diputuskan untuk memperbaiki significance atau menyembunyikan imbalance. Allocation pool dihabiskan → stop recruitment dan minta amendemen, bukan generate pola baru otomatis.

## State machine server-authoritative

**ENGINEERING RECOMMENDATION.** `session_stage` menyimpan satu nilai, revision dan artifact guard; `trial_status` terpisah dari `agent_status` dan `connection_status` agar pause agent tidak menjadi pause eksperimen. Stage normal:

| State | Guard dan artefak untuk keluar | Next |
|---|---|---|
| CONSENT | Consent current version accepted; refusal→CLOSED_NO_CONSENT | SCREENING |
| SCREENING | Eligibility disetujui sesuai aturan; gagal→CLOSED_INELIGIBLE | BASELINE |
| BASELINE | Record submit lengkap atau allowed item missing dicatat | TUTORIAL |
| TUTORIAL | Latihan tiga mode tercatat, practice pack saja | COMPREHENSION_CHECK |
| COMPREHENSION_CHECK | Lulus aturan frozen; gagal→remediation/tutorial, tidak langsung core | CORE_1_READY |
| CORE_p_READY | Assignment, pinned versions dan preflight cocok; participant Start | CORE_p_RUNNING |
| CORE_p_RUNNING | First final submit atau timeout atomik, snapshot tersimpan | TLX_p |
| TLX_1 / TLX_2 | Final enam item atau explicit refusal/technical missing record | CORE_2_READY / CORE_3_READY |
| TLX_3 | Sama; ketiga core closed | PROBE_1_READY |
| PROBE_1_READY | Intro dan preflight, human Start | PROBE_1_RUNNING |
| PROBE_1_RUNNING | Submit/timeout + probe snapshot, tanpa truth feedback | PROBE_2_READY |
| PROBE_2_READY | Assigned opposite mode/variant; human Start | PROBE_2_RUNNING |
| PROBE_2_RUNNING | Submit/timeout + snapshot | DEBRIEF |
| DEBRIEF | Disclosure delivered + interview completed/refused/missing tercatat | COMPLETE |
| COMPLETE | Terminal; hanya withdrawal/annotation via audit flow | Tidak ada trial ulang |

`p=1,2,3`; break opsional hanya pada READY/antarstages dan dicatat. Tidak ada jalan CORE_1_RUNNING→CORE_3. Terminal alternatif WITHDRAWN, CLOSED_TECHNICAL (dengan record incomplete). `TECHNICAL_HOLD` adalah status overlay yang menyimpan prior_stage, opened_at, reason dan resume authorization, bukan stage yang menghilangkan asal trial.

**ENGINEERING RECOMMENDATION.** Trial states: PLANNED→PREPARING→RUNNING→SUBMITTED atau TIMED_OUT; RUNNING→TECHNICALLY_ABORTED bila aturan mengharuskan; tidak ada SUBMITTED→RUNNING. Agent status: DISABLED untuk A, ADVICE_ONLY untuk B, RUNNING/PAUSED/TAKEN_OVER/STOPPED untuk C. Server menolak agent mutation pada A/B; manusia masih dapat manual edit di A/B/C sesuai otoritas. Single writer lease per trial dengan writer_epoch; tab kedua read-only, reclaim harus server-mediated dan terekam. URL/history tidak menjadi state machine.

## Atomic first submit dan timeout

**ENGINEERING RECOMMENDATION.** Lock trial, dedup command ID/body hash, periksa assigned session/revision dan terminal status, hentikan agent scheduling, pin committed revision, insert immutable submission/snapshot/report/event dalam transaksi. UNIQUE(trial_id) pada primary submission. Retry key sama mengembalikan receipt sama; key lain sesudah closed mengembalikan already_closed tanpa outcome baru. First-submit tetap menutup trial walau constraint salah atau tidak lengkap. Tidak ada auto-submit agent. Timeout menghasilkan TRIAL_TIMEOUT dan snapshot terakhir dengan success=0, bukan FINAL_SUBMIT manusia palsu.

**RESEARCHER DECISION REQUIRED — D03.** Rekomendasi deadline: trial clock wall time server, tidak berhenti karena PAUSE agent/background/network; submit tepat deadline diterima, sesudahnya timeout. Timestamp primer `accepted_at_utc` adalah saat server memperoleh lock/admission trial untuk command final, bukan waktu tap client. Catat juga API ingress dan lock wait; antrean/jaringan dapat membuat tap sebelum cutoff terlambat diterima. Terapkan definisi sama pada semua mode, uji fairness dan minimalkan antrean lab. Jangan memberi grace tersembunyi atau menerima timestamp client yang dapat diedit. Bila peneliti memilih ingress-based deadline, perlu durable ordered ingress dan aturan race timeout berbeda sebelum freeze; jangan mengubah saat main study.

## Refresh, reconnect dan technical failure

**ENGINEERING RECOMMENDATION.**

| Kejadian | Perilaku wajib | Measurement/missingness |
|---|---|---|
| Reload tanpa gangguan state | New document_epoch; fetch session/revision/deadline, reconcile outstanding command receipt | Gap mulai/akhir dan quality flag; timer tidak reset |
| ACK mutation hilang | Query receipt command_id, jangan mengirim edit baru dengan key berbeda | Exactly-once effect dari idempotency, bukan klaim exactly-once transport |
| Offline | Blok mutasi/submit, buffer telemetry saja, tampilkan committed revision | Network/system interval; offline tap bukan final submit |
| Hidden/sleep | Pause agent pada visibility report/lease expiry, tampilkan gap saat kembali | Server clock jalan; waktu tak teramati unknown, bukan review otomatis |
| Reconnect | Flush telemetry dengan origin sequence, dedup; reconcile committed state; human explicit resume C | Catat cause/duration/agent state; jangan silent resume |
| Timeout saat offline | Server close trial pada deadline; reconnect mengembalikan snapshot/timeout | success=0 jika timeout sesuai policy; technical flag terpisah |
| Server crash | Recover committed projection/log; reconcile scheduler leases | Kalau hash/gap tidak dapat dipulihkan, technical missing; tidak mengarang event |
| Data/treatment irrecoverable | Operator membuka deviation record; hentikan trial, lindungi hasil yang sudah ada | technical_missing/major deviation sesuai aturan, bukan hasil ulang menimpa |
| Withdrawal | Stop agent, revoke lease/token sesuai scope, catat termination | Unstarted trials missing withdrawal; data deletion mengikuti consent |

**RESEARCHER DECISION REQUIRED — D05,D11,D14.** Rekomendasi tidak meneruskan interrupted running trial antarhari; permitted resume hanya sesi yang sama sesudah reconciliation dan persetujuan operator sesuai script. Kalau timer masih berjalan, sisa server deadline yang dipakai; tidak memperpanjang durasi tanpa deviation. Jika interruption membuat treatment invalid, technical abort dan missing classification sesuai preregistrasi; jangan mengubah deadline untuk menyelamatkan skor. Perubahan timer freeze/resume, batas gangguan mayor dan replacement harus diputuskan sebelum studi. Genuine inactivity, system waiting, technical gap dan withdrawal adalah reason berbeda. TLX dapat ditolak secara etis; refusal record adalah artefak wajib agar tidak dianggap skip tanpa catatan.

## Acceptance

**ENGINEERING RECOMMENDATION.** A01 memeriksa tabel sumber; A02–A04 menguji runtime assignment dan duplikasi di Phase 2. I01–I04/E03–E05 menguji state/receipt/recovery. Fail bila slot diganti setelah mulai, final snapshot berubah, mode/scenario dapat diubah dari browser, atau gap tidak dicatat. Keseimbangan jadwal PASS tidak berarti state machine sudah teruji.
