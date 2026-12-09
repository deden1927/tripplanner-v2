# M4 — scripted deterministic policy lokal

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

Policy **local-scripted-m4-v1**, source_type SCRIPTED, status DRAFT; bukan cached model output dan bukan autonomous LLM. Tidak ada internet/API key/model call. local-policy.ts hanya menerima public scenario, scenario checksum, canonical choices dan rejected suggestion history; tidak mengimpor validator/expected answers.

## Algoritme aktual

Slot diurutkan menurut order M2. Policy memilih slot kosong berikutnya, menyaring kandidat dari metadata publik (day travel/return boundary, lift/ground-floor/rooms, food tags), lalu harga dasar dan ID sebagai tie-break deterministik. Ia menambahkan satu pilihan atau acknowledgment applicable fees per step; tidak mengubah slot manusia yang sudah terisi. Semua alternatif tetap tersedia secara manual, termasuk distractor alami. Tidak memaksakan trajectory agar human reject/edit/takeover hilang.

Base state key memuat policy version, scenario checksum dan semantic selection arrays; tidak memuat mode B/C, participant ID, jam, hidden score atau revision UUID. Policy key juga mem-pin rejected ID history yang disortir; recommendation ID deterministik dari base key + delta. B/C dengan state/history sama mendapat output sama. Reject tercatat tanpa plan revision; proposal lama/stale tidak dapat diterima. Bila tidak ada kandidat untuk slot kosong yang tersisa, policy berhenti menghasilkan usulan dan manual workflow tetap tersedia; tidak ada fallback live atau jawaban baru tersembunyi.

Proposal availability nominal 1000 ms dari current revision; C next step dijadwalkan 1000 ms setelah Resume/step sebelumnya. Sumber config yang sama digunakan, tetapi actual render/poll/human acceptance time dapat berbeda. Tidak membuat A menunggu secara artifisial. D11 masih harus menilai coverage dan timing untuk studi.

M4-F02 memeriksa same-state output pada setiap langkah trajectory dan menjalankan **validator independen di test** untuk empty-plan trajectories S1/S2/S3: complete +5/5 pass. Tidak memanggil evaluator sebagai feedback policy saat sesi. M4-F03 memeriksa source bebas validator/private-solution/random/external-fetch dependency. Tidak mengklaim exhaustive prevalidation untuk seluruh kombinasi arbitrary human edits; pilihan invalid manusia tetap dapat membuat final invalid. Prototipe ini belum approved controlled assistance untuk peserta.

Boundary replacement berikutnya adalah kontrak proposal/policy key/delta dan coordinator authority yang ada. Mengganti producer harus memakai policy version/provenance baru, review/coverage/latency tests dan manifest baru; tidak mengubah final human/validator/transaction contracts. Future LLM adapter tidak diintegrasikan pada M4.
