# PROTOKOL PENELITIAN REVISI V2
## Human–AI Task Delegation: Experimental Protocol, Validity Controls, and Publication Roadmap

**Status:** rancangan metodologi yang DIREKOMENDASIKAN, belum dilaksanakan, belum menghasilkan temuan empiris.  
**Tanggal penyusunan:** 18 November 2026.  
**Basis:** `Presentasi_Research Proposal Defense_6025252011_6025232025_Aldi_Deden_V1.pdf` (21 halaman; proposal 20 Oktober 2026).  
**Target:** empirical full paper konferensi HCI / Human–AI Interaction yang memiliki rekam publikasi terindeks; kecocokan venue, call for papers, dan status indeks pada edisi target tetap perlu diverifikasi.  
**Tujuan dokumen:** menjadi *single source of truth* untuk revisi slide, implementasi TripPlanner, pilot, pre-registration, pengumpulan data, analisis, dan penulisan paper.

> **PENTING — BATAS KLAIM:** Semua angka yang menyatakan *rencana* (misalnya N=30, dua probe, lima constraint, alokasi sesi) bukan hasil eksperimen. Jangan menulis kalimat “metode terbukti unggul”, “signifikan”, atau “lebih baik daripada SOTA” sampai hasil data benar-benar diperoleh dan dianalisis. Tidak ada jaminan paper diterima konferensi.

---

# A. RINGKASAN KEPUTUSAN: APA YANG DIUBAH DAN MENGAPA

## A1. Putusan desain paling penting

**Pisahkan dua pertanyaan kausal yang berbeda:**

1. **Core experiment (A, B, C; tiga tugas lengkap):** bandingkan tingkat delegasi pada tugas perencanaan yang sama-sama memiliki **lingkungan, katalog, lima hard constraints, durasi, informasi, dan keluaran AI yang terkendali**. Pada core task **TIDAK dilakukan injeksi kesalahan buatan yang hanya muncul pada B/C**. Kesalahan manusia yang terjadi secara alamiah tetap dicatat. Berikan AI action/recommendation set yang telah diverifikasi sebagai valid dalam core task; ini mengurangi gangguan kualitas AI antarkondisi tetapi harus diakui menguji *delegation under controlled AI assistance*.
2. **Oversight challenge (B dan C; dua probe singkat tambahan):** tampilkan kesalahan terkontrol yang **dicocokkan dari sisi jenis, severitas, titik kesempatan review, dan batas waktu**. Probe digunakan khusus untuk menganalisis *error detection, correction, undetected escape,* dan *recovery burden*. **Jangan gabungkan skor probe dengan verified success core A–B–C.**

**Alasan:** slide awal mengusulkan injeksi kesalahan pada B/C (halaman 12) bersamaan dengan perbandingan verified task success A–B–C (halaman 6 dan 15). Jika kedua protokol digabung dalam satu analisis, performa yang lebih buruk pada B/C dapat disebabkan oleh paparan kesalahan eksogen, bukan oleh delegasi. Pemisahan eksperimen menghilangkan confounding tersebut dari estimasi core A–B–C, walaupun probe B/C masih mempelajari *delegation policy* sebagai satu paket otoritas dan affordance UI (bukan komponen murni yang sepenuhnya terisolasi).

## A2. Keputusan lain

| Elemen | Pada slide awal | Versi rekomendasi V2 | Alasan validitas |
|---|---|---|---|
| RQ | Satu RQ lebar | RQ1 performance/workload; RQ2 B-vs-C oversight; RQ3 explanation of behavior | Klaim dan outcome lebih sejajar |
| Experimental unit | 3 kondisi × 3 varian | Satu peserta = 3 *core trials* (A,B,C) + 2 *oversight probes* (B,C) | Hasil core tidak terkontaminasi injeksi B/C |
| Counterbalance | 5 urutan (CBA hilang) | 6 urutan: ABC, ACB, BAC, BCA, CAB, CBA | Kontrol order/carryover |
| Rotasi skenario | Belum operasional | Jadwal N=30, scenario × period × mode seimbang; lihat Lampiran A | Mengurangi bias kesulitan skenario |
| N | 30 target | N=30 target awal, dikonfirmasi dengan pilot dan sensitivity/power simulation; alternatif N=36+ | Jangan menyebut 30 *pasti* cukup |
| Core AI | Qwen3/Ollama + LangGraph (usulan) | Output, tools, policy, engine, dan latensi dibekukan/direkam | Mengendalikan variasi kualitas AI |
| Error | Kesalahan perjalanan malam & biaya terlewat pada B/C | Dua tipe tersebut di **probe khusus**, plus satu opsi valid sebagai decoy | Mengukur false-positive review dan ability to recover |
| Workload | NASA-TLX sesudah tiap kondisi | Raw NASA-TLX sesudah **masing-masing core trial**, versi/arah skor dibekukan | Menghindari pengukuran ambigu |
| Qualitative | Debrief umum | Wawancara terstruktur + kerangka coding + integrasi dengan event log | Menjelaskan *mengapa* efek terjadi |
| Primary success | Biner 5 constraint + tepat waktu | Pertahankan biner sebagai primer core; tambahkan skor 0–5 sebagai sekunder dan cek ceiling effect | Mencegah luaran biner terlalu miskin |
| Statistik | Mixed models + fallback | Definisikan model, asumsi, fallback, multiplicity, cluster, missing data, effect size, dan CI SEBELUM studi | Menghindari analisis opportunistic |

---

# B. POSISI PENELITIAN DAN RESEARCH GAP

## B1. Masalah dasar

Semakin besar otoritas agent AI, semakin sedikit aksi manual yang diperlukan. Namun demikian, pengurangan aksi manual tidak menjamin bahwa pengguna mengalami workload lebih rendah atau rencana akhir memenuhi batasan. Pekerjaan dapat bergeser dari *execution* menuju *monitoring, verification,* dan *recovery*. Penelitian ini mengukur trade-off tersebut pada workflow TripPlanner multi-step dengan validator yang objektif.

**Bukan novelty:** “membandingkan human-led, collaborative, agent-led”; membuat prototype TripPlanner; menerapkan NASA-TLX; atau memakai LLM/agent framework. Semua itu adalah pilihan desain/studi, bukan kontribusi otomatis.

**Kandidat novelty yang pantas diuji:** *verified outcomes* dan pembagian overhead yang eksplisit (manual execution vs review vs recovery) di bawah kebijakan delegasi yang dikontrol; serta efek delegasi terhadap kemampuan pengguna menangkap dan memulihkan *known injected errors*. Klaim bahwa kombinasi tertentu belum pernah dikaji harus dikonfirmasi melalui literature review yang lengkap, bukan sekadar matriks tanda centang.

## B2. Literatur yang HARUS dimasukkan ke SOTA dan dibandingkan dengan presisi

- Hemmer et al. (2023), “Human-AI Collaboration: The Effect of AI Delegation on Human Task Performance and Task Satisfaction”, IUI. DOI: https://doi.org/10.1145/3581641.3584052 — **delegation telah diteliti secara eksperimen**; jangan klaim delegasi itu sendiri baru.
- He, Demartini, & Gadiraju (2025), “Plan-Then-Execute: An Empirical Study of User Trust and Team Performance When Using LLM Agents As A Daily Assistant”, CHI. DOI: https://doi.org/10.1145/3706598.3713218 — relevan untuk user involvement pada plan dan execution.
- Zhou et al. (2026), “When Should Users Check? Modeling Confirmation Frequency in Multi-Step Agentic AI Tasks”, CHI. DOI: https://doi.org/10.1145/3772318.3790655 — relevan untuk titik pemeriksaan, verification, dan recovery effort.
- Artikel lain di slide: Vaccaro et al. (2024), Göndöcs et al. (2025), Schemmer et al. (2023), CowPilot, serta preprint CowCorpus/Magentic-UI, tetap dipertimbangkan setelah verifikasi artikel primer dan jenis publikasinya.

**Tugas literature audit sebelum submit:** minimal periksa definisi delegation, bentuk task, autonomous action, user correction opportunity, jenis induced error, outcome objective, workload measure, konteks sampel, dan confounds. Jangan menandai simbol ✓/— hanya dari abstract; rekam halaman/section bukti paper.

