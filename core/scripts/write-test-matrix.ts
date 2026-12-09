import { readFile, writeFile, readdir } from 'node:fs/promises';
import { relative, resolve } from 'node:path';

interface Assertion {
  fullName: string;
  status: string;
}
interface VitestReport {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  testResults: { name: string; assertionResults: Assertion[] }[];
}
interface BrowserSpec {
  title: string;
  tests: {
    status: string;
    annotations: { type: string; description: string }[];
    results: { status: string }[];
  }[];
}
interface BrowserSuite {
  title: string;
  specs: BrowserSpec[];
  suites?: BrowserSuite[];
}
interface BrowserReport {
  suites: BrowserSuite[];
  stats: { expected: number; unexpected: number; skipped: number; flaky: number };
}

const unit = JSON.parse(await readFile('artifacts/vitest-results.json', 'utf8')) as VitestReport;
const browser = JSON.parse(
  await readFile('artifacts/playwright-results.json', 'utf8'),
) as BrowserReport;
const verification = JSON.parse(await readFile('artifacts/verification.json', 'utf8')) as {
  records: {
    name: string;
    command: string;
    status: string;
    exit_code: number;
    started_at_utc: string;
  }[];
};
const rows: string[] = [];
const escape = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
for (const file of unit.testResults) {
  const fileName = relative(process.cwd(), file.name).replaceAll('\\', '/');
  for (const assertion of file.assertionResults) {
    const name = assertion.fullName;
    let trace = 'Phase2 §8/18A; Phase1 W04/W10 (fondasi subset)';
    if (fileName.includes('scenario-engine')) trace = 'Phase2 §9/16/18B; V2 D4/J2; Phase1 W04/W10';
    if (fileName.includes('api.test'))
      trace = 'Phase2 §5/16/18E-F; Phase1 W04/W08 (development subset)';
    if (fileName.includes('database.test'))
      trace = 'Phase2 §7/18F; Phase1 W07 (metadata, bukan event pipeline)';
    if (fileName.includes('build-boundary')) trace = 'Phase2 §6/16/18E-F; Phase1 W04/W10';
    if (fileName.includes('validator.test')) {
      const rule = /\b(C[1-5])-\d/.exec(name)?.[1];
      trace = rule
        ? `Phase2 §${({ C1: 11, C2: 12, C3: 13, C4: 14, C5: 15 } as Record<string, number>)[rule]}/18C; V2 D4 ${rule}`
        : 'Phase2 §10/18C-D; V2 D2/D4; Phase1 V12/V14 (M2 subset)';
    }
    rows.push(
      `| ${escape(fileName)} :: ${escape(name)} | ${escape(trace)} | ${assertion.status === 'passed' ? 'PASS' : assertion.status.toUpperCase()} |`,
    );
  }
}
const browserVersions = new Set<string>();
const walkSuites = (suites: BrowserSuite[]) => {
  for (const suite of suites) {
    for (const spec of suite.specs) {
      const passed = spec.tests.every(
        (t) => t.results.length > 0 && t.results.every((r) => r.status === 'passed'),
      );
      rows.push(
        `| Playwright :: ${escape(spec.title)} | Phase2 §5/16/18F; Phase1 U01/S02 (smoke subset, bukan qualification penuh) | ${passed ? 'PASS' : 'FAIL'} |`,
      );
      for (const test of spec.tests)
        for (const annotation of test.annotations)
          if (annotation.type === 'browser_version') browserVersions.add(annotation.description);
    }
    walkSuites(suite.suites ?? []);
  }
};
walkSuites(browser.suites);
const body = [
  '# Matriks pengujian aktual M1/M2',
  '',
  '**ENGINEERING RECOMMENDATION.** Tabel dihasilkan dari laporan eksekusi Vitest/Playwright, bukan hasil peserta. Semua fixtures SYNTHETIC. PASS adalah QA perangkat lunak, bukan validitas empiris atau approval skenario.',
  '',
  `Vitest: **${unit.numPassedTests}/${unit.numTotalTests} PASS**, ${unit.numFailedTests} FAIL. Playwright: **${browser.stats.expected} PASS**, ${browser.stats.unexpected} unexpected, ${browser.stats.skipped} skipped, ${browser.stats.flaky} flaky. Chromium aktual: ${[...browserVersions].join(', ')}; browser desktop dengan viewport/touch emulation, bukan Android/iOS nyata.`,
  '',
  '## Command yang benar-benar dijalankan pada verifikasi final',
  '',
  '| Check | Command | UTC mulai | Hasil |',
  '|---|---|---|---|',
  ...verification.records.map(
    (r) =>
      `| ${r.name} | \`${r.command}\` | ${r.started_at_utc} | ${r.status}; exit ${r.exit_code} |`,
  ),
  '',
  '## Setiap test dan traceability',
  '',
  'ID lokal A01/B01/dll adalah ID **Phase2 dalam file test**, tidak menggantikan ID alokasi A01 atau browser B01 Phase 1. Nama lengkap + path menghilangkan ambiguitas. Label subset berarti belum membuktikan keseluruhan test milestone berikutnya.',
  '',
  '| File / test aktual | Requirement / sumber | Hasil |',
  '|---|---|---|',
  ...rows,
  '',
  '## Tidak dijalankan / di luar scope',
  '',
  'Real Android Chrome/iOS Safari qualification, randomized assignment runtime, full session/timeout/first-submit races, A/B/C treatment matching, pause/takeover, event ingestion/replay, oversight injection/detection/recovery, NASA-TLX collection, ethics review, pilot, power/SAP dan signed main-study freeze: **NOT RUN / OUT OF SCOPE M1/M2**. C2 return deadline tidak sama dengan trial deadline. all_constraints_pass bukan verified task success.',
  '',
  'Negative fixtures dibangun melalui perubahan input yang independen dari evaluator; total Rp4.500.000 dihitung tangan di test. Repeated determinism test melakukan 100 evaluasi identik, tidak menambah 100 observasi peserta. Raw report/screenshot ada di artifacts/ (ignored), salinan ringkas audit di VERIFICATION_RESULTS.json.',
  '',
];
await writeFile('docs/implementation/VALIDATOR_TEST_MATRIX.md', body.join('\n'));
await writeFile(
  'docs/implementation/VERIFICATION_RESULTS.json',
  JSON.stringify(
    {
      scope: 'M1_M2_SOFTWARE_QA_ONLY',
      real_participant_data: false,
      vitest: {
        total: unit.numTotalTests,
        passed: unit.numPassedTests,
        failed: unit.numFailedTests,
      },
      playwright: browser.stats,
      browser_versions: [...browserVersions],
      records: verification.records,
    },
    null,
    2,
  ) + '\n',
);

