import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { runtimeResources } from '../packages/session-runtime/src/resources.js';
import { DraftRuntimePolicy } from '../packages/shared-contracts/src/runtime.js';

type Assertion = { title: string; status: string; duration?: number };
type TestReport = {
  success: boolean;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  startTime: number;
  testResults: { name: string; assertionResults: Assertion[] }[];
};
const readJson = async <T>(path: string) => JSON.parse(await readFile(path, 'utf8')) as T;
const verification = await readJson<{
  records: {
    name: string;
    command: string;
    status: string;
    exit_code: number;
    started_at_utc: string;
  }[];
}>('artifacts/verification.json');
const tests = await readJson<TestReport>('artifacts/vitest-results.json');
const baseline = await readJson<TestReport>('artifacts/phase3-baseline/vitest-results.json');
const browser = await readJson<{
  stats: { expected: number; unexpected: number; flaky: number; skipped: number };
  errors: unknown[];
}>('artifacts/playwright-results.json');
const baselineBrowser = await readJson<{
  stats: { expected: number; unexpected: number; flaky: number; skipped: number };
}>('artifacts/phase3-baseline/playwright-results.json');
const database = await readJson<{
  version: string;
  mock_database: boolean;
  migration_history: unknown[];
  observed_at_utc: string;
}>('artifacts/m3-postgres-evidence.json');
if (
  verification.records.length !== 9 ||
  verification.records.some((r) => r.status !== 'PASS' || r.exit_code !== 0) ||
  !tests.success ||
  tests.numTotalTests !== tests.numPassedTests ||
  !baseline.success ||
  baselineBrowser.stats.expected !== 5 ||
  baselineBrowser.stats.unexpected !== 0 ||
  database.mock_database ||
  browser.stats.expected !== 5 ||
  tests.numFailedTests ||
  tests.numPendingTests ||
  browser.stats.unexpected ||
  browser.stats.flaky ||
  browser.stats.skipped ||
  browser.errors.length
)
  throw new Error('COMPLETE_PASS_EVIDENCE_REQUIRED');
const all = tests.testResults.flatMap((file) =>
  file.assertionResults.map((a) => ({
    ...a,
    file: file.name.replaceAll('\\', '/').split('/tests/')[1],
  })),
);
const m3 = all.filter((a) => a.title.startsWith('M3-'));
const old = all.filter((a) => !a.title.startsWith('M3-'));
if (old.length !== baseline.numTotalTests || old.some((a) => a.status !== 'passed'))
  throw new Error('PHASE2_REGRESSION_COUNT_MISMATCH');
const preserved = await readJson<{ path: string; sha256: string }[]>(
  'scripts/m3-preserved-hashes.json',
);
for (const entry of preserved)
  if (
    createHash('sha256')
      .update(await readFile(entry.path))
      .digest('hex') !== entry.sha256
  )
    throw new Error('PRESERVED_SOURCE_CHANGED:' + entry.path);
const resources = await runtimeResources(process.cwd(), DraftRuntimePolicy);
const started = new Date(tests.startTime).toISOString();
const prefix = `Tanggal pengujian: ${started}. **SYNTHETIC QA ONLY; DRAFT; main_study_enabled=false.** Tidak ada data peserta atau temuan penelitian.\n\n`;
const report = async (name: string, title: string, body: string) =>
  writeFile(`docs/implementation/${name}.md`, `# ${title}\n\n${prefix}${body.trim()}\n`);
await mkdir('docs/implementation', { recursive: true });
await mkdir('artifacts/phase3', { recursive: true });
await writeFile(
  'config/runtime-manifest.draft.json',
  JSON.stringify(resources.runtimeManifest, null, 2) + '\n',
);
const snapshot = {
  scope: 'M1_M3_SYNTHETIC_SOFTWARE_QA_ONLY',
  classification: 'PASS_M3_SOFTWARE_ONLY',
  main_study_enabled: false,
  started_at_utc: started,
  counts: {
    baseline_vitest: baseline.numTotalTests,
    regression_vitest: old.length,
    m3_vitest: m3.length,
    total_vitest: tests.numTotalTests,
    passed_vitest: tests.numPassedTests,
    playwright: browser.stats,
  },
  database,
  preserved_source_count: preserved.length,
  allocation_checksum: resources.allocation.allocation_checksum,
  allocation_counts: resources.allocation.counts,
  runtime_manifest_checksum: resources.runtimeManifest.checksum,
  verification: verification.records,
  m3_assertions: m3,
};
await writeFile(
  'docs/implementation/PHASE3_VERIFICATION_RESULTS.json',
  JSON.stringify(snapshot, null, 2) + '\n',
);
for (const name of [
  'verification.json',
  'vitest-results.json',
  'playwright-results.json',
  'm3-postgres-evidence.json',
])
  await writeFile(`artifacts/phase3/${name}`, await readFile(`artifacts/${name}`));

