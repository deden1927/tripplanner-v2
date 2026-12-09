# 05 — Mobile UI dan kontrol interaksi

Status: spesifikasi, belum ada UI. Label mengikuti [01](01_protocol_platform_amendment.md). Sumber V2 D2,D7,E,I,J; perubahan web disetujui pengguna.

## Kebijakan perangkat dan browser

**ENGINEERING RECOMMENDATION.** Studi utama sebaiknya memakai smartphone milik peneliti dengan model, OS, browser/build, ukuran layar, text scaling, brightness, orientasi awal dan jaringan lab yang sama. Gunakan satu family browser/OS untuk sampel konfirmatori bila memungkinkan; lakukan qualification pada Chrome Android dan Safari iOS secara terpisah untuk kemampuan web dan kemungkinan replikasi. Lulus kompatibilitas iOS tidak membuktikan kondisi iOS dan Android ekuivalen.

**RESEARCHER DECISION REQUIRED — D09.** Freeze perangkat studi, OS/build/browser exact setelah pilot. BYOD merupakan alternatif yang menambah heterogenitas viewport/performa dan perlu amended sampling/device policy: screening kompatibilitas sebelum assignment, rekam metadata minimal, stratifikasi/deskripsi perangkat sesuai SAP, uji setiap kombinasi yang diizinkan, dan laporkan keterbatasan. Jangan mencampur BYOD dan perangkat lab tanpa register keputusan/deviation. Tidak mengeksklusi performa buruk berdasarkan model perangkat setelah hasil dilihat.

**ENGINEERING RECOMMENDATION.** Dukungan saat development: current dan previous major Chrome Android/Safari iOS pada hari qualification; angka versi exact dicatat dalam browser matrix freeze. Browser in-app/embedded dan desktop bukan perangkat pengukuran utama. Browser tidak didukung memperoleh penjelasan sebelum trial/assignment, bukan fallback UI yang mengubah informasi. Jangan memaksa browser update di tengah data collection; jika ada security update, hentikan blok sesi dan lakukan qualification/release baru.

## Shared shell dan inventaris layar

**REQUIRED BY PROTOCOL — D2,E2,I.** Informasi, kualitas navigasi, urutan kategori, detail metadata dan final review sebanding. Semua mode menampilkan constraint tertulis, timer yang sama, rencana tersimpan, transport/hotel/activities/meals/fees, dan akses detail. Tidak ada badge valid/invalid, saran tersembunyi A, atau hidden shortcut informasi C.

**ENGINEERING RECOMMENDATION.**

| Layar | Isi dan aksi | Guard / event |
|---|---|---|
| Entry/consent | Informasi studi, consent/refuse; kode undangan satu kali | Server stage; consent terpisah dari telemetry penelitian |
| Screening/baseline | Eligibility, pengalaman minimal, opsi tidak menjawab | Submit/missing record sesuai schema |
| Tutorial/check | Latihan A/B/C pada practice pack dan penjelasan otoritas | Practice events bertanda phase=practice, tidak masuk analisis |
| Trial ready | Instruksi seragam, mode/scenario assigned, tombol Mulai | Tidak menampilkan katalog tugas sebelum unlock |
| Planner | Header mode/timer, constraints, tab Rencana/Katalog/Aktivitas, status simpan | TRIAL_START, navigation events, committed revision |
| Option details | Harga, basis harga, jadwal, kapasitas, aksesibilitas, ingredients/restrictions | OPTION_DETAILS_OPEN/CLOSE; entity dan viewport |
| Recommendation B | Usulan dengan factual rationale, Accept/Reject/Edit | Tidak ada auto-apply; HUMAN_ACCEPT/REJECT/EDIT |
| Agent C | Feed tindakan, current step, Pause/Resume/Takeover, correction | Server receipt untuk tiap kontrol; feed dapat ditinjau |
| Review/final | Plan dan fakta yang sama, tombol Konfirmasi kirim | Dialog identik A/B/C tanpa feedback benar/salah |
| Receipt | Bukti tersimpan dan trial closed | Tidak memberi retry untuk memperbaiki skor pertama |
| TLX | Enam item tanpa default, anchor dan akses sentuh/numerik | Core only; nilai final immutable |
| Break/probe intro | Jeda konsisten dan instruksi AI dapat salah | Tidak menyebut jumlah/jenis error |
| Reconnect/technical hold | Status koneksi, perubahan terakhir di-ACK, hubungi operator | Tidak menjanjikan submit sukses tanpa receipt |
| Debrief/complete | Enam pertanyaan, disclosure, hak withdrawal | Complete tidak membuka kembali trial |
| Admin terpisah | Status sesi, deviation, audit, export authorized | Tidak dapat memodifikasi first outcome |

