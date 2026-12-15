import { useEffect, useRef, useState } from 'react';
import { AiSettings } from './AiSettings.js';
import {
  closedStages,
  managed,
  managementReasons,
  qaClosureReasons,
  qaScopes,
  type Category,
  type Selection,
} from '../shared/management.js';

type Row = Record<string, unknown>;
type Data = Record<string, Row[]> & { active_study: string };
type Preview = {
  hash: string;
  count: number;
  active: number;
  permanent: boolean;
  needs_word: boolean;
  trial_count: number;
  participants: Row[];
};
type Request = (path: string, body?: unknown) => Promise<unknown>;
const tabs = {
  participants: 'Peserta',
  results: 'Hasil eksperimen',
  tlx: 'NASA-TLX',
  events: 'Log aktivitas',
  turns: 'Percakapan AI',
  tools: 'Tindakan AI',
  qualitative: 'Kuesioner akhir',
  recovery: 'Hasil perbaikan',
  intervals: 'Waktu peninjauan',
  deviations: 'Gangguan teknis',
  studies: 'Konfigurasi',
  exchanges: 'Permintaan ke layanan AI',
  management_audit: 'Riwayat pengelolaan data',
  exclusions: 'Data yang dikecualikan',
};
const downloads = {
  participants: 'Peserta',
  trial_results: 'Hasil tugas',
  tlx: 'NASA-TLX',
  events: 'Peristiwa',
  chat: 'Percakapan',
  qualitative: 'Kuesioner akhir',
  recovery: 'Perbaikan',
  exclusions: 'Data yang dikecualikan',
  management_audit: 'Riwayat pengelolaan data',
};
const columns: Record<string, string[]> = {
  participants: ['mode_order', 'scenario_order', 'stage', 'data_scope', 'consented_at'],
  results: [
    'period',
    'mode',
    'scenario_id',
    'ai_provider',
    'ai_model',
    'ai_waiting_ms',
    'status',
    'verified_task_success',
    'completion_time_ms',
    'primary_manual_actions',
    'metrics_status',
  ],
  tlx: ['stage', 'response_status', 'raw_tlx', 'recorded_at'],
  events: ['event_type', 'timestamp_utc', 'event_sequence'],
  turns: ['message', 'status', 'started_at'],
  exchanges: [
    'ai_provider',
    'requested_model',
    'response_model',
    'ai_waiting_ms',
    'total_tokens',
    'status',
    'started_at',
  ],
  tools: ['tool_name', 'actor', 'status', 'recorded_at'],
  qualitative: ['response_status', 'recorded_at'],
  recovery: ['attempt', 'elapsed_ms', 'submitted_at'],
  management_audit: ['category', 'disposition', 'affected_count', 'reason', 'recorded_at'],
  exclusions: ['category', 'row_id', 'reason', 'recorded_at'],
  deviations: ['code', 'severity', 'recorded_at'],
};
const labels: Record<string, string> = {
  mode_order: 'Urutan mode',
  scenario_order: 'Urutan skenario',
  stage: 'Tahap',
  data_scope: 'Jenis data',
  consented_at: 'Persetujuan',
  period: 'Tugas',
  mode: 'Mode',
  scenario_id: 'Skenario',
  ai_provider: 'Penyedia AI',
  ai_model: 'Model AI',
  requested_model: 'Model yang diminta',
  response_model: 'Model yang dilaporkan',
  total_tokens: 'Total token',
  ai_waiting_ms: 'Waktu menunggu AI (detik)',
  status: 'Status',
  verified_task_success: 'Hasil pertama',
  completion_time_ms: 'Waktu pengerjaan (detik)',
  primary_manual_actions: 'Tindakan peserta',
  metrics_status: 'Kelengkapan metrik',
  response_status: 'Status respons',
  raw_tlx: 'Skor TLX',
  recorded_at: 'Dicatat',
  event_type: 'Peristiwa',
  timestamp_utc: 'Waktu',
  event_sequence: 'Urutan',
  message: 'Pesan',
  started_at: 'Dimulai',
  tool_name: 'Tindakan',
  actor: 'Pelaku',
  attempt: 'Percobaan',
  elapsed_ms: 'Durasi (detik)',
  submitted_at: 'Dikirim',
  category: 'Kategori',
  disposition: 'Tindakan',
  affected_count: 'Jumlah',
  reason: 'Alasan',
  code: 'Alasan',
  severity: 'Tingkat',
  row_id: 'ID baris',
};
const friendly: Record<string, string> = {
  QA_SESSION_NOT_FOUND: 'Sesi uji tidak ditemukan. Perbarui data untuk melihat sesi yang tersedia.',
  MANAGEMENT_ACTIVE_SESSION:
    'Data tidak dapat dihapus karena masih terkait sesi aktif. Selesaikan atau hentikan sesi peserta terlebih dahulu.',
  MANAGEMENT_SELECTION_CHANGED:
    'Data berubah sejak ditinjau. Tutup dialog dan tinjau pilihan terbaru.',
  MANAGEMENT_CONFIRMATION_REQUIRED: 'Ketik HAPUS untuk melanjutkan.',
  MANAGEMENT_MIXED_SCOPE: 'Pilih peserta uji dan peserta penelitian secara terpisah.',
  MANAGEMENT_EMPTY: 'Tidak ada data dalam cakupan ini.',
  RESEARCHER_LOGIN_REQUIRED: 'Sesi akses peneliti telah berakhir. Silakan masuk kembali.',
};
const person = (row: Row) =>
  String(row.participant_name ?? `Belum ada nama — ${row.participant_code ?? row.participant_id}`);