await report(
  'PHASE3_IMPLEMENTATION_REPORT',
  'Phase 3 — implementasi dan verifikasi M3',
  `
**PASS untuk lingkup perangkat lunak M3. Studi utama tetap BLOCKED.** M3.1–M3.9 diimplementasikan sebagai runtime server-authoritative di atas fondasi M1/M2. Tidak memulai M4.

## Baseline dan sumber

Sebelum perubahan, seluruh baseline Phase 2 dijalankan ulang: ${baseline.numPassedTests}/${baseline.numTotalTests} Vitest dan ${baselineBrowser.stats.expected}/5 Playwright PASS. Bukti awal disalin ke artifacts/phase3-baseline. Setelah M3: ${tests.numPassedTests}/${tests.numTotalTests} Vitest (${old.length} regresi + ${m3.length} M3) dan ${browser.stats.expected}/5 Playwright PASS. Kesembilan pemeriksaan verify PASS. Ini hasil eksekusi aktual, bukan penyalinan klaim laporan lama.

Protokol V2, AGENTS, 13 dokumen Phase 1, laporan Phase 2, migrasi 001, validator dan kontrak lama termasuk dalam ${preserved.length} berkas yang diperiksa SHA-256. Protokol tetap 9fe0c42f0a1ba3519b601c206179da62ec2c83633de720118e33a0cdc8f69ce1. Proposal asli tidak tersedia dan tidak diklaim telah dibaca. Manifest fondasi sebelum perubahan disimpan di config/archive/phase2-version-manifest.json.

## Implementasi aktual

| Area | Berkas utama / perubahan |
|---|---|
| Kontrak M3 | packages/shared-contracts/src/runtime.ts; kontrak lama tidak ditimpa |
| Session manager | packages/session-runtime/src/runtime.ts; lifecycle, lease, recovery, closure |
| Allocation | config/allocation-n30.v2.json; allocation.ts; verifikasi exact terhadap docs/07 |
| Provenance | resources.ts; config/runtime-manifest.draft.json; manifest runtime tersimpan immutable per cohort |
| Audit | audit.ts; payload typed, sequence/hash per stream dan verifier |
| Database | 002_experimental_runtime.ts; runtime-tables.ts; perluasan client/migration runner |
| API | runtime-routes.ts; environment.ts dan app.ts memakai flag default false |
| Test | runtime-core, runtime-safety, runtime-migration; fixture runtime dan adapter testing.ts |
| Regresi migrasi | Test historis database memakai scope foundation agar assertion lima tabel M1 tetap bermakna; migrasi 001 unchanged |
| Operasi | .env.example, README, package-lock workspace internal, verify scope dan script laporan ini |

Tidak menambah dependensi pihak ketiga. Runtime workspace versi 0.3.0, runtime_version=runtime-m3-v1, validator-m2-v1, Node 24.22.1. App shell/foundation tetap 0.2.0; study-development-m1m2-v1 adalah parent metadata, bukan klaim bahwa semua modul berikut sudah dibuat. Runtime manifest checksum ${resources.runtimeManifest.checksum}; parent ${resources.parent.checksum}. Lockfile berubah untuk workspace M3 dan manifest fondasi diregenerasi; arsip historis dipertahankan.

## Pemeriksaan aktual

~~~powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
node --import tsx scripts/verify.ts
node --import tsx scripts/write-m3-reports.ts
~~~

| Check | Hasil |
|---|---|
${verification.records.map((r) => `| ${r.name} | ${r.status}, exit ${r.exit_code} |`).join('\n')}

Database aktual: ${database.version}; mock_database=false. Bukti tersimpan pada [verification JSON](PHASE3_VERIFICATION_RESULTS.json), artefak raw di artifacts/phase3, serta [matrix lengkap](M3_CONCURRENCY_TEST_MATRIX.md). Test baru dijalankan terlebih dahulu secara terarah, lalu suite penuh setelah perbaikan. Tidak ada test gagal/pending dalam run final.

## Batas dan rekomendasi

Hanya data sintetis; seed development tetap tidak membuat sesi/outcome. Auth HUMAN + confirmation membuktikan command berwenang, bukan identitas biologis atau perhatian orang. Test restore memakai instance runtime dan koneksi DB baru; bukan eksperimen mematikan mesin/OS. Browser smoke memakai desktop Chrome dengan viewport/touch emulation; Android Chrome/Safari iOS nyata belum dikualifikasi. Production roles, TLS, vault, retensi/deletion/backup recovery dan audit anchor independen belum tersedia.

**RESEARCHER DECISION REQUIRED.** D01–D16 tetap OPEN, terutama D03/D05/D14 untuk timing dan missing/replacement. M3 cukup untuk pengembangan M4 setelah instruksi baru; tidak cukup untuk participant pilot/main study. Lihat [readiness](PHASE3_READINESS_CHECKLIST.md) dan [decisions](PHASE3_OPEN_DECISIONS.md).
`,
);