```mermaid
flowchart LR
  Ready[Instruksi / Mulai] --> Plan[Rencana]
  Plan <--> Catalog[Katalog]
  Catalog <--> Details[Detail opsi]
  Plan <--> Activity[Aktivitas / riwayat]
  Plan --> Review[Review final bersama]
  Review --> Confirm[Konfirmasi kirim]
  Confirm --> Receipt[Receipt immutable]
  Receipt --> Next[TLX core / tahap berikutnya]
```

**ENGINEERING RECOMMENDATION.** Riwayat di A berisi perubahan manusia, B rekomendasi/keputusan manusia, C aksi agent/intervensi; struktur shell sama, isinya mencerminkan treatment. Detail dapat dibuka dari rencana maupun katalog dengan jumlah langkah sama. Jangan menambah blank animation A untuk menyamai waktu agent secara artifisial; ukur waiting dan perlakukan kebutuhan latency B/C sebagai keputusan policy. Tidak ada real booking, payment, peta eksternal atau notifikasi pemasaran.

## Perbedaan kontrol yang diperlukan

**REQUIRED BY PROTOCOL.** A hanya mutasi manual. B Accept memerlukan human action pada suggestion revision yang masih berlaku, Reject tidak mengubah plan, Edit membuka editor yang sama. C dapat execute otomatis; Pause menghentikan step berikutnya sesudah committed boundary, Resume melanjutkan, Takeover mencabut otoritas agent dan memberi kontrol manual. Final submit selalu manusia. Pause agent bukan pause timer trial.

**ENGINEERING RECOMMENDATION.** Tampilkan `permintaan diproses` sampai receipt; jangan menyebut agent paused sebelum server mengakui. Bila step telanjur commit sebelum PAUSE, tampilkan step tersebut dalam feed, bukan rollback diam-diam. Edit C mengharuskan pause/takeover server dahulu supaya tidak tertimpa. TAKEOVER bersifat manual sampai akhir trial; re-enable agent sesudah takeover belum diusulkan, perlu D11 bila diperlukan. Seluruh mode dapat memperbaiki plan tanpa hidden penalty.

## Sentuhan, layout dan aksesibilitas

**ENGINEERING RECOMMENDATION.** Desain mobile portrait satu kolom, breakpoint CSS: <360 px unsupported untuk studi; 360–599 px satu kolom; 600–899 px konten tetap dengan max-width 560 px; ≥900 px shell preview/admin boleh dua panel, bukan device trial utama. Minimum qualification viewport 360×640 CSS px pada awal ready; perubahan visualViewport akibat address bar/keyboard tidak menghentikan trial otomatis. Pada viewport lebih kecil saat aktif, pertahankan scroll dan tampilkan bantuan, catat deviation; jangan membuang trial diam-diam.

Target sentuh ≥44×44 CSS px dengan jarak ≥8 px untuk kontrol utama; ini rekomendasi ergonomi proyek, bukan klaim batas WCAG AA 44 px. WCAG 2.2 SC2.5.8 menyebut minimum 24×24 CSS px dengan pengecualian tertentu ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Target proyek lebih besar untuk mengurangi salah tap. Teks dasar ≥16 px, contrast normal ≥4.5:1, label bukan warna saja, focus terlihat, heading semantik, dialog fokus terkelola, zoom browser tetap diizinkan, kontrol tanpa drag-only, reduce-motion dan screen-reader labels. Sticky bar memperhitungkan safe-area, keyboard dan tidak menutupi detail/tombol. Slider TLX memiliki alternatif tombol/nilai numerik yang tidak mengubah range/step.

