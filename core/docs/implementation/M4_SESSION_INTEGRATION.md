# M4 — integrasi M3 dan harness QA terisolasi

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**REQUIRED BY PROTOCOL.** Assignment N30, stage, trial/mode/scenario, server deadline, revision/hash dan first-submit tetap berasal dari runtime M3. Tidak ada URL/body mode/scenario override pada commands. Validator dan scenario engine asli byte-identical; core/probe tidak dicampur.

## Isolasi harness

API biasa default ENABLE_DEV_HARNESS=false. Harness membutuhkan NODE_ENV=test pada process DAN config, database URL loopback dengan nama tripplanner_m4_qa atau suffix QA, immutable QA marker, synthetic_only, main false, live LLM false, QA access token serta private proxy secret. Production config ditolak. Legacy M3 operator/developer-preview routes nonaktif pada supervisor QA.

Launcher tidak mengedit assignment atau memilih slot studi menurut preferensi. Ia membuat cohort **pilot sintetis terpisah**, membiarkan M3 mengalokasikan random predefined slots, lalu memilih fixture yang first-period assignment-nya sesuai mode/scenario demonstrasi. Kandidat lain tetap synthetic planned, bukan participant outcomes. Consent/screening/baseline/tutorial/comprehension diselesaikan melalui typed test-only adapter, berlabel M4_TEST_SIMULATION_ONLY dalam DB QA; tidak ada generic HTTP stage/artifact bypass. Ini selection demonstrasi, bukan prosedur random assignment penelitian.

## API dan data

| Route | Authority / hasil |
|---|---|
| GET /api/qa/config | Private proxy; enabled/synthetic status, no keys |
| POST /api/qa/access | QA token → HttpOnly SameSite cookie; tidak echo token |
| POST /api/qa/launch | Authorized researcher QA; mode/scenario predefined dan client UUID; scoped session cookie |
| GET /api/qa/sessions/:id | Credential sesi/path + QA access; authoritative state/lease/policy/control |
| .../catalog | Public M2 projection setelah START |
| .../proposal | B core RUNNING only; versioned stable proposal atau pending availability |
| .../commands | Strict M3 commands atau typed M4 human controls/accept/reject; tanpa raw agent execute |
| .../receipts/:command | Immutable original receipt untuk session yang sama |
| .../feed | Own trial committed events; tidak truth labels |
| .../result | QA inspector hanya sesudah closure; immutable snapshot + original validator |

Credential sesi tersimpan sebagai hash di DB dan HttpOnly cookie scoped pada path session; JSON launcher tidak berisi raw credential. Semua browser calls /api relatif. Body limit 64 KiB dan local rate limit 240 request/10 detik/access bucket. Operator key/proxy secret tidak masuk VITE_ env, browser bundle atau URL.

Shared plan-store dipakai manual SAVE_PLAN dan B accept/C step. Ia memvalidasi reference/category, membuat canonical revision UUID/hash dan pointer dalam transaksi; tidak mengevaluasi C1–C5 sebelum final. M3 final tetap authenticate HUMAN, lock, deadline/revision/lease, immutable snapshot, unchanged validator, append event, stop scheduling/control, next stage dan receipt atomik. Timeout SYSTEM event tidak berpura-pura human final.

## Recovery

Tab identity memakai random UUID browser dan BroadcastChannel collision detection; duplicate tab diberi client baru sehingga read-only. Fallback tanpa channel memerlukan acquire setelah expiry. Refresh mempertahankan server state/deadline dan merekonsiliasi dokumen C menjadi paused. Pending command disimpan dengan ID/body yang sama; setelah lost ACK UI memeriksa receipt atau retry identik. Ia tidak memalsukan hasil committed dari React state.

Network/background memutus heartbeat; visibility lease server membatasi langkah berikutnya dan membutuhkan Resume eksplisit. Ini bukan bukti screen-lock/attention. Technical missing/legitimate timeout tetap kebijakan draft M3; tidak menyamakan semua gangguan dengan poor performance. G04 membuktikan actual stop/start PostgreSQL/API/Vite mempertahankan running plan/revision/deadline. Catastrophic power loss/backup restoration dan perangkat nyata belum diuji.