await report(
  'M3_SESSION_MANAGER_REPORT',
  'M3 — session manager dan batas izin',
  `
**REQUIRED BY PROTOCOL.** Assignment, phase/mode/scenario, stage, revision, start dan deadline berasal dari server/DB. Browser hanya mengirim command dan expected revision. Tidak ada stage PATCH, parameter URL pengganti scenario atau endpoint penulis domain event.

## State machine

~~~text
CONSENT → SCREENING → BASELINE → TUTORIAL → COMPREHENSION_CHECK
→ CORE_1_READY → CORE_1_RUNNING → TLX_1
→ CORE_2_READY → CORE_2_RUNNING → TLX_2
→ CORE_3_READY → CORE_3_RUNNING → TLX_3
→ PROBE_1_READY → PROBE_1_RUNNING → PROBE_2_READY → PROBE_2_RUNNING
→ DEBRIEF → COMPLETE
~~~

Artefak consent ditolak → CLOSED_NO_CONSENT; screening tidak eligible → CLOSED_INELIGIBLE. Comprehension gagal tetap pada tahap yang sama. WITHDRAWN dan CLOSED_TECHNICAL adalah terminal alternatif. Terminal tidak bisa dibuka ulang. Unstarted rows tetap PLANNED/PREPARING dengan missing_reason; tidak diberi submission fiktif.

Consent, screening, baseline, tutorial, comprehension, TLX dan debrief memakai kontrak typed. Adapter hanya aktif jika environment runtime DAN NODE_ENV sama-sama test; tidak ada endpoint HTTP-nya. Semua artefak berlabel TEST_SIMULATION. Karena instrumen nyata belum ada, harness development sengaja tertahan pada onboarding. TLX hanya sesudah core, harus menunjuk trial core/period yang sudah tutup; COMPLETE memerlukan response_hash, REFUSED/TECHNICAL_MISSING memakai null. Tidak mengisi skor TLX atau menganggap missing=0.

Trial: PLANNED → PREPARING → RUNNING → SUBMITTED / TIMED_OUT / TECHNICALLY_ABORTED. PREPARING memeriksa pack tanpa memulai waktu. START menyimpan empty plan revision 0, UUID, hash dan deadline sekali. Agent status terpisah (DISABLED/NOT_IMPLEMENTED; STOPPED pada closure); scheduling_allowed selalu false. Network status dan technical_hold terpisah dari trial status.

## API lokal

Semua route di /api/developer/runtime; flag ENABLE_EXPERIMENT_RUNTIME default false, wajib DATABASE_URL dan operator token ≥32 karakter, production ditolak. Loopback IP/host, origin lokal yang diizinkan dan Bearer auth diperlukan. Body 64 KiB; rate 100 request/10 detik/token dengan map dibatasi. Tidak menggunakan credential di URL.

| Method / path | Otoritas / isi |
|---|---|
| POST /cohorts | Operator: cohort_id, pilot/main, optional strict draft policy; seed tidak diterima |
| POST /synthetic-participants | Operator: cohort_id, participant_id UUID; assignment stabil + credential HUMAN sintetis |
| POST /credentials | Operator: session_id, HUMAN/AGENT; token acak 256 bit, hanya hash tersimpan |
| GET /session?client_id=UUID | Credential sesi sendiri; stage, assignment, plan/revision/hash, deadline, receipts, status teknis |
| POST /commands | HUMAN: ACQUIRE_WRITER, PREPARE_TRIAL, START_TRIAL, SAVE_PLAN, FINAL_SUBMIT, WITHDRAW, REPORT_INTERRUPTION |
| GET /receipts/:command_id | Credential sesi sendiri, receipt immutable yang pernah committed |
| POST /technical | Operator: HOLD/RESOLVE/ABORT, controlled reason |
| POST /sweep | Operator: optional cohort_id; service juga sweep tiap 1 detik, tanpa overlap dalam instance |

Operator methods bukan hak peserta; direct SessionRuntime API hanya untuk server tepercaya. Credential AGENT dapat membaca sesi sendiri tetapi semua command mutation ditolak. Unknown mode/scenario/actor/timestamp/event fields ditolak strict schema. Log hanya error code dan request ID, tidak request body, token, query, laporan validator atau DB URL. Rate limit lokal bukan distribusi production.

## Lease dan recovery

ACQUIRE_WRITER memberi client UUID, epoch UUID dan expiry server. Client lain read-only / 423. Client sama dapat renew sebelum habis; sesudah expiry epoch baru menggugurkan writer lama. Default draft lease 15 detik; QA memakai policy test yang dinyatakan. Stage revision dan plan revision menjaga stale request; command ID + payload hash menjaga retry. Semua ini persistent, bukan authority browser storage.

Refresh/reconnect mengambil state committed tanpa reset. Deadline lewat ditutup timeout saat read/command/sweep. REPORT_INTERRUPTION menahan write dan mencatat aktivitas gap UNKNOWN; resolve operator tidak menambah waktu. Clock regression menahan sesi dan diaudit. Manifest runtime berubah: mutation ditolak, diagnostic read tetap tersedia dengan read_only/technical_hold dan audit; tidak menghasilkan success baru otomatis. Identical committed retry tetap mengembalikan receipt lama.

Withdrawal tetap diterima dengan credential HUMAN tanpa bergantung writer lease/stage revision lama. Jika deadline sudah lewat, timeout sah dipertahankan sebelum WITHDRAWN. Jika masih berjalan sebelum deadline, technical/withdrawal missing; accepted data sebelumnya tidak ditimpa. Ini penghentian sesi sintetis, bukan implementasi ethical deletion sesudah COMPLETE.

Hasil teruji: M3-C01–C04, D01–D02, H01–H08, G01–G04, I02; rinci [matrix](M3_CONCURRENCY_TEST_MATRIX.md). Tidak ada UI eksperimen M4, real consent/TLX atau delegated execution.
`,
);

