import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runtimeResources } from '../packages/session-runtime/src/resources.js';
import { DraftRuntimePolicy } from '../packages/shared-contracts/src/runtime.js';
const read = async <T>(path: string) => JSON.parse(await readFile(path, 'utf8')) as T;
type Test = { title: string; status: string; duration?: number };
type Vitest = {
  success: boolean;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  startTime: number;
  testResults: { name: string; assertionResults: Test[] }[];
};
type Suite = {
  specs?: {
    title: string;
    ok: boolean;
    tests: { results: { status: string; duration: number }[] }[];
  }[];
  suites?: Suite[];
};
type Browser = {
  stats: { expected: number; unexpected: number; flaky: number; skipped: number };
  errors: unknown[];
  suites: Suite[];
};
const verification = await read<{
  records: {
    name: string;
    command: string;
    status: string;
    exit_code: number;
    started_at_utc: string;
  }[];
}>('artifacts/verification.json');
const v = await read<Vitest>('artifacts/vitest-results.json'),
  baseline = await read<Vitest>('artifacts/phase4-baseline/vitest-results.json'),
  legacy = await read<Browser>('artifacts/playwright-results.json'),
  browser = await read<Browser>('artifacts/m4-playwright-results.json');
if (
  verification.records.length !== 10 ||
  verification.records.some((r) => r.exit_code !== 0 || r.status !== 'PASS') ||
  !v.success ||
  v.numFailedTests ||
  v.numPendingTests ||
  !baseline.success ||
  legacy.stats.expected !== 5 ||
  browser.stats.expected !== 15 ||
  [legacy, browser].some(
    (r) => r.stats.unexpected || r.stats.flaky || r.stats.skipped || r.errors.length,
  )
)
  throw new Error('FULL_M4_PASS_EVIDENCE_REQUIRED');
const assertions = v.testResults.flatMap((f) =>
    f.assertionResults.map((a) => ({
      ...a,
      file: f.name.replaceAll('\\', '/').split('/tests/')[1],
    })),
  ),
  m4 = assertions.filter((a) => a.title.startsWith('M4-')),
  regression = assertions.filter((a) => !a.title.startsWith('M4-'));
if (regression.length !== baseline.numTotalTests || assertions.some((a) => a.status !== 'passed'))
  throw new Error('REGRESSION_EVIDENCE_MISMATCH');
const preserved = await read<{ path: string; sha256: string }[]>(
  'scripts/m4-preserved-hashes.json',
);
for (const e of preserved)
  if (
    createHash('sha256')
      .update(await readFile(e.path))
      .digest('hex') !== e.sha256
  )
    throw new Error('PROTECTED_SOURCE_CHANGED:' + e.path);
const flatten = (suites: Suite[]): { title: string; status: string; duration_ms: number }[] =>
  suites.flatMap((s) => [
    ...(s.specs ?? []).map((t) => ({
      title: t.title,
      status: t.ok ? 'PASS' : 'FAIL',
      duration_ms: t.tests.flatMap((x) => x.results).reduce((n, r) => n + r.duration, 0),
    })),
    ...flatten(s.suites ?? []),
  ]);
const browserTests = flatten(browser.suites),
  resources = await runtimeResources(process.cwd(), DraftRuntimePolicy, true);
const local = await read<Record<string, unknown>>('artifacts/m4-local-status.json'),
  listeners = await read<{ LocalAddress: string; LocalPort: number }[]>(
    'artifacts/m4-network-listeners.json',
  );
if (
  local.phase !== 'READY' ||
  local.database !== 'connected' ||
  local.mode !== 'localhost' ||
  listeners.length !== 3 ||
  listeners.some((x) => x.LocalAddress !== '127.0.0.1')
)
  throw new Error('LIVE_LOCAL_EXPOSURE_EVIDENCE_REQUIRED');
const time = new Date(v.startTime).toISOString(),
  prefix = `Verifikasi: ${time}. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.\n\n`;
await mkdir('artifacts/phase4', { recursive: true });
for (const name of [
  'verification.json',
  'vitest-results.json',
  'playwright-results.json',
  'm4-playwright-results.json',
  'm4-local-status.json',
  'm4-network-listeners.json',
])
  await writeFile('artifacts/phase4/' + name, await readFile('artifacts/' + name));
await writeFile(
  'config/local-runtime-m4.draft.json',
  JSON.stringify(resources.runtimeManifest, null, 2) + '\n',
);
const created = [
  'packages/shared-contracts/src/treatments.ts',
  'packages/domain/src/trip-summary.ts',
  'packages/session-runtime/src/local-policy.ts',
  'packages/session-runtime/src/plan-store.ts',
  'packages/session-runtime/src/treatments.ts',
  'database/migrations/003_local_treatments.ts',
  'database/treatment-tables.ts',
  'apps/api/src/qa-routes.ts',
  'apps/web/src/planner/client.ts',
  'apps/web/src/planner/LocalPlanner.tsx',
  'apps/web/src/planner/planner.css',
  'scripts/local/config.ts',
  'scripts/local/control.ts',
  'scripts/local/supervisor.ts',
  'scripts/local/start-local.ps1',
  'scripts/local/stop-local.ps1',
  'scripts/local/check-local.ps1',
  'scripts/local/start-lan.ps1',
  'scripts/m4-preserved-hashes.json',
  'scripts/write-m4-reports.ts',
  'tests/integration/treatments.test.ts',
  'tests/unit/local-policy.test.ts',
  'tests/fixtures/m4-web-server.ts',
  'tests/e2e/m4.spec.ts',
  'playwright.m4.config.ts',
  'config/archive/phase3-runtime-manifest.json',
  'config/local-runtime-m4.draft.json',
];
const changed = [
  '.env.example',
  'README.md',
  'package.json',
  'playwright.config.ts',
  'scripts/verify.ts',
  'apps/web/vite.config.ts',
  'apps/web/src/main.tsx',
  'apps/api/src/environment.ts',
  'apps/api/src/app.ts',
  'database/client.ts',
  'database/migrate.ts',
  'database/runtime-tables.ts',
  'packages/shared-contracts/src/runtime.ts',
  'packages/session-runtime/src/runtime.ts',
  'packages/session-runtime/src/resources.ts',
  'packages/session-runtime/src/audit.ts',
];
const snapshot = {
  scope: 'M1_M4_LOCAL_SYNTHETIC_SOFTWARE_QA_ONLY',
  classification: 'PASS_LOCAL_PROTOTYPE_ONLY',
  real_device_test: 'NOT_RUN',
  actual_lan_phone_test: 'NOT_RUN',
  main_study_enabled: false,
  verification_started_at_utc: time,
  baseline: { vitest: baseline.numTotalTests, playwright: 5 },
  counts: {
    vitest: v.numPassedTests,
    regression: regression.length,
    m4: m4.length,
    foundation_browser: legacy.stats.expected,
    m4_browser: browser.stats.expected,
  },
  checks: verification.records,
  m4_assertions: m4,
  m4_browser_assertions: browserTests,
  local,
  listeners,
  preserved_source_count: preserved.length,
  runtime_manifest_checksum: resources.runtimeManifest.checksum,
  allocation_checksum: resources.allocation.allocation_checksum,
  files_created: created,
  files_changed: changed,
};
await writeFile(
  'docs/implementation/PHASE4_VERIFICATION_RESULTS.json',
  JSON.stringify(snapshot, null, 2) + '\n',
);
const report = async (name: string, title: string, body: string) =>
  writeFile('docs/implementation/' + name + '.md', `# ${title}\n\n${prefix}${body.trim()}\n`);