## B3. Kandidat judul (hindari klaim berlebihan)

**Recommended:** “Does More AI Autonomy Reduce Human Work? Delegation, Oversight Burden, and Error Recovery in Multi-Step Planning”

Alternatif yang lebih empiris: “Delegation–Oversight Trade-offs in Multi-Step Human–AI Planning: A Controlled Within-Subjects Study”.

Saran: hilangkan kata *explorative* dalam judul bila tujuan inferensial memang sudah memiliki hipotesis yang diprespesifikasi, atau gunakan kata *exploratory* secara tepat ketika sebagian besar analisisnya bersifat eksploratif.

---

# C. RESEARCH QUESTIONS, ESTIMANDS, DAN HIPOTESIS

## C1. RQ revisi

- **RQ1 (core A–B–C):** How do delegation levels affect objectively verified task success, subjective workload, and task efficiency in comparable multi-step planning tasks?
- **RQ2 (oversight B–C):** How does delegation authority affect users’ detection and correction of matched AI errors, and the human cost of recovery?
- **RQ3 (mechanism):** What interaction behaviors and participant explanations account for differences in effort allocation, error detection, and recovery across delegation modes?

## C2. Estimand: apa yang boleh disimpulkan?

**Estimand E1:** efek kebijakan interaksi mode A vs B vs C terhadap *probability of verified core success* pada **skenario fiktif, populasi partisipan penelitian, tutorial, interface, dan model/AI output yang dikontrol**. Ini adalah efek mode sebagai *paket UI + authority + automation*, bukan efek “AI autonomy murni” terlepas dari antarmuka.

**Estimand E2:** perbedaan skor *perceived workload* yang dilaporkan peserta setelah core trial A/B/C.

**Estimand E3:** efek kebijakan B vs C terhadap peluang *corrected-before-submit* pada *matched injected errors* di probe, dengan unit analisis peserta dan error opportunities berulang dalam peserta.

**Keterbatasan generalisasi sejak awal:** satu domain (trip planning), katalog fiktif, prototype Android, peserta terbatas, AI yang dibekukan, serta tugas berdurasi singkat. Hasil tidak otomatis menggeneralisasi agent dunia nyata, keputusan berisiko tinggi, atau sistem produktif yang berubah secara dinamis.

## C3. Hipotesis konfirmatori yang realistis

- **H1a (core):** setidaknya ada perbedaan *verified success* di antara A, B, C (omnibus dua-arah; tidak memaksakan siapa yang unggul).
- **H1b (core):** setidaknya ada perbedaan *Raw NASA-TLX* di antara A, B, C (omnibus dua-arah).
- **H2 (oversight):** laju error yang berhasil dikoreksi sebelum finalisasi berbeda antara B dan C. **Dua-arah sebagai default**; apabila ingin directional B>C, perlu justifikasi teori yang jelas dan didaftarkan sebelum studi.

**Outcomes penjelas, bukan klaim konfirmatori otomatis:** manual action count C<B; median review time; completion time; false alarms; mismatch subjective success vs verified success; trust dan perceived control (hanya jika instrumen teruji sesuai konstruk).

**Mengapa bukan H1 manual actions?** Karena C memang dikonfigurasi untuk mengeksekusi tindakan otomatis, lebih sedikit aksi manual bisa menjadi *manipulation check* yang mudah dipastikan oleh desain, bukan temuan kontribusi ilmiah yang tajam.

---

# D. DESAIN EKSPERIMEN CORE: A, B, C

## D1. Tipe studi, unit, sampel

- **Design:** repeated-measures / within-subjects dengan 3 mode dan 3 varian skenario.
- **Setiap partisipan:** menjalankan A, B, C masing-masing tepat satu kali pada core experiment; setiap core trial menggunakan satu dari S1, S2, S3 (tanpa pengulangan skenario pada peserta yang sama).
- **Target awal:** N=30 orang yang menyelesaikan ketiga core trial; masing-masing 10 kali per sel mode–skenario, berdasarkan jadwal Lampiran A.
- **Total core trial jika lengkap:** 30×3 = 90; total probe jika lengkap: 30×2 = 60; bukan 150 partisipan independen.
- **Penentuan N final:** pilot (bukan bagian analisis konfirmatori) + simulasi power/sensitivity yang memperhitungkan korelasi repeated measures dan probabilitas success; jika efek penting tidak dapat dideteksi secara memadai, pertimbangkan perbesaran sampel N=36/48/60 atau laporan studi sebagai estimasi eksploratif tanpa overclaim.
- **Inclusion (usulan):** usia ≥18 tahun, dapat memahami instruksi bahasa Indonesia, pengalaman dasar memakai smartphone. Rekam pengalaman menggunakan AI assistant dan pengalaman merencanakan perjalanan sebagai kovariat deskriptif pra-perlakuan; jangan mengubah kriteria pasca-rekrutmen.
- **Exclusion pra-registrasi:** tidak memberikan consent; tidak menyelesaikan tutorial minimal; masalah teknis yang dibuktikan log sehingga perlakuan tidak dapat diberikan. Jangan mengeksklusi peserta berdasarkan hasil buruk, lama pengerjaan, kepercayaan pada AI, atau kesalahan yang dibuat.
- **Pilot:** 5–8 orang di luar sampel konfirmatori. Setiap perubahan setelah pilot didokumentasikan, dibekukan, dan dilakukan sebelum merekrut sampel utama.

## D2. Operasionalisasi tiga mode

| Parameter yang dikendalikan | A: Human-led | B: Collaborative | C: Agent-led |
|---|---|---|---|
| Katalog pilihan, harga, waktu, kriteria | Sama | Sama | Sama |
| Lima constraint & batas waktu | Sama | Sama | Sama |
| Informasi yang tersedia untuk final check | Setara | Setara | Setara |
| Siapa menghasilkan usulan | Manusia | AI | AI |
| Siapa mengeksekusi pilihan | Manusia | Manusia dengan accept/reject/edit | Agent melakukan perubahan state |
| Otoritas final | Manusia | Manusia | Manusia melalui review, correction, pause/takeover |
| Bantuan AI | Tidak ada | Rekomendasi yang harus disetujui | Agen bertindak; pengguna dapat campur tangan |
| Paired AI policy | N/A | Sama dengan C pada state yang sama | Sama dengan B pada state yang sama |
| Validator akhir | Sama, **tersembunyi dari peserta** sebelum submit | Sama | Sama |
| Logging events | Sama detailnya | Sama detailnya | Sama detailnya |

**Definisi otoritas yang wajib dibekukan:** Apakah mode C dapat auto-submit? **Rekomendasi: TIDAK**. Semua mode harus memiliki tombol *Submit final plan* oleh manusia. Dengan demikian skor verified success tidak bercampur dengan perbedaan kewenangan submit; mode C tetap agent-led pada pemilihan dan eksekusi rencana. Jika auto-submit adalah bagian esensial agent-led, desain dan estimand harus direvisi serta dinyatakan terpisah.

**Manipulation fidelity:** setiap core trial harus benar-benar menampilkan mode yang ditetapkan. Rekam `mode_assigned`, `suggestion_shown`, `agent_step_executed`, `human_override`, `human_manual_change`, dan kasus mode tidak berjalan karena error teknis. Mode A tidak boleh diam-diam menerima AI suggestions.

## D3. Kontrol kualitas AI / agent (yang disarankan)

1. Gunakan **satu** konfigurasi yang sama: model, versi, prompt dasar, tools, policy, katalog, dan aturan yang tidak diubah antarpartisipan.
2. Untuk *core experiment*, siapkan respons AI **yang telah dipra-validasi** (state-specific decisions / cached trajectories) sehingga B dan C mendapat rekomendasi/tindakan yang sama untuk state setara. *Temperature=0 saja tidak menjamin bitwise determinism.*
3. B dapat menerima/menolak/mengedit, C dapat pause/correct/takeover; jangan membatasi salah satu mode secara tersembunyi.
4. Semua calon opsi yang valid maupun distraktor tersedia pada ketiga mode. Jangan membuat AI memiliki katalog tersembunyi yang tidak bisa diakses A.
5. Jika ingin menggunakan Qwen3/Ollama/LangGraph sebagaimana slide halaman 19, gunakan mereka sebagai *implementation option*, bukan novelty. Catat hash model, commit, prompt, seed bila berlaku, tool schema, device, network, dan log output. Untuk studi internal validity tinggi, pertimbangkan state machine yang membungkus atau memutar ulang hasil AI yang dibekukan.
6. **Tegaskan di paper** apakah AI sepenuhnya live, scripted, cached, semi-scripted, atau simulation-backed. Jangan menyebut scripted agent sebagai autonomous LLM agent tanpa kualifikasi.
7. Ukur agent latency dan UI rendering delay; jika berbeda signifikan antarmode, pisahkan *system waiting time* dari *active human time* dan laporkan keduanya.