await report(
  'M3_COUNTERBALANCING_REPORT',
  'M3 — allocation dan randomization',
  `
**REQUIRED BY PROTOCOL.** config/allocation-n30.v2.json memuat exact 30 baris docs/07. runtimeResources membandingkan checksum daftar dengan tabel sumber pada setiap pembentukan manifest; verifyAllocation menolak duplikasi atau margin salah. Tidak membuat jadwal alternatif.

| Invariant | Hasil aktual |
|---|---|
| Slot / planned core | 30 unique / 90 |
| ABC, ACB, BAC, BCA, CAB, CBA | Masing-masing 5 |
| mode × period | 9 sel, masing-masing 10 |
| scenario × period | 9 sel, masing-masing 10 |
| mode × scenario | 9 sel, masing-masing 10 |
| T1/T2/T3/T4 | 8/7/8/7 |
| Probe BC/CB | 15/15 |
| B/X, B/Y, C/X, C/Y | Masing-masing 15 |
| X period 1/2 | 16/14 |
| Y period 1/2 | 14/16 |

Checksum slot-list: ${resources.allocation.allocation_checksum}. T1=BX,CY; T2=BY,CX; T3=CX,BY; T4=CY,BX. Imbalance 16/14 dipertahankan dan tidak disebut exact balance semua margin. Angka adalah **planned synthetic allocation**, bukan observasi studi.

## Algoritme dan transaksi

**ENGINEERING RECOMMENDATION.** Seed 32 byte dari crypto.randomBytes dibuat sekali per cohort. Fisher–Yates memakai HMAC-SHA256(seed,counter) sebagai deterministic stream; rejection sampling membuang word di atas kelipatan range agar pemilihan indeks tidak modulo-biased. Nama algorithm HMAC_SHA256_COUNTER_FISHER_YATES_V1, seed_version SEED_256_BIT_V1. Fixed seed hanya dapat diberikan melalui internal isolated test; HTTP tidak menerimanya.

Seed, permutation, posisi slot, algorithm/seed version, slot checksum, policy dan manifest tersimpan immutable dalam cohort/slot rows. Advisory transaction lock melindungi pembuatan ulang cohort yang sama; existing cohort mengembalikan seed/permutation asal. Seed/permutation tidak masuk public state/receipt/log atau laporan ini. Akses DB lokal adalah trusted operator; production least-privilege role belum dikonfigurasi.

Assignment mengambil row lock cohort, memeriksa participant existing, memilih posisi unused pertama dari permutation persisten, lalu menyimpan participant/assignment/session/lima trial/event dalam satu transaksi. UNIQUE(cohort,participant), UNIQUE(cohort,slot) dan UNIQUE session assignment menjadi pertahanan tambahan. Participant UUID terikat satu cohort; pilot/main mempunyai pool dan provenance terpisah. Tidak memakai preference, perilaku, skor, URL atau urutan browser untuk mengganti slot.

Retry participant yang sama mengembalikan assignment/session asal. Slot tidak didaur ulang, termasuk sesudah withdrawal; ke-31 mendapat ALLOCATION_POOL_EXHAUSTED. Tidak ada replacement policy otomatis. D14 tetap OPEN.

## Bukti

M3-A01 membaca dan membandingkan semua baris sumber, menguji 27 sel margin core, seluruh probe margins dan negative duplicate. B01 membuktikan fixed-seed reproducibility/permutation uniqueness. B02 mengirim 30 request serentak (satu retry assignment awal +29 baru), memverifikasi 30 slot unik dan exhaustion sebelum/sesudah withdrawal. B03 mengirim 10 request participant yang sama serentak dan menghasilkan satu assignment/session; cohort pilot diuji terpisah. Semua memakai PostgreSQL nyata untuk persistence/uniqueness/locks. Lihat [matrix](M3_CONCURRENCY_TEST_MATRIX.md).
`,
);

await report(
  'M3_FIRST_SUBMIT_REPORT',
  'M3 — first human submission dan timeout',
  `
**REQUIRED BY PROTOCOL.** Satu trial mempunyai tepat satu primary terminal closure setelah ditutup. Constraint assessment M2 tidak diubah menjadi skor client. Runtime hanya memberi verified_task_success=1 untuk core dengan HUMAN final diterima tepat waktu, plan complete dan semua C1–C5 lulus. Report validator asli disimpan immutable dengan input hash dan versi.

## Transaksi first-final

1. Parse command strict; authenticate token hash, expiry dan HUMAN role. Lock session, lalu trial milik sesi yang sama.
2. Setelah lock, ambil waktu PostgreSQL clock_timestamp yang dinormalisasi milidetik; jangan memakai timestamp browser atau transaction-start now(). Periksa payload-hash receipt yang sudah committed.
3. Verifikasi runtime manifest, stage/revision, trial RUNNING, writer lease/epoch, expected plan revision dan deadline policy immutable cohort. Duplicate ID berbeda payload ditolak dan diaudit.
4. Ambil snapshot revision terakhir, verifikasi SHA-256 dan pack/version immutable; jalankan validator M2 independen AI.
5. Insert immutable submission dan original validator report; set trial terminal, agent STOPPED dan scheduling false; append FINAL_SUBMIT dengan actor human dan hashes; pindah ke TLX/probe-ready/debrief yang tepat.
6. Insert immutable receipt dan commit seluruhnya. Respons tidak berisi jawaban, constraint flags atau success score. Retry command identik mengembalikan receipt tersimpan, termasuk ketika ACK sebelumnya hilang.

**ENGINEERING RECOMMENDATION.** Session row lock menyerialkan mutasi satu sesi dan semua worker memakai urutan lock yang sama; unique trial closure dan event index mencegah double commit. Lock PostgreSQL bertahan sampai transaksi berakhir. [PostgreSQL row locking](https://www.postgresql.org/docs/current/explicit-locking.html). Transaksi Kysely otomatis commit/rollback pada callback. [Kysely transaction reference](https://kysely.dev/docs/examples/transactions/controlled-transaction).

| Closure | actor/event | Core success | Probe primary core |
|---|---|---|---|
| Complete + five pass + timely HUMAN | HUMAN / FINAL_SUBMIT | 1 | null |
| Incomplete atau constraint fail, timely HUMAN | HUMAN / FINAL_SUBMIT | 0 | null |
| Legitimate deadline expiry | SYSTEM / TRIAL_TIMEOUT | 0 | null |
| Technical abort / withdrawal tanpa valid outcome | SYSTEM / TECHNICAL_FAILURE | null (missing) | null |
| Unstarted terminal session | Tidak membuat closure palsu | missing_reason pada planned trial | terpisah |

Tidak ada silent C auto-submit. AGENT credential tidak boleh final/save/start. HUMAN credential + human_confirmation=true adalah batas otorisasi harness; belum ada participant UI yang merekam gesture nyata.

## Deadline DRAFT — D03 belum selesai

Default: core 900000 ms, probe 420000 ms, clock POSTGRES_SERIALIZED_ADMISSION, interruption CONTINUE, AT_OR_BEFORE (≤). STRICTLY_BEFORE (<) juga dikonfigurasi dan diuji pada -1/0/+1 ms. Policy disimpan dan di-hash per cohort; status DRAFT, researcher_approved=false, main_study_enabled=false. Tidak ada grace/automatic extension/clock reset.

Waktu penentu adalah admission sesudah row lock, bukan kedatangan HTTP atau akhir proses validator. clock_timestamp merefleksikan waktu aktual saat dipanggil; transaction timestamp bisa lebih awal saat menunggu. [PostgreSQL date/time functions](https://www.postgresql.org/docs/current/functions-datetime.html).

Command overdue, reconnect, dan sweep mengambil lock sama lalu timeout pada snapshot committed terakhir. Tidak memalsukan FINAL_SUBMIT. Bila submit telah committed sebelum deadline, retry sesudah deadline tetap receipt yang sama dan sweep tidak menimpa. Bila deadline lewat saat request menunggu lock, yang tersimpan TIMEOUT/0. Technical hold mempertahankan clock berjalan menurut draft ini; D05 wajib memutuskan kebijakan gangguan untuk studi.

## Bukti transaksi

E01–E06 memeriksa valid/incomplete/constraint failure, dua command submit serentak, same-command retries, payload reuse dan save-versus-submit. D03/D07 menguji kedua boundary; D04 submit/timeout/retry serentak; D05 accepted retry/sweep; D06 memakai row lock nyata serta pg_sleep sampai melewati deadline. F02 menyuntikkan error setelah submission/report/event dan sebelum receipt: seluruh closure/report/FINAL_SUBMIT/receipt rollback, trial tetap RUNNING, deviation terpisah mencatat ketidakpastian. F03 menguji revision rollback. Hash dan original closure dibandingkan dengan immutable revision, bukan nilai client.
`,
);