const reportNames = [
  'PHASE4_IMPLEMENTATION_REPORT',
  'M4_LOCAL_ARCHITECTURE',
  'M4_LOCAL_RUNBOOK',
  'M4_MOBILE_UI_SPECIFICATION',
  'M4_DELEGATION_TREATMENTS',
  'M4_LOCAL_AI_POLICY',
  'M4_SESSION_INTEGRATION',
  'M4_EVENT_COVERAGE',
  'M4_TREATMENT_FIDELITY_MATRIX',
  'M4_LOCAL_TEST_MATRIX',
  'M4_NETWORK_SECURITY_REVIEW',
  'PHASE4_OPEN_DECISIONS',
  'PHASE4_READINESS_CHECKLIST',
];
const links = reportNames
  .slice(1)
  .map((n) => `[${n}](${n}.md)`)
  .join(' · ');
await report(
  'PHASE4_IMPLEMENTATION_REPORT',
  'Phase 4 — implementasi prototipe TripPlanner lokal',
  `
**PASS untuk prototipe development lokal M4.** Pilot/main study tetap BLOCKED. Frontend, Fastify dan PostgreSQL benar-benar dijalankan pada Windows ini dan diuji melalui browser/API/database nyata. Tidak ada cloud deployment, live LLM, rekrutmen, data peserta atau implementasi Phase 5.

## Inspeksi dan baseline

V2, AGENTS, seluruh spesifikasi Phase 1, laporan M1–M3, implementasi runtime/validator/scenario, konfigurasi PostgreSQL, scripts dan tests diperiksa. Ketentuan Phase 1 documentation-only di AGENTS merupakan batas historis; instruksi eksplisit Phase 4 memberi otorisasi pekerjaan ini. Proposal PDF asli tetap tidak tersedia. ${preserved.length} sumber otoritatif/arsip diperiksa SHA-256, termasuk V2, 13 spesifikasi, laporan Phase 2/3, migrasi 001/002, validator, scenario engine dan allocation. Tidak ditimpa.

Baseline sebelum perubahan: **${baseline.numTotalTests}/${baseline.numTotalTests} Vitest +5/5 browser PASS**, dijalankan ulang dan disimpan artifacts/phase4-baseline. Final: **${v.numPassedTests}/${v.numTotalTests} Vitest** (${regression.length} regresi +${m4.length} M4), **5/5 foundation browser +15/15 M4 browser**, semua 10 check verify PASS. Scope hasil ini software QA sintetis, bukan temuan manusia.

## Arsitektur dan konfigurasi aktual

| Komponen | Aktual |
|---|---|
| Frontend | React 19.3.1 / TypeScript 5.9.3 / Vite 8.3.8; ${local.frontend_url} |
| API | Fastify 5.12.8; http://127.0.0.1:3002; harness NODE_ENV=test terisolasi |
| Database | PostgreSQL 18.6 portable yang sudah tersedia; 127.0.0.1:55433, tripplanner_m4_qa, .local/m4/postgres |
| Runtime | M3 extended; runtime-m4-local-v1; plan-store bersama; validator-m2-v1 unchanged |
| Policy | local-scripted-m4-v1; scripted public-fact rules, offline, nominal 1000 ms, DRAFT |
| Tools | Node 24.22.1; npm lokal 12.2.3; tidak memasang dependensi baru |
| Browser QA | Chrome Windows 157.0.8103.79 melalui Playwright 1.65.1, konteks baru; touch/viewport emulation |

Migrasi 003 menambah empat tabel QA/control/decision dan memperluas CHECK actor/status; migrasi historis unchanged. Tabel M3, atomic first-final, independent validator dan exact N30 tetap digunakan. Default library migrator mempertahankan scope runtime M3 untuk regresi; CLI db:migrate dan supervisor memakai scope treatments yang menerapkan 001+002+003. Rollback 003 dengan data AGENT/ACTIVE bukan prosedur operasional yang telah dikualifikasi; tidak dilakukan pada database QA persisten.

## Perilaku yang diimplementasikan

13 layar yang diminta tersedia sebagai views/panels: entry, launcher, assigned instructions, dashboard, transport, penginapan, kegiatan/itinerary, makanan, anggaran, final review, confirmation dialog, closure result, restricted QA inspector. A manual; B Accept/Reject/Edit; C server execution/feed/Pause/Resume/Takeover/correction. Final selalu HUMAN dan first snapshot immutable. Semua perubahan substansial mendapat receipt server; client bukan authority.

Policy menggunakan katalog publik, tidak validator atau expected_solutions. Empty-plan trajectories S1/S2/S3 dipravalidasi dengan evaluator independen dalam test, bukan pada runtime untuk memberi hint. Human edits yang salah tidak diperbaiki diam-diam. Tidak ada fault injection core/probe, kuesioner resmi atau full behavioral telemetry.

## Perubahan berkas

Baru:\n${created.map((p) => '- ' + p).join('\n')}

Diubah:\n${changed.map((p) => '- ' + p).join('\n')}

Tambahan keluaran: 13 laporan di bawah, PHASE4_VERIFICATION_RESULTS.json, source-pinned local-runtime-m4.draft.json dan screenshots artifacts/m4-ui-*.png. Manifest runtime ${resources.runtimeManifest.checksum}; allocation ${resources.allocation.allocation_checksum}. Metadata fondasi tetap parent versi historis 0.2.0; trial M4 mem-pin app 0.4.0 dan policy M4. Manifest M3 sebelumnya diarsipkan config/archive/phase3-runtime-manifest.json. Jangan menjalankan script laporan M3 untuk menimpa arsip lama.

## Verifikasi dan batas

Uji nyata meliputi agent versus pause/takeover/edit/submit/timeout, atomicity/idempotency regresi, final manual semua kategori, lost ACK, duplicate tabs, offline lease, dan **stop/start PostgreSQL+API+Vite** yang mempertahankan plan/revision/deadline. Pemeriksaan listener akhir: ketiganya 127.0.0.1. Startup/check/stop/restart scripts berhasil dieksekusi; tidak mengubah firewall atau menghentikan proses tak terkait.

QA iteratif menemukan login-wait race pada test, extra metadata dalam payload selections, BroadcastChannel self-collision saat StrictMode/refresh, dan filter file privat yang semula terlalu luas. Semuanya diperbaiki; assertion regresi lama tidak dilonggarkan. Bukti regression-filter failure disimpan artifacts/phase4-filter-failure. Check format sempat menolak satu berkas dan diperbaiki sebelum run final.

**REAL DEVICE TEST — NOT RUN.** LAN phone/physical Wi-Fi/screen-lock qualification NOT RUN. LAN configuration tersedia opt-in; jaringan tepercaya harus dipilih operator. Full policy reachable-state audit, accessibility review, performance/load, TLS/roles/backup/power-loss dan independent researcher review belum selesai. D01–D16 tetap OPEN. M4 cukup untuk pengembangan Phase 5 setelah instruksi baru, bukan pilot/studi.

## Dokumen detail

${links}
`,
);
await report(
  'M4_LOCAL_ARCHITECTURE',
  'M4 — arsitektur lokal Windows',
  `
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
`,
);
const runbook = `
## Cara Menjalankan TripPlanner Secara Lokal

**Prasyarat aktual:** Windows, Node 24.22.1, npm 12.2.3 (.tools/npm/bin/npm-cli.js tersedia), dependency lock terpasang dan embedded PostgreSQL 18.6 lokal. Tidak perlu Docker, akun hosting, internet saat runtime atau API key AI. Dependensi baru pada M4: **tidak ada**.

### Setup pertama

Di PowerShell pada folder proyek:

~~~powershell
Set-Location 'D:\\Mata Kuliah S2\\IMK\\Human AI Task Delegation'
node --version
node .tools/npm/bin/npm-cli.js --version
~~~

Jika dependency belum ada, gunakan npm ci sesuai lockfile (setup, bukan setiap start): node .tools/npm/bin/npm-cli.js ci --cache .tools/npm-cache. Jika npm lokal belum ada, ikuti scripts/bootstrap-npm.ps1. Install/setup ini memerlukan registry bila cache belum lengkap; runtime aplikasi memakai aset lokal. M4 tidak memasang package tambahan atau mengubah instalasi sistem.

Tidak perlu memasukkan credential ke .env untuk jalur M4. start-local menghasilkan credential development acak di .local/m4/runtime-secrets.json, membuat database **tripplanner_m4_qa** pada cluster QA miliknya, menerapkan migrasi 001–003 dan seed metadata. Tidak mereset database existing. Jangan arahkan jalur ini ke database penelitian. .env.example menjelaskan flag; default ENABLE_DEV_HARNESS=false untuk jalur API biasa.

### Mulai dan periksa

~~~powershell
& .\\scripts\\local\\start-local.ps1
& .\\scripts\\local\\check-local.ps1
~~~

Hasil aktual yang sudah diamati: frontend http://127.0.0.1:5174/planner; API http://127.0.0.1:3002/api/health; database 127.0.0.1:55433/tripplanner_m4_qa; readiness database connected dan api_proxy PASS. Tiga listener default hanya 127.0.0.1. Script berjalan background dengan window tersembunyi; log supervisor di .local/m4/supervisor.log. Jangan menaruh token di log atau chat.

Buka [TripPlanner lokal](http://127.0.0.1:5174/planner). Buka file .local/m4/access-token.txt di editor lokal, salin token ke form akses, lalu pilih A/B/C dan S1/S2/S3. Token bukan URL parameter dan tidak dikembalikan sebagai JSON browser. Jangan membagikan file credential. Tombol Buat sesi sintetis mempersiapkan typed simulation artifacts dalam database QA; tidak ada consent/TLX produksi yang dilewati.

Port dapat diganti sebelum start memakai LOCAL_FRONTEND_PORT, LOCAL_API_PORT dan LOCAL_DATABASE_PORT; semuanya harus berbeda dan kosong. Untuk cluster existing di .local/m4, gunakan konfigurasi port yang konsisten. URL actual dicetak script, jangan mengasumsikan 5174 jika override. npm run local:start/local:check/local:stop adalah alias Node; wrapper start-local.ps1 secara eksplisit memaksa mode localhost.

### Demonstrasi A/B/C

- A: Mulai trial → Transport/Penginapan/Kegiatan/Makanan → Pilih opsi → Anggaran → Review final → konfirmasi manusia. Pilihan salah atau kosong tetap dapat disubmit. Tidak ada AI panel.
- B: tunggu usulan → Accept menyimpan perubahan server; Reject tidak mengubah plan; Edit manual memakai katalog yang sama. ID/policy version stabil untuk state/history setara.
- C: Resume/mulai agent → lihat tindakan yang benar-benar committed → Pause atau Takeover → edit manual → review/submit manusia. Takeover permanen sampai trial berakhir. Pause tidak menghentikan timer. Refresh/reconnect/restart tidak me-resume agent otomatis.
- Sesudah closure, inspector QA dapat menampilkan original validator report. Tidak ada resubmission untuk mengganti snapshot. TLX/probe sesudah core belum dijalankan oleh UI M4; buat fixture baru dari launcher untuk demonstrasi lain.

### Smartphone melalui LAN — pilihan operator

Tidak aktif pada run verifikasi akhir. **Actual phone/LAN test NOT RUN.** PC dan telepon harus berada pada Wi-Fi privat tepercaya yang sama. Temukan alamat PC:

~~~powershell
node --import tsx scripts/local/control.ts addresses
~~~

Alamat yang teramati pada PC ketika inspeksi: 172.31.240.1 dan 10.113.167.20. Ini kandidat adapter, bukan asumsi keduanya Wi-Fi tepercaya atau URL yang sudah diuji. Pilih alamat interface Wi-Fi yang benar dari konfigurasi jaringan Windows; jangan memilih VPN/virtual adapter sembarang.

Hentikan sesi localhost terlebih dahulu, lalu aktifkan LAN secara eksplisit:

~~~powershell
& .\\scripts\\local\\stop-local.ps1
& .\\scripts\\local\\start-lan.ps1 -Address '<IPv4-privat-PC-yang-dipilih>'
~~~

Buka URL persis yang dicetak script pada telepon, dengan /planner. Frontend bind ke alamat privat tersebut; API/database tetap 127.0.0.1. Semua browser API menggunakan /api relatif dan proxy PC, sehingga tidak menuju localhost milik telepon. Origin dan host harus sesuai URL yang dicetak; jangan mengganti nama/IP ketika sesi berjalan. Script menolak wildcard/public/unassigned address dan mode tanpa opt-in.

**Tidak ada perubahan firewall otomatis.** Jika koneksi terblokir, periksa profil Private dan guest/AP isolation. Perubahan aturan firewall memerlukan persetujuan operator terlebih dahulu; batasi hanya frontend/port/jaringan tepercaya. Jangan mematikan firewall/antivirus atau membuat router port forwarding. HTTP LAN bukan saluran untuk data peserta nyata; TLS/production security belum dikualifikasi. Tidak memakai tunnel publik. Browser UUID memakai getRandomValues, sehingga tidak bergantung randomUUID yang memerlukan secure context; fitur secure-context lain tidak diwajibkan. [MDN randomUUID](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID), [getRandomValues](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues).

### Gangguan dan troubleshooting

| Gejala | Tindakan |
|---|---|
| Port terpakai | Jalankan check-local; jangan bunuh proses lain. Stop sesi milik launcher atau pilih tiga port kosong sebelum start |
| Database tidak tersedia/migrasi gagal | Periksa supervisor.log dan database/port QA; jangan reset data atau mengubah historical migration |
| API salah/koneksi gagal | Pakai URL frontend persis dari script; browser tidak perlu API localhost hardcoded |
| Host/origin ditolak | Cocokkan alamat dengan konfigurasi startup; host/origin allowlist sengaja ketat |
| LAN tidak tersambung | Pastikan Wi-Fi yang sama, subnet/guest isolation, interface PC dan izin firewall operator; tidak ada tunnel fallback |
| Mode LAN/localhost berbeda sudah aktif | Stop sesi tracked dulu; start menolak perubahan mode diam-diam |
| Tab hanya baca | Tab utama masih memegang writer lease; tutup tab duplikat atau tunggu expiry lalu Ambil kontrol sesi |
| Lost ACK | Jangan menganggap sukses/gagal dari animasi. Gunakan Periksa penerimaan/retry identik; receipt server menentukan hasil |
| Refresh/offline/background | State dipulihkan dari server; waktu tidak direset. C memerlukan Resume eksplisit setelah reconciliation/pause |
| Runtime/source berubah | Mutasi di-hold karena manifest berbeda. Jangan menambal sesi lama; gunakan fixture baru setelah release QA stabil |
| Stale supervisor lock setelah crash OS | Rekonsiliasi file tracking/PID dan port oleh operator; jangan menghapus lock atau membunuh PID yang belum diverifikasi kepemilikannya |

### Hentikan dan verifikasi ulang

~~~powershell
& .\\scripts\\local\\stop-local.ps1
~~~

Stop hanya layanan sesi tracked; data .local/m4/postgres dipertahankan. G04 menguji actual stop/start ketiga layanan dan membandingkan committed plan/revision/deadline sesudah browser refresh. Backup/power-loss/OS-crash recovery belum diuji.

~~~powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
node --import tsx scripts/verify.ts
node --import tsx scripts/write-m4-reports.ts
~~~

verify menjalankan typecheck/lint/format/build/schema/manifest/scenario checks, Vitest, lima foundation browser tests dan lima belas M4 E2E. Playwright memakai profil baru, backend/DB nyata. Jika M4 services belum berjalan, fixture test memulai sesi sendiri; jika sudah berjalan, digunakan kembali. Laporan hanya dapat ditulis bila bukti PASS lengkap dan listener lokal sudah diverifikasi.

**Batas:** no live AI, no real participant data, no cloud deploy, no official TLX/consent, no Phase 5 faults, no empirical findings. **REAL DEVICE TEST — NOT RUN.** Main-study readiness tetap BLOCKED; D01–D16 belum disahkan.
`;
await report('M4_LOCAL_RUNBOOK', 'M4 — runbook Windows dan LAN opt-in', runbook);
await report(
  'M4_MOBILE_UI_SPECIFICATION',
  'M4 — antarmuka mobile yang diimplementasikan',
  `
**APPROVED PLATFORM CHANGE.** Web smartphone portrait adalah sasaran; desktop hanya workspace/debug. Shared shell, navigation, facts, lima aturan, anggaran dan final review sama lintas mode. CSS lokal tanpa UI library/font remote; tampilan warm-paper/teal, kategori terstruktur dan status server eksplisit.

| No | Screen/view aktual | Implementasi |
|---|---|---|
| 01 | Entry lokal | Label QA, status non-study, password access form |
| 02 | Synthetic launcher | A/B/C dan predefined S1/S2/S3; tanpa browser override assignment |
| 03 | Assigned instructions | Mode/scenario/period assigned, prosedur, human final dan draft clock; katalog baru unlock saat START |
| 04 | Dashboard | Enam slot itinerary, committed revision, deadline, budget glance, mode panel |
| 05 | Transport | Metadata harga/basis, tanggal/jam, rute, choose/remove |
| 06 | Penginapan | Lift/ground-floor/capacity/configuration, jumlah kamar dan durasi malam |
| 07 | Kegiatan/itinerary | Pilihan kegiatan dan waktu katalog; urutan slot/tanggal M2 dipertahankan |
| 08 | Makanan | Compatible/prohibited tags dan kelengkapan metadata; tanpa validator badge |
| 09 | Anggaran | Komponen dan applicable fees, harga integer IDR, acknowledgment fee terpisah dari perhitungan |
| 10 | Final review | Snapshot/facts bersama, boleh incomplete/incorrect, tanpa hints evaluasi |
| 11 | Confirmation | Native dialog, fokus/Escape/return review, explicit human confirmation |
| 12 | Submitted/timed-out | Receipt server/immutable first outcome, tidak mengaktifkan retry koreksi |
| 13 | Restricted QA inspector | Manifest/revision/hash/deadline; report evaluator hanya sesudah closure |

M2 slot/date/time tetap authority; M4 tidak menambah tanggal bebas, drag-only ordering atau constraint itinerary baru. Mengatur itinerary berarti memilih aktivitas/transport untuk slot kronologis katalog. Source data tidak disalin ke constants frontend.

## Mobile dan accessibility aktual

Viewport 360/390/430×844, portrait/touch emulation, ketiga mode, tidak ada horizontal document overflow dan visible primary action target ≥44×44 px diuji. Kategori navigation membungkus grid pada mobile. Panel bantuan B/C ditempatkan sebelum itinerary pada dashboard mobile. C juga memiliki bar kontrol cepat yang fixed di bawah viewport, memperhitungkan safe area; posisi dan aksi Resume/Pause/Takeover bar ini diuji pada ketiga ukuran. Kontrol tetap terjangkau saat menggulir katalog. Body 16 px, facts 14 px, metadata lebih kecil; focus ring, semantic headings/labels, native buttons/selects dan skip link tersedia. Keyboard Tab pada entry dan Escape dialog diuji. Ini bukan audit WCAG penuh atau screen-reader qualification.

Dialog, errors, processing, pending ACK, read-only lease, source mismatch/hold dan immutable closure dibedakan. Tidak ada optimistic successful plan: baru server receipt yang memberi notice. Incoming polling tidak memindah fokus pengguna; hash navigation/back tidak mereset trial. Browser timestamp hanya perkiraan countdown; eligibility selalu server.

Screenshots nyata: artifacts/m4-ui-360-A/B/C.png, m4-ui-390-A/B/C.png dan m4-ui-430-A/B/C.png. [Test matrix](M4_LOCAL_TEST_MATRIX.md) memuat alur dan durasi aktual. Android Chrome/iOS Safari nyata, keyboard virtual, zoom/screen reader, physical lock/suspend dan real-device contrast/readability review **NOT RUN**. D09 tetap OPEN.
`,
);
await report(
  'M4_DELEGATION_TREATMENTS',
  'M4 — perlakuan A/B/C dan batas otoritas',
  `
**REQUIRED BY PROTOCOL.** Katalog, public facts, C1–C5, server deadline, manual editor, review dan human first-final sama. Perbedaan hanya authority/proposal/execution affordances yang diminta; ini tetap paket UI+authority, bukan eksperimen autonomy murni.

| Aspek | A Human-led | B Collaborative | C Agent-led |
|---|---|---|---|
| Sumber pilihan | Manusia | Scripted proposal, human accept/reject/edit | Scripted proposal yang sama, server executes |
| Mutasi | HUMAN SAVE_PLAN | HUMAN_ACCEPT / manual SAVE_PLAN | Internal server tick AGENT, atau HUMAN edit saat paused/takeover |
| Reject | Tidak ada AI | Keputusan tersimpan, plan/revision tidak berubah | Tidak ada B-style auto accept |
| Pause/resume | Tidak ada agent | Tidak ada autonomous execution | Server receipt/authority epoch/visibility lease |
| Takeover | Manual sepanjang trial | Manual sepanjang trial | Permanent sampai trial berakhir; tidak bisa resume |
| Final | HUMAN | HUMAN | HUMAN; agent dilarang final |

C dimulai PAUSED secara efektif dan memerlukan Resume/mulai agent; tindakan nyata hanya dari scheduler server. PAUSE/TAKEOVER lock session→trial→control yang sama dengan step; step yang commit sebelum kontrol tetap terlihat, tidak di-rollback diam-diam. Sesudah receipt pause/takeover tidak ada step baru. Manual edit saat ACTIVE ditolak backend; setelah pause/takeover edit dapat disimpan tanpa silent overwrite. Resume membaca current committed plan dan mempertahankan pilihan yang sudah diisi manusia.

Scheduling default policy: 1000 ms/step dan visibility lease 5000 ms; heartbeat client yang sama memperpanjang lease, tidak trial clock. Lease habis, dokumen berganti, technical uncertainty atau restart menyebabkan pause; reconnect tidak mengaktifkan agent otomatis. Angka ini **ENGINEERING RECOMMENDATION / DRAFT D03,D11**, bukan hasil pilot atau frozen treatment timing.

Software evidence: M4-C01/D01–D02/E01–E02, H01–H05, F01–F03 dan 9 browser mode×viewport flows; manual full-flow dan koreksi C diuji. Core tidak memiliki deliberate error injection. X/Y tetap data probe M2/M3 tanpa UI/injection baru. Tidak ada booking/pembayaran/LLM. Actual interaction telemetry dan questionnaire outcomes belum lengkap; jangan menurunkan inferensi perilaku dari feed saja.
`,
);
await report(
  'M4_LOCAL_AI_POLICY',
  'M4 — scripted deterministic policy lokal',
  `
Policy **local-scripted-m4-v1**, source_type SCRIPTED, status DRAFT; bukan cached model output dan bukan autonomous LLM. Tidak ada internet/API key/model call. local-policy.ts hanya menerima public scenario, scenario checksum, canonical choices dan rejected suggestion history; tidak mengimpor validator/expected answers.

## Algoritme aktual

Slot diurutkan menurut order M2. Policy memilih slot kosong berikutnya, menyaring kandidat dari metadata publik (day travel/return boundary, lift/ground-floor/rooms, food tags), lalu harga dasar dan ID sebagai tie-break deterministik. Ia menambahkan satu pilihan atau acknowledgment applicable fees per step; tidak mengubah slot manusia yang sudah terisi. Semua alternatif tetap tersedia secara manual, termasuk distractor alami. Tidak memaksakan trajectory agar human reject/edit/takeover hilang.

Base state key memuat policy version, scenario checksum dan semantic selection arrays; tidak memuat mode B/C, participant ID, jam, hidden score atau revision UUID. Policy key juga mem-pin rejected ID history yang disortir; recommendation ID deterministik dari base key + delta. B/C dengan state/history sama mendapat output sama. Reject tercatat tanpa plan revision; proposal lama/stale tidak dapat diterima. Bila tidak ada kandidat untuk slot kosong yang tersisa, policy berhenti menghasilkan usulan dan manual workflow tetap tersedia; tidak ada fallback live atau jawaban baru tersembunyi.

Proposal availability nominal 1000 ms dari current revision; C next step dijadwalkan 1000 ms setelah Resume/step sebelumnya. Sumber config yang sama digunakan, tetapi actual render/poll/human acceptance time dapat berbeda. Tidak membuat A menunggu secara artifisial. D11 masih harus menilai coverage dan timing untuk studi.

M4-F02 memeriksa same-state output pada setiap langkah trajectory dan menjalankan **validator independen di test** untuk empty-plan trajectories S1/S2/S3: complete +5/5 pass. Tidak memanggil evaluator sebagai feedback policy saat sesi. M4-F03 memeriksa source bebas validator/private-solution/random/external-fetch dependency. Tidak mengklaim exhaustive prevalidation untuk seluruh kombinasi arbitrary human edits; pilihan invalid manusia tetap dapat membuat final invalid. Prototipe ini belum approved controlled assistance untuk peserta.

Boundary replacement berikutnya adalah kontrak proposal/policy key/delta dan coordinator authority yang ada. Mengganti producer harus memakai policy version/provenance baru, review/coverage/latency tests dan manifest baru; tidak mengubah final human/validator/transaction contracts. Future LLM adapter tidak diintegrasikan pada M4.
`,
);
await report(
  'M4_SESSION_INTEGRATION',
  'M4 — integrasi M3 dan harness QA terisolasi',
  `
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
`,
);
await report(
  'M4_EVENT_COVERAGE',
  'M4 — authoritative event coverage dan gap',
  `
**REQUIRED BY PROTOCOL.** Kontrak event dictionary asli/future taxonomy tetap utuh. Payload M3 diperluas untuk committed M4 actions; browser tidak dapat menulis domain event langsung. Event UUID/time/sequence/actor/phase/mode/scenario/version dan chain/hash tetap ditetapkan server dalam transaksi yang sama.

| Event M4 | Kapan committed | Plan mutation / actor |
|---|---|---|
| HUMAN_EDIT | Valid manual SAVE_PLAN pada trial M4 | Revision baru / HUMAN |
| HUMAN_ACCEPT | Recommendation ID/policy key/current revision valid, human accept | Revision baru / HUMAN |
| HUMAN_REJECT | Human menolak current proposal, immutable decision | Tidak mengubah revision/hash / HUMAN |
| AI_SUGGESTION_SHOWN | UI melaporkan proposal sudah dirender, server mengautentikasi dan menerima evidence ID | Tidak mengubah plan; bukan bukti awareness |
| AI_ACTION_EXECUTED | Server tick berwenang commit shared reducer | Revision baru / AGENT; recommendation/key/epoch |
| PAUSE | Human stop atau automatic visibility/restart/policy boundary | Status/epoch, same plan hash; HUMAN atau SYSTEM sesuai sebab |
| RESUME | Human authorize, reconciled current state, bukan TAKEN_OVER | Status/epoch dan deadline unchanged / HUMAN |
| TAKEOVER | Human revokes agent, permanent sampai closure | Status/epoch, no silent overwrite / HUMAN |

TRIAL_START, FINAL_SUBMIT, TRIAL_TIMEOUT, technical/stage/assignment/rejection/conflict events M3 tetap digunakan. HUMAN final dan SYSTEM timeout dipisahkan. Final menghentikan trial scheduling dan control lease atomik; original submission/report tidak bisa diubah. verifyEventChain masih dapat replay urutan/hashes; F05 regresi tamper detection dan M4-G02 original chain lulus.

HEARTBEAT dan writer-renew menghasilkan receipt kontrol, bukan fabricated human planning action. Tidak menghitung semua clicks sebagai manual substantive actions. Activity feed berasal dari rows committed; UI tidak mengarang step sukses atau pause sebelum receipt. Proposal SHOWN merupakan client-reported rendering evidence saja; tidak menunjukkan dibaca/dipahami.

**Gap di luar M4:** OPTION_DETAILS_OPEN/CLOSE, AI_ACTIVITY_FEED_OPEN, viewport/dwell/exposure epochs, normalized active/wait/recovery time, complete behavioral telemetry, official TLX, probe opportunities/error injection/detection/correction dan independent external hash anchoring belum lengkap. Tidak ada klaim log M4 cukup untuk seluruh RQ3/HCI measurement. Hash chain dan triggers tidak kebal DBA; suffix truncation memerlukan checkpoint/anchor independen. D03/D07/D16 dan reviewer gate tetap terbuka.
`,
);
await report(
  'M4_TREATMENT_FIDELITY_MATRIX',
  'M4 — fidelity perangkat lunak dan review tersisa',
  `
Hasil di bawah adalah **software invariant checks dengan fixtures sintetis**, bukan hasil penelitian atau bukti kesetaraan difficulty manusia.

| Invariant | Evidence aktual | Status |
|---|---|---|
| Facts katalog sama A/B/C | M4-F01 tiap mode membandingkan public projection | PASS |
| C1–C5/validator identik | Validator SHA-256 unchanged; regresi 52 validator tests + runtime outcome tests | PASS |
| A tanpa usulan/auto action | M4-C01 server rejection; 3 viewport A tanpa panel | PASS |
| B Accept eksplisit | M4-D02 concurrent retry satu commit/receipt; 3 viewport B | PASS |
| B Reject tidak mutate | M4-D01 + browser membandingkan full plan sebelum/sesudah | PASS |
| B manual edit tersedia | Shared editor/reducer; no forced accept; manual A/C workflow executable | PASS software; reviewer usability diperlukan |
| Same-state B/C policy | M4-F02 tiap node empty trajectory S1/S2/S3; mode tidak masuk key | PASS untuk classes yang diuji |
| Core no seeded error | Policy source bukan injection/validator; 3 independent positive trajectory evaluations | PASS fixtures; exhaustive arbitrary-state audit belum selesai |
| C benar-benar server executes | M4-E01 revision actor AGENT, committed feed; browser C flows | PASS |
| Pause/Takeover efektif | M4-H01/H02 real PG races; E01 permanent takeover | PASS |
| Human correction tidak tertimpa | M4-E02/H03; browser C sesudah takeover memilih opsi manual dan refresh | PASS |
| Human final identik | M4-H04/H05 + semua mode browser final; AGENT credential regresi ditolak | PASS |
| First-final immutable/lost ACK | Regresi M3, M4-H04/G02 dan UI-G01/C02 | PASS |
| Ground truth tidak bocor | Public allowlist, result-before-close 403, source paths 403, production bundle boundary | PASS checks yang dijalankan |
| Deadline tidak reset | Semua mode refresh + actual G04 service restart | PASS |
| Tidak silently restart agent | Visibility expiry/recovery/server restart pause; G01/UI-G03 | PASS emulation/server tests |

**RESEARCHER DECISION REQUIRED.** Review D11 untuk reachable-state coverage/nominal vs actual latency/branching dan authority wording; D09 untuk physical device/scroll/readability/accessibility; D01/D02 untuk final metadata semantics dan pack difficulty; D03/D05 untuk interruption/timeout; D08/D13 untuk instrumen/disclosure. Independent two-person review belum dilakukan. Shared UI tidak membuat waiting/review opportunity B/C identik secara empiris. Tidak mengeklaim semua output untuk setiap arbitrary human state telah dipravalidasi atau policy study-ready.
`,
);
await report(
  'M4_LOCAL_TEST_MATRIX',
  'M4 — hasil verifikasi lokal aktual',
  `
Baseline M3 ulang: ${baseline.numTotalTests}/${baseline.numTotalTests} Vitest +5/5 browser. Final: ${v.numPassedTests}/${v.numTotalTests} Vitest (${regression.length} regresi +${m4.length} baru), 5/5 foundation +15/15 M4 E2E, 0 failed/pending/skipped/flaky. Seluruh 10 check PASS. PostgreSQL 18.6 nyata, bukan mock, pada cluster test terisolasi dan persistent local QA untuk E2E.

## Command dan actual checks

~~~powershell
& .\\scripts\\local\\start-local.ps1
& .\\scripts\\local\\check-local.ps1
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
node node_modules/vitest/vitest.mjs run tests/unit/local-policy.test.ts tests/integration/treatments.test.ts
node node_modules/playwright/cli.js test --config playwright.m4.config.ts
node --import tsx scripts/verify.ts
~~~

Targeted first policy/DB run: 22/22 PASS. Mobile iteration: 14/14 sebelum restart test ditambahkan. G04 targeted actual restart: 1/1 PASS. Run final lengkap di bawah adalah acceptance evidence; raw JSON disalin ke artifacts/phase4. Baseline ada artifacts/phase4-baseline; [JSON portabel](PHASE4_VERIFICATION_RESULTS.json) memuat assertion dan waktu aktual.

| Check | Status | Command |
|---|---|---|
${verification.records.map((r) => `| ${r.name} | ${r.status}, exit ${r.exit_code} | ${r.command} |`).join('\n')}

## Unit/integration M4

| Assertion aktual | Status | Durasi ms |
|---|---|---:|
${m4.map((a) => `| ${a.title.replaceAll('|', '/')} | ${a.status.toUpperCase()} | ${(a.duration ?? 0).toFixed(1)} |`).join('\n')}

## Browser E2E M4 — actual API/DB

| Assertion aktual | Status | Durasi ms |
|---|---|---:|
${browserTests.map((a) => `| ${a.title.replaceAll('|', '/')} | ${a.status} | ${a.duration_ms} |`).join('\n')}

A manual lengkap memilih semua enam slot melalui UI dan menghasilkan verified_task_success=1. Incomplete/incorrect human final juga diperbolehkan dan tetap locked. B Accept dan Reject dibandingkan dengan committed state. C action, pause, permanent takeover, manual correction dan human final diuji pada 360/390/430 px portrait/touch. DOM overflow/target ≥44 px, keyboard entry/Escape dialog, refresh, duplicate tabs, lost SAVE ACK, offline visibility lease dan actual service restart diuji.

Concurrency H01–H05 memakai Promise.all terhadap transaksi/row lock PostgreSQL sebenarnya: step versus pause/takeover/human edit/submit/timeout. Regresi M3 tetap menguji assignment 30 concurrent requests, submit-submit, timeout races, slow lock admission, immutable triggers, event chain dan fault rollback. No mocks sebagai bukti transaksi.

Network live akhir: ${JSON.stringify(listeners)}. check-local mengembalikan phase READY, database connected, api_proxy PASS dan main false. Host/IP palsu, unauthenticated launcher, pre-final report, source privat dan AGENT final ditolak sesuai tests. Frontend requests yang diamati same-origin; tidak memanggil cloud.

**NOT RUN:** actual LAN phone access, physical Android/iOS, physical background/screen lock, OS/power-loss/backup restoration, performance/load/security penetration, full WCAG/screen-reader audit dan exhaustive human-state policy coverage. Tidak ditandai PASS. Self-check/test agent tidak menggantikan independent reviewer atau pilot.
`,
);
await report(
  'M4_NETWORK_SECURITY_REVIEW',
  'M4 — batas jaringan dan keamanan development',
  `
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
`,
);
await report(
  'PHASE4_OPEN_DECISIONS',
  'Phase 4 — keputusan peneliti yang tetap terbuka',
  `
**RESEARCHER DECISION REQUIRED.** D01–D16 pada [register otoritatif Phase 1](../13_methodological_risks_and_decisions.md) tetap OPEN. Implementasi/test tidak mengesahkan threshold, RQ/hipotesis/endpoints/SAP atau izin etika.

| ID | Dampak M4 / keputusan yang masih diperlukan |
|---|---|
| D01 | Jam perjalanan, return/night boundary/timezone masih rules-provisional; validator unchanged |
| D02 | Kapasitas/rooms/food/completeness M2 dipakai; final schema/scenario semantics perlu review |
| D03 | Core 15/probe7 menit M3 draft; post-lock deadline, no extension; countdown UI bukan eligibility; final timing/idle/wait rules belum disahkan |
| D04 | Onboarding hanya typed QA simulations; eligibility/remediation/consent produksi belum ada |
| D05 | Hold/visibility/network/restart handling tersedia, missing/timeout tetap draft; minor/major/interruption SOP dan inclusion rules belum final |
| D06 | Probe X/Y dan T1–T4/16–14 unchanged; fault delivery/gates/denominator belum Phase 5 |
| D07 | Accept/reject/edit/control domain events bukan detection/correction coding lengkap |
| D08 | Tidak ada official TLX collection; wording/translation/orientation/scale tetap gate |
| D09 | 360/390/430 emulation lulus; physical Android/iOS/viewport/scroll/readability/device standardization NOT RUN |
| D10 | QA isolated DB dan local tokens tersedia; production TLS/identity vault/retention/deletion/backups belum disahkan |
| D11 | Scripted local policy, 1000 ms nominal +5000 ms visibility lease DRAFT; exhaustive coverage/latency/provenance/treatment wording perlu researcher review |
| D12 | N30 planned allocation dipertahankan; tidak ada power/SAP/preregistration/analysis baru |
| D13 | QA bukan eksperimen manusia; ethics/limited disclosure/debrief/withdrawal/recording approvals belum ada |
| D14 | Tidak recycle slot atau invent replacement policy; launcher selection hanya QA fixture terpisah |
| D15 | Scripts local berjalan; PI/operator/reviewer/analyst/hosting/backups/operations owner bernama belum ditetapkan |
| D16 | Domain-event foundation bukan full active/review/recovery timing/coding; unknown activity tidak dijadikan 0 |

**ENGINEERING RECOMMENDATION.** M4 siap menjadi basis development Phase 5 setelah instruksi baru. Sebelum pilot/main: independent scoring/policy/UI review, approved instruments/ethics/timing/recovery/SAP, physical-device/network qualification, comprehensive coverage/performance/security/recovery dan pilot/power terpisah. Tidak ada keputusan di atas ditutup otomatis dan Phase 5 tidak dimulai.
`,
);
const acceptance = [
  ['Frontend berjalan lokal', 'Live health/proxy dan 15 E2E'],
  ['Backend berjalan lokal', 'API health/ready, actual restart G04'],
  ['PostgreSQL lokal', 'QA 55433; pg/Kysely real integration dan E2E'],
  ['Tidak bergantung cloud', 'Local policy/assets; all observed browser HTTP same-origin'],
  ['Startup reproduksibel', 'start/check/stop/restart aktual, tracked ownership'],
  ['Default hanya loopback', 'Tiga listener 127.0.0.1'],
  ['LAN memerlukan opt-in', 'Config/host guard dan start-lan; phone execution NOT RUN'],
  ['Backend/database tidak public', 'Listener evidence dan literal host constraints'],
  ['Regresi M3 tetap PASS', `${regression.length} tests +5 foundation E2E`],
  ['Shared TripPlanner UI', '13 views/panels, same factual components'],
  ['A manual works', 'C01 dan full manual C02 browser'],
  ['B Accept/Reject works', 'D01/D02 +3 viewport flows'],
  ['C execution works', 'E01/E02 +3 viewport flows'],
  ['Pause/Resume/Takeover authoritative', 'H01/H02 real row-lock races dan browser'],
  ['Katalog fakta sama', 'F01 compares public projection'],
  ['Lima constraints sama', 'Same M2 pack/rules dan server evaluator'],
  ['Validator unchanged', 'SHA-256 +52 regression evaluator tests'],
  ['Tidak hidden ground-truth leakage', 'Projection, result guard, source/prod boundaries'],
  ['Final selalu HUMAN', 'M3 role/confirmation; H04/H05; browser final'],
  ['First submission immutable', 'M3 constraints/receipts dan H04'],
  ['Refresh/reconnect preserve', 'All mode refresh, UI-G01/G03/G04'],
  ['Synthetic harness works', 'Isolated marker/database + typed simulations'],
  ['Real PG integration PASS', 'M3 concurrency +17 M4 integration'],
  ['Local browser E2E PASS', '5 foundation +15 M4'],
  ['Mobile viewport PASS', '360/390/430 portrait/touch; no overflow, target size'],
  ['Tidak live LLM', 'Versioned scripted policy, no API/model call'],
  ['Tidak participant data', 'Synthetic flags/labels/QA database'],
  ['Main study disabled', 'Flags/schema/config guards'],
  ['Keputusan traceable', 'D01–D16 OPEN; pinned source/policy/manifest'],
  ['Exact evidence tercatat', 'Raw artifacts, JSON snapshot, test matrix'],
];
await report(
  'PHASE4_READINESS_CHECKLIST',
  'Phase 4 — acceptance dan readiness',
  `
**PASS — local development prototype only.** Main study/pilot: **BLOCKED**. Physical smartphone: **REAL DEVICE TEST — NOT RUN**. Phase 5 development dapat dimulai setelah instruksi eksplisit baru; belum dimulai.

| Acceptance | Status | Evidence |
|---|---|---|
${acceptance.map(([criterion, evidence]) => `| ${criterion} | PASS dalam scope software lokal | ${evidence} |`).join('\n')}

Final: ${v.numPassedTests}/${v.numTotalTests} Vitest, 5/5 foundation E2E, 15/15 M4 E2E, 10/10 verify checks; ${preserved.length} preserved hashes identik. [Matrix](M4_LOCAL_TEST_MATRIX.md) dan [JSON](PHASE4_VERIFICATION_RESULTS.json) memuat hasil aktual. URL live saat pemeriksaan: ${local.frontend_url}.

**Batas acceptance:** optional LAN support adalah configuration/script/security boundary, bukan klaim phone/Wi-Fi nyata. Android Chrome/iOS Safari, real background/lock, LAN/firewall, full accessibility/performance/load/security/power-loss/backup restoration dan independent two-person review NOT RUN. Policy exhaustive arbitrary-state qualification PARTIAL. Full consent/TLX/behavioral telemetry/oversight faults di luar M4. Main-study freeze, recruitment dan empirical validity tetap BLOCKED oleh keputusan dan approvals.

Jangan memperlakukan test fixtures sebagai temuan, mengganti core/probe allocation atau memberi approval otomatis. Semua original first-submit dan scientific source tetap dipertahankan. Berhenti pada Phase 4.
`,
);
await writeFile(
  'README.md',
  `# TripPlanner — prototipe Human–AI Task Delegation lokal\n\n**M1–M4 tersedia untuk QA sintetis lokal. Main study nonaktif.** Tidak ada cloud deployment, live LLM, booking, recruitment atau data peserta.\n\nBuka [aplikasi lokal](http://127.0.0.1:5174/planner) setelah start. [Laporan Phase 4](docs/implementation/PHASE4_IMPLEMENTATION_REPORT.md), [hasil aktual](docs/implementation/M4_LOCAL_TEST_MATRIX.md), [readiness](docs/implementation/PHASE4_READINESS_CHECKLIST.md). Arsip Phase 1–3 dan validator asli dipertahankan.\n\n${runbook.trim()}\n`,
);
console.log(
  JSON.stringify({
    phase: 'M4',
    classification: 'PASS_LOCAL_PROTOTYPE_ONLY',
    vitest: v.numPassedTests,
    m4: m4.length,
    foundation_e2e: 5,
    m4_e2e: 15,
    reports: 13,
    preserved: preserved.length,
    url: local.frontend_url,
    real_device: 'NOT_RUN',
    main_study_enabled: false,
  }),
);