const displayTime = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});
const seconds = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const stageLabels: Record<string, string> = {
  COMPLETE: 'Selesai',
  WITHDRAWN: 'Peserta berhenti',
  CLOSED_TECHNICAL: 'Ditutup karena kendala',
  CLOSED_NO_CONSENT: 'Tidak bersedia',
  CLOSED_INELIGIBLE: 'Tidak memenuhi syarat',
  DEBRIEF: 'Kuesioner akhir',
  DEVELOPMENT_QA: 'Pengujian aplikasi',
  AUTOMATED_QA: 'Tes otomatis',
  GEMINI: 'Google Gemini',
  OLLAMA: 'Ollama',
  JEROUTER: 'JE Router',
  NONE: 'Tanpa AI',
  TEST_ONLY_MOCK: 'Simulasi',
};
function cellValue(key: string, value: unknown) {
  if (key.endsWith('_ms') && typeof value === 'number') return seconds.format(value / 1000);
  if ((key.endsWith('_at') || key === 'timestamp_utc') && typeof value === 'string') {
    const time = new Date(value);
    if (!Number.isNaN(time.getTime())) return `${displayTime.format(time)} WIB`;
  }
  if (key === 'stage' && typeof value === 'string') {
    const task = /^CORE_(\d)_(READY|RUNNING)$/.exec(value);
    if (task)
      return `Tugas ${task[1]} · ${task[2] === 'READY' ? 'siap dimulai' : 'sedang dikerjakan'}`;
    const tlx = /^TLX_(\d)$/.exec(value);
    if (tlx) return `Seusai tugas ${tlx[1]}`;
  }
  return display(value);
}
function display(value: unknown) {
  if (value === null || value === undefined) return '—';
  if (value === 'INCOMPLETE_EXCLUDED_EVIDENCE') return 'Sebagian bukti dikecualikan';
  if (value === 'RECORDED') return 'Tercatat';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (typeof value === 'object')
    return (
      <details>
        <summary>Lihat isi</summary>
        <pre>{JSON.stringify(value, null, 2)}</pre>
      </details>
    );
  return (
    stageLabels[String(value)] ??
    qaClosureReasons[value as keyof typeof qaClosureReasons] ??
    managementReasons[value as keyof typeof managementReasons] ??
    String(value)
  );
}