await report(
  'M3_DATABASE_SCHEMA',
  'M3 — schema database dan invariants',
  `
Migrasi baru **002_experimental_runtime** menambahkan 15 tabel. Migrasi 001 tidak diedit. Semua FK merujuk metadata fondasi/pseudonym; tidak ada nama, email, consent identity vault atau PII fixture. Identitas/consent vault nyata belum dibuat.

| Tabel | Kunci / fungsi | Mutability |
|---|---|---|
| runtime_manifests | checksum PK; parent/slot/policy/source hashes | Append-only |
| runtime_cohorts | cohort UUID, pilot/main, seed/provenance/permutation/policy | Append-only; synthetic=true |
| allocation_slots | PK cohort+slot; unique cohort+position | Append-only |
| participants | UUID, FK cohort; status ACTIVE/WITHDRAWN | Status withdrawal |
| assignments | UUID; composite participant/cohort dan slot/cohort FK; kedua UNIQUE | Append-only, tidak recycle |
| sessions | UUID; unique assignment; stage/revision/lease/network/hold; version FKs | State mutable dengan assignment/version/terminal guards |
| session_credentials | UUID; unique token_hash; HUMAN/AGENT, expiry/revocation | Credential lifecycle, raw token tidak disimpan |
| trials | UUID; participant/session/period/mode/scenario/version/hash | Guard lifecycle/deadline/terminal; stream counter |
| plan_revisions | UUID; unique trial+revision dan trial+revisionUUID | Append-only canonical JSON, SHA-256, before hash, actor, command/time |
| submissions | UUID; unique trial; FK trial+revisionUUID | Append-only snapshot, closure actor/deadline/reason/success/scope |
| validator_reports | UUID; unique submission dan trial | Append-only laporan asli + version/input hash |
| domain_events | UUID; unique stream+sequence; metadata/version FKs | Append-only payload/envelope/hashes/time |
| command_receipts | PK session+command; body hash, original receipt | Append-only |
| stage_artifacts | UUID; unique session+command; content hash | Append-only; TEST_SIMULATION dan synthetic=true |
| technical_deviations | UUID; FK session/trial, code/severity/details/time | Append-only |

## Database enforcement

- Trial unique(session,phase,period), unique(session,phase,mode), unique(session,phase,scenario) dan partial unique satu RUNNING per sesi. Core hanya A/B/C, S1–S3; probe hanya B/C, X/Y dan period 1/2.
- Current revision composite FK deferred ke plan_revisions; insert revision dan pointer berpindah dalam transaksi sama.
- Guard trial menolak assigned-field edit, start/deadline reset, illegal lifecycle transition serta perubahan isi terminal. Counter audit tetap dapat bertambah sesudah closure untuk rejected operations.
- Guard session menolak replacement assignment/version dan membuka terminal stage. Transition evidence yang lebih rinci dijaga service/strict command, bukan klaim semua transition graph dijaga trigger.
- Deferred constraint triggers trial/submission/report menuntut matching closure kind, current revision/snapshot/hash, original report/version, pinned deadline, dan boundary HUMAN. Primary success=1 memerlukan core/HUMAN/complete/five pass; timeout core wajib 0; probe wajib null.
- Immutable trigger menolak UPDATE/DELETE pada original revisions, submission/report/events/receipts/artifacts/deviations dan provenance allocation. FK/unique menjadi lapisan tambahan di bawah row lock.
- Partial unique TRIAL_START/FINAL_SUBMIT per trial. Event stream ID harus sesuai session/trial dan content event ID/sequence harus sama dengan indexed columns. Payload/hash chain lengkap diverifikasi service dan verifier.
- Index running deadline, trial participant, domain-event session/time, credential session, technical-deviation session/time.

PostgreSQL owner/superuser tetap mampu menonaktifkan trigger atau merusak DB; M3 tidak mengklaim perlindungan terhadap administrator jahat. Role produksi least privilege, signed manifests dan anchor independen adalah gate berikutnya.

## Migrasi dan seed

db:migrate default menerapkan 001+002. Test historis foundation memakai scope eksplisit agar dapat menguji 001 sendiri. F06 menguji up kedua migrasi, second-up kosong, rollback hanya M3 ke 001, memastikan foundation masih ada, lalu reapply 002 pada PostgreSQL nyata. db:rollback CLI menghapus KEDUA migrasi pada database development; jangan gunakan pada database penelitian. Seed tetap metadata saja; participant/outcome hanya dibuat oleh fixture/harness berlabel sintetis.

Versi database teramati: ${database.version}. Lihat PHASE3_VERIFICATION_RESULTS.json untuk bukti dan source checksum. Snapshot DB bukan dataset analisis studi.
`,
);