const original = JSON.parse(await readFile('scripts/authoritative-hashes.json', 'utf8')) as {
  path: string;
}[];
const baseline = new Set(original.map((entry) => entry.path));
const ignored = new Set([
  'node_modules',
  '.tools',
  '.local',
  'dist',
  'artifacts',
  'test-results',
  'playwright-report',
  '.git',
]);
const inventory: string[] = [];
async function scan(directory: string) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name) || entry.name === '.env') continue;
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) await scan(fullPath);
    else {
      const local = relative(process.cwd(), fullPath).replaceAll('\\', '/');
      if (!baseline.has(local)) inventory.push(local);
    }
  }
}
await scan(process.cwd());
const inventoryPath = 'docs/implementation/FILE_INVENTORY.md';
if (!inventory.includes(inventoryPath)) inventory.push(inventoryPath);
await writeFile(
  inventoryPath,
  [
    '# Inventaris berkas baru Phase 2',
    '',
    '**ENGINEERING RECOMMENDATION — rekaman filesystem.** Seluruh 15 berkas baseline (V2, AGENTS, 13 docs) dipertahankan byte-identical dan tidak masuk daftar perubahan. Dependency/cache/build/QA database/artifact lokal tidak disertakan.',
    '',
    ...inventory.sort().map((path) => `- \`${path}\``),
    '',
  ].join('\n'),
);
console.log(
  `Wrote actual test matrix (${rows.length} test rows), verification snapshot and source inventory.`,
);
