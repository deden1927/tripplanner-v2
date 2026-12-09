# M4 — batas jaringan dan keamanan development

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**ENGINEERING RECOMMENDATION.** Default akhir teramati: frontend 127.0.0.1:5174, API 127.0.0.1:3002, PostgreSQL 127.0.0.1:55433; health/readiness/proxy PASS. Tidak membuka LAN secara default. Tidak ada cloud/tunnel/public reverse proxy, router forwarding atau perubahan firewall/antivirus.

LAN hanya melalui start-lan.ps1 dengan assigned private IPv4 PC + ENABLE_LOCAL_LAN=true/DEV_ACCESS_MODE=lan. Hanya frontend bind ke interface tersebut; backend/database tetap loopback. Konfigurasi menolak 0.0.0.0, IP public/unassigned, insecure main/live flags dan conflicting ports. Alamat yang terdeteksi bukan bukti jaringan tepercaya; operator wajib memilih adapter Wi-Fi yang benar. Actual LAN/phone test **NOT RUN**.

## Proteksi yang ada

- Vite allowedHosts eksplisit dan middleware exact hostname; bukan wildcard. Vite sendiri mengizinkan IP secara default, sehingga middleware tetap diperlukan untuk pembatasan proyek ini. [Vite server options](https://vite.dev/config/server-options).
- Proxy menghapus header proxy dari browser dan menggantinya dengan private secret serta configured frontend origin. API hanya menerima loopback + secret + matching origin; tidak mempercayai client-forwarded assignment/actor.
- QA access token diperlukan untuk launcher/inspector; credentials random 256-bit, constant-time compare, HttpOnly SameSite cookies dan path sesi terpisah. Tidak ada raw credential JSON/URL/log atau unlimited admin control. Browser bearer hanya digunakan untuk login lokal.
- Strict DTO, body 64 KiB, bounded in-memory rate bucket, no wildcard CORS, no raw domain-event/test-artifact endpoint. Production/test-environment/database-name/marker gates aktif.
- /scenarios, .local/.env, private validator/session-runtime/database source ditolak oleh dev file boundary; /api tetap menuju backend allowlisted handlers. Source private teruji 403; public M2 projection tidak mengandung answer keys.
- M4 UI hanya lazy development route /planner; build participant/production tetap tanpa harness. Pseudonyms dan explicit QA scope memisahkan seluruh data dari dataset studi resmi yang belum diimplementasikan.

## Batas yang tetap nyata

HTTP LAN plaintext bukan transport data peserta; cookie Secure/TLS/production roles/vault/retention/ethical deletion belum diimplementasikan atau dikualifikasi. Local Windows credential-file ACL mengikuti folder pengguna; mode file bukan bukti hardening lintas akun. Pengguna lokal tepercaya dan administrator OS/DB adalah threat-model boundary, bukan perlindungan dari superuser jahat. Rate limiter satu instance, bukan distributed protection. Private Vite server tetap development server; jangan mempublikasikannya atau menganggap semua source UI rahasia.

Physical Wi-Fi, guest isolation, firewall allow-rule dan secure-context browser differences memerlukan uji operator/ponsel nyata. Tidak ada firewall change yang diaplikasikan. Backup/power loss, external hash anchoring, production penetration/load serta independent security review **NOT RUN**. D09/D10/D13/D15 tetap gate sebelum participant data.
