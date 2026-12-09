import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicScenario, TripPlan } from '../../../../packages/shared-contracts/src/index.js';
import {
  tripCosts,
  emptySelections,
  type Selections,
} from '../../../../packages/domain/src/trip-summary.js';
import type { LocalTreatments } from '../../../../packages/session-runtime/src/treatments.js';
import { ApiError, claimTab, documentId, request, uuid } from './client.js';
import './planner.css';
type State = Awaited<ReturnType<LocalTreatments['state']>>;
type Proposal = Awaited<ReturnType<LocalTreatments['proposal']>>;
type Feed = Awaited<ReturnType<LocalTreatments['feed']>>;
type Page =
  'dashboard' | 'transport' | 'stay' | 'activities' | 'food' | 'budget' | 'review' | 'inspector';
const pages: { id: Page; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Rencana', icon: '◫' },
  { id: 'transport', label: 'Transport', icon: '↗' },
  { id: 'stay', label: 'Penginapan', icon: '⌂' },
  { id: 'activities', label: 'Kegiatan', icon: '◷' },
  { id: 'food', label: 'Makanan', icon: '♧' },
  { id: 'budget', label: 'Anggaran', icon: '₨' },
  { id: 'review', label: 'Review final', icon: '✓' },
];
const modeNames = { A: 'Human-led', B: 'Collaborative', C: 'Agent-led' };
const rupiah = (n: number | null) =>
  n === null
    ? 'Belum diketahui'
    : new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(n);
