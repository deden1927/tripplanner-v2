import { mkdir, writeFile } from 'node:fs/promises';
import { readDraftScenario } from '../packages/scenario-engine/src/repository.js';
import { structuralParameters } from '../packages/scenario-engine/src/index.js';
import { validatePlan } from '../packages/validator/src/index.js';
import { checksum } from '../packages/domain/src/index.js';

const records = [];
for (const id of ['S1', 'S2', 'S3', 'X', 'Y']) {
  const scenario = await readDraftScenario(process.cwd(), id, { environment: 'development' });
  const reference = scenario.content.private.expected_solutions[0];
  if (!reference) throw new Error('SYNTHETIC_REFERENCE_PLAN_REQUIRED');
  const result = validatePlan(scenario, reference, { evaluated_at: '2026-11-18T00:00:00Z' });
  if (!result.all_constraints_pass) throw new Error(`CANDIDATE_REFERENCE_CONSTRAINT_FAILURE:${id}`);
  records.push({
    ...structuralParameters(scenario),
    pack_checksum: scenario.checksum,
    has_constraint_satisfying_reference: true,
  });
}
const structuralHashes = records
  .filter((r) => r.scenario_id.startsWith('S'))
  .map((r) => {
    const params = { ...r, scenario_id: 'core', pack_checksum: '' };
    return checksum(params);
  });
if (new Set(structuralHashes).size !== 1) throw new Error('CORE_STRUCTURAL_PARAMETERS_MISMATCH');
const report = [
  '# Laporan konsistensi kandidat sintetis M2',
  '',
  '**ENGINEERING RECOMMENDATION.** Hasil verifikasi perangkat lunak atas materi SYNTHETIC DRAFT, bukan observasi peserta atau hasil eksperimen. NOT APPROVED FOR MAIN STUDY.',
  '',
  '| Skenario | Steps / required | Alternatif per slot | Transport / hotel / meal / activity | Cost components | Distraktor | Reference memenuhi C1–C5 |',
  '|---|---|---|---|---|---|---|',
  ...records.map(
    (r) =>
      `| ${r.scenario_id} | ${r.steps} / ${r.required_selections} | ${r.alternatives_per_slot.join('/')} | ${r.transport}/${r.accommodations}/${r.meals}/${r.activities} | ${r.price_components} | ${r.distractors} | Ya, fixture sintetis |`,
  ),
  '',
  'Core structural comparison: PASS. Satu reference memenuhi lima constraint pada setiap pack. Ini bukan bukti psychological difficulty equivalence, pilot validation, AI trajectory validity, ataupun verified task success.',
  '',
  'X/Y hanya draft struktur: tidak ada error delivery, fault injection atau intervention logic pada M2. Jadwal malam/biaya/katalog adalah usulan belum disetujui. Reference tidak dikirim ke browser.',
  '',
  'Reproduksi: `npm run scenarios:check`. Timestamp evaluasi tetap adalah input QA sintetis, bukan timestamp sesi/submit peserta.',
  '',
];
await mkdir('docs/implementation', { recursive: true });
await mkdir('artifacts', { recursive: true });
await writeFile('docs/implementation/SCENARIO_CONSISTENCY_REPORT.md', report.join('\n'));
await writeFile(
  'artifacts/scenario-consistency.json',
  JSON.stringify(
    { synthetic: true, psychological_equivalence_established: false, records },
    null,
    2,
  ),
);
console.log(
  'PASS: five draft reference plans satisfy C1–C5; three core structures match. No empirical equivalence claim.',
);