export function Research({ onBack, request }: { onBack: () => void; request: Request }) {
  const [password, setPassword] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<keyof typeof tabs>('results');
  const [search, setSearch] = useState('');
  const [participant, setParticipant] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [showExcluded, setShowExcluded] = useState(false);
  const [named, setNamed] = useState(false);
  const [audit, setAudit] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [manage, setManage] = useState(false);
  const [pending, setPending] = useState<
    { selection: Selection; preview: Preview } | { close: Row } | 'cohort' | null
  >(null);
  const [reason, setReason] = useState<keyof typeof managementReasons>('QA_CLEANUP');
  const [closeReason, setCloseReason] = useState<keyof typeof qaClosureReasons | ''>('');
  const [word, setWord] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const load = async () => setData((await request('/research/data')) as Data);
  useEffect(() => {
    void load().catch(() => {});
  }, []);
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
    if (!pending) dialog.current?.close();
  }, [pending]);
  const fail = (err: unknown) =>
    setError(friendly[(err as Error).message] ?? 'Permintaan belum berhasil. Coba perbarui data.');
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }
  const category = Object.hasOwn(managed, tab) ? (tab as Category) : null;
  const people = data?.participants ?? [];
  const peopleById = new Map(people.map((p) => [p.participant_id, p]));
  const phrase = search.trim().toLocaleLowerCase('id-ID');
  const matches = (row: Row) => {
    const owner = peopleById.get(row.participant_id);
    return owner
      ? (!participant || participant === owner.participant_id) &&
          [owner.participant_name, owner.participant_id, owner.participant_code].some((v) =>
            String(v ?? '')
              .toLocaleLowerCase('id-ID')
              .includes(phrase),
          )
      : !(phrase || participant);
  };
  const rows = (data?.[tab] ?? []).filter(
    (r) => (showExcluded || r.exclusion_status !== 'EXCLUDED') && matches(r),
  );
  const eligible = rows.filter((r) => r.exclusion_status !== 'EXCLUDED' || tab === 'participants');
  const key = (row: Row) =>
    String(
      category
        ? row[managed[category].key]
        : (row.exchange_id ??
            row.action_id ??
            row.interval_id ??
            row.deviation_id ??
            row.study_id ??
            `${row.turn_id}:${row.call_id}`),
    );
  const ids = eligible.map(key);
  const checked = selected.filter((id) => ids.includes(id));
  useEffect(() => {
    if (selectAll.current)
      selectAll.current.indeterminate = checked.length > 0 && checked.length < ids.length;
  }, [checked.length, ids.length]);
  const qa = people.filter(
    (p) =>
      p.synthetic && p.cohort_kind === 'pilot' && qaScopes.some((value) => value === p.data_scope),
  );
  const activeQaIds = new Set(
    qa.filter((p) => !closedStages.includes(String(p.stage))).map((p) => p.participant_id),
  );
  const active = activeQaIds.size;
  const visibleColumns =
    columns[tab] ??
    Object.keys(rows[0] ?? {})
      .filter((k) => !['participant_name', 'participant_id', 'participant_code'].includes(k))
      .slice(0, 7);
  function review(selection: Selection) {
    void action(async () => {
      const preview = (await request('/research/manage/preview', selection)) as Preview;
      if (!preview.count) throw new Error('MANAGEMENT_EMPTY');
      setWord('');
      setReason('QA_CLEANUP');
      setPending({ selection, preview });
    });
  }
  function confirm() {
    void action(async () => {
      if (pending === 'cohort') {
        await request('/research/manage/cohort', { reason });
        await load();
        setNotice('Gelombang uji baru siap dengan 30 slot seimbang.');
      } else if (pending && 'close' in pending) {
        if (!closeReason) return;
        const result = (await request('/research/manage/close-qa-session', {
          participant_id: pending.close.participant_id,
          reason: closeReason,
        })) as { closed: boolean };
        await load();
        setNotice(
          result.closed
            ? 'Sesi uji ditutup. Alasan tercatat di Gangguan teknis.'
            : 'Sesi ini sudah berakhir.',
        );
      } else if (pending) {
        const result = (await request('/research/manage/apply', {
          selection: pending.selection,
          preview_hash: pending.preview.hash,
          reason,
          confirmation: word,
        })) as { count: number; permanent: boolean };
        setSelected([]);
        setParticipant('');
        await load();
        setNotice(
          result.permanent
            ? result.count === 1
              ? 'Data berhasil dihapus.'
              : `${result.count} data berhasil dihapus.`
            : `${result.count} data dikecualikan dari analisis dan dicatat dalam riwayat pengelolaan data.`,
        );
      }
      setPending(null);
    });
  }
  const modal = pending && typeof pending !== 'string' && 'preview' in pending ? pending : null;
  const closure =
    pending && typeof pending !== 'string' && 'close' in pending ? pending.close : null;
  return (
    <>
      <header className="top">
        <b className="brand">◈ TripPlanner · Ruang peneliti</b>
        <button className="plain" onClick={onBack}>
          ← Beranda peserta
        </button>
      </header>
      <main className="research-dashboard">
        <div className="scope">AKSES PENELITI · DATA PENGUJIAN APLIKASI</div>
        {!data ? (
          <section className="narrow card">
            <h1>Masuk sebagai peneliti.</h1>
            <p>Gunakan kata sandi lokal aplikasi.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  try {
                    await request('/research/login', { password });
                    await load();
                    setPassword('');
                  } catch {
                    setError('Kata sandi tidak sesuai atau akses sedang dibatasi.');
                  }
                });
              }}
            >
              <label>
                Kata sandi
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button disabled={busy}>Masuk</button>
            </form>
          </section>
        ) : (
          <>
            <div className="task-heading">
              <h1>Ringkasan eksperimen</h1>
              <div className="actions">
                <button onClick={() => void action(load)}>Perbarui data</button>
                <button
                  className="secondary"
                  onClick={() =>
                    void action(async () => {
                      await request('/research/logout', {});
                      setData(null);
                      setSelected([]);
                    })
                  }
                >
                  Keluar
                </button>
              </div>
            </div>
            <div className="mode-grid">
              {[
                ['Peserta uji', people.length],
                ['Tugas pengujian', data.results?.length ?? 0],
                ['Sesi uji aktif', active],
              ].map(([label, count]) => (
                <article key={label} className="card">
                  <span>{label}</span>
                  <h1>{count}</h1>
                </article>
              ))}
            </div>
            <div className="research-panels">
              <section className="card">
                <h2>Unduh data CSV</h2>
                <div className="actions">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={named}
                      onChange={(e) => setNamed(e.target.checked)}
                    />{' '}
                    Sertakan nama untuk penggunaan internal
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={audit}
                      onChange={(e) => setAudit(e.target.checked)}
                    />{' '}
                    Sertakan data yang dikecualikan dalam ekspor audit
                  </label>
                </div>
                <div className="exports">
                  {Object.entries(downloads)
                    .filter(([name]) => audit || !['exclusions', 'management_audit'].includes(name))
                    .map(([name, label]) => (
                      <a
                        className="secondary"
                        key={name}
                        aria-label={`Unduh ${label}`}
                        href={`/api/research/export/${name}?identity=${named ? 'named' : 'anonymous'}&audit=${audit}`}
                      >
                        {label} ↓
                      </a>
                    ))}
                </div>
              </section>
              <section className="card">
                <button
                  className="secondary"
                  aria-expanded={manage}
                  onClick={() => setManage(!manage)}
                >
                  Kelola Data Penelitian
                </button>
                {manage && (
                  <div className="manage-section">
                    <p>
                      {qa.length} peserta uji · {active} sesi aktif. Ekspor CSV di samping tersedia
                      sebelum pembersihan.
                    </p>
                    <div className="actions">
                      <button
                        className="secondary"
                        onClick={() => {
                          setTab('participants');
                          setSearch('');
                          setParticipant('');
                          setSelected([]);
                        }}
                      >
                        Pilih peserta
                      </button>
                      <button
                        className="danger"
                        disabled={busy || !qa.length}
                        onClick={() => review({ category: 'participants', scope: 'all-qa' })}
                      >
                        Bersihkan seluruh data uji
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          setError('');
                          setReason('QA_CLEANUP');
                          setPending('cohort');
                        }}
                      >
                        Buat gelombang uji baru
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
            {notice && (
              <p className="success-notice" role="status">
                {notice}
              </p>
            )}
            <AiSettings request={request} />
            <nav className="tabs" aria-label="Tabel penelitian">
              {Object.entries(tabs).map(([k, label]) => (
                <button
                  key={k}
                  className={tab === k ? 'active' : 'plain'}
                  aria-pressed={tab === k}
                  onClick={() => {
                    setTab(k as keyof typeof tabs);
                    setSelected([]);
                    setError('');
                  }}
                >
                  {label}
                </button>
              ))}
            </nav>
            <div className="research-filters">
              <label>
                Cari nama atau ID peserta
                <input
                  type="search"
                  value={search}
                  placeholder="Nama atau ID peserta"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelected([]);
                  }}
                />
              </label>
              <label>
                Filter peserta
                <select
                  value={participant}
                  onChange={(e) => {
                    setParticipant(e.target.value);
                    setSelected([]);
                  }}
                >
                  <option value="">Semua peserta</option>
                  {people.map((p) => (
                    <option key={String(p.participant_id)} value={String(p.participant_id)}>
                      {person(p)} · {String(p.participant_code)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={showExcluded}
                  onChange={(e) => {
                    setShowExcluded(e.target.checked);
                    setSelected([]);
                  }}
                />{' '}
                Tampilkan data yang dikecualikan
              </label>
            </div>
            {category && (
              <div className="research-toolbar">
                <span>
                  {checked.length} dipilih · {rows.length} ditampilkan
                </span>
                <div className="actions">
                  <button
                    className="danger"
                    disabled={!checked.length || busy}
                    onClick={() => review({ category, scope: 'selected', ids: checked })}
                  >
                    Hapus Terpilih
                  </button>
                  <button
                    className="danger"
                    disabled={
                      busy ||
                      !(data[tab] ?? []).some(
                        (r) => tab === 'participants' || r.exclusion_status !== 'EXCLUDED',
                      )
                    }
                    onClick={() => review({ category, scope: 'category' })}
                  >
                    Hapus Semua
                  </button>
                </div>
              </div>
            )}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {category && (
                      <th className="row-check">
                        <input
                          ref={selectAll}
                          type="checkbox"
                          aria-label="Pilih semua baris yang ditampilkan"
                          disabled={!ids.length}
                          checked={ids.length > 0 && checked.length === ids.length}
                          onChange={(e) => setSelected(e.target.checked ? ids : [])}
                        />
                      </th>
                    )}
                    {tab !== 'studies' && tab !== 'management_audit' && <th>Nama peserta / ID</th>}
                    {visibleColumns.map((k) => (
                      <th key={k}>{labels[k] ?? k}</th>
                    ))}
                    <th>Rincian</th>
                    {category && <th>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const id = key(row);
                    const canSelect = ids.includes(id);
                    return (
                      <tr key={id}>
                        {category && (
                          <td className="row-check">
                            <input
                              type="checkbox"
                              aria-label={`Pilih data ${person(row)} ${id}`}
                              disabled={!canSelect}
                              checked={checked.includes(id)}
                              onChange={(e) =>
                                setSelected(
                                  e.target.checked
                                    ? [...checked, id]
                                    : checked.filter((item) => item !== id),
                                )
                              }
                            />
                          </td>
                        )}
                        {tab !== 'studies' && tab !== 'management_audit' && (
                          <td className="person-cell">
                            <strong>
                              {row.participant_id
                                ? person(peopleById.get(row.participant_id) ?? row)
                                : '—'}
                            </strong>
                            <small>
                              {String(
                                row.participant_code ??
                                  peopleById.get(row.participant_id)?.participant_code ??
                                  '',
                              )}
                            </small>
                            <small>{String(row.participant_id ?? '')}</small>
                            {row.exclusion_status === 'EXCLUDED' && (
                              <small className="excluded-label">Dikecualikan</small>
                            )}
                          </td>
                        )}
                        {visibleColumns.map((k) => (
                          <td key={k}>
                            {tab === 'results' &&
                            row.metrics_status === 'INCOMPLETE_EXCLUDED_EVIDENCE' &&
                            [
                              'verified_task_success',
                              'completion_time_ms',
                              'primary_manual_actions',
                            ].includes(k)
                              ? 'Lihat audit'
                              : cellValue(k, row[k])}
                          </td>
                        ))}
                        <td>{display(row)}</td>
                        {category && (
                          <td>
                            {tab === 'participants' && activeQaIds.has(row.participant_id) && (
                              <button
                                className="secondary"
                                disabled={busy}
                                onClick={() => {
                                  setError('');
                                  setCloseReason('');
                                  setPending({ close: row });
                                }}
                              >
                                Tutup sesi uji
                              </button>
                            )}
                            <button
                              className="danger icon"
                              aria-label={`Hapus data ${person(row)} ${id}`}
                              disabled={!canSelect || busy}
                              onClick={() => review({ category, scope: 'selected', ids: [id] })}
                            >
                              🗑
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!rows.length && <p>Belum ada data dalam tampilan ini.</p>}
            </div>
          </>
        )}
        {!pending && error && (
          <p role="alert" className="error-notice">
            {error}
          </p>
        )}
      </main>
      <dialog
        ref={dialog}
        className="research-dialog"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) {
            setPending(null);
            setError('');
          }
        }}
        aria-labelledby="management-title"
      >
        <h2 id="management-title">
          {pending === 'cohort'
            ? 'Buat gelombang uji baru'
            : closure
              ? 'Tutup sesi uji'
              : modal?.selection.scope === 'all-qa'
                ? 'Bersihkan seluruh data uji'
                : modal?.preview.permanent
                  ? 'Hapus permanen data peserta uji'
                  : 'Kecualikan data dari analisis'}
        </h2>
        {pending === 'cohort' ? (
          <p>
            Gelombang baru dengan 30 slot seimbang akan disiapkan. Pendaftaran tetap mengisi slot
            kosong di gelombang sebelumnya lebih dulu, lalu berlanjut ke gelombang ini. Sesi lama
            tetap terhubung dengan gelombang masing-masing.
          </p>
        ) : closure ? (
          <p>
            Tutup sesi uji{' '}
            <strong>
              {person(closure)} · {String(closure.participant_code)}
            </strong>{' '}
            jika pengujiannya sudah ditinggalkan atau terhenti karena gangguan. Jawaban dan hasil
            yang sudah tersimpan tetap tersedia.
          </p>
        ) : (
          modal && (
            <>
              <p>
                {modal.selection.scope === 'all-qa'
                  ? 'Cakupan mencakup seluruh peserta uji dan data terkait.'
                  : modal.selection.scope === 'category'
                    ? `Cakupan mencakup seluruh kategori ${managed[modal.selection.category].label}, termasuk baris di luar filter aktif.`
                    : `Cakupan mencakup ${modal.preview.count} baris ${managed[modal.selection.category].label} yang dipilih.`}
              </p>
              <p>
                <b>
                  {modal.preview.count} baris · {modal.preview.participants.length} peserta ·{' '}
                  {modal.preview.trial_count} tugas terkait
                </b>
              </p>
              <p>
                {modal.preview.permanent
                  ? 'Data peserta dan seluruh relasinya akan dihapus permanen dari database aktif.'
                  : 'Data asli tetap tersimpan untuk audit. Baris ini dikecualikan dari analisis dan ekspor standar. Metrik yang terdampak akan ditandai.'}
              </p>
              {modal.preview.active > 0 && (
                <p role="alert" className="error-notice">
                  Data tidak dapat dihapus karena masih terkait {modal.preview.active} sesi aktif.
                  Untuk uji yang sudah ditinggalkan, buka tab Peserta dan pilih Tutup sesi uji.
                </p>
              )}
              {modal.selection.category === 'participants' && (
                <ul className="preview-people">
                  {modal.preview.participants.map((p) => (
                    <li key={String(p.participant_id)}>
                      <strong>
                        {person(p)} · {String(p.participant_code)}
                      </strong>
                      <small>
                        {String(p.trials)} tugas · {String(p.tlx)} TLX · {String(p.events)}{' '}
                        peristiwa · {String(p.chats)} giliran chat · {String(p.actions)} tindakan AI
                        · {String(p.recovery)} perbaikan · {String(p.qualitative)} kuesioner akhir
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        )}
        {closure ? (
          <label>
            Alasan penutupan
            <select
              required
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value as keyof typeof qaClosureReasons | '')}
            >
              <option value="">Pilih alasan</option>
              {Object.entries(qaClosureReasons).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            Alasan
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as keyof typeof managementReasons)}
            >
              {Object.entries(managementReasons).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {modal?.preview.needs_word && (
          <label>
            Ketik HAPUS untuk konfirmasi
            <input autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} />
          </label>
        )}
        {error && pending && (
          <p role="alert" className="error-notice">
            {error}
          </p>
        )}
        <div className="actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              setPending(null);
              setError('');
            }}
          >
            Batal
          </button>
          <button
            className={pending === 'cohort' ? '' : 'danger'}
            disabled={
              busy ||
              (!!closure && !closeReason) ||
              !!modal?.preview.active ||
              (!!modal?.preview.needs_word && word !== 'HAPUS')
            }
            onClick={confirm}
          >
            {pending === 'cohort'
              ? 'Buat gelombang'
              : closure
                ? 'Tutup sesi'
                : modal?.preview.permanent
                  ? 'Hapus'
                  : 'Kecualikan'}
          </button>
        </div>
      </dialog>
    </>
  );
}