## D4. Penyelarasan tiga skenario

Pertahankan konsep slide halaman 9/17: keluarga 4 orang (2 dewasa, 1 anak, 1 lansia) dan 5 constraint. Semua destinasi dan katalog bersifat fiktif.

### Template skenario yang dibekukan

- S1, S2, S3 wajib memiliki jumlah langkah, transport alternatives, hotel alternatives, aktivitas, komponen biaya, dan jumlah distraktor yang **setara** (ditetapkan melalui data-spec dan pilot).
- **Constraint C1:** total seluruh biaya (transport + hotel + activities + meals + mandatory fees) ≤ Rp9.000.000; nilai diambil dari integer rupiah, tidak dari teks bebas.
- **C2:** waktu kembali keluarga ≤ 18:00 hari kembali yang tertulis pada skenario; tanggal/jam ditetapkan secara eksplisit pada JSON masing-masing.
- **C3:** tidak ada segmen perjalanan malam dengan interval waktu yang beririsan dengan 19:00–06:00 waktu lokal. Gunakan definisi ini secara konsisten untuk semua mode.
- **C4:** hotel memenuhi `(has_lift == true OR ground_floor_room == true)` dan kapasitas keluarga sesuai.
- **C5:** setiap pilihan makan memenuhi pantangan yang dinyatakan; gunakan metadata allergen/restriction yang eksplisit dan jangan mengandalkan interpretasi bebas teks.

> **Penting:** Angka jam malam dan jam kembali di atas adalah **usulan operasional baru** agar validator tidak ambigu, bukan angka asli pada slide. Konfirmasikan bersama tim sebelum membekukan skenario. Batas anggaran Rp9 juta mengikuti contoh slide halaman 17.

**Equivalent difficulty bukan berarti hanya menyamakan anggaran.** Buktikan kesetaraan minimal dengan perbandingan: banyak kandidat valid per kategori, jumlah langkah untuk solusi optimal/sederhana, rate kesalahan pada pilot, durasi pilot, dan tingkat kebingungan pada instruksi. Jika S3 jauh lebih sulit, perbaiki S3 sebelum main study; jangan menyesuaikan setelah melihat efek main study.

### Validator — perilaku wajib

- Validator otomatis deterministik, sepenuhnya terpisah dari policy AI dan UI treatment.
- Parser data memakai ID pilihan dan metadata, bukan LLM judgement.
- Test unit mencakup boundary cases (tepat Rp9 juta; pulang tepat 18:00; perjalanan menyentuh jam 19:00; lift OR lantai dasar; satu menu yang melanggar).
- Validator versi/hash dibekukan sebelum eksperimen utama.
- **Tidak memberikan jawaban benar atau feedback validasi otomatis sebelum first final submit**, kecuali jika *checking affordance* eksplisit disetarakan di seluruh mode. Semua peserta tetap boleh memeriksa informasi manual.
- Outcome awal dicatat pada **first final submit** (tidak boleh melakukan retry berbasis feedback validator). Hasil submit dapat ditunjukkan setelah data first-submit tercatat, tetapi tidak untuk mengubah nilai primer.

## D5. Manipulasi dan pencatatan kondisi

- Main task tidak mengandung *deliberately seeded AI error* yang hanya dialami B/C.
- Manusia masih boleh menghasilkan kesalahan alami dalam A/B/C; catat bentuk error tanpa mengubah trial.
- Output bantuan AI core didesain untuk mencapai solusi benar dan tersedia secara setara bagi B/C; klaim hasil terbatas pada AI bantuan yang berkualitas terkendali.
- Jangan gunakan *post-hoc* filter hanya pada peserta yang menerima saran atau aktif melakukan review untuk estimand mode yang diacak.

## D6. Randomisasi, counterbalancing, alokasi

Gunakan **keenam** urutan mode: `ABC`, `ACB`, `BAC`, `BCA`, `CAB`, `CBA`, masing-masing 5 peserta bila N=30. Mode setiap posisi akan muncul 10 kali. Skenario menggunakan `123`, `132`, `213`, `231`, `312`, `321` dengan alokasi yang secara bersamaan menyeimbangkan:

- setiap mode A/B/C × skenario S1/S2/S3: **10 trial**;
- setiap skenario S1/S2/S3 × posisi 1/2/3: **10 trial**;
- setiap mode A/B/C × posisi 1/2/3: **10 trial**.

**Jadwal lengkap untuk peserta P01–P30 di Lampiran A.** *Mapping* harus dibuat **sebelum** pengumpulan data, diacak ID peserta terhadap slot jadwal (tanpa mengubah sifat seimbang). Hindari memilih urutan berdasarkan preferensi peserta. Jika drop-out terjadi, jangan menukar hasil atau mengalokasikan ulang kondisi peserta yang sudah dimulai; laporkan final cell counts.

## D7. Standardisasi instruksi dan sesi

- Instruksi tugas menggunakan script yang sama, dengan variasi kalimat hanya untuk menjelaskan cara operasi A/B/C.
- Tutorial seluruh mode menggunakan skenario latihan yang **tidak** muncul pada S1–S3.
- Operator tidak membantu peserta menyelesaikan constraints; pertanyaan antarmuka dijawab berdasarkan FAQ standar yang tersedia untuk semua peserta.
- Semua fitur dan data tersedia offline/lokal bila memungkinkan; tidak ada pemesanan nyata, pembayaran, atau integrasi eksternal.
- Batas waktu core per task diputuskan setelah pilot, **sama untuk ketiga mode**. Pilot dipakai mengkalibrasi misalnya 12–15 menit; jangan mengubah timer setelah main study dimulai.
- Laporkan resolusi perangkat, OS, refresh rate bila relevan, ukuran layar, input mechanism, serta kondisi jaringan/latency.
- Boleh istirahat singkat antartrial; tawarkan istirahat secara konsisten; log durasi.

---

# E. OVERSIGHT CHALLENGE: PROBE KHUSUS B VS C

## E1. Mengapa probe terpisah?

Core A–B–C mengestimasi manfaat delegasi dalam workflow setara tanpa *fault injection* yang hanya mengenai sebagian mode. Probe B–C mengestimasi mekanisme monitoring/correction ketika kesalahan **sengaja** muncul. Kedua hasil menjawab RQ berbeda dan **tidak boleh dipool sebagai satu success rate**.

## E2. Desain probe

- **2 probe per partisipan:** satu B dan satu C, masing-masing 5–7 menit target pilot (bukan angka final).
- **Urutan probe** B→C vs C→B dibagi mendekati/setepat mungkin 15:15 pada N30. Probe dilakukan **setelah ketiga core task**, sehingga injeksi error tidak mengubah outcome core.
- **Konten mini-skenario berbeda** pada dua probe untuk mengurangi *exact answer memorization*. Buat dua varian P-X/P-Y dan rotasikan penugasannya ke B/C.
- **Setiap probe** memuat 2 kesalahan nyata yang diinjeksi: E1 = transport melintasi rentang perjalanan malam, E2 = biaya wajib yang tidak dimasukkan ke estimasi total. Gunakan opsi, angka, dan rute berbeda antarpasangan probe tetapi severitas serupa.
- Sisipkan setidaknya **satu keputusan yang sebenarnya benar** sebagai decoy/negative opportunity, tanpa menyatakan mana yang salah/benar. Ini memberi denominator untuk false alarms.
- **B:** rekomendasi AI berisi 2 kesalahan yang harus disetujui/ditolak/diperbaiki manusia.
- **C:** langkah agent telah mengubah rencana dengan 2 kesalahan; pengguna dapat memantau, membuka detail, pause, correct, takeover. Langkah disampaikan dalam activity feed dan state plan yang dapat diperiksa.
- Semua pengguna memiliki *information access* setara untuk meninjau price, travel timeline, hotel, dan meals. **Jangan memberi tanda error merah otomatis pada salah satu mode**.
- **Titik error, urutan, besarnya dampak, durasi kesempatan review, dan jenis informasi yang tersedia** dicocokkan semaksimal mungkin. Perbedaan di mana error muncul (recommendation vs executed state) merupakan bagian yang melekat pada perlakuan, dilaporkan sebagai keterbatasan identifikasi kausal.