await report(
  'M3_EVENT_AND_TRANSACTION_AUDIT',
  'M3 — audit event dan transaksi',
  `
**REQUIRED BY PROTOCOL.** Browser mengirim command; hanya server yang membuat domain event setelah otorisasi/guards. Tidak ada public POST event, FINAL_SUBMIT event langsung, atau client-controlled actor/time/sequence. Kontrak EventEnvelope M2 dan future taxonomy lama dipertahankan; runtime.ts shared-contract menambahkan payload M3 terkontrol.

Jenis M3: ASSIGNMENT_CREATED, SESSION_CREATED, CREDENTIAL_ISSUED, STAGE_ARTIFACT_RECORDED, SESSION_STAGE_CHANGED, LEASE_ACQUIRED, TRIAL_PREPARING, TRIAL_START, PLAN_REVISION_SAVED, FINAL_SUBMIT, TRIAL_TIMEOUT, TECHNICAL_FAILURE, TECHNICAL_HOLD_CLEARED, COMMAND_REJECTED, COMMAND_CONFLICT, SESSION_WITHDRAWN.

Envelope mencakup event UUID, pseudonym/session/trial, phase/period/mode/scenario, event type, UTC/elapsed, server sequence, entity, state-before/after SHA-256, app/scenario/AI policy/validator version; tambahan source server, actor provenance, command ID, stream/schema/payload version, study/parent/runtime manifest dan prev/event hash. Session-stream dan masing-masing trial-stream mempunyai sequence sendiri; tidak diklaim satu global causal order. elapsed negatif/uncertain menjadi null, tidak negative activity time.

## Atomicity aktual

| Operasi | Satu transaksi |
|---|---|
| Assignment | participant + assignment + session + 5 planned trial + assignment/session audit |
| Start | revision 0 + hash/start/deadline + stage + TRIAL_START + receipt |
| Save | next immutable revision + current pointer + before/after event + receipt |
| Human final | snapshot + validator original + closure + stop scheduling + FINAL_SUBMIT + next stage + receipt |
| Timeout | snapshot + validator + closure TIMEOUT/0 core + TRIAL_TIMEOUT + next stage; tanpa human FINAL_SUBMIT |
| Artifact test | immutable evidence + artifact event + guarded transition + receipt |
| Reused command ID | original receipt dipertahankan; conflict + technical deviation append-only |

Row lock session lalu trial menserialkan urutan mutasi dan stream counter. Event hash = SHA-256 canonical envelope tanpa event_hash, termasuk prev hash dan payload; plan hash = SHA-256 canonical committed plan. verifyEventChain memeriksa schema/payload, sequence dari 1, prev hash dan recomputed hash. F01/F05 menguji replay dan tamper detection; F02/F03 membuktikan tidak ada partial commit saat injected faults.

Unexpected transaction exception rollback seluruh command. Setelah rollback, transaksi terpisah mencatat TRANSACTION_ROLLED_BACK tanpa mengubah accepted outcome; bila audit kedua gagal, respons eksplisit TRANSACTION_FAILED_AUDIT_UNCONFIRMED. Error integritas 5xx yang diketahui menyebabkan technical hold dan audit. Auth/schema failures tidak diperlakukan sebagai event submit dan tidak menyimpan payload berpotensi rahasia. Saat database mati total, audit durable tidak dijamin sampai DB kembali; tidak ada fabricated confirmation.

Technical deviation mencatat code/severity/reason, UTC, version linkage dan UNKNOWN activity saat gap. Interruption tidak membuktikan apa yang dilakukan peserta; tidak menambahkan waktu atau mengganti hasil lama. Token dan jawaban private tidak terdapat pada payload domain yang diteruskan ke client.

## Batas bukti

Chain DB + immutable triggers bukan anchor independen, bukan tamper-proof terhadap superuser dan belum mendeteksi pemotongan suffix tanpa checkpoint eksternal. Full telemetry (visibility, interaction epochs, human active time, manual-action coding, AI provenance/exposure) belum dibuat. Domain events M3 tidak cukup untuk mengklaim seluruh perilaku manusia terukur atau treatment fidelity B/C sudah valid. Independent audit/reviewer dan backup/restore/power-loss qualification masih diperlukan sebelum studi.
`,
);

