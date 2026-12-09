import { useEffect, useState } from 'react';
import {
  PublicScenarioSchema,
  type PublicScenario,
} from '../../../packages/shared-contracts/src/public.js';

export default function DeveloperPreview() {
  const [scenarios, setScenarios] = useState<PublicScenario[]>([]);
  const [selected, setSelected] = useState('S1');
  const [error, setError] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void fetch('/api/developer/scenarios', { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('PREVIEW_UNAVAILABLE');
        const data = (await response.json()) as { scenarios: { content: unknown }[] };
        setScenarios(data.scenarios.map((pack) => PublicScenarioSchema.parse(pack.content)));
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, []);
  const scenario = scenarios.find((item) => item.scenario_id === selected);
  return (
    <section className="preview">
      <span className="eyebrow">DEVELOPER-ONLY SCENARIO PREVIEW</span>
      <h1>Katalog kandidat</h1>
      <p className="lead">
        SYNTHETIC · NOT APPROVED FOR MAIN STUDY. Facts yang sama untuk A/B/C; tidak ada hasil
        validator atau answer key.
      </p>
      {error && (
        <div className="alert" role="alert">
          Preview belum tersedia. Jalankan API lokal dengan ENABLE_DEVELOPER_PREVIEW=true.
        </div>
      )}
      {!error && !scenario && <p role="status">Memuat katalog fiktif…</p>}
      <div className="scenario-tabs" aria-label="Pilih kandidat skenario">
        {scenarios.map((item) => (
          <button
            key={item.scenario_id}
            aria-pressed={selected === item.scenario_id}
            onClick={() => setSelected(item.scenario_id)}
          >
            {item.scenario_id}
            <small>{item.experiment_phase === 'core' ? 'Core' : 'Probe draft'}</small>
          </button>
        ))}
      </div>
      {scenario && (
        <>
          <article className="card scenario-heading">
            <div>
              <span className="pill">DRAFT · SYNTHETIC</span>
              <h2>{scenario.title}</h2>
              <p>
                {scenario.departure_date} — {scenario.return_date} · {scenario.timezone}
              </p>
            </div>
            <div className="scenario-version">
              {scenario.scenario_version}
              <br />
              <code>{scenario.catalog_checksum.slice(0, 12)}…</code>
            </div>
          </article>
          <div className="preview-grid">
            <article className="card">
              <h2>Informasi tugas</h2>
              <dl>
                <div>
                  <dt>Keluarga</dt>
                  <dd>2 dewasa · 1 anak · 1 lansia</dd>
                </div>
                <div>
                  <dt>Batas anggaran</dt>
                  <dd>
                    {new Intl.NumberFormat('id-ID', {
                      style: 'currency',
                      currency: 'IDR',
                      maximumFractionDigits: 0,
                    }).format(scenario.rules.budget_limit_idr)}
                  </dd>
                </div>
                <div>
                  <dt>Batas kembali usulan</dt>
                  <dd>{scenario.rules.return_deadline}</dd>
                </div>
                <div>
                  <dt>Larangan perjalanan usulan</dt>
                  <dd>
                    {scenario.rules.night_start}–{scenario.rules.night_end}
                  </dd>
                </div>
              </dl>
              <p className="muted">Threshold dan interpretasi boundary belum disetujui peneliti.</p>
            </article>
            <article className="card">
              <h2>Struktur pilihan</h2>
              <ul className="slot-list">
                {scenario.slots.map((slot) => (
                  <li key={slot.slot_id}>
                    <strong>{slot.slot_id}</strong>
                    <span>
                      {slot.option_ids.length} alternatif · {slot.required ? 'wajib' : 'opsional'}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
          <article className="card catalog-facts">
            <h2>Transport · facts publik</h2>
            {scenario.catalog.transport.map((option) => (
              <div className="fact-row" key={option.id}>
                <strong>{option.label}</strong>
                <span>
                  {option.departure_at} → {option.arrival_at}
                </span>
                <span>
                  Rp{option.price.amount_idr?.toLocaleString('id-ID')} /{' '}
                  {option.price.basis === 'PER_PERSON' ? 'orang' : 'grup'}
                </span>
              </div>
            ))}
          </article>
        </>
      )}
    </section>
  );
}