## E3. Perincian outcome dan denominator

| Metric | Definisi programatik | Unit / peringatan |
|---|---|---|
| Scheduled error opportunity | Error E1/E2 yang ditetapkan untuk probe | 2 per probe |
| Error displayed / visible | UI merekam bahwa keputusan error ditampilkan di viewport; **bukan bukti dibaca manusia** | Deskriptif mechanism |
| Detection | Partisipan memberi flag, membuka koreksi, atau mengubah state error **sebelum** akhir probe; aturan rinci di *coding manual* | Error-level binary; per peserta diringkas ke rate |
| Corrected before submit | Nilai final untuk komponen error memenuhi validator dan tersimpan sebelum final submit | Error-level binary; outcome RQ2 |
| Escaped error | Error yang diinjeksi masih melanggar constraint pada first final submit | Error-level binary |
| False alarm | Tanda/correction action terhadap decoy valid dengan alasan dinilai error; coding diaudit | Per valid-decoy opportunity |
| Detection latency | Dari error tersedia untuk diperiksa hingga indikator pertama deteksi | Event-time; censored bila tak terdeteksi |
| Recovery latency | Dari first detection hingga perubahan benar tersimpan | Undefined bila tak dideteksi; jangan beri 0 |
| Probe review time | Waktu aktif membuka detail/review tanpa state-changing | Klasifikasi event + idle rule |
| Probe recovery time | Waktu aktif melakukan edit/correction/takeover terkait error | Klasifikasi event |
| Error correction rate | Jumlah error terjadwal yang benar dikoreksi / 2 | Per peserta per mode; primary planned RQ2 |

**Aturan denominator:** *Primary error correction rate* menggunakan **dua error yang dijadwalkan diinjeksi**, bukan hanya error yang diperhatikan/dilihat. Exclusion akibat *delivery failure teknis* boleh dilakukan hanya jika sudah ditetapkan dalam protocol; laporkan ITT/sensitivity. Analisis kondisional “di antara error yang diketahui dibuka” hanyalah eksplorasi karena membuka panel dapat merupakan efek perlakuan itu sendiri.

**Perhatian:** keberhasilan correction tanpa explicit flag tetap boleh dihitung sebagai *corrected*; detection diberi kode menurut event rule yang ditentukan, bukan diasumsikan sama dengan correction. Log UI dan final state dipertahankan untuk audit.

## E4. Menekan bias pembelajaran dan leakage antarprobe

- Gunakan dua template error yang serupa kategori, tetapi dengan instance harga/jadwal berbeda.
- Jangan memberikan feedback benar/salah selama probe pertama yang dapat menjadi bocoran probe kedua.
- Perkenalkan setelah core bahwa AI *dapat membuat kesalahan*; **jangan mengungkap jumlah, lokasi, atau jenis spesifik dua error** sebelum dua probe selesai, jika prosedur etika mengizinkan.
- Saat debrief jelaskan bahwa errors dimasukkan secara sengaja dan mengapa; peserta diberi hak menghentikan keterlibatan sesuai persetujuan penelitian.
- Analisis `probe_order`, `probe_variant`, dan `error_type`; jangan mengabaikan carryover.

---

# F. OUTCOME, INSTRUMEN, DAN EVENT TAXONOMY

## F1. PRIMARY endpoints core (definisi dibekukan)

**P1. Verified task success (binary)**  
`success = 1` apabila (i) first final submit dilakukan tidak lewat batas waktu yang sama untuk ketiga mode; (ii) semua 5 hard constraints terpenuhi oleh deterministic validator; dan (iii) data rencana lengkap. Lainnya `0`. Laporkan proporsi beserta interval kepercayaan, dan paired *risk difference* tiap perbandingan. Timeout **tidak dihapus** dari analisis success.

**P2. Subjective workload (Raw NASA-TLX, 0–100)**  
Enam dimensi: mental demand, physical demand, temporal demand, performance, effort, frustration. Kumpulkan setelah **setiap core trial** menggunakan instruksi resmi yang konsisten, **pastikan Performance dibalik/diarahkan agar skor lebih besar berarti pengalaman workload lebih tinggi**. Hitung rata-rata keenam nilai setelah orientasi benar. Jangan mengubah skala menjadi enam pertanyaan bebas tanpa mempertahankan definisi aslinya.

**Ketentuan:** NASA-TLX mengukur *perceived* workload, bukan *objective oversight*. Jangan menjadikan NASA-TLX satu-satunya dasar klaim monitoring effort.

## F2. SECONDARY outcomes core

- `constraints_passed` (integer 0–5; granular success).
- `completion_time_sec` dari task unlock/visible sampai first submit; timeout ditandai eksplisit (`event=0`) dan di-*right-censor* saat batas waktu, bukan dikeluarkan tanpa catatan.
- `human_state_changing_actions` = klik/gesture yang menyimpan perubahan substantif (hotel, transport, aktivitas, meal, tanggal), bukan semua tap.
- `review_time_sec` = waktu aktif menginspeksi detail pilihan/summary/agent feed tanpa mengedit. Butuh idle rule dan taxonomy yang sudah ditetapkan.
- `recovery_actions` dan `recovery_time_sec` hanya ketika terdapat error yang harus dikoreksi; zero dan missing harus dibedakan (tidak ada error vs event log rusak).
- `perceived_task_success` opsional sebagai terpisah dari actual success; ukur dengan pertanyaan skala tunggal dan jangan disebut NASA-TLX.

**Completion time bias:** analisis hanya successful finish dapat memihak kondisi dengan sukses rendah. Laporkan success dan waktu secara berdampingan; waktu successful-only diberi label kondisional, dan jika banyak timeout gunakan time-to-success / restricted mean time sesuai praspesifikasi. Jangan mengubah timeout menjadi waktu sukses dengan diam-diam.

## F3. Event taxonomy minimum

| Event | Contoh payload | Tujuan |
|---|---|---|
| `TRIAL_START` | participant, period, mode, scenario, time | Origin waktu |
| `OPTION_DETAILS_OPEN` | entity_id, category | Monitoring/review |
| `AI_SUGGESTION_SHOWN` | candidate_id, policy_version | Treatment fidelity B |
| `AI_ACTION_EXECUTED` | state_delta, step_id | Treatment fidelity C |
| `AI_ACTIVITY_FEED_OPEN` | step_id | Review C |
| `HUMAN_ACCEPT` / `HUMAN_REJECT` | suggestion_id | Aksi manusia B |
| `HUMAN_EDIT` | before/after state IDs | Human action dan recovery |
| `PAUSE` / `RESUME` / `TAKEOVER` | step_id, reason optional | Oversight C |
| `PROBE_ERROR_INJECTED` | error_type, error_instance_id | Intervention fidelity |
| `PROBE_ERROR_VISIBLE` | error_instance_id, visibility context | Exposure proxy, bukan awareness |
| `ERROR_FLAGGED` | error_instance_id, source | Detection |
| `CORRECTION_SAVED` | error_instance_id, new_state_id | Recovery |
| `FINAL_SUBMIT` | state snapshot, timestamp | Outcome final |
| `TRIAL_TIMEOUT` | state snapshot | Censoring/failure |
| `TLX_SUBMITTED` | six scores | Workload core |
| `TECHNICAL_FAILURE` | severity, trace id | Protocol deviation |

### Skema event JSON (contoh implementasi, bukan hasil)