await report(
  'M3_CONCURRENCY_TEST_MATRIX',
  'M3 — matrix pengujian aktual',
  `
Run final: ${tests.numPassedTests}/${tests.numTotalTests} Vitest PASS, ${browser.stats.expected}/5 Playwright PASS, 0 gagal/pending/flaky. ${m3.length} assertion M3 + ${old.length} regresi Phase 2. Database nyata: ${database.version}; mock_database=false. Tiap file integration runtime membuat cluster/port/kredensial QA terisolasi, menerapkan migrasi dan seed metadata; cluster dihentikan setelah test. Tidak memakai database peserta.

## Hasil setiap assertion M3

| Test aktual | File di tests/ | Status | Durasi ms |
|---|---|---|---:|
${m3.map((a) => `| ${a.title.replaceAll('|', '/')} | ${a.file} | ${a.status.toUpperCase()} | ${(a.duration ?? 0).toFixed(1)} |`).join('\n')}

## Kekuatan dan batas evidence concurrency

- B02: 30 concurrent request, satu merupakan retry slot awal +29 participant baru; semua 30 slot tersimpan unik, ke-31 ditolak, withdrawal tidak recycle. B03: 10 request participant sama menghasilkan satu assignment/session. pg row/advisory locks dan unique constraints asli, tidak mock.
- E04: dua command final berbeda serentak, tepat satu fulfilled/closure/report/FINAL_SUBMIT. E05: command identik serentak memberi receipt identik; changed payload reuse diaudit. E06: save dan final serentak mengunci snapshot satu revision committed; bila save menang, submit revision lama ditolak dan final baru eksplisit diperlukan.
- D04: submit/sweep/retry berjalan serentak setelah deadline; hanya satu SYSTEM timeout dan tidak ada FINAL_SUBMIT. D05: accepted retry bersamaan sweep sesudah deadline tidak menimpa hasil.
- D06: transaksi eksternal menahan session row lock; submit menunggu; pg_sleep melampaui deadline asli; post-lock server clock menolak final. Ini uji contention PostgreSQL sesungguhnya, bukan hanya fake-clock comparison.
- D03/D07: server-side test clock terisolasi menguji exact/-1/+1 ms untuk ≤ dan <. Production/development tidak dapat memasang clock ini. Clock hanya untuk boundary deterministik; lock/uniqueness tetap DB nyata.
- F02/F03: fault hook internal khusus test membuktikan rollback setelah revision/submission/report/event dan sebelum receipt; original outcome tidak pernah partially committed.
- H01: rekonstruksi instance service + koneksi DB baru memulihkan assignment/deadline/revision/receipt. Tidak menjalankan OS crash, power loss, atau restore backup. H02: secondary tab dan pergantian epoch; H03: offline timeout/hold; H04: clock uncertainty.

## Perintah dan status

~~~powershell
node node_modules/vitest/vitest.mjs run tests/integration/runtime-core.test.ts tests/integration/runtime-safety.test.ts
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
node --import tsx scripts/verify.ts
~~~

Run terarah awal: 42/42 assertion sebelum tambahan migration/version/boundary tests. Run intermediate sesudah tambahan tests: 169/169 Vitest PASS tetapi browser 4/5, karena Vite siap sebelum API (ECONNREFUSED). Bukti gagal dipertahankan di artifacts/phase3-startup-failure. Perbaikan: Playwright menunggu /api/health melalui proxy, sehingga frontend DAN API harus siap; assertion lama tidak dilonggarkan. Run final yang menjadi dasar tabel di atas adalah full verify setelah perbaikan. Raw results: artifacts/phase3/verification.json, vitest-results.json, playwright-results.json dan m3-postgres-evidence.json. [Snapshot portabel](PHASE3_VERIFICATION_RESULTS.json) menyimpan command, status, timestamp dan assertion aktual. Baseline awal 122+5 disimpan terpisah; seluruh ${old.length} assertion lama juga PASS dalam suite final.

Belum dijalankan: perangkat Android/iOS nyata, real participant gestures/network suspend, full crash/power-loss/backup restore, distributed rate limiting, production penetration/load test, independent two-person scoring review, pilot/power. Status ini tidak menghalangi penerimaan lingkup software M3 tetapi menghalangi main-study readiness.
`,
);

await report(
  'PHASE3_OPEN_DECISIONS',
  'Phase 3 — keputusan peneliti yang tetap terbuka',
  `
**RESEARCHER DECISION REQUIRED.** Seluruh D01–D16 pada [register Phase 1](../13_methodological_risks_and_decisions.md) tetap OPEN. Kode draft dan test PASS tidak memberi approval. Tidak ada perubahan RQ, hipotesis, endpoint primer, SAP atau disclosure yang disahkan engineer.

| ID | Dampak M3 dan gate berikutnya |
|---|---|
| D01 | Validator/pack draft M2 unchanged; final jam perjalanan/timezone/boundary perlu persetujuan sebelum freeze |
| D02 | Completeness/capacity/schema M2 unchanged; scenario owner dan independent reviewer perlu setuju |
| D03 | Core/probe 15/7 menit, post-lock admission, ≤ default dan < alternatif, no extension semuanya DRAFT; kedua boundary diuji; blok timing/SAP freeze |
| D04 | Typed evidence dan isolated simulations saja; eligibility/comprehension/remediation/consent nyata belum dibuat; blok participant onboarding |
| D05 | Network/clock uncertainty→hold, clock draft tetap berjalan, technical abort missing, original preserved; final minor/major/resume/outcome classification dan SOP perlu peneliti |
| D06 | Exact T1–T4 allocation dan 16/14 imbalance dipertahankan; belum ada matched error injection/gates/exposure/oversight correction denominator |
| D07 | C1–C5 constraint report bukan detection/correction metrics; event M3 bukan coding evidence lengkap |
| D08 | TLX artifact linked setelah tiap core, refusal/missing eksplisit; enam item/manual/terjemahan/orientation/scale dan UI belum direview |
| D09 | Desktop Chrome responsive smoke saja; pilih device/browser builds dan kualifikasi Android/iOS nyata sebelum participant pilot |
| D10 | UUID/token hash/local guards tersedia; vault/retention/ethical deletion/backup/hosting roles belum diputuskan atau dibangun |
| D11 | Semua scheduling false; A DISABLED, B/C NOT_IMPLEMENTED, STOPPED saat closure; belum ada AI treatment/policy execution |
| D12 | N30 adalah planned allocation, bukan power/sufficiency atau hasil penelitian; SESOI/power/SAP/preregistration tetap perlu |
| D13 | Simulasi consent/debrief tidak menggantikan persetujuan etik/limited disclosure/compensation/withdrawal policy |
| D14 | Slot immutable dan tidak recycle; exhausted pool ditolak; replacement/stopping dan analytic inclusion tidak diciptakan otomatis |
| D15 | Runtime/DB local QA berjalan; owner/operator/reviewer/analyst/operations bernama, hosting dan recovery plan belum ditetapkan |
| D16 | UTC + domain event hashes tidak mengukur active human time atau awareness; telemetry partitions/coding/sensitivity tetap perlu dibekukan |

## Gate engineering berikutnya

**ENGINEERING RECOMMENDATION.** Instruksi baru diperlukan sebelum M4 UI A/B/C. Pengembangan M4 dapat memakai runtime ini dengan fixtures, tetapi consent/TLX/instrumen nyata harus terintegrasi tanpa production bypass. Perlukan contract review writer lease renewal, UI recovery/lost ACK, human action confirmation, perangkat nyata dan accessibility. M5/M6/M7 belum selesai.

Sebelum participant pilot/main: approval etik dan institutional data policy; frozen scenario/validator/timing/probe/questionnaire/treatment policy; independently reviewed scoring/SAP; device qualification; least-privilege DB, TLS/credential/CSRF/session hardening; signed manifest/external event anchors; tested backup/restore/power-loss and operator SOP; pilot terpisah dan power rationale. Tidak ada keputusan pada daftar ini yang otomatis ditutup oleh implementasi M3.
`,
);

