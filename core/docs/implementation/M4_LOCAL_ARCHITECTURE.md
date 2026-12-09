# M4 — arsitektur lokal Windows

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**ENGINEERING RECOMMENDATION.** Semua runtime berada pada PC ini; binary Node/npm/PostgreSQL/dependency yang sudah tersedia digunakan kembali. Tidak ada Docker wajib, hosting account, domain, cloud database, CDN font/map, tunnel, booking atau transaksi eksternal.

~~~mermaid
flowchart LR
  Desktop[Browser PC] --> Vite[Vite 127.0.0.1:5174]
  Phone[Phone di Wi-Fi tepercaya - opt-in] -.-> LAN[Vite pada IPv4 privat PC:5174]
  Vite --> Proxy[Same-origin /api + private proxy header]
  LAN --> Proxy
  Proxy --> API[Fastify 127.0.0.1:3002]
  API --> M3[M3 session / revision / first-final]
  API --> M4[M4 local treatment coordinator]
  M4 --> Policy[Scripted public-fact policy]
  M4 --> Store[Shared plan-store / transaction / events]
  M3 --> DB[(PostgreSQL 127.0.0.1:55433)]
  Store --> DB
  M3 --> Validator[Unchanged independent C1-C5]
~~~

Default launcher scripts menjalankan cluster QA milik sesi dari .local/m4/postgres, database tripplanner_m4_qa, API dan Vite. Database development M1/M3 pada port 55432/tripplanner_dev tidak direset atau dipakai untuk demo. Password, QA access token dan proxy secret acak disimpan hanya pada folder .local yang diabaikan; tidak masuk source/URL/log browser JSON.

Supervisor memeriksa Node exact, konfigurasi, tiga port berbeda, connectivity, migration/seed, API readiness dan proxy health sebelum READY. Tracked control server hanya loopback dengan nonce; stop meminta supervisor sendiri menghentikan child yang diluncurkannya dan cluster miliknya. Tidak ada kill-by-name atau broad process termination. run_id dan private nonce tidak diekspor ke laporan ini. Normal stop menjaga data; orphan/stale lock setelah kegagalan OS membutuhkan rekonsiliasi operator dan belum disaster-recovery qualification.

## Schema tambahan

- m4_qa_environment: marker immutable LOCAL_SYNTHETIC_QA_ONLY, wajib sebelum harness register.
- m4_demo_sessions: immutable linkage session M3, mode/scenario fixture yang diminta dan label QA eksplisit.
- m4_agent_controls: status PAUSED/ACTIVE/TAKEN_OVER, authority epoch, owner writer/document, visibility expiry dan next-action time.
- m4_recommendation_decisions: immutable suggestion ID/policy key/SHOWN/ACCEPTED/REJECTED, command ID dan UTC.

M3 trials/revisions diperluas melalui 003 (tanpa edit 001/002): actor AGENT untuk revision dan ACTIVE/PAUSED/TAKEN_OVER untuk trial agent status. Scheduling true hanya pada core C RUNNING/ACTIVE. Final closure mematikan scheduling dan mengosongkan visibility/next-action control dalam transaksi yang sama. Server scheduler tiap 250 ms tidak overlap dalam instance; row locks melindungi concurrency juga antar-worker.

Tidak ada database atau command authority dalam React state, hash navigation atau sessionStorage. Browser hanya menyimpan handle sesi/client dan command yang belum di-ACK; credential berada pada HttpOnly cookies. Production flag/DB/origin guards mencegah harness didaftarkan sebagai collection service. Build produksi tetap foundation shell; M4 UI lazy hanya dalam Vite development.