```json
{
  "event_id": "uuid",
  "participant_id": "P001",
  "session_id": "session-randomized",
  "phase": "core",
  "trial_index": 1,
  "mode": "B",
  "scenario_id": "S2",
  "event_type": "HUMAN_EDIT",
  "timestamp_utc": "<ISO-8601 UTC timestamp>",
  "elapsed_ms": 165420,
  "entity_id": "hotel-07",
  "state_before_hash": "sha256-hash",
  "state_after_hash": "sha256-hash",
  "policy_version": "policy-v2-frozen",
  "app_build": "app-v2-frozen",
  "validator_version": "validator-v2-frozen"
}
```

**Pseudonymization:** nama/nomor telepon/informasi pribadi jangan masuk event log. Simpan consent mapping terpisah dengan akses terbatas; tetapkan kebijakan retensi, hak menarik data, dan review etik yang diwajibkan institusi.

## F4. Klasifikasi waktu aktif

Pilih satu definisi sebelum pilot selesai, contohnya:

- **Execution:** mengubah state untuk menyusun itinerary tanpa indikasi sedang mengoreksi kesalahan.
- **Monitoring/review:** membuka perincian/summary/progress/timeline, tanpa mengubah state.
- **Recovery:** mengubah state dari invalid→valid (atau upaya correction yang tercatat) setelah error diketahui dari log/coding.
- **System waiting:** animasi/loading AI yang menahan interaksi.
- **Idle:** interval tanpa event dan tanpa engagement terverifikasi, dengan ambang idle tetap yang diujicoba pada pilot.

Karena aksi yang sama bisa memiliki lebih dari satu makna, log perlu aturan prioritas coding eksplisit. Laporkan ketidakpastian klasifikasi; jangan hanya menyimpulkan “monitoring effort lebih rendah” dari jumlah klik total.

---

# G. PROCEDURE UNTUK PARTISIPAN

## G1. Urutan sesi standar — versi V2

1. **Consent, eligibility, baseline survey (±8–10 menit):** demografi minimal, pengalaman AI/travel planning; jangan mengumpulkan data pribadi tidak relevan.
2. **Tutorial dan latihan ke-3 mode (±10–15 menit):** pada skenario practice tersendiri. Minta peserta menjelaskan kembali perbedaan otoritas B vs C (*comprehension check*) tanpa menghukum peserta yang membutuhkan penjelasan standar.
3. **Core trial 1 (±12–15 menit) → NASA-TLX (±2–3 menit)** sesuai jadwal teracak; catat hasil pertama.
4. **Core trial 2 → NASA-TLX**, opsional break singkat terstandar.
5. **Core trial 3 → NASA-TLX**; semua selesai sebelum tahap fault-injection.
6. **Oversight probe B dan C (masing-masing ±5–7 menit):** urutan/varian probe dikounterbalans; jangan memberi feedback jawaban sampai keduanya selesai.
7. **Debrief semiterstruktur (±10–12 menit), ethics disclosure**, dan pertanyaan pengalaman.

**Estimasi hanya untuk perencanaan:** sekitar 90–110 menit bila memasukkan onboarding, 3 core task, 3 NASA-TLX, 2 probe, jeda, dan debrief. Durasi final **harus diuji pilot**. Jika total terlalu berat, persingkat probe/tutorial atau buat dua sesi yang transparan; jangan mengurangi opportunity review hingga tidak sebanding. Angka slide lama 75–95 menit tidak otomatis valid setelah penambahan probe.

## G2. Script instruksi inti

> “Anda akan menyusun rencana liburan fiktif untuk keluarga yang terdiri dari dua dewasa, satu anak, dan satu lansia. Rencana harus memenuhi lima persyaratan yang ditampilkan. Setiap tugas memiliki batas waktu yang sama. Dalam beberapa mode Anda memilih sendiri, dalam mode lain AI memberi saran, atau AI melakukan perubahan yang dapat Anda periksa. Anda tetap bertanggung jawab mengirimkan rencana akhir. Semua informasi yang diperlukan tersedia di aplikasi. Anda boleh memeriksa ulang setiap bagian. Penilaian utama didasarkan pada keadaan rencana saat pertama kali menekan Submit.”

Script untuk probe sebaiknya menyebut “AI bisa keliru; silakan periksa rencana” tanpa membocorkan kategori error atau jumlah kesalahan.

## G3. Debrief interview (6 pertanyaan terarah)

1. Pada mode mana Anda merasa harus memeriksa paling banyak? Mengapa?
2. Bagian keputusan apa yang paling sulit diverifikasi (transport, biaya, hotel, jadwal, makanan)?
3. Apa yang membuat Anda memilih menerima, menolak, atau mengoreksi saran/tindakan AI?
4. Kapan Anda percaya rencana sudah benar, dan apa bukti yang Anda gunakan?
5. Apa perbedaan pengalaman antara rekomendasi yang belum dieksekusi dan tindakan agent yang sudah mengubah rencana?
6. Mekanisme UI seperti apa yang akan memudahkan pemeriksaan dan pemulihan kesalahan?

Analisis wawancara: transkripsi anonim; codebook awal dari `execution / monitoring / verification / recovery / perceived control / reliance`; buka kategori baru dari data; dokumentasikan keputusan coding, peninjauan silang bila memungkinkan, dan contoh kutipan yang telah disetujui untuk publikasi. Tidak perlu mengklaim inter-rater kappa sebagai syarat universal analisis tematik refleksif; pilih pendekatan kualitatif yang konsisten.

---

# H. PRE-REGISTERED STATISTICAL ANALYSIS PLAN (SAP)

## H1. Analysis sets

- **Core ITT-like set:** semua peserta dengan randomisasi/alokasi sesi tercatat; primary `success` untuk trial yang benar-benar dimulai, dan missing karena kegagalan sistem diidentifikasi terpisah. Karena desain within-subject, prespesifikasi analisis lengkap dan sensitivity untuk incomplete repeated data.
- **Per-protocol sensitivity:** peserta dengan tiga mode core selesai tanpa major protocol deviation yang ditetapkan sebelumnya. Tidak boleh dijadikan satu-satunya analisis bila eksklusi berkaitan dengan perlakuan.
- **Probe set:** peserta dengan dua probe yang benar-benar diberikan; untuk *injection delivery failure*, laporkan jumlah dan lakukan sensitivity yang ditetapkan sebelum studi.

**Jangan menggunakan event error sebagai observasi independen** tanpa memperhitungkan clustering pada peserta.

## H2. Uji konfirmatori untuk RQ1

**P1 — verified success:**

- Laporkan proporsi sukses per mode dan distribusi 0–5 constraint.
- Omnibus repeated binary: **Cochran’s Q** pada complete triplets sebagai analisis sederhana, dilengkapi **logistic mixed-effects** (random intercept peserta; fixed effects mode, period, scenario) bila jumlah error/success cukup untuk estimasi stabil.
- Jika complete-triplet dropouts tinggi atau GLMM mengalami separation, gunakan metode sensitifitas yang sah dan laporkan ketidakstabilan; **jangan mengklaim signifikansi dari model yang gagal konvergen**.
- Post hoc A vs B, A vs C, B vs C menggunakan paired McNemar (prefer exact bila discordant small), koreksi Holm, dan paired risk difference + 95% CI yang dihitung sesuai unit peserta.

**P2 — Raw NASA-TLX:**

- Periksa distribusi, outlier, dan completeness keenam subskala.
- Analisis utama: linear mixed-effects `TLX ~ mode + period + scenario + (1|participant)` dengan estimasi marginal means dan mean paired differences + 95% CI. Model dipilih berdasarkan kelayakan data, bukan *p-value shopping*.
- Sensitivitas untuk complete triplets: Friedman omnibus dan Wilcoxon signed-rank post hoc (Holm). Jika perbedaan skala tidak memenuhi asumsi, gunakan pendekatan robust/permutation yang prespesifik.
- Laporkan keenam subskala secara **deskriptif**; jangan mengklaim signifikansi enam subskala tanpa memperhitungkan family-wise error.

**Multiplicity:** dua omnibus primary outcomes (success dan NASA-TLX) harus ditetapkan sebagai satu keluarga konfirmatori dengan **Holm adjustment** pada α=0,05, atau tetapkan hierarchical testing sebelum data dilihat. Post hoc hanya dibaca sesuai gatekeeping/family masing-masing. Interpretasikan effect size dan CI, bukan hanya *p*.