const errorText = (e: unknown) => {
  const code = e instanceof ApiError ? e.code : '';
  return (
    (
      {
        WRITER_LEASE_HELD: 'Sesi sedang dikendalikan tab lain. Tab ini hanya membaca.',
        WRITER_LEASE_INVALID:
          'Izin menulis perlu diperbarui. Periksa state server lalu ambil kontrol.',
        STALE_PLAN_REVISION:
          'Rencana telah berubah. Versi terbaru dimuat; pilih ulang perubahan Anda.',
        TRIAL_TIMED_OUT: 'Batas waktu server telah berakhir.',
        HUMAN_EDIT_REQUIRES_PAUSE: 'Jeda atau ambil alih agent sebelum mengedit.',
        TAKEOVER_IS_PERMANENT: 'Sesi ini telah diambil alih untuk pengeditan manual.',
        QA_ACCESS_REQUIRED: 'Akses QA diperlukan. Masukkan token lokal.',
        RECOMMENDATION_STALE: 'Usulan sudah berubah. Usulan terbaru sedang dimuat.',
      } as Record<string, string>
    )[code] ??
    (e instanceof ApiError
      ? 'Permintaan belum diterima: ' + code
      : 'Koneksi terputus atau respons belum diterima. Jangan menganggap perubahan sudah tersimpan.')
  );
};
export default function LocalPlanner() {
  const [clientId, setClientId] = useState(''),
    [authenticated, setAuthenticated] = useState(false),
    [token, setToken] = useState(''),
    [configReady, setConfigReady] = useState(false);
  const [sessionId, setSessionId] = useState(sessionStorage.getItem('tripplanner-session') ?? ''),
    [state, setState] = useState<State | null>(null),
    [scenario, setScenario] = useState<PublicScenario | null>(null),
    [proposal, setProposal] = useState<Proposal | null>(null),
    [feed, setFeed] = useState<Feed>([]);
  const [mode, setMode] = useState<'A' | 'B' | 'C'>('A'),
    [selectedScenario, setSelectedScenario] = useState<'S1' | 'S2' | 'S3'>('S1'),
    [page, setPage] = useState<Page>('dashboard'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [pending, setPending] = useState(sessionStorage.getItem('tripplanner-pending') ?? ''),
    [now, setNow] = useState(Date.now()),
    [result, setResult] = useState<unknown>(null);
  const clockOffset = useRef(0);
  const latest = useRef<State | null>(null),
    modal = useRef<HTMLDialogElement>(null),
    shown = useRef(new Set<string>()),
    recovered = useRef('');
  latest.current = state;
  const path = useCallback((tail = '') => `/api/qa/sessions/${sessionId}${tail}`, [sessionId]);
  const load = useCallback(async () => {
    if (!sessionId || !clientId) return;
    const s = await request<State>(path() + `?client_id=${clientId}`);
    setState(s);
    latest.current = s;
    clockOffset.current = Date.parse(s.server_time_utc) - Date.now();
    const trial = s.trials.find((t) => t.trial_id === s.current_trial_id);
    if (trial?.started_at) {
      const [catalog, events] = await Promise.all([
        request<{ content: PublicScenario }>(path('/catalog') + `?client_id=${clientId}`),
        request<Feed>(path('/feed') + `?client_id=${clientId}`),
      ]);
      setScenario(catalog.content);
      setFeed(events);
      if (trial.mode === 'B' && trial.status === 'RUNNING')
        setProposal(await request<Proposal>(path('/proposal') + `?client_id=${clientId}`));
      else setProposal(null);
    }
    return s;
  }, [sessionId, clientId, path]);
  const common = (s: State) => ({
    command_id: uuid(),
    client_id: clientId,
    writer_epoch: s.writer_epoch,
    expected_session_revision: s.stage_revision,
  });
  const send = async (fields: Record<string, unknown>, background = false) => {
    const s = latest.current;
    if (!s) throw new Error('STATE_REQUIRED');
    if (!background && sessionStorage.getItem('tripplanner-pending'))
      throw new Error('ACK_PENDING');
    const command = { ...common(s), ...fields };
    if (!background) {
      const raw = JSON.stringify(command);
      sessionStorage.setItem('tripplanner-pending', raw);
      setPending(raw);
    }
    try {
      const receipt = await request<Record<string, unknown>>(path('/commands'), command);
      if (!background) {
        sessionStorage.removeItem('tripplanner-pending');
        setPending('');
        setNotice('Perubahan telah diterima server.');
      }
      return receipt;
    } catch (e) {
      if (e instanceof ApiError && e.status < 500 && !background) {
        sessionStorage.removeItem('tripplanner-pending');
        setPending('');
      }
      throw e;
    }
  };
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
      await load();
    } catch (e) {
      setError(errorText(e));
      try {
        await load();
      } catch {
        /* retain last acknowledged state */
      }
    } finally {
      setBusy(false);
    }
  };
  const controlFields = (s: State, action: string) => {
    const t = s.trials.find((t) => t.trial_id === s.current_trial_id)!;
    return {
      action,
      trial_id: t.trial_id,
      expected_revision: t.revision ?? 0,
      document_id: documentId,
    };
  };
  const navigate = (value: Page) => {
    setPage(value);
    location.hash = value;
    document.querySelector<HTMLElement>('#planner-main')?.focus();
  };
  useEffect(() => {
    void claimTab().then(setClientId);
    void request<{ authenticated: boolean }>('/api/qa/config')
      .then((c) => {
        setAuthenticated(c.authenticated);
        setConfigReady(true);
      })
      .catch(() => {
        setError('Layanan QA lokal belum aktif. Jalankan start-local.ps1 dari folder proyek.');
        setConfigReady(true);
      });
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const back = () => {
      const value = location.hash.slice(1);
      if (pages.some((p) => p.id === value) || value === 'inspector') setPage(value as Page);
    };
    window.addEventListener('hashchange', back);
    back();
    return () => {
      clearInterval(tick);
      window.removeEventListener('hashchange', back);
    };
  }, []);
  useEffect(() => {
    if (!authenticated || !clientId || !sessionId) return;
    let active = true;
    const refresh = async () => {
      try {
        const s = await load();
        if (active && s && recovered.current !== sessionId) {
          recovered.current = sessionId;
          const t = s.trials.find((t) => t.trial_id === s.current_trial_id);
          if (t?.mode === 'C' && t.status === 'RUNNING' && !s.read_only) {
            await send(controlFields(s, 'RECOVER'), true);
            await load();
          }
        }
      } catch (e) {
        if (active) setError(errorText(e));
      }
    };
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 1500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authenticated, clientId, sessionId, load]);
  useEffect(() => {
    if (!sessionId || !clientId) return;
    let working = false;
    const timer = setInterval(() => {
      const s = latest.current;
      if (!s || s.read_only || working || document.hidden || pending) return;
      working = true;
      void send({ action: 'ACQUIRE_WRITER' }, true)
        .then(() => {
          const current = latest.current,
            t = current?.trials.find((x) => x.trial_id === current.current_trial_id);
          if (
            current &&
            t?.mode === 'C' &&
            t.status === 'RUNNING' &&
            current.agent_control?.status === 'ACTIVE'
          )
            return send(controlFields(current, 'HEARTBEAT'), true);
        })
        .catch(() => {})
        .finally(() => {
          working = false;
        });
    }, 2500);
    const hidden = () => {
      const s = latest.current,
        t = s?.trials.find((x) => x.trial_id === s.current_trial_id);
      if (s && t?.mode === 'C' && t.status === 'RUNNING' && s.agent_control?.status === 'ACTIVE')
        void send(controlFields(s, 'PAUSE'), true).catch(() => {});
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', hidden);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', hidden);
    };
  }, [sessionId, clientId, pending]);
  useEffect(() => {
    const s = latest.current,
      p = proposal?.proposal;
    if (s && p && !s.read_only && !shown.current.has(p.recommendation_id)) {
      shown.current.add(p.recommendation_id);
      void send(
        { ...controlFields(s, 'AI_SUGGESTION_SHOWN'), recommendation_id: p.recommendation_id },
        true,
      ).catch(() => {
        shown.current.delete(p.recommendation_id);
      });
    }
  }, [proposal]);
  const trial = state?.trials.find((t) => t.trial_id === state.current_trial_id),
    closed = !!trial && ['SUBMITTED', 'TIMED_OUT', 'TECHNICALLY_ABORTED'].includes(trial.status),
    running = trial?.status === 'RUNNING';
  const plan = (state?.plan ?? null) as TripPlan | null,
    selections: Selections = plan
      ? {
          transport: plan.transport,
          accommodations: plan.accommodations,
          meals: plan.meals,
          activities: plan.activities,
          acknowledged_fee_ids: plan.acknowledged_fee_ids,
        }
      : emptySelections(),
    selected = [
      ...selections.transport,
      ...selections.accommodations,
      ...selections.meals,
      ...selections.activities,
    ];
  const editable =
    running &&
    !state?.read_only &&
    !busy &&
    !pending &&
    !(trial?.mode === 'C' && state?.agent_control?.status === 'ACTIVE');
  const serverOffset = clockOffset.current,
    remaining = trial?.deadline_at
      ? Math.max(0, Date.parse(trial.deadline_at) - (now + serverOffset))
      : 0;
  const choices = scenario
    ? [
        ...scenario.catalog.transport,
        ...scenario.catalog.accommodations,
        ...scenario.catalog.activities,
        ...scenario.catalog.meals,
      ]
    : [];
  const time = (value: string) =>
    new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: scenario?.timezone ?? 'Asia/Jakarta',
    }).format(new Date(value));
  const choose = (slotId: string, optionId: string | null, rooms = 1) =>
    act(async () => {
      const slot = scenario!.slots.find((s) => s.slot_id === slotId)!,
        group =
          slot.kind === 'TRANSPORT'
            ? 'transport'
            : slot.kind === 'ACCOMMODATION'
              ? 'accommodations'
              : slot.kind === 'MEAL'
                ? 'meals'
                : 'activities';
      const next = {
        ...selections,
        [group]: [
          ...selections[group].filter((c) => c.slot_id !== slotId),
          ...(optionId
            ? [
                {
                  slot_id: slotId,
                  option_id: optionId,
                  ...(group === 'accommodations' ? { rooms } : {}),
                },
              ]
            : []),
        ],
      };
      await send({
        action: 'SAVE_PLAN',
        trial_id: trial!.trial_id,
        expected_revision: trial!.revision,
        selections: next,
      });
    });
  const recover = () =>
    act(async () => {
      const raw = sessionStorage.getItem('tripplanner-pending');
      if (!raw) return;
      const command = JSON.parse(raw) as Record<string, unknown>;
      try {
        await request(path('/receipts/' + command.command_id));
        sessionStorage.removeItem('tripplanner-pending');
        setPending('');
        setNotice('Receipt ditemukan. Perubahan sebelumnya sudah tersimpan.');
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          await request(path('/commands'), command);
          sessionStorage.removeItem('tripplanner-pending');
          setPending('');
        } else throw e;
      }
    });
  const renderFacts = (option: (typeof choices)[number]) => (
    <dl className="option-facts">
      <div>
        <dt>Harga dasar</dt>
        <dd>
          {rupiah(option.price.amount_idr)} /{' '}
          {option.price.basis === 'PER_PERSON'
            ? 'orang'
            : option.price.basis === 'PER_ROOM_NIGHT'
              ? 'kamar/malam'
              : 'grup'}
        </dd>
      </div>
      {'departure_at' in option && (
        <>
          <div>
            <dt>Berangkat</dt>
            <dd>{time(option.departure_at)}</dd>
          </div>
          <div>
            <dt>Tiba</dt>
            <dd>{time(option.arrival_at)}</dd>
          </div>
          <div>
            <dt>Rute</dt>
            <dd>
              {option.from_location_id} → {option.to_location_id}
            </dd>
          </div>
        </>
      )}
      {'has_lift' in option && (
        <>
          <div>
            <dt>Lift / lantai dasar</dt>
            <dd>
              {option.has_lift === null
                ? 'Tidak diketahui'
                : option.has_lift
                  ? 'Ada lift'
                  : 'Tanpa lift'}{' '}
              ·{' '}
              {option.ground_floor_room === null
                ? 'Lantai tidak diketahui'
                : option.ground_floor_room
                  ? 'Kamar lantai dasar'
                  : 'Bukan lantai dasar'}
            </dd>
          </div>
          <div>
            <dt>Kapasitas per kamar</dt>
            <dd>
              {option.capacity_per_room ?? 'Tidak diketahui'} orang ·{' '}
              {option.room_configuration ?? 'Tidak diketahui'}
            </dd>
          </div>
        </>
      )}
      {'compatible_tags' in option && (
        <>
          <div>
            <dt>Metadata menu</dt>
            <dd>
              {option.compatible_tags.join(', ') || '—'} · kandungan:{' '}
              {option.prohibited_tags_present.join(', ') || 'Tidak tercatat'} · metadata{' '}
              {option.metadata_complete ? 'lengkap' : 'belum lengkap'}
            </dd>
          </div>
        </>
      )}
      {'start_at' in option && (
        <div>
          <dt>Jadwal</dt>
          <dd>
            {time(option.start_at)} — {time(option.end_at)}
          </dd>
        </div>
      )}
    </dl>
  );
  const category = (kind: string, title: string) => (
    <section className="qa-card">
      <p className="qa-kicker">KATALOG BERSAMA</p>
      <h2>{title}</h2>
      <p>
        Informasi yang sama tersedia pada semua mode. Pilihan tersimpan setelah server memberi
        receipt.
      </p>
      {scenario?.slots
        .filter((s) => s.kind === kind)
        .map((slot) => (
          <section className="slot-section" key={slot.slot_id}>
            <h3>
              {slot.slot_id === 'outbound'
                ? 'Perjalanan berangkat'
                : slot.slot_id === 'return'
                  ? 'Perjalanan kembali'
                  : slot.kind === 'ACCOMMODATION'
                    ? 'Tempat menginap'
                    : slot.kind === 'MEAL'
                      ? `Makan · ${slot.local_date}`
                      : 'Kegiatan perjalanan'}
            </h3>
            <p className="muted">
              {slot.local_date}
              {slot.nights > 0 ? ` · ${slot.nights} malam` : ''}
            </p>
            {choices
              .filter((o) => slot.option_ids.includes(o.id))
              .map((o) => (
                <article
                  className={
                    'option-card ' +
                    (selected.some((c) => c.slot_id === slot.slot_id && c.option_id === o.id)
                      ? 'chosen'
                      : '')
                  }
                  key={o.id}
                >
                  <div className="option-title">
                    <h4>{o.label}</h4>
                    {selected.some((c) => c.slot_id === slot.slot_id && c.option_id === o.id) && (
                      <span className="qa-chip">Dipilih</span>
                    )}
                  </div>
                  {renderFacts(o)}
                  {slot.kind === 'ACCOMMODATION' ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const value = new FormData(e.currentTarget);
                        void choose(slot.slot_id, o.id, Number(value.get('rooms')));
                      }}
                    >
                      <label>
                        Jumlah kamar
                        <input
                          name="rooms"
                          aria-label={'Jumlah kamar ' + o.label}
                          type="number"
                          defaultValue={
                            selections.accommodations.find((c) => c.option_id === o.id)?.rooms ?? 1
                          }
                          min="1"
                          max="20"
                          required
                          disabled={!editable}
                        />
                      </label>
                      <button disabled={!editable} className="qa-button secondary">
                        Pilih penginapan ini
                      </button>
                    </form>
                  ) : (
                    <button
                      className="qa-button secondary"
                      disabled={!editable}
                      onClick={() => void choose(slot.slot_id, o.id)}
                    >
                      Pilih opsi ini
                    </button>
                  )}
                </article>
              ))}
            {selected.some((c) => c.slot_id === slot.slot_id) && (
              <button
                className="qa-button subtle"
                disabled={!editable}
                onClick={() => void choose(slot.slot_id, null)}
              >
                Hapus pilihan {slot.slot_id}
              </button>
            )}
          </section>
        ))}
    </section>
  );
  const summary = (
    <div className="itinerary">
      {scenario?.slots
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((slot, i) => {
          const c = selected.find((c) => c.slot_id === slot.slot_id),
            option = choices.find((o) => o.id === c?.option_id);
          return (
            <article className="itinerary-row" key={slot.slot_id}>
              <span className="step-number">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <span className="muted">
                  {slot.local_date} · {slot.kind.toLowerCase()}
                </span>
                <h3>{option?.label ?? 'Belum dipilih'}</h3>
                {option && (
                  <details>
                    <summary>Lihat detail pilihan</summary>
                    {renderFacts(option)}
                    {'rooms' in (c ?? {}) && (
                      <p>Jumlah kamar: {Number((c as unknown as { rooms: number }).rooms)}</p>
                    )}
                  </details>
                )}
              </div>
              <button
                className="qa-button subtle"
                onClick={() =>
                  navigate(
                    slot.kind === 'TRANSPORT'
                      ? 'transport'
                      : slot.kind === 'ACCOMMODATION'
                        ? 'stay'
                        : slot.kind === 'MEAL'
                          ? 'food'
                          : 'activities',
                  )
                }
              >
                Buka
              </button>
            </article>
          );
        })}
    </div>
  );
  const aiPanel = trial && trial.mode !== 'A' && running && (
    <section className="qa-card assistance" aria-label="Panel delegasi">
      <div className="section-heading">
        <div>
          <p className="qa-kicker">
            {trial.mode === 'B' ? 'USULAN UNTUK DITINJAU' : 'EKSEKUSI TERKONTROL'}
          </p>
          <h2>{trial.mode === 'B' ? 'Anda yang memutuskan' : 'Agent aktivitas'}</h2>
        </div>
        <span className="qa-chip">Policy lokal · DRAFT</span>
      </div>
      {trial.mode === 'B' ? (
        <>
          {proposal?.proposal ? (
            <>
              <h3>{proposal.proposal.label}</h3>
              <p>{proposal.proposal.rationale}</p>
              <div className="qa-actions">
                <button
                  className="qa-button"
                  disabled={!editable}
                  onClick={() =>
                    void act(() =>
                      send({
                        ...controlFields(state!, 'HUMAN_ACCEPT'),
                        recommendation_id: proposal.proposal!.recommendation_id,
                      }),
                    )
                  }
                >
                  Accept usulan
                </button>
                <button
                  className="qa-button secondary"
                  disabled={!editable}
                  onClick={() =>
                    void act(() =>
                      send({
                        ...controlFields(state!, 'HUMAN_REJECT'),
                        recommendation_id: proposal.proposal!.recommendation_id,
                      }),
                    )
                  }
                >
                  Reject usulan
                </button>
                <button className="qa-button subtle" onClick={() => navigate('transport')}>
                  Edit manual
                </button>
              </div>
            </>
          ) : (
            <p>
              {proposal?.pending
                ? 'Usulan sedang disiapkan.'
                : 'Tidak ada usulan berikutnya. Anda dapat melanjutkan secara manual.'}
            </p>
          )}
          <p className="muted">Usulan tidak mengubah rencana sebelum Anda menekan Accept.</p>
        </>
      ) : (
        <>
          <p className="agent-state">
            <span className="live-dot" />
            {closed ? 'STOPPED' : (state?.agent_control?.status ?? 'PAUSED')}
          </p>
          <div className="qa-actions">
            <button
              className="qa-button"
              disabled={
                busy ||
                state?.read_only ||
                !running ||
                state?.agent_control?.status === 'ACTIVE' ||
                state?.agent_control?.status === 'TAKEN_OVER'
              }
              onClick={() => void act(() => send(controlFields(state!, 'RESUME')))}
            >
              Resume / mulai agent
            </button>
            <button
              className="qa-button secondary"
              disabled={busy || state?.read_only || state?.agent_control?.status !== 'ACTIVE'}
              onClick={() => void act(() => send(controlFields(state!, 'PAUSE')))}
            >
              Pause agent
            </button>
            <button
              className="qa-button secondary"
              disabled={busy || state?.read_only || state?.agent_control?.status === 'TAKEN_OVER'}
              onClick={() => void act(() => send(controlFields(state!, 'TAKEOVER')))}
            >
              Takeover manual
            </button>
          </div>
          <p className="muted">
            Pause menghentikan langkah berikutnya setelah receipt. Takeover berlaku sampai trial
            berakhir. Timer tetap berjalan.
          </p>
        </>
      )}
      <details>
        <summary>Riwayat tindakan server ({feed.length})</summary>
        <ol className="event-feed">
          {feed.map((e) => (
            <li key={e.event_id}>
              <span>{e.event_type.replaceAll('_', ' ')}</span>
              <small>
                #{e.event_sequence} · {e.actor_type} · {time(e.timestamp_utc)}
              </small>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
  return (
    <div
      className={
        trial?.mode === 'C' && running && state?.agent_control?.status !== 'TAKEN_OVER'
          ? 'qa-app has-agent-controls'
          : 'qa-app'
      }
    >
      <a className="qa-skip" href="#planner-main">
        Langsung ke konten
      </a>
      <header className="qa-header">
        <a href="/planner" className="qa-brand">
          <span className="qa-brandmark">↗</span>
          <span>
            TripPlanner<small>HUMAN–AI TASK DELEGATION</small>
          </span>
        </a>
        <span className="qa-environment">
          LOCAL LAB <span>●</span>
        </span>
      </header>
      <div className="qa-banner">SYNTHETIC QA — NOT RESEARCH DATA</div>
      <main id="planner-main" tabIndex={-1} className="qa-main">
        {error && (
          <div role="alert" className="qa-alert">
            {error}
            <button onClick={() => void act(load)} className="qa-button subtle">
              Periksa server
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="qa-notice">
            {notice}
          </p>
        )}
        {pending && (
          <div className="qa-alert">
            Ada command yang belum mempunyai konfirmasi. State di bawah adalah state terakhir dari
            server.
            <button className="qa-button" disabled={busy} onClick={() => void recover()}>
              Periksa penerimaan / retry identik
            </button>
          </div>
        )}
        {!authenticated ? (
          <section className="qa-entry">
            <div>
              <p className="qa-kicker">WORKSPACE LOKAL · M4</p>
              <h1>
                Rencanakan perjalanan.
                <br />
                <em>Tentukan kendalinya.</em>
              </h1>
              <p className="qa-lead">
                Satu katalog fiktif. Tiga cara bekerja: mandiri, bersama usulan, atau dengan agent
                yang dapat Anda kendalikan.
              </p>
              <div className="entry-modes">
                <span>
                  A <small>Human-led</small>
                </span>
                <span>
                  B <small>Collaborative</small>
                </span>
                <span>
                  C <small>Agent-led</small>
                </span>
              </div>
              <p className="muted">
                Prototipe pengembangan. Tidak ada pemesanan atau transaksi nyata.
              </p>
            </div>
            <form
              className="qa-card access-card"
              onSubmit={(e) => {
                e.preventDefault();
                void act(async () => {
                  await request('/api/qa/access', {}, token);
                  setToken('');
                  setAuthenticated(true);
                });
              }}
            >
              <span className="qa-chip">AKSES PENELITI</span>
              <h2>Buka ruang QA</h2>
              <p>
                Gunakan token dari file lokal <code>.local/m4/access-token.txt</code>. Token tidak
                perlu dimasukkan ke URL.
              </p>
              <label>
                Token akses QA
                <input
                  autoComplete="off"
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
              </label>
              <button className="qa-button" disabled={busy || !configReady}>
                Masuk workspace lokal
              </button>
              <p className="muted">Studi utama dinonaktifkan. Semua sesi berlabel sintetis.</p>
            </form>
          </section>
        ) : !state ? (
          <section className="launcher qa-card">
            <p className="qa-kicker">SYNTHETIC SESSION LAUNCHER</p>
            <h1>Pilih demonstrasi lokal</h1>
            <p>
              Launcher memilih fixture yang sudah mendapat assignment yang cocok. Alokasi N30 dan
              guard sesi tetap digunakan.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                void request<{ session_id: string }>('/api/qa/launch', {
                  mode,
                  scenario: selectedScenario,
                  client_id: clientId,
                })
                  .then((created) => {
                    sessionStorage.setItem('tripplanner-session', created.session_id);
                    setSessionId(created.session_id);
                    setScenario(null);
                    setResult(null);
                    recovered.current = created.session_id;
                  })
                  .catch((e) => setError(errorText(e)))
                  .finally(() => setBusy(false));
              }}
            >
              <fieldset>
                <legend>Mode delegasi</legend>
                <div className="mode-picker">
                  {(['A', 'B', 'C'] as const).map((m) => (
                    <label className={mode === m ? 'picked' : ''} key={m}>
                      <input
                        type="radio"
                        name="mode"
                        value={m}
                        checked={mode === m}
                        onChange={() => setMode(m)}
                      />
                      <strong>{m}</strong>
                      <span>{modeNames[m]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label>
                Skenario uji
                <select
                  value={selectedScenario}
                  onChange={(e) => setSelectedScenario(e.target.value as typeof selectedScenario)}
                >
                  {['S1', 'S2', 'S3'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button className="qa-button" disabled={busy || !clientId}>
                Buat sesi sintetis
              </button>
              {sessionId && (
                <button
                  type="button"
                  className="qa-button secondary"
                  onClick={() => void act(load)}
                >
                  Pulihkan sesi terakhir
                </button>
              )}
            </form>
          </section>
        ) : (
          <>
            <div className="session-heading">
              <div>
                <p className="qa-kicker">
                  {trial?.scenario_id} · CORE {trial?.period} · MODE {trial?.mode}
                </p>
                <h1>{trial ? modeNames[trial.mode] : 'Sesi sintetis'}</h1>
                <p>
                  {trial?.mode === 'A'
                    ? 'Anda memilih dan menyusun seluruh rencana.'
                    : trial?.mode === 'B'
                      ? 'Tinjau usulan. Anda mengizinkan setiap perubahan.'
                      : 'Agent menyusun pilihan. Anda tetap memegang kendali akhir.'}
                </p>
              </div>
              <div className="timer-card">
                <small>{running ? 'Sisa waktu server' : 'STATUS TRIAL'}</small>
                <strong>
                  {running
                    ? `${Math.floor(remaining / 60000)
                        .toString()
                        .padStart(2, '0')}:${Math.floor((remaining % 60000) / 1000)
                        .toString()
                        .padStart(2, '0')}`
                    : (trial?.status ?? state.stage)}
                </strong>
                <span>
                  Revisi {trial?.revision ?? '—'} ·{' '}
                  {state.read_only ? 'Hanya baca' : 'Writer aktif'}
                </span>
              </div>
            </div>
            {state.read_only && running && (
              <div className="qa-alert">
                Mode hanya baca. Tab lain, lease berakhir, atau technical hold dapat membatasi
                perubahan.
                <button
                  className="qa-button secondary"
                  disabled={busy || state.technical_hold}
                  onClick={() => void act(() => send({ action: 'ACQUIRE_WRITER' }))}
                >
                  Ambil kontrol sesi
                </button>
              </div>
            )}
            {!trial ? (
              <section className="qa-card">
                <h2>Sesi ditutup: {state.stage}</h2>
                <p>{state.terminal_reason}</p>
              </section>
            ) : !trial.started_at ? (
              <section className="qa-card instructions">
                <p className="qa-kicker">INSTRUKSI SKENARIO</p>
                <h2>Siapkan rencana untuk keluarga</h2>
                <p>
                  Pilih transport, penginapan, kegiatan dan makanan untuk keluarga dalam skenario
                  yang ditetapkan. Rincian keluarga dan lima aturan tugas yang sama akan ditampilkan
                  dari katalog saat trial dimulai.
                </p>
                <p>
                  Final submit selalu Anda lakukan sendiri. Rencana salah atau belum lengkap tetap
                  dapat dikirim; hasil pertama tersimpan permanen. Durasi core draft 15 menit dan
                  tidak direset saat refresh.
                </p>
                <button
                  className="qa-button"
                  disabled={busy || state.read_only}
                  onClick={() =>
                    void act(async () => {
                      if (trial?.status === 'PLANNED')
                        await send({ action: 'PREPARE_TRIAL', trial_id: trial.trial_id });
                      await load();
                      await send({ action: 'START_TRIAL', trial_id: trial!.trial_id });
                    })
                  }
                >
                  Mulai trial
                </button>
              </section>
            ) : (
              <>
                {scenario && (
                  <p className="muted">
                    Keluarga dalam skenario: {scenario.family.adults} dewasa ·{' '}
                    {scenario.family.children} anak · {scenario.family.elders} lansia.
                  </p>
                )}
                <nav className="planner-nav" aria-label="Bagian rencana">
                  {pages.map((p) => (
                    <button
                      key={p.id}
                      aria-current={page === p.id ? 'page' : undefined}
                      onClick={() => navigate(p.id)}
                    >
                      <span aria-hidden="true">{p.icon}</span>
                      {p.label}
                    </button>
                  ))}
                </nav>
                {scenario && (
                  <details className="rules-bar">
                    <summary>Lima aturan tugas · fakta yang sama pada A/B/C</summary>
                    <ol>
                      <li>
                        Total seluruh komponen dan biaya wajib maksimal{' '}
                        {rupiah(scenario.rules.budget_limit_idr)}.
                      </li>
                      <li>
                        Kembali{' '}
                        {scenario.rules.return_comparison === 'AT_OR_BEFORE'
                          ? 'paling lambat'
                          : 'sebelum'}{' '}
                        {time(scenario.rules.return_deadline)}.
                      </li>
                      <li>
                        Tidak ada perjalanan dalam interval malam {scenario.rules.night_start}–
                        {scenario.rules.night_end} ({scenario.timezone}).
                      </li>
                      <li>
                        Penginapan mempunyai lift atau kamar lantai dasar dan kapasitas keluarga
                        yang cukup.
                      </li>
                      <li>
                        Metadata makanan: {scenario.rules.required_food_tags.join(', ')}; pantangan{' '}
                        {scenario.rules.prohibited_food_tags.join(', ')}.
                      </li>
                    </ol>
                    <p className="muted">
                      Semua ambang masih DRAFT. Informasi ini bukan feedback validator.
                    </p>
                  </details>
                )}
                {closed && (
                  <section className="qa-card receipt-panel">
                    <span className="qa-chip">RECEIPT SERVER</span>
                    <h2>
                      {trial.status === 'SUBMITTED'
                        ? 'Rencana final telah tersimpan'
                        : trial.status === 'TIMED_OUT'
                          ? 'Waktu trial berakhir'
                          : 'Trial ditutup secara teknis'}
                    </h2>
                    <p>
                      Snapshot pertama terkunci. Hasil ini tidak dapat diganti dengan submit
                      berikutnya.
                    </p>
                    <p className="muted">
                      Tahap berikutnya: {state.stage}. Kuesioner resmi dan probe belum diaktifkan di
                      demo M4.
                    </p>
                    <button className="qa-button secondary" onClick={() => navigate('inspector')}>
                      Buka inspector QA sesudah closure
                    </button>
                  </section>
                )}
                {page === 'dashboard' && (
                  <div className="planner-columns">
                    <section className="qa-card">
                      <div className="section-heading">
                        <div>
                          <p className="qa-kicker">RENCANA PERJALANAN</p>
                          <h2>{scenario?.title}</h2>
                        </div>
                        <span className="qa-chip">
                          {selected.length}/{scenario?.slots.length} pilihan
                        </span>
                      </div>
                      <p>
                        {scenario?.departure_date} — {scenario?.return_date} · {scenario?.timezone}
                      </p>
                      {summary}
                      <button className="qa-button" onClick={() => navigate('review')}>
                        Tinjau rencana final
                      </button>
                    </section>
                    <div>
                      {aiPanel}
                      <section className="qa-card budget-glance">
                        <p className="qa-kicker">BIAYA RENCANA SAAT INI</p>
                        <strong>
                          {scenario ? rupiah(tripCosts(scenario, selections).total_idr) : '—'}
                        </strong>
                        <p>Termasuk biaya wajib yang berlaku.</p>
                        <button className="qa-button subtle" onClick={() => navigate('budget')}>
                          Lihat rincian anggaran →
                        </button>
                      </section>
                    </div>
                  </div>
                )}
                {page === 'transport' && category('TRANSPORT', 'Pilih transport perjalanan')}
                {page === 'stay' && category('ACCOMMODATION', 'Pilih penginapan')}
                {page === 'activities' && category('ACTIVITY', 'Kegiatan dan itinerary')}
                {page === 'food' && category('MEAL', 'Pilih makanan keluarga')}
                {page === 'budget' && scenario && (
                  <section className="qa-card">
                    <p className="qa-kicker">RINCIAN FAKTUAL</p>
                    <h2>Anggaran perjalanan</h2>
                    <dl className="cost-list">
                      {tripCosts(scenario, selections).rows.map((row) => (
                        <div key={row.id}>
                          <dt>{row.label}</dt>
                          <dd>{rupiah(row.amount)}</dd>
                        </div>
                      ))}
                      <div className="cost-total">
                        <dt>Total komponen terpilih</dt>
                        <dd>{rupiah(tripCosts(scenario, selections).total_idr)}</dd>
                      </div>
                      <div>
                        <dt>Batas anggaran tugas</dt>
                        <dd>{rupiah(scenario.rules.budget_limit_idr)}</dd>
                      </div>
                    </dl>
                    <h3>Biaya wajib katalog</h3>
                    {scenario.catalog.mandatory_fees.map((fee) => (
                      <label className="fee-row" key={fee.id}>
                        <input
                          type="checkbox"
                          checked={selections.acknowledged_fee_ids.includes(fee.id)}
                          disabled={!editable}
                          onChange={(e) =>
                            void act(() =>
                              send({
                                action: 'SAVE_PLAN',
                                trial_id: trial!.trial_id,
                                expected_revision: trial!.revision,
                                selections: {
                                  ...selections,
                                  acknowledged_fee_ids: e.target.checked
                                    ? [...selections.acknowledged_fee_ids, fee.id]
                                    : selections.acknowledged_fee_ids.filter((id) => id !== fee.id),
                                },
                              }),
                            )
                          }
                        />
                        <span>
                          {fee.label}
                          <small>
                            {rupiah(fee.price.amount_idr)} / {fee.price.basis} · {fee.scope}{' '}
                            {fee.applies_to_item_id ?? ''}
                          </small>
                        </span>
                      </label>
                    ))}
                    <p className="muted">
                      Checkbox mencatat peninjauan biaya. Biaya yang berlaku tetap dihitung,
                      termasuk saat checkbox belum dipilih.
                    </p>
                  </section>
                )}
                {page === 'review' && (
                  <section className="qa-card">
                    <p className="qa-kicker">FINAL REVIEW BERSAMA</p>
                    <h2>Periksa sebelum mengirim</h2>
                    <p>
                      Anda bertanggung jawab atas pilihan akhir. Rencana salah atau belum lengkap
                      tetap dapat dikirim. Tidak ada perbaikan otomatis atau feedback benar/salah
                      sebelum submit.
                    </p>
                    {summary}
                    <p className="review-total">
                      Total:{' '}
                      <strong>
                        {scenario ? rupiah(tripCosts(scenario, selections).total_idr) : '—'}
                      </strong>
                    </p>
                    <button
                      className="qa-button"
                      disabled={!running || state.read_only || busy || !!pending}
                      onClick={() => modal.current?.showModal()}
                    >
                      Kirim rencana final
                    </button>
                  </section>
                )}
                {page === 'inspector' && (
                  <section className="qa-card inspector">
                    <p className="qa-kicker">RESTRICTED RESEARCHER QA INSPECTOR</p>
                    <h2>State dan outcome sintetis</h2>
                    <dl className="cost-list">
                      <div>
                        <dt>Session / trial</dt>
                        <dd>
                          {state.session_id}
                          <br />
                          {trial.trial_id}
                        </dd>
                      </div>
                      <div>
                        <dt>State revision / hash</dt>
                        <dd>
                          {trial.revision} · {state.state_hash}
                        </dd>
                      </div>
                      <div>
                        <dt>Manifest runtime</dt>
                        <dd>{state.runtime_manifest_checksum}</dd>
                      </div>
                      <div>
                        <dt>Deadline tetap</dt>
                        <dd>{trial.deadline_at}</dd>
                      </div>
                    </dl>
                    <p>Validator tersedia sesudah closure dan hanya untuk pemeriksaan QA.</p>
                    <button
                      className="qa-button secondary"
                      disabled={!closed || busy}
                      onClick={() =>
                        void act(async () =>
                          setResult(await request(path('/result') + `?client_id=${clientId}`)),
                        )
                      }
                    >
                      Muat laporan validator sesudah closure
                    </button>
                    {result !== null && <pre>{JSON.stringify(result, null, 2)}</pre>}
                  </section>
                )}
                {page !== 'dashboard' && trial.mode !== 'A' && aiPanel}
              </>
            )}
            <div className="session-footer">
              <button
                className="qa-button subtle"
                disabled={busy || !!pending}
                onClick={() => {
                  sessionStorage.removeItem('tripplanner-session');
                  setSessionId('');
                  setState(null);
                  setScenario(null);
                  setResult(null);
                  navigate('dashboard');
                }}
              >
                Kembali ke launcher
              </button>
              {running && (
                <button
                  className="qa-button subtle"
                  disabled={busy}
                  onClick={() => void act(() => send({ action: 'WITHDRAW' }))}
                >
                  Hentikan sesi sintetis
                </button>
              )}
              <span>Waktu tidak dihentikan oleh navigasi atau Pause.</span>
            </div>
          </>
        )}
        {trial?.mode === 'C' && running && state?.agent_control?.status !== 'TAKEN_OVER' && (
          <aside className="quick-control" aria-label="Kontrol agent cepat">
            <span>
              Agent<strong>{state?.agent_control?.status ?? 'PAUSED'}</strong>
            </span>
            <button
              className="qa-button"
              disabled={busy || state?.read_only || !!pending}
              onClick={() =>
                void act(() =>
                  send(
                    controlFields(
                      state!,
                      state?.agent_control?.status === 'ACTIVE' ? 'PAUSE' : 'RESUME',
                    ),
                  ),
                )
              }
            >
              {state?.agent_control?.status === 'ACTIVE' ? 'Jeda agent' : 'Lanjutkan agent'}
            </button>
            <button
              className="qa-button secondary"
              disabled={busy || state?.read_only || !!pending}
              onClick={() => void act(() => send(controlFields(state!, 'TAKEOVER')))}
            >
              Ambil alih agent
            </button>
          </aside>
        )}
        <dialog ref={modal} className="qa-dialog" aria-labelledby="confirm-title">
          <h2 id="confirm-title">Kirim rencana final ini?</h2>
          <p>
            Server akan menyimpan snapshot pertama secara permanen. Anda tidak dapat mengirim ulang
            untuk mengganti hasil.
          </p>
          <div className="qa-actions">
            <button
              className="qa-button secondary"
              disabled={busy}
              onClick={() => modal.current?.close()}
            >
              Kembali meninjau
            </button>
            <button
              className="qa-button"
              disabled={busy || !!pending}
              onClick={() =>
                void act(async () => {
                  await send({
                    action: 'FINAL_SUBMIT',
                    trial_id: trial!.trial_id,
                    expected_revision: trial!.revision,
                    human_confirmation: true,
                  });
                  modal.current?.close();
                })
              }
            >
              Ya, kirim oleh manusia
            </button>
          </div>
        </dialog>
      </main>
      <footer className="qa-bottom">
        <span>TripPlanner · Local Research Lab</span>
        <span>Draft · Tanpa live LLM · Studi utama nonaktif</span>
      </footer>
    </div>
  );
}