Tidak mengunci orientasi dengan API yang tidak konsisten. Mulai portrait melalui instruksi; rotasi mempertahankan state/scroll anchor dan dicatat. Back menutup panel/berpindah shell tanpa mengulang trial; server menolak route tahap yang belum terbuka. Tidak memakai beforeunload sebagai satu-satunya proteksi data. Scroll detail tidak direset saat incoming feed; pembaruan tidak mengambil fokus. Accessibility accommodation yang diperlukan disepakati dan dicatat sebelum sesi, bukan dianggap gangguan peserta.

## Matriks confound mobile

**ENGINEERING RECOMMENDATION.** Log di bawah adalah metadata teknis minimum, tidak fingerprinting. Semua angka proposal harus dikualifikasi/pilot, bukan hasil test.

| Faktor | Standardisasi | Log | Test dan batas klaim |
|---|---|---|---|
| Screen/viewport | Perangkat lab sama, portrait | CSS viewport/visualViewport, DPR saat start/resize | U01/U02 pada 360×640,390×844,412×915; scroll opportunity tidak dianggap sama hanya dari resolusi |
| Browser | Build dipin per release | Family/major dan build dari inventaris lab | Chrome Android nyata dan Safari iOS nyata; emulasi bukan pengganti |
| Android/iOS | Satu platform utama | OS major dari inventaris lab/pelaporan terbatas | Safe area, keyboard, back, sleep; perbedaan dilaporkan |
| Touch target/double tap | Ukuran dan spacing sama | Command id/intention, duplicate receipt | U01/I03: satu mutation/outcome untuk ketukan ulang |
| Scrolling | Urutan kategori dan detail sama | Panel open/close, scroll depth coarse, viewport intersection | U02/P03: hidden di bawah fold tidak diklaim visible |
| Browser navigation | Route guard + persisted state | Navigation attempt/pageshow | E03: back/deep link tidak mengubah assignment |
| Orientation | Instruksi portrait | Resize/orientation change | U02: state tidak hilang dan pause/takeover dapat dijangkau |
| Refresh | Server revision/lease | New document_epoch, RESUME_CONTEXT | E03: deadline dan outcome tidak reset |
| Background | Jangan menjalankan agent ketika visibility lease terputus | visibilitychange/pagehide + heartbeat gap | E04: tidak mengarang dwell selama suspended |
| Sleep/lock | Preflight screen timeout; hindari gangguan lab | Gap dan resume; penyebab pasti tidak diklaim dari browser | E04: timer server tetap, delta client diberi quality flag |
| Network delay | Wi-Fi lab sama | RTT, request/receipt interval, connectivity state | E05: latency/loss/reconnect; deadline policy di 07 |
| Rendering performance | Aset lokal, tanpa heavy map/animation | unlock→first frame, long task summary bila didukung | U03: usulan p95 first interactive ≤1 s; budget perlu pilot |
| AI latency | Fixed schedule frozen pada B/C untuk state setara | request/ready/shown/applied times | F02: scheduled latency sama, actual latency dilaporkan |
| Inactivity | Idle threshold seragam | Engagement events, focus/visibility | T03: tidak menyamakan diam berpikir dengan tidak sadar |
| Interruption | Recovery script standar | Hold reason, epoch/gap, operator deviation | E03–E05: technical vs inactivity dipisahkan |

**RESEARCHER DECISION REQUIRED — D03,D09,D11.** Threshold idle/visibility/heartbeat/performance dan kebijakan interruption perlu disetujui sesudah pilot. Metadata tidak mencakup IMEI, advertising ID, canvas/audio fingerprint, lokasi GPS, installed fonts, raw IP dalam research export atau gerak sentuh rinci. Catatan device model dari inventaris lab diperbolehkan untuk reproducibility; BYOD tidak memerlukan pengenal unik. UI visibility adalah proxy exposure saja, tidak bukti awareness.

## Acceptance

**ENGINEERING RECOMMENDATION.** QA gagal jika satu mode memerlukan akses detail lebih buruk tanpa alasan treatment, tombol intervention tertutup keyboard, state hilang saat rotasi, atau unsupported browser masuk trial tanpa qualification. Same-state screenshot/manual review dan pengujian U01–U03/F04/E03–E05 harus menghasilkan bukti sebelum pilot; tidak ada screenshot/UI test yang sudah dijalankan pada Phase 1.