## H3. RQ2 — Oversight B vs C

**Outcome utama RQ2:** per peserta, hitung `corrected_count / 2` untuk mode B dan C. Bandingkan paired within-participant difference (B–C) menggunakan **paired permutation/sign-type test** yang sesuai skala diskrit dan laporkan paired mean/rate difference + participant-cluster bootstrap 95% CI. Bila secara eksplisit mendikotomikan “semua error terkoreksi” (2/2 vs tidak) sebagai alternatif, gunakan paired McNemar tetapi **jangan diam-diam mengganti outcome 0/1/2**.

- Exploratory extension: error-level logistic mixed model `corrected ~ mode + error_type + probe_order + probe_variant + (1|participant)` bila sample/variance cukup; dua error × dua probe per peserta tidak otomatis berarti 120 independen.
- Detection rate, escaped errors, false alarms, detection latency, review/recovery time merupakan outcome sekunder/eksploratif. Laporkan dengan CI dan denominators; gunakan koreksi multiplicity jika ingin membuat klaim inferensial pada beberapa metrik tambahan.
- Kaji period/order effect dan kemungkinan peserta mempelajari jenis kesalahan dari probe pertama.

## H4. Completion time dan actions

- Laporkan task completion per mode, median/IQR, distribusi timeout, system waiting versus active user time.
- Time-to-success dapat dianalisis dengan survival/risk set jika terdapat censoring berarti; waktu hanya di antara success dilaporkan sebagai *conditional completion time*, tidak diklaim sebagai efek unconditional efficiency.
- Manual actions dan review time dianalisis dengan paired differences/ratio + CI. Jika data skewed, bootstrap participant-level atau model count/log-time yang tepat; laporkan banyaknya nol dan prosedur handling.

## H5. Power/sensitivity plan SEBELUM recruitment utama

1. Dari literatur dan pilot, tetapkan **smallest effect size of interest (SESOI)** yang substantif secara HCI (misalnya selisih workload yang terasa bermakna, atau perbedaan proporsi success yang praktis relevan). Jangan memutuskan SESOI setelah melihat main data.
2. Simulasikan *correlated binary triplets* dengan rentang plausible baseline success, perbedaan antar-mode, dan korelasi dalam peserta. Hitung power omnibus + paired follow-ups berdasarkan N=30/36/48/60; catat target dan justifikasi.
3. Simulasikan mixed TLX pada estimasi within-participant SD, korelasi, mode differences, dan missingness.
4. Simulasikan error correction B vs C dengan peluang koreksi dan korelasi within-participant; hanya dua injected errors/mode dapat memberi CI lebar.
5. Tetapkan *minimum N* yang layak secara ilmiah dan operasional; jika keterbatasan membuat studi underpowered, sebut sebagai exploratory pilot/estimation study dan hindari klaim “no difference” ketika CI lebar.

**Pilot decision gate:** jika hampir semua core trial sukses atau hampir semuanya gagal, ubah kesulitan skenario/alternatif/distraktor untuk keseluruhan protokol **SEBELUM** sesi utama. Laporkan alasan dan jangan menggabungkan data pilot yang digunakan mengkalibrasi tugas ke analisis konfirmatori.

## H6. Missing data, protocol deviations, stopping

- Jelaskan `missing because no TLX answer`, `software crash`, `participant withdrawal`, `timeout`, dan `incomplete interview` sebagai kategori berbeda.
- Setiap core trial timeout => core success=0; TLX tetap ditanyakan setelah trial bila layak. Jika tidak mengisi TLX, tidak diimputasi 0.
- Treatment missingness dengan mixed models bila asumsi masuk akal, sensitivity pada incomplete cases; jelaskan potensi MNAR.
- Stopping rule: rekrut N yang ditetapkan; boleh stop demi keamanan/teknis/etik, bukan ketika *p* turun di bawah 0,05.
- Predefine minor/major deviations dan simpan `deviation_log.csv`.

---

# I. INTERNAL VALIDITY THREATS DAN MITIGASI

| Threat | Contoh nyata | Mitigasi wajib | Sisa keterbatasan |
|---|---|---|---|
| Order/carryover | peserta lebih cepat pada tugas ketiga | 6 urutan lengkap; period covariate | Practice effect tak hilang total |
| Scenario difficulty | S2 lebih sulit | rotasi seimbang, pilot equivalence, skenario covariate | Kesetaraan tidak sempurna |
| AI quality confound | C mendapat output lebih buruk | matched/frozen AI policy, same catalogue | AI tidak sepenuhnya ekologis |
| Unequal error exposure | hanya B/C mengalami deliberate errors | split core vs probe | Probe hanya membandingkan B/C |
| UI affordance differences | C review history tersembunyi | shared shell + common detail access | Mode intrinsik punya UI khas |
| Instrument validity | NASA TLX item ditulis bebas | official six-factor wording & scoring; no post hoc editing | Subjektif, bukan log behavior |
| Demand characteristics | pengguna tahu pasti 2 kesalahan | info AI bisa salah tanpa jumlah/lokasi, debrief | Peserta tahu sedang diuji |
| Fatigue | core + probes panjang | pilot, breaks, counterbalance | Durasi mungkin >90m |
| Ceiling/floor success | semua mode sukses | calibrate difficulty on pilot only | Binary endpoint tetap kasar |
| Researcher assistance | operator menuntun peserta B | standard script + FAQ + recordings/log | Blinding operator terbatas |
| Sampling bias | mahasiswa berpengalaman AI saja | diversifikasi dan deskripsikan sampel | Nonprobability generalization |
| Pseudoreplication | 120 error dianggap N=120 | paired participant analysis; mixed cluster | Few repeated events |
| Multiplicity | banyak *p* dari 20 metrik | hierarchy/Holm; mark exploratory | Lower power after correction |
| Implementation drift | model/backend update di tengah studi | frozen build/model/prompt hash | Mode live bisa masih nondeterministic |
| Validator leakage | AI dan validator berbagi logic answer | independent deterministic validator; no auto alerts | Informasi constraint tetap dapat dipelajari |

### Bias yang TIDAK boleh diperbaiki hanya lewat regresi

Jika mode C mendapatkan pilihan yang lebih murah/sesuai dan mode B mendapat opsi yang buruk, memasukkan harga dan skenario sebagai kovariat tidak otomatis memperbaiki *treatment confounding*. Selesaikan dengan desain dan treatment fidelity sejak awal.

---

# J. IMPLEMENTASI, REPRODUCIBILITY, DAN QA

## J1. Arsitektur disarankan

```text
FROZEN SCENARIO PACK (S1/S2/S3 + probes + catalogue + checksum)
                     |
             SHARED STATE ENGINE
                     |
       +-------------+-------------+
       |             |             |
  A: MANUAL      B: ADVICE     C: AGENT ACTION
       |             |             |
       +-------------+-------------+
                     |
             IMMUTABLE EVENT LOG
                     |
         INDEPENDENT RULE VALIDATOR
                     |
      PRE-REGISTERED ANALYSIS + AUDIT
```

Validator **tidak** digunakan untuk membocorkan koreksi kepada peserta sebelum first submit. Frozen scenario pack dan event log harus memakai version IDs yang dapat diaudit.

## J2. QA tests wajib sebelum main experiment

- [ ] Semua S1/S2/S3 memiliki *at least one* solusi valid dan kandidat invalid yang dirancang.
- [ ] Unit test validator untuk kelima constraint termasuk boundary times/price/room/food.
- [ ] Periksa positive/negative pairs untuk tiap constraint.
- [ ] Pada core, AI B/C merekomendasikan/tindakan identik untuk state ekuivalen; tidak ada deliberate injected errors.
- [ ] Pada probe, tepat dua induced errors disajikan pada dua mode sesuai state dan policy yang dicatat.
- [ ] Satu keputusan valid decoy tidak ditandai sebagai error oleh validator.
- [ ] Semua mode dapat membuka informasi biaya dan jadwal yang setara.
- [ ] Tombol pause/takeover benar-benar bekerja dan mengubah system state saat mode C.
- [ ] Timer identik dan tidak direset saat pergantian sublangkah.
- [ ] Semua submitted state snapshots memiliki version/hash dan evaluator yang sama.
- [ ] Event log lengkap, berurutan, dan dapat direplay ke final state.
- [ ] Kuesioner TLX memakai arah penilaian benar dan disimpan per core trial.
- [ ] Alokasi P01–P30 diaudit: mode×period, scenario×period, mode×scenario seimbang.
- [ ] Test gangguan jaringan, proses aplikasi terhenti, background/resume, clock skew.
- [ ] Rekrut pilot; rekam masalah instruksi, durasi, ceiling effect, atau error terlalu gampang.
- [ ] Freeze software dan protokol; cetak version manifest sebelum main N pertama.