const checks = [
  [
    'Regresi Phase 2 PASS',
    'Baseline 122+5 dijalankan ulang; semua regresi final PASS',
    'I01 + raw baseline/final',
  ],
  ['Semua N30 assignments valid', '30 slot exact, 90 core, probe16/14 dipertahankan', 'A01/B02'],
  [
    'Concurrent assignments tidak duplicate',
    'cohort lock + persisted permutation + unique constraints',
    'B02/B03',
  ],
  [
    'Assigned conditions preserved',
    'trial assigned fields pinned; forged client fields ditolak',
    'D01/F04/G01',
  ],
  ['Illegal stages rejected', 'typed evidence, stage revision, no HTTP bypass', 'C01–C04/G02/G03'],
  ['Deadline persistent saat refresh', 'START sekali; server deadline immutable', 'D02/H01'],
  [
    'Satu primary terminal closure',
    'UNIQUE trial; row locks; deferred matching report',
    'E04/D04/F04',
  ],
  ['First-final immutable', 'snapshot/report/revision/receipt append-only', 'E01/E05/F04'],
  [
    'Human final server-authoritative',
    'HUMAN token + confirmation + own trial + lease/revision',
    'G01/E01',
  ],
  ['Timeout tidak forge final', 'SYSTEM/TRIAL_TIMEOUT; FINAL_SUBMIT count=0', 'D04/D06'],
  [
    'Verified success benar',
    'timely human complete5pass=1; invalid/timeout0; technical null',
    'E01–E03/C02/D03/H06',
  ],
  ['Hash/event konsisten', 'canonical SHA-256 + typed stream sequence/hash verifier', 'F01/F05'],
  [
    'Reconnect preserves committed state',
    'fresh runtime/DB connection; receipt recovery',
    'H01/H03',
  ],
  [
    'Unauthorized actions rejected',
    'strict commands, session auth, local operator gate',
    'G01–G04',
  ],
  [
    'Real database concurrency PASS',
    'PostgreSQL 18.6 + real locks, races, rollback',
    'B02/B03/E04–E06/D04–D06/F02',
  ],
  ['No production recruitment', 'flag false default; production enable rejected', 'G02/G04'],
  [
    'Versions traceable',
    'parent + runtime hashes + immutable cohort policy/seed provenance',
    'I01/I02/resources',
  ],
  [
    'Methodological decisions documented',
    'D01–D16 OPEN, no forged approval',
    'PHASE3_OPEN_DECISIONS',
  ],
];
await report(
  'PHASE3_READINESS_CHECKLIST',
  'Phase 3 — acceptance dan readiness',
  `
**Klasifikasi: PASS — software M3 sintetis.** Participant study/main freeze: **BLOCKED**. M4 development: **READY WITH OPEN DECISIONS**, memerlukan instruksi eksplisit berikutnya. Tidak ada klaim experimentally valid hanya dari automated tests.

| Acceptance pengguna | Status aktual | Implementasi / evidence |
|---|---|---|
${checks.map(([label, detail, evidence]) => `| ${label} | PASS — ${detail} | ${evidence} |`).join('\n')}

Final actual checks: ${tests.numPassedTests}/${tests.numTotalTests} Vitest, ${browser.stats.expected}/5 Playwright, semua 9 verify checks PASS; ${preserved.length} preserved hashes sama. Tabel ini merujuk run pada [matrix](M3_CONCURRENCY_TEST_MATRIX.md) dan [JSON hasil](PHASE3_VERIFICATION_RESULTS.json), bukan klaim penelitian.

## Yang belum siap

- BLOCKED: main-study freeze, recruitment, real participant data, ethics/consent/limited disclosure/retention approvals dan penutupan keputusan D yang relevan.
- NOT IMPLEMENTED (di luar M3): full A/B/C UI, actual instrument completion, live/cached AI execution/treatment fidelity, oversight error injection/coding, full TLX questionnaire, behavioral telemetry/derived measures, analysis/export pipeline.
- NOT RUN: Android Chrome/iOS Safari nyata, real-participant recovery/gestures, OS/power-loss/backup restoration, production security/load qualification, independent reviewer dan pilot/power.
- PARTIAL (fondasi): hash chain belum external anchor; credentials/local gates belum production identity/role system; runtime reconstruction test belum full operational disaster recovery.

**REQUIRED BY PROTOCOL.** Jangan merekrut atau menyebut draft scenario scientifically equivalent karena test lulus. Jangan mengubah N30/probe16/14, memasukkan PII, menimpa first-final atau memberi approval otomatis. Perubahan selanjutnya membutuhkan manifest/version baru dan regression relevan. Berhenti pada M3.
`,
);
console.log(
  JSON.stringify({
    phase: 'M3',
    vitest: tests.numPassedTests,
    m3: m3.length,
    playwright: browser.stats.expected,
    preserved: preserved.length,
    reports: 9,
    classification: 'PASS_SOFTWARE_ONLY',
    main_study_enabled: false,
  }),
);