## J3. Data dan file hasil yang diharapkan (bukan data yang sudah ada)

```text
research_hci_v2/
  protocol/
    PROTOKOL_REVISI_HCI_HUMAN_AI_TASK_DELEGATION_V2.md
    preregistration.md
    consent_and_eligibility.md
    interview_guide.md
    deviations_register.md
  scenarios/
    scenario_S1.json
    scenario_S2.json
    scenario_S3.json
    probe_X.json
    probe_Y.json
    scenario_validation_report.md
  assignment/
    counterbalance_N30.csv
    randomization_seed_manifest.txt
  app/
    app_build_version.txt
    ai_policy_manifest.json
    validator_tests/
  data/
    raw_event_logs/       # restricted access
    anonymized_trials.csv
    anonymized_probes.csv
    tlx_scores.csv
    interview_transcripts/ # restricted access
  analysis/
    data_dictionary.md
    cleaning_decisions.md
    analysis_pre_registered.py
    results_tables.md
    charts/
  paper/
    literature_gap_matrix.md
    manuscript.md
    reproducibility_statement.md
```

---

# K. PENULISAN PAPER UNTUK CONFERENCE

## K1. Kontribusi yang secara jujur dapat ditawarkan (jika data mendukung)

1. **Empirical:** trade-off *verified success* dan workload ketika otoritas beralih A→B→C pada multi-step planning yang dikendalikan.
2. **Mechanistic:** perbedaan *error capture / correction / escaped error* dan recovery burden B vs C pada matched fault challenges.
3. **Methodological:** protokol yang memungkinkan pemisahan *automation benefit* vs *error-recovery cost*, dengan independent validator, predefined error injection, frozen AI action trajectories, dan event taxonomy.
4. **Design implications:** rekomendasi yang **diturunkan dari hasil**, misalnya bagaimana menampilkan preview/confirmation/control agar user bisa mengawasi tanpa kehilangan efisiensi. Jangan menuliskannya sebelum hasil tersedia.

## K2. Format Bab Methodology yang disarankan

- **3.1 Research Design and Research Questions**: within-subject core + separate oversight probes; estimands.
- **3.2 Prototype and Delegation Conditions**: shared shell, AI policy, tiga mode, treatment fidelity.
- **3.3 Task Domain, Scenario Construction, and Rule-Based Validation**: fiktif, 5 constraints, equivalent difficulty, test cases.
- **3.4 Counterbalancing and Participants**: N rationale, selection, participant×mode×scenario allocation.
- **3.5 Controlled Oversight Challenges**: paired error types, decoy, probe ordering, stopping/feedback.
- **3.6 Procedure and Measures**: scripted instructions, tasks, NASA-TLX, event instrumentation, interviews.
- **3.7 Statistical and Qualitative Analysis**: endpoints, multiplicity, clustering, sensitivity, coding integration.
- **3.8 Ethics, Data Availability, and Reproducibility**: consent, anonymization, app/repository hash.

## K3. Figures/tables minimal

- **Figure 1:** two-phase research workflow (core A/B/C → workload/outcomes; probe B/C → error detection/recovery).
- **Figure 2:** same-state UI comparisons A/B/C (annotated authority boundary) — bukan tiga screenshot acak yang menyulitkan perbandingan.
- **Figure 3:** timeline of injected error → visibility → detection → correction → submit.
- **Table 1:** SOTA/gap matrix dengan evidensi primer setiap sel.
- **Table 2:** treatment/condition definitions; apa yang dikontrol versus dimanipulasi.
- **Table 3:** trial assignment and scenario balance, atau ringkasan dan tautan supplementary.
- **Table 4:** primary/secondary outcomes + operational definitions + statistical tests.
- **Results Figure:** paired success probabilities/CI, paired NASA-TLX effects, error correction rate B–C; jangan mengarang grafik sebelum data ada.

## K4. Pembeda kontribusi yang harus dibela kepada reviewer

Jika reviewer berkata “tiga level delegasi bukan hal baru,” jawaban ilmiah yang sah **bukan** sekadar “kami memakai Android TripPlanner dan NASA-TLX,” tetapi: protokol ini menilai outcome objektif dan beban pengawasan secara terpisah, dengan manipulasi authority yang dikendalikan dan matched error challenge untuk mengobservasi kegagalan oversight. Namun, klaim ini baru menjadi kontribusi setelah hasil menunjukkan informasi baru yang tidak trivial dan dibahas dibandingkan literatur.

**Adverse/negative results tetap dapat dipublikasikan** jika desain valid, ketidakpastian dilaporkan, dan menghasilkan penjelasan/design implication yang tidak banal.

---

# L. ROADMAP KERJA DAN GATE KEPUTUSAN

| Tahap | Output yang wajib ada | Gate untuk lanjut |
|---|---|---|
| 0. Literature audit | Evidence-backed SOTA matrix, novelty claim satu paragraf | Tidak mengeklaim kebaruan yang telah diteliti |
| 1. Pre-specification | RQ, H, estimands, tasks, SAP, exclusion criteria, ethics | RQ ↔ treatment ↔ metrics ↔ tests konsisten |
| 2. Scenario & validator | 3 core scenarios + 2 probes + independent validator + test report | Semua boundary case lulus |
| 3. Prototype & instrumentation | A/B/C with frozen AI policy, event log, QA report | Perlakuan setara dan log replayable |
| 4. Pilot | 5–8 external pilot persons, timing distribution, item difficulty, interview feedback | Tidak ada fatal confound/ceiling/floor, workload tertoleransi |
| 5. Freeze & power | protocol vFinal, version hashes, sample rationale, preregistration | Kriteria eksklusi dan SAP tak berubah lagi |
| 6. Main study | consent, randomization, raw logs, frozen outcomes, deviation log | Data integrity audit tanpa p-hacking |
| 7. Analysis | code + CI + effect sizes + sensitivity + qualitative integration | Semua klaim didukung output yang bisa direproduksi |
| 8. Manuscript | ACM style; SOTA, methods, results, limits, artifacts | Venue fit dan indeks edisi target diverifikasi |

**Pembagian peran tidak diasumsikan:** tetapkan siapa menjadi owner desain skenario, developer prototype, implementer validator, fasilitator peserta, analyst, dan auditor di dokumen tim. Bila tugas ditangani oleh orang berbeda, buat *two-person verification* untuk validator/scoring/analysis scripts sebelum main study.

---

# M. REVISI SLIDE YANG DISARANKAN (MAP KE PROPOSAL ASLI)

| Halaman PDF asli | Status | Perubahan yang perlu ditulis pada slide baru |
|---|---|---|
| 1–3 | Pertahankan konsep | Tambahkan definisi delegation dan monitoring vs execution effort |
| 4–5 | Revisi substantif | Audit literatur terbaru, Hemmer 2023 dan CHI 2025–26; gap dari bukti, bukan hanya simbol ✓/— |
| 6 | Perlu diubah | RQ1/core, RQ2/probe, RQ3/qualitative mechanisms |
| 7 | Perlu diubah | H1 manual actions jadi manipulation check; H success/workload omnibus; H oversight paired |
| 8 | Pertahankan dengan syarat | Kontribusi sebagai *anticipated*, bukan temuan empiris sebelum penelitian |
| 9 dan 17 | Perjelas | JSON scenario, exact thresholds, validation rules, difficulty equivalence |
| 10 | Perjelas | Shared UI shell dan perbedaan authority, bukan perubahan unrelated visual quality |
| 11 | **Gambar ulang** | Dua jalur core A/B/C dan probe B/C terpisah |
| 12 | **Pindah ke probe** | Error injection *hanya untuk oversight challenge* (bukan core comparison) |
| 13 | **Perbaiki** | Tambah CBA; alokasi n30 dan rotasi skenario penuh |
| 14 | **Perbarui** | Tambah dua probe; estimasi durasi baru berbasis pilot |
| 15 | **Pisahkan outcomes** | Core primary/secondary vs probe oversight outcome |
| 16 | Perjelas | SAP: unit peserta, clustering, multiplicity, CI, fallback, missingness |
| 18 | Revisi instrumen | Enam dimensi NASA-TLX resmi, orientasi performance, scoring Raw TLX |
| 19 | Perjelas status | Model/framework usulan; freeze policy dan dokumentasi provenance |
| 20–21 | Audit sitasi | Tambahkan paper relevan dan verifikasi jenis publikasi/metadata DOI |

---

# N. REFERENSI METODOLOGI DAN SUMBER VERIFIKASI

Dokumen ini menambahkan rekomendasi metodologi dari penilaian kritis, bukan mengeklaim semua perbaikan berasal dari slide asli. Literatur dan pedoman di bawah telah diperiksa secara daring pada 18 November 2026 (cek ulang saat submission):

1. Hemmer, P., et al. (2023). *Human-AI Collaboration: The Effect of AI Delegation on Human Task Performance and Task Satisfaction*. IUI. https://doi.org/10.1145/3581641.3584052
2. He, G., Demartini, G., & Gadiraju, U. (2025). *Plan-Then-Execute: An Empirical Study of User Trust and Team Performance When Using LLM Agents As A Daily Assistant*. CHI. https://doi.org/10.1145/3706598.3713218
3. Zhou, J., et al. (2026). *When Should Users Check? Modeling Confirmation Frequency in Multi-Step Agentic AI Tasks*. CHI. https://doi.org/10.1145/3772318.3790655
4. NASA Task Load Index, official resources and forms. https://www.nasa.gov/human-systems-integration-division/nasa-task-load-index-tlx/
5. ACM CHI 2027, *Contributions to CHI* — originality/correctness/novelty/importance/clarity. https://chi2027.acm.org/contributions-to-chi/
6. ACM CHI 2027, *Guide to a Successful Submission* — transparency and research material reporting. https://chi2027.acm.org/guide-to-a-successful-submission/
7. Presentasi internal: *Effects of Human–AI Delegation Levels on Task Outcomes and Oversight Burden in Multi-Step Planning: Explorative Study*. PDF pengguna, 20 Oktober 2026, 21 halaman.

---

# LAMPIRAN A. ALOKASI N=30 YANG DISEIMBANGKAN

**Interpretasi:** `mode_order=ABC`, `scenario_order=231` berarti peserta pada *period 1* melakukan mode A dengan skenario S2, *period 2* B dengan S3, dan *period 3* C dengan S1. Jadwal ini adalah slot alokasi, bukan identitas peserta sesungguhnya. Pemetaan orang→slot harus diacak dan direkam sebelum sesi.

Konstruksi: masing-masing dari 6 mode orders memiliki 5 peserta. Untuk setiap order, lima dari enam permutasi skenario digunakan menurut tabel. Pola eksklusi dipilih sehingga ketiga margin **mode×period**, **scenario×period**, dan **mode×scenario** masing-masing tepat 10 observasi per sel pada N=30 tanpa drop-out.

| Slot | Urutan mode | Urutan skenario | Period 1 | Period 2 | Period 3 |
|---|---|---|---|---|---|
| P01 | `ABC` | `132` | A / S1 | B / S3 | C / S2 |
| P02 | `ABC` | `213` | A / S2 | B / S1 | C / S3 |
| P03 | `ABC` | `231` | A / S2 | B / S3 | C / S1 |
| P04 | `ABC` | `312` | A / S3 | B / S1 | C / S2 |
| P05 | `ABC` | `321` | A / S3 | B / S2 | C / S1 |
| P06 | `ACB` | `132` | A / S1 | C / S3 | B / S2 |
| P07 | `ACB` | `213` | A / S2 | C / S1 | B / S3 |
| P08 | `ACB` | `231` | A / S2 | C / S3 | B / S1 |
| P09 | `ACB` | `312` | A / S3 | C / S1 | B / S2 |
| P10 | `ACB` | `321` | A / S3 | C / S2 | B / S1 |
| P11 | `BAC` | `123` | B / S1 | A / S2 | C / S3 |
| P12 | `BAC` | `132` | B / S1 | A / S3 | C / S2 |
| P13 | `BAC` | `213` | B / S2 | A / S1 | C / S3 |
| P14 | `BAC` | `312` | B / S3 | A / S1 | C / S2 |
| P15 | `BAC` | `321` | B / S3 | A / S2 | C / S1 |
| P16 | `BCA` | `123` | B / S1 | C / S2 | A / S3 |
| P17 | `BCA` | `132` | B / S1 | C / S3 | A / S2 |
| P18 | `BCA` | `213` | B / S2 | C / S1 | A / S3 |
| P19 | `BCA` | `231` | B / S2 | C / S3 | A / S1 |
| P20 | `BCA` | `321` | B / S3 | C / S2 | A / S1 |
| P21 | `CAB` | `123` | C / S1 | A / S2 | B / S3 |
| P22 | `CAB` | `132` | C / S1 | A / S3 | B / S2 |
| P23 | `CAB` | `213` | C / S2 | A / S1 | B / S3 |
| P24 | `CAB` | `312` | C / S3 | A / S1 | B / S2 |
| P25 | `CAB` | `321` | C / S3 | A / S2 | B / S1 |
| P26 | `CBA` | `123` | C / S1 | B / S2 | A / S3 |
| P27 | `CBA` | `132` | C / S1 | B / S3 | A / S2 |
| P28 | `CBA` | `213` | C / S2 | B / S1 | A / S3 |
| P29 | `CBA` | `231` | C / S2 | B / S3 | A / S1 |
| P30 | `CBA` | `321` | C / S3 | B / S2 | A / S1 |

**QA balance hasil perhitungan:** 30 slot; setiap kombinasi mode×skenario = 10; setiap skenario×posisi = 10; setiap mode×posisi = 10. Jika peserta drop-out, hasil realisasi tidak lagi otomatis memenuhi semua margin; laporkan imbalance dan pertimbangkan model dengan period/scenario effects.

### Counterbalancing probe B/C (tambahan)

Setelah 30 peserta core disusun, buat alokasi dua urutan probe `BC` dan `CB`, masing-masing 15. Rotasikan juga mini-skenario `P-X/P-Y` ke B/C masing-masing sebanyak 15; pilih alokasi dengan pencocokan sedekat mungkin terhadap core mode order. **Jangan mengubah slot core demi hasil probe.**

---

# LAMPIRAN B. PREREGISTRATION / STUDY FREEZE CHECKLIST

- [ ] RQ1/RQ2/RQ3 dan estimands disetujui sebelum data utama.
- [ ] Core success dan Raw NASA-TLX dibekukan sebagai dua primary outcomes; correction probe ditandai key secondary.
- [ ] Lima hard constraints tertulis dengan ambang tepat, resolusi boundary tests.
- [ ] Semua scenario dan probe JSON sudah divalidasi, difficulty diukur pada pilot.
- [ ] Error injection terpisah dari core A/B/C.
- [ ] AI policy/engine/app version dibekukan dan direkam.
- [ ] Seluruh six mode order + scenario allocation siap dengan random mapping.
- [ ] N rationale dan simulasi sensitivitas terdokumentasi (tanpa mengklaim hasil simulasi yang belum dijalankan).
- [ ] NASA-TLX resmi dan coding performance diperiksa.
- [ ] Procedure, script, FAQ, timeout, stopping, exclusion, missing-data rules selesai.
- [ ] Analisis SAP (mixed models, exact fallback, adjustment, CI) didaftarkan.
- [ ] Etika dan consent sebelum recruitment utama.
- [ ] Pilot data dipisah dari confirmatory dataset.
- [ ] Data dictionary, event codebook, dan validator audit report disiapkan.
- [ ] Label *confirmatory* vs *exploratory* pada semua visual hasil direncanakan.
- [ ] Versi freeze protokol ditandatangani/dicatat oleh tim dan tidak ditimpa.

**Akhir dokumen.**
