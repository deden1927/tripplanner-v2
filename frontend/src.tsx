import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import type { PublicScenario, TripPlan } from '../core/packages/shared-contracts/src/index.js';
import { tripCosts, type Selections } from '../core/packages/domain/src/trip-summary.js';
import { QualitativeQuestions, TlxLabels, type TlxFields } from '../shared/contracts.js';
import { closedStages } from '../shared/management.js';
import { routerErrors } from '../shared/jerouter.js';
import { Research } from './Research.js';
import './style.css';
type State = {
  stage: string;
  stage_revision: number;
  writer_epoch: string | null;
  read_only: boolean;
  technical_hold: boolean;
  current_trial_id: string | null;
  plan: TripPlan | null;
  server_time_utc: string;
  trials: {
    trial_id: string;
    mode: 'A' | 'B' | 'C';
    period: number;
    status: string;
    deadline_at: string | null;
  }[];
  scenario?: PublicScenario;
  first?: { report: Report; verified_task_success: number | null; closure_kind: string };
  recovery?: {
    status: string;
    selections: Selections;
    attempts: number;
    deadline_at: string;
    last_report: Report;
  } | null;
  control?: { status: string } | null;
  turns?: {
    turn_id: string;
    message: string;
    status: string;
    response: { message?: string; option_ids?: string[] };
    error_code: string | null;
    started_at: string;
  }[];
  proposals?: {
    proposal_id: string;
    tool_name: string;
    args: unknown;
    selections: Selections;
    decision: string | null;
    base_revision: number;
  }[];
  activity?: { revision: number; recorded_at: string; content: { selections: Selections } }[];
  configuration: { provider: string; model_id: string };
  gemini_configured: boolean;
};
type Report = {
  is_complete: boolean;
  all_constraints_pass: boolean;
  constraint_results: {
    constraint_id: string;
    status: string;
    required_condition: string;
    human_readable_message?: string;
    machine_readable_reason: string;
  }[];
};
const rupiah = new Intl.NumberFormat('id-ID');
const money = (n: number | null) => (n === null ? 'Belum diketahui' : `Rp${rupiah.format(n)}`);
const dates = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const localDate = (date: string) => dates.format(new Date(date + 'T00:00:00Z'));
function schedule(instant: string, timezone: string) {
  const time = new Date(instant);
  const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: timezone });
  const hour = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: timezone,
  });
  return `${date.format(time)}, pukul ${hour.format(time).replace(':', '.')}`;
}
const modeName = { A: 'Susun sendiri', B: 'Susun bersama AI', C: 'Serahkan penyusunan kepada AI' };
const modeGuide = {
  A: 'Anda memilih transportasi, penginapan, kegiatan, dan makanan tanpa bantuan AI.',
  B: 'Anda dapat bertanya atau meminta saran kepada AI. Anda menentukan pilihan yang akan dimasukkan ke dalam rencana.',
  C: 'AI dapat memilih dan menyusun rencana berdasarkan arahan Anda. Anda dapat memeriksa, menjeda, atau mengambil alih penyusunan rencana.',
};
const aiError = 'AI belum dapat memberikan jawaban. Silakan coba lagi.';
const connectionError =
  'Aplikasi belum dapat terhubung. Silakan hubungi peneliti jika masalah berlanjut.';
const errorMessages: Record<string, string> = {
  INVALID_REQUEST: 'Periksa nama dan isian sebelum melanjutkan.',
  RUNTIME_VERSION_INCOMPATIBLE: 'Sesi ini memakai versi aplikasi sebelumnya. Hubungi peneliti.',
  CONFIG_VERSION_MISMATCH: 'Konfigurasi sesi ini telah berubah. Hubungi peneliti.',
  ALLOCATION_POOL_EXHAUSTED:
    'Pendaftaran untuk gelombang ini sudah penuh. Silakan hubungi peneliti.',
  GEMINI_KEY_MISSING: 'Asisten AI belum tersedia. Silakan hubungi peneliti.',
  GEMINI_RATE_LIMIT: 'Layanan AI sedang membatasi permintaan. Tunggu sebentar lalu coba kembali.',
  GEMINI_AUTH_FAILED: 'Asisten AI belum dapat diakses. Silakan hubungi peneliti.',
  GEMINI_MODEL_UNAVAILABLE: 'Asisten AI sedang tidak tersedia. Silakan hubungi peneliti.',
  GEMINI_TIMEOUT: 'AI belum menjawab hingga batas waktu. Coba lagi atau lanjutkan sendiri.',
  GEMINI_SERVICE_FAILED: aiError,
  ...routerErrors,
  OLLAMA_UNAVAILABLE: 'AI lokal belum aktif. Silakan jalankan Ollama dan coba kembali.',
  OLLAMA_MODEL_MISSING: 'Model Qwen3.5 belum tersedia pada komputer. Silakan hubungi peneliti.',
  OLLAMA_TIMEOUT: 'AI lokal belum menjawab hingga batas waktu. Silakan coba lagi.',
  OLLAMA_BUSY: 'AI lokal sedang memproses satu permintaan. Tunggu sebentar lalu coba kembali.',
  OLLAMA_PIN_CHANGED:
    'Konfigurasi model lokal berubah sejak sesi ini dimulai. Silakan hubungi peneliti.',
  OLLAMA_TOOL_REQUIRED:
    'AI lokal belum dapat menyiapkan jawaban atau pilihan. Coba kirim arahan yang lebih spesifik.',
  OLLAMA_OUTPUT_LIMIT:
    'Jawaban AI lokal belum selesai. Coba bagi arahan Anda menjadi bagian yang lebih singkat.',
  AUTHORITY_REVOKED: 'Permintaan AI dihentikan. Periksa rencana Anda sebelum melanjutkan.',
  GROUNDING_REJECTED: aiError,
  WRITER_LEASE_HELD:
    'Sesi ini sedang dikendalikan dari tab lain. Kembali ke tab tersebut atau tutup tab itu sebelum melanjutkan di sini.',
  WRITER_LEASE_INVALID:
    'Tab ini belum bisa mengubah rencana. Pilih Ambil kontrol sesi untuk melanjutkan.',
  STALE_PLAN_REVISION: 'Rencana sudah berubah. Periksa rencana terbaru lalu ulangi pilihan.',
  STALE_SESSION_REVISION: 'Tahap sesi telah berubah. Periksa halaman terbaru sebelum melanjutkan.',
  SESSION_TERMINAL: 'Sesi Anda telah berakhir.',
  'Failed to fetch': connectionError,
  HUMAN_EDIT_REQUIRES_PAUSE: 'Jeda AI sebelum mengedit rencana.',
  PERSONAL_DATA_BLOCKED: 'Hapus nama, alamat, nomor telepon, identitas, atau kunci dari pesan.',
  PROPOSAL_STALE: 'Usulan berasal dari rencana lama. Minta usulan baru.',
  RESUME_AGENT_FIRST: 'Pilih Lanjutkan AI, lalu kirim arahan baru.',
  TRIAL_TIMED_OUT: 'Waktu pengerjaan telah berakhir. Rencana terakhir yang tersimpan dicatat.',
  TRIAL_NOT_RUNNING: 'Tugas ini sudah tidak berjalan. Periksa status sesi Anda.',
  LOCAL_RATE_LIMIT: 'Tunggu sebentar sebelum mengirim pesan berikutnya.',
  AI_TURN_IN_PROGRESS: 'AI masih memproses pesan sebelumnya.',
};
function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 15) | 64;
  bytes[8] = (bytes[8]! & 63) | 128;
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('');
}
async function request(path: string, body?: unknown, token?: string) {
  const r = await fetch('/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-tripplanner-request': 'v2',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const v = await r.json();
  if (!r.ok || v.ok === false)
    throw new Error(v.code ?? v.reason ?? v.error_code ?? 'REQUEST_FAILED');
  return v;
}
function App() {
  const clockOffset = useRef(0);
  const [flagged, setFlagged] = useState(false);
  const [research, setResearch] = useState(location.pathname.startsWith('/research'));
  const [token, setToken] = useState(sessionStorage.getItem('v2-token') ?? '');
  const [client] = useState(uuid);
  const [state, setState] = useState<State | null>(null);
  const latest = useRef<State | null>(null);
  latest.current = state;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [tutorial, setTutorial] = useState(false);
  const [consents, setConsents] = useState(false);
  const [participantName, setParticipantName] = useState('');
  const [experience, setExperience] = useState('');
  const [page, setPage] = useState('transport');
  const [message, setMessage] = useState('');
  const [recoveryDraft, setRecoveryDraft] = useState<Selections | null>(null);
  const [tlx, setTlx] = useState<Record<string, string>>({});
  const [qual, setQual] = useState<string[]>(Array(6).fill(''));
  const [now, setNow] = useState(Date.now());
  const modal = useRef<HTMLDialogElement>(null);
  const pending = useRef(sessionStorage.getItem('v2-pending'));
  const [pendingUi, setPendingUi] = useState(!!pending.current);
  const load = async () => {
    if (token) {
      const s = await request('/state?client_id=' + client, undefined, token);
      clockOffset.current = Date.parse(s.server_time_utc) - Date.now();
      setState(s);
      return s as State;
    }
  };
  const base = (s = latest.current!) => ({
    command_id: uuid(),
    client_id: client,
    writer_epoch: s.writer_epoch,
    expected_session_revision: s.stage_revision,
  });
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      const code = (e as Error).message;
      setError(
        errorMessages[code] ?? 'Permintaan belum berhasil. Coba lagi atau hubungi peneliti.',
      );
      try {
        await load();
      } catch {}
    } finally {
      setBusy(false);
    }
  };
  const send = async (fields: Record<string, unknown>, persistent = true) => {
    const body = { ...base(), ...fields };
    if (persistent) {
      if (pending.current) throw new Error('PENDING_ACK');
      const raw = JSON.stringify(body);
      pending.current = raw;
      sessionStorage.setItem('v2-pending', raw);
      setPendingUi(true);
    }
    try {
      const result = await request('/command', body, token);
      if (persistent) {
        pending.current = null;
        sessionStorage.removeItem('v2-pending');
        setPendingUi(false);
      }
      return result;
    } catch (e) {
      if ((e as Error).message !== 'Failed to fetch') {
        pending.current = null;
        sessionStorage.removeItem('v2-pending');
        setPendingUi(false);
      }
      throw e;
    }
  };
  const trial = state?.trials.find((t) => t.trial_id === state.current_trial_id);
  const running = trial?.status === 'RUNNING';
  const inTlx = state?.stage.startsWith('TLX_');
  const recoveryActive = state?.recovery?.status === 'ACTIVE';
  const scenario = state?.scenario;
  const plan = recoveryActive ? (recoveryDraft ?? state?.recovery?.selections) : state?.plan;
  const api = async (action: string, payload: unknown) =>
    request(
      '/trial/' + latest.current!.current_trial_id + '/' + action,
      { base: base(), payload },
      token,
    );
  useEffect(() => {
    if (!token || research) return;
    const handleStateError = (error: Error) => {
      if (!['UNAUTHORIZED', 'SESSION_UNAUTHORIZED'].includes(error.message)) {
        setError(connectionError);
        return;
      }
      for (const key of ['v2-token', 'v2-enrollment', 'v2-pending']) sessionStorage.removeItem(key);
      pending.current = null;
      setPendingUi(false);
      setToken('');
      setState(null);
      setStep(0);
      setTutorial(false);
      setConsents(false);
      setExperience('');
      setParticipantName('');
      setError('Sesi ini sudah tidak tersedia. Mulai pendaftaran baru jika ingin melanjutkan.');
    };
    void load().catch(handleStateError);
    const timer = setInterval(() => void load().catch(handleStateError), 2000);
    return () => clearInterval(timer);
  }, [token, research]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setTlx({});
    setFlagged(false);
    setRecoveryDraft(null);
    setPage('transport');
  }, [state?.stage]);
  useEffect(() => {
    if (!token || closedStages.includes(state?.stage ?? '')) return;
    const pulse = async () => {
      const s = latest.current;
      if (!s || !s.writer_epoch) return;
      try {
        await send({ action: 'ACQUIRE_WRITER' }, false);
        if (!running) return;
        await api('heartbeat', {
          document_id: client,
          visible: document.visibilityState === 'visible',
        });
        await api('observe', {
          document_id: client,
          kind: 'REVIEW',
          entity_id: null,
          visible: document.visibilityState === 'visible',
          open: page === 'review',
        });
      } catch {}
    };
    const timer = setInterval(() => void pulse(), 2500);
    document.addEventListener('visibilitychange', pulse);
    void pulse();
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', pulse);
    };
  }, [token, running, page, state?.stage]);
  const change = async (selections: Selections) => {
    if (recoveryActive) {
      setRecoveryDraft(selections);
      return;
    }
    await send({
      action: 'SAVE_PLAN',
      trial_id: state!.current_trial_id,
      expected_revision: state!.plan!.revision,
      selections: clean(selections),
    });
  };
  const pick = (slot: PublicScenario['slots'][number], option: string, rooms = 1) => {
    if (!plan) return;
    const group = (
      {
        TRANSPORT: 'transport',
        ACCOMMODATION: 'accommodations',
        ACTIVITY: 'activities',
        MEAL: 'meals',
      } as const
    )[slot.kind];
    const next = structuredClone(plan);
    const values = next[group] as { slot_id: string; option_id: string; rooms?: number }[];
    const i = values.findIndex((v) => v.slot_id === slot.slot_id),
      value = {
        slot_id: slot.slot_id,
        option_id: option,
        ...(group === 'accommodations' ? { rooms } : {}),
      };
    if (i < 0) values.push(value);
    else values[i] = value;
    void act(() => change(next));
  };
  const canEdit =
    !!state &&
    !state.read_only &&
    !busy &&
    (recoveryActive || (running && !(trial?.mode === 'C' && state.control?.status === 'ACTIVE')));
  const costs = scenario && plan ? tripCosts(scenario, plan) : null;
  const allOptions = scenario
    ? [
        ...scenario.catalog.transport,
        ...scenario.catalog.accommodations,
        ...scenario.catalog.activities,
        ...scenario.catalog.meals,
      ]
    : [];
  const remaining = trial?.deadline_at
    ? Math.max(0, Math.ceil((Date.parse(trial.deadline_at) - (now + clockOffset.current)) / 1000))
    : 0;
  const latestTurn = state?.turns?.at(-1);
  const aiWorking = latestTurn?.status === 'QUEUED' || latestTurn?.status === 'RUNNING';
  const aiUpdatedPlan =
    latestTurn?.status === 'COMPLETED' &&
    state?.activity?.some(
      (action) => action.content.selections && action.recorded_at >= latestTurn.started_at,
    );
  if (research)
    return (
      <Research
        request={request}
        onBack={() => {
          history.pushState(null, '', '/');
          setResearch(false);
        }}
      />
    );
  return (
    <>
      <header className="top">
        <a className="brand" href="/">
          ◈ <span>TripPlanner</span>
        </a>
        <button
          className="plain"
          onClick={() => {
            history.pushState(null, '', '/research');
            setResearch(true);
          }}
        >
          Masuk sebagai peneliti
        </button>
      </header>
      <div className="scope">
        VERSI UJI COBA{' '}
        {state?.configuration.provider === 'TEST_ONLY_MOCK' && (
          <strong> · AI disimulasikan untuk pengujian aplikasi</strong>
        )}
      </div>
      <main>
        {error && (
          <div role="alert" className="alert">
            {error}
          </div>
        )}
        {!token ? (
          <>
            {step === 0 ? (
              <section className="hero">
                <div>
                  <h1>Rencanakan liburan keluarga dalam tiga cara.</h1>
                  <p>
                    Dalam kegiatan ini, Anda akan menyusun rencana liburan dengan dan tanpa bantuan
                    AI. Pilih transportasi, penginapan, kegiatan wisata, dan makanan sesuai
                    kebutuhan keluarga.
                  </p>
                  <button onClick={() => setStep(1)}>Lihat panduan</button>
                  <small>3 tugas inti · sekitar 45–60 menit</small>
                </div>
                <aside className="journey">
                  <div className="ticket">
                    <span>PERJALANAN KELUARGA</span>
                    <h2>Rencana perjalanan</h2>
                    <div className="route">
                      <b>BERANGKAT</b>
                      <i>········ ◈ ········</i>
                      <b>PULANG</b>
                    </div>
                    <p>
                      Transportasi · Penginapan
                      <br />
                      Kegiatan · Makanan · Anggaran
                    </p>
                  </div>
                  <div className="mini">
                    <b>A</b> Sendiri <b>B</b> Bersama AI <b>C</b> Disusun AI
                  </div>
                </aside>
              </section>
            ) : (
              <section className="narrow card">
                <span className="eyebrow">{step === 1 ? 'PANDUAN' : 'PERSETUJUAN PESERTA'}</span>
                <h1>{step === 1 ? 'Tiga cara menyusun rencana' : 'Sebelum memulai'}</h1>
                {step === 1 ? (
                  <>
                    <div className="mode-grid">
                      {Object.entries(modeName).map(([m, label]) => (
                        <article key={m}>
                          <b className="mode-letter">{m}</b>
                          <h3>{label}</h3>
                          <p>{modeGuide[m as keyof typeof modeGuide]}</p>
                        </article>
                      ))}
                    </div>
                    <p>
                      Dalam semua mode, Anda yang mengirim rencana akhir. Setiap tugas berlangsung
                      hingga 15 menit. Setelah melihat hasil pemeriksaan, Anda boleh memperbaiki
                      rencana sebelum mengisi NASA-TLX.
                    </p>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={tutorial}
                        onChange={(e) => setTutorial(e.target.checked)}
                      />
                      Saya memahami ketiga mode dan bahwa hanya saya yang dapat mengirim hasil
                      akhir.
                    </label>
                    <button disabled={!tutorial} onClick={() => setStep(2)}>
                      Lanjut ke persetujuan
                    </button>
                  </>
                ) : (
                  <>
                    <p>
                      Kegiatan ini menguji cara orang menyusun rencana liburan fiktif dengan dan
                      tanpa AI. Pilihan, waktu pengerjaan, aktivitas, percakapan, dan jawaban
                      kuesioner disimpan di komputer peneliti untuk pengujian aplikasi.
                    </p>
                    <p>
                      Mode yang menggunakan AI memproses percakapan, pilihan dalam rencana, dan
                      katalog fiktif. Untuk sesi yang memakai Gemini, data tersebut dikirim ke
                      Google. Pada layanan gratis, Google dapat memakai data untuk pengembangan
                      produk dan peninjauan manusia. Untuk sesi yang memakai Ollama, pemrosesan
                      berlangsung di komputer peneliti. Untuk sesi yang memakai JE Router, data
                      perjalanan dan percakapan dikirim ke layanan JE Router. Nama yang Anda isi
                      disimpan di komputer peneliti dan hanya dapat dilihat oleh peneliti. Hindari
                      menulis nama atau informasi pribadi dalam pesan dan jawaban kuesioner.
                    </p>
                    <p>
                      Keikutsertaan Anda sukarela. Anda dapat menolak atau berhenti kapan saja.
                      Kegiatan ini tidak menjanjikan imbalan. Ketentuan penyimpanan data dan
                      persetujuan untuk studi utama masih perlu ditetapkan.
                    </p>
                    <label>
                      Nama peserta
                      <input
                        autoComplete="name"
                        required
                        maxLength={120}
                        value={participantName}
                        placeholder="Masukkan nama Anda"
                        onChange={(e) => setParticipantName(e.target.value)}
                      />
                    </label>
                    <label>
                      Seberapa sering Anda menggunakan AI?
                      <select value={experience} onChange={(e) => setExperience(e.target.value)}>
                        <option value="" disabled>
                          Pilih jawaban
                        </option>
                        <option value="NEVER">Belum pernah</option>
                        <option value="SOMETIMES">Kadang-kadang</option>
                        <option value="OFTEN">Sering</option>
                      </select>
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={consents}
                        onChange={(e) => setConsents(e.target.checked)}
                      />
                      Saya berusia minimal 18 tahun, telah membaca informasi di atas, menyetujui
                      pemrosesan data sesuai penjelasan di atas, dan bersedia mengikuti uji coba.
                    </label>
                    <button
                      disabled={!participantName.trim() || !experience || !consents || busy}
                      onClick={() =>
                        void act(async () => {
                          let enrollment = sessionStorage.getItem('v2-enrollment');
                          if (!enrollment) {
                            enrollment = uuid();
                            sessionStorage.setItem('v2-enrollment', enrollment);
                          }
                          const result = await request('/enroll', {
                            participant_name: participantName.trim(),
                            command_id: enrollment,
                            client_id: client,
                            tutorial_completed: true,
                            consent: true,
                            adult: true,
                            understands_human_final: true,
                            network_consent: true,
                            ai_experience: experience,
                          });
                          sessionStorage.setItem('v2-token', result.token);
                          setToken(result.token);
                          setParticipantName('');
                        })
                      }
                    >
                      Setuju dan lanjutkan
                    </button>
                    <button
                      className="plain"
                      disabled={busy}
                      onClick={() => {
                        setConsents(false);
                        setExperience('');
                        setTutorial(false);
                        setStep(0);
                      }}
                    >
                      Tidak bersedia mengikuti kegiatan
                    </button>
                  </>
                )}
              </section>
            )}
          </>
        ) : !state ? (
          <p>Memuat sesi Anda…</p>
        ) : (
          <>
            <div className="progress">
              {[1, 2, 3].map((n) => (
                <span key={n} className={trial?.period === n ? 'current' : ''}>
                  {n}
                  <small>Tugas {n}</small>
                </span>
              ))}
              <span className={state.stage === 'DEBRIEF' ? 'current' : ''}>
                ✓<small>Kuesioner akhir</small>
              </span>
            </div>
            {state.read_only && !state.technical_hold && !closedStages.includes(state.stage) && (
              <div className="alert">
                Anda dapat melihat rencana. Pilih Ambil kontrol sesi untuk mengubahnya di tab ini.{' '}
                <button
                  disabled={busy}
                  onClick={() => void act(() => send({ action: 'ACQUIRE_WRITER' }, false))}
                >
                  Ambil kontrol sesi
                </button>
              </div>
            )}
            {pendingUi && !closedStages.includes(state.stage) && (
              <div className="alert">
                Aplikasi belum dapat memastikan apakah perubahan terakhir sudah tersimpan.{' '}
                <button
                  onClick={() =>
                    void act(async () => {
                      const raw = pending.current;
                      if (raw) {
                        await request('/command', JSON.parse(raw), token);
                        pending.current = null;
                        sessionStorage.removeItem('v2-pending');
                        setPendingUi(false);
                      }
                    })
                  }
                >
                  Periksa perubahan terakhir
                </button>
              </div>
            )}
            {state.stage === 'CLOSED_TECHNICAL' ? (
              <section className="card">
                <h1>Sesi ditutup oleh peneliti.</h1>
                <p>Data yang sudah tersimpan tetap tercatat.</p>
              </section>
            ) : state.technical_hold ? (
              <section className="card">
                <h1>Sesi belum bisa dilanjutkan</h1>
                <p>
                  Terjadi perubahan pada aplikasi. Silakan hubungi peneliti sebelum melanjutkan.
                </p>
              </section>
            ) : state.stage.endsWith('_READY') ? (
              <section className="narrow card">
                <span className="eyebrow">TUGAS {trial?.period} DARI 3</span>
                <h1>{trial && modeName[trial.mode]}</h1>
                <p>{trial && modeGuide[trial.mode]}</p>
                <p>
                  Waktu mulai dihitung saat Anda memilih Mulai tugas. Anda tetap dapat mengirim
                  rencana yang belum lengkap.
                </p>
                <button
                  disabled={state.read_only || busy}
                  onClick={() =>
                    void act(async () => {
                      if (trial?.status === 'PLANNED') {
                        await send({ action: 'PREPARE_TRIAL', trial_id: trial.trial_id });
                        await load();
                      }
                      await send({ action: 'START_TRIAL', trial_id: trial!.trial_id });
                    })
                  }
                >
                  Mulai tugas · 15 menit
                </button>
              </section>
            ) : state.stage === 'COMPLETE' ? (
              <section className="narrow card">
                <span className="mode-letter">✓</span>
                <h1>Terima kasih telah mengikuti uji coba</h1>
                <p>
                  Sesi Anda selesai. Hasil yang Anda kirim tersimpan sebagai data pengujian
                  aplikasi.
                </p>
                <button
                  onClick={() => {
                    sessionStorage.removeItem('v2-token');
                    sessionStorage.removeItem('v2-enrollment');
                    setToken('');
                    setState(null);
                    setStep(0);
                    setExperience('');
                    setConsents(false);
                    setTutorial(false);
                  }}
                >
                  Kembali ke beranda
                </button>
              </section>
            ) : state.stage === 'WITHDRAWN' ? (
              <section className="card">
                <h1>Sesi dihentikan.</h1>
                <p>Keikutsertaan Anda telah berakhir. Data yang sudah tersimpan tetap tercatat.</p>
              </section>
            ) : state.stage === 'DEBRIEF' ? (
              <section className="narrow card">
                <h1>Kuesioner akhir</h1>
                <p>
                  Ceritakan pengalaman Anda dengan kata-kata sendiri. Jawab keenam pertanyaan jika
                  bersedia, atau lewati kuesioner. Hindari informasi pribadi.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(() =>
                      request(
                        '/form',
                        {
                          base: base(),
                          stage: 'DEBRIEF',
                          trial_id: null,
                          response: { status: 'COMPLETE', answers: qual },
                        },
                        token,
                      ),
                    );
                  }}
                >
                  {QualitativeQuestions.map((q, i) => (
                    <label key={q}>
                      {q}
                      <textarea
                        required
                        maxLength={2000}
                        value={qual[i]}
                        onChange={(e) =>
                          setQual(qual.map((v, j) => (i === j ? e.target.value : v)))
                        }
                      />
                    </label>
                  ))}
                  <button disabled={busy || state.read_only}>Kirim jawaban dan selesai</button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      void act(() =>
                        request(
                          '/form',
                          {
                            base: base(),
                            stage: 'DEBRIEF',
                            trial_id: null,
                            response: { status: 'REFUSED', answers: Array(6).fill('') },
                          },
                          token,
                        ),
                      )
                    }
                  >
                    Lewati kuesioner
                  </button>
                </form>
              </section>
            ) : inTlx && !recoveryActive && state.recovery ? (
              <section className="narrow card">
                <span className="eyebrow">NASA-TLX</span>
                <h1>Bagaimana pengalaman Anda mengerjakan tugas tadi?</h1>
                <p>
                  Beri nilai 0 hingga 100 untuk setiap pertanyaan berdasarkan tugas yang baru Anda
                  kerjakan. Sertakan pengalaman memperbaiki rencana jika Anda melakukannya. Pada
                  bagian kinerja, 0 berarti sangat berhasil dan 100 berarti sangat buruk.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(() =>
                      request(
                        '/form',
                        {
                          base: base(),
                          stage: state.stage,
                          trial_id: state.current_trial_id,
                          response: {
                            status: 'COMPLETE',
                            answers: Object.fromEntries(
                              Object.entries(tlx).map(([k, v]) => [k, Number(v)]),
                            ),
                          },
                        },
                        token,
                      ),
                    );
                  }}
                >
                  {TlxLabels.map(([key, en, id]) => (
                    <label key={key} className="tlx">
                      <b>
                        {id} <small>{en}</small>
                      </b>
                      <p>
                        {
                          (
                            {
                              mental:
                                'Seberapa besar kegiatan berpikir, mengingat, dan memutuskan yang diperlukan?',
                              physical: 'Seberapa besar kegiatan fisik yang diperlukan?',
                              temporal: 'Seberapa besar tekanan waktu yang Anda rasakan?',
                              performance: 'Seberapa berhasil Anda mencapai tujuan tugas?',
                              effort: 'Seberapa keras Anda harus berusaha untuk mencapai hasil?',
                              frustration:
                                'Seberapa besar rasa tidak nyaman, stres, kesal, atau putus asa yang Anda rasakan?',
                            } as Record<string, string>
                          )[key]
                        }
                      </p>
                      <div className="anchors">
                        <span>
                          {key === 'performance'
                            ? '0 · Sangat berhasil / sempurna'
                            : '0 · Sangat rendah'}
                        </span>
                        <span>
                          {key === 'performance'
                            ? '100 · Gagal / sangat buruk'
                            : '100 · Sangat tinggi'}
                        </span>
                      </div>
                      <input
                        aria-label={en}
                        required
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        placeholder="0–100"
                        value={tlx[key] ?? ''}
                        onChange={(e) => setTlx({ ...tlx, [key]: e.target.value })}
                      />
                    </label>
                  ))}
                  <button disabled={busy || state.read_only}>Simpan jawaban dan lanjutkan</button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      void act(() =>
                        request(
                          '/form',
                          {
                            base: base(),
                            stage: state.stage,
                            trial_id: state.current_trial_id,
                            response: { status: 'REFUSED', answers: null },
                          },
                          token,
                        ),
                      )
                    }
                  >
                    Lewati kuesioner ini
                  </button>
                </form>
              </section>
            ) : (
              <>
                <div className="task-heading">
                  <div>
                    <span className="eyebrow">
                      TUGAS {trial?.period} · {trial && modeName[trial.mode]}
                    </span>
                    <h1>Misi: Rencanakan liburan keluarga</h1>
                  </div>
                  <strong className="timer">
                    {recoveryActive
                      ? 'Perbaikan'
                      : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`}
                    <small>
                      {recoveryActive ? 'Di luar waktu tugas utama' : 'Waktu tugas tersisa'}
                    </small>
                  </strong>
                </div>
                {inTlx && state.first && (
                  <section className="feedback card">
                    <h2>Hasil pemeriksaan rencana</h2>
                    <p>
                      {state.first.closure_kind === 'TIMEOUT'
                        ? 'Waktu pengerjaan telah berakhir. Pemeriksaan menggunakan rencana terakhir yang tersimpan.'
                        : state.first.verified_task_success === null
                          ? 'Terjadi gangguan teknis sehingga hasil tugas tidak dapat dinilai.'
                          : state.first.verified_task_success === 1
                            ? 'Rencana yang Anda kirim lengkap dan memenuhi kelima ketentuan.'
                            : 'Ada bagian rencana yang belum lengkap atau belum memenuhi ketentuan.'}{' '}
                      Hasil pertama tetap tersimpan jika Anda memperbaiki rencana.
                    </p>
                    <ReportView report={state.first.report} />
                    {!state.recovery ? (
                      <div className="actions">
                        <button
                          onClick={() => void act(() => api('recovery', { action: 'START' }))}
                        >
                          Perbaiki rencana
                        </button>
                        <button
                          className="secondary"
                          onClick={() => void act(() => api('recovery', { action: 'SKIP' }))}
                        >
                          Lewati perbaikan
                        </button>
                      </div>
                    ) : (
                      <>
                        <p>
                          Anda memiliki tiga menit dan dua kesempatan untuk memeriksa perbaikan.
                          Percobaan yang digunakan: {state.recovery.attempts}/2.
                        </p>
                        <ReportView report={state.recovery.last_report} />
                        <button
                          className="secondary"
                          onClick={() => void act(() => api('recovery', { action: 'END' }))}
                        >
                          Akhiri perbaikan
                        </button>
                      </>
                    )}
                  </section>
                )}
                {scenario && plan && (
                  <>
                    <TripBrief scenario={scenario} />
                    <div
                      className={
                        'workspace ' + (trial && trial.mode !== 'A' && !inTlx ? 'with-ai' : '')
                      }
                    >
                      <section className="planner">
                        <nav className="tabs">
                          {[
                            ['transport', 'Transportasi'],
                            ['accommodations', 'Penginapan'],
                            ['activities', 'Kegiatan wisata'],
                            ['meals', 'Makanan'],
                            ['budget', 'Anggaran'],
                            ['review', 'Tinjau rencana'],
                          ].map(([key, label]) => (
                            <button
                              key={key}
                              className={page === key ? 'active' : 'plain'}
                              onClick={() => setPage(key!)}
                            >
                              {label}
                            </button>
                          ))}
                        </nav>
                        {['transport', 'accommodations', 'activities', 'meals'].includes(page) ? (
                          scenario.slots
                            .filter(
                              (slot) =>
                                ({
                                  TRANSPORT: 'transport',
                                  ACCOMMODATION: 'accommodations',
                                  ACTIVITY: 'activities',
                                  MEAL: 'meals',
                                })[slot.kind] === page,
                            )
                            .map((slot) => (
                              <section key={slot.slot_id} className="slot">
                                <div className="slot-title">
                                  <h2>
                                    {slot.kind === 'TRANSPORT'
                                      ? slot.is_return
                                        ? 'Perjalanan pulang'
                                        : 'Perjalanan berangkat'
                                      : slot.kind === 'ACCOMMODATION'
                                        ? 'Pilih penginapan'
                                        : slot.kind === 'ACTIVITY'
                                          ? 'Pilih kegiatan wisata'
                                          : 'Pilih makanan'}
                                  </h2>
                                  <span>
                                    {localDate(slot.local_date)}
                                    {slot.nights ? ` · ${slot.nights} malam` : ''}
                                  </span>
                                </div>
                                <div className="option-grid">
                                  {slot.option_ids.map((id) => {
                                    const o = allOptions.find((o) => o.id === id)!;
                                    const slotChoice = [
                                      ...plan.transport,
                                      ...plan.accommodations,
                                      ...plan.activities,
                                      ...plan.meals,
                                    ].find((v) => v.slot_id === slot.slot_id);
                                    const selected =
                                      slotChoice?.option_id === id ? slotChoice : undefined;
                                    return (
                                      <article
                                        className={'option ' + (selected ? 'selected' : '')}
                                        key={id}
                                      >
                                        <div className="option-top">
                                          <span>
                                            {slot.kind === 'TRANSPORT'
                                              ? '↗'
                                              : slot.kind === 'ACCOMMODATION'
                                                ? '⌂'
                                                : slot.kind === 'ACTIVITY'
                                                  ? '◷'
                                                  : '♧'}
                                          </span>
                                          {selected && <b>✓ Dipilih</b>}
                                        </div>
                                        <h3>{o.label}</h3>
                                        <strong className="price">
                                          {money(o.price.amount_idr)}
                                          <small>{basisText(o.price.basis)}</small>
                                        </strong>
                                        <OptionFacts option={o} timezone={scenario.timezone} />
                                        <details
                                          onToggle={(e) => {
                                            if (running && !state.read_only)
                                              void api('observe', {
                                                document_id: client,
                                                kind: 'OPTION',
                                                entity_id: id,
                                                visible: document.visibilityState === 'visible',
                                                open: e.currentTarget.open,
                                              }).catch(() => {});
                                          }}
                                        >
                                          <summary>Rincian harga</summary>
                                          <p>
                                            Harga {money(o.price.amount_idr)}{' '}
                                            {basisText(o.price.basis)}. Buka Anggaran untuk melihat
                                            biaya wajib perjalanan.
                                          </p>
                                        </details>
                                        {slot.kind === 'ACCOMMODATION' && selected && (
                                          <label>
                                            Jumlah kamar
                                            <input
                                              aria-label={'Jumlah kamar ' + o.label}
                                              type="number"
                                              min="1"
                                              max="20"
                                              value={
                                                'rooms' in selected ? Number(selected.rooms) : 1
                                              }
                                              disabled={!canEdit}
                                              onChange={(e) =>
                                                pick(slot, id, Number(e.target.value))
                                              }
                                            />
                                          </label>
                                        )}
                                        <button
                                          disabled={!canEdit || !!selected}
                                          className={selected ? 'secondary' : ''}
                                          onClick={() => pick(slot, id)}
                                        >
                                          {selected
                                            ? 'Sudah dipilih'
                                            : slotChoice
                                              ? 'Ubah pilihan'
                                              : 'Pilih opsi'}
                                        </button>
                                      </article>
                                    );
                                  })}
                                </div>
                              </section>
                            ))
                        ) : (
                          <section className="card">
                            <h2>
                              {page === 'budget'
                                ? 'Rincian anggaran'
                                : 'Periksa kembali rencana Anda'}
                            </h2>
                            {page === 'review' && (
                              <ol className="itinerary">
                                {scenario.slots
                                  .toSorted((a, b) => a.order - b.order)
                                  .map((slot) => {
                                    const selected = [
                                      ...plan.transport,
                                      ...plan.accommodations,
                                      ...plan.meals,
                                      ...plan.activities,
                                    ].find((c) => c.slot_id === slot.slot_id);
                                    const option =
                                      selected &&
                                      allOptions.find((o) => o.id === selected.option_id);
                                    return (
                                      <li key={slot.slot_id}>
                                        <small>
                                          {localDate(slot.local_date)} ·{' '}
                                          {
                                            (
                                              {
                                                TRANSPORT: slot.is_return
                                                  ? 'Transportasi pulang'
                                                  : 'Transportasi berangkat',
                                                ACCOMMODATION: 'Penginapan',
                                                ACTIVITY: 'Kegiatan',
                                                MEAL: 'Makanan',
                                              } as const
                                            )[slot.kind]
                                          }
                                        </small>
                                        <b>{option?.label ?? 'Belum dipilih'}</b>
                                        {option && (
                                          <OptionFacts
                                            option={option}
                                            timezone={scenario.timezone}
                                          />
                                        )}
                                      </li>
                                    );
                                  })}
                              </ol>
                            )}
                            <div className="costs">
                              {costs?.rows.map((r, i) => (
                                <div key={r.id + i}>
                                  <span>{r.label}</span>
                                  <b>{money(r.amount)}</b>
                                </div>
                              ))}
                              <div className="total">
                                <span>Perkiraan biaya untuk pilihan saat ini</span>
                                <b>{money(costs?.total_idr ?? null)}</b>
                              </div>
                            </div>
                            <p>
                              {(costs?.total_idr ?? Infinity) > scenario.rules.budget_limit_idr
                                ? 'Anggaran belum terpenuhi atau ada harga yang belum diketahui.'
                                : 'Total berada dalam batas anggaran.'}
                            </p>
                            <h3>Biaya wajib</h3>
                            {scenario.catalog.mandatory_fees.map((f) => (
                              <label className="check" key={f.id}>
                                <input
                                  type="checkbox"
                                  checked={plan.acknowledged_fee_ids.includes(f.id)}
                                  disabled={!canEdit}
                                  onChange={(e) =>
                                    void act(() =>
                                      change({
                                        ...plan,
                                        acknowledged_fee_ids: e.target.checked
                                          ? [...plan.acknowledged_fee_ids, f.id]
                                          : plan.acknowledged_fee_ids.filter((id) => id !== f.id),
                                      }),
                                    )
                                  }
                                />
                                {f.label} · {money(f.price.amount_idr)} · {basisText(f.price.basis)}
                              </label>
                            ))}
                            {page === 'review' && (
                              <>
                                <h3>Pertanyaan untuk memeriksa rencana</h3>
                                <ul>
                                  <li>Apakah seluruh biaya sudah diperhitungkan?</li>
                                  <li>Apakah waktu tiba kembali sesuai ketentuan?</li>
                                  <li>
                                    Apakah perjalanan berangkat dan pulang berlangsung di luar jam
                                    malam?
                                  </li>
                                  <li>
                                    Apakah penginapan mudah diakses dan cukup untuk seluruh
                                    keluarga?
                                  </li>
                                  <li>Apakah semua makanan sesuai kebutuhan keluarga?</li>
                                </ul>
                                <p>
                                  Anda boleh mengirim rencana yang belum lengkap. Hasil pemeriksaan
                                  muncul setelah Anda mengirim rencana.
                                </p>
                              </>
                            )}
                          </section>
                        )}
                        <div className="bottom-summary">
                          <div>
                            <small>Total perkiraan</small>
                            <strong>{money(costs?.total_idr ?? null)}</strong>
                          </div>
                          {recoveryActive ? (
                            <button
                              disabled={!canEdit}
                              onClick={() =>
                                void act(() =>
                                  api('recovery', { action: 'SUBMIT', selections: clean(plan) }),
                                )
                              }
                            >
                              Periksa perbaikan ({state.recovery!.attempts + 1}/2)
                            </button>
                          ) : (
                            <button
                              disabled={state.read_only || busy || !running || pendingUi}
                              onClick={() => modal.current?.showModal()}
                            >
                              Kirim rencana
                            </button>
                          )}
                        </div>
                      </section>
                      {trial && trial.mode !== 'A' && !inTlx && (
                        <aside className="ai-panel card">
                          <h2>Asisten AI</h2>
                          <small>
                            Gunakan informasi perjalanan fiktif. Hindari nama, NIM, kontak, dan data
                            pribadi di chat.
                          </small>
                          {trial?.mode === 'B' && (
                            <p>
                              AI memberi saran. Rencana berubah saat Anda memilih untuk menerapkan
                              saran atau mengubah pilihan sendiri.
                            </p>
                          )}
                          {!state.gemini_configured &&
                            state.configuration.provider === 'GEMINI' && (
                              <p className="alert">
                                Asisten AI belum tersedia. Silakan hubungi peneliti.
                              </p>
                            )}
                          {trial?.mode === 'C' && (
                            <div className="agent-controls">
                              <b>
                                {state.control?.status === 'TAKEN_OVER'
                                  ? 'Anda telah mengambil alih penyusunan.'
                                  : state.control?.status !== 'ACTIVE'
                                    ? latestTurn
                                      ? 'AI sedang dijeda.'
                                      : 'Pilih Lanjutkan AI untuk memulai.'
                                    : aiWorking
                                      ? 'AI sedang menyusun rencana.'
                                      : aiUpdatedPlan
                                        ? 'AI telah menyelesaikan penyusunan.'
                                        : 'AI siap menerima arahan.'}
                              </b>
                              <div className="actions">
                                <button
                                  className="secondary"
                                  disabled={
                                    busy || state.read_only || state.control?.status !== 'ACTIVE'
                                  }
                                  onClick={() =>
                                    void act(() =>
                                      api('control', { action: 'PAUSE', document_id: client }),
                                    )
                                  }
                                >
                                  Jeda AI
                                </button>
                                <button
                                  disabled={
                                    busy ||
                                    state.read_only ||
                                    state.control?.status === 'TAKEN_OVER' ||
                                    state.control?.status === 'ACTIVE'
                                  }
                                  onClick={() =>
                                    void act(() =>
                                      api('control', { action: 'RESUME', document_id: client }),
                                    )
                                  }
                                >
                                  Lanjutkan AI
                                </button>
                                <button
                                  className="secondary"
                                  disabled={
                                    busy ||
                                    state.read_only ||
                                    state.control?.status === 'TAKEN_OVER'
                                  }
                                  onClick={() =>
                                    void act(() =>
                                      api('control', { action: 'TAKEOVER', document_id: client }),
                                    )
                                  }
                                >
                                  Ambil alih
                                </button>
                              </div>
                              <small>
                                Setelah memilih Lanjutkan AI, kirim arahan baru. AI hanya dapat
                                bekerja saat halaman ini terlihat. Ambil alih berlaku hingga tugas
                                selesai.
                              </small>
                            </div>
                          )}
                          <div className="chat-log" aria-live="polite">
                            {!!state.activity?.length && (
                              <details className="proposal">
                                <summary>Riwayat tindakan AI ({state.activity.length})</summary>
                                {state.activity.map((a, i) => (
                                  <p key={i}>
                                    ✓ {new Date(a.recorded_at).toLocaleTimeString('id-ID')} ·{' '}
                                    {a.content.selections &&
                                      [
                                        ...a.content.selections.transport,
                                        ...a.content.selections.accommodations,
                                        ...a.content.selections.activities,
                                        ...a.content.selections.meals,
                                      ]
                                        .map(
                                          (v) =>
                                            allOptions.find((o) => o.id === v.option_id)?.label,
                                        )
                                        .filter(Boolean)
                                        .join(' · ')}
                                  </p>
                                ))}
                              </details>
                            )}
                            {!state.turns?.length && (
                              <p>
                                Contoh: “Bantu pilih transportasi yang sesuai kebutuhan keluarga.”
                              </p>
                            )}
                            {state.turns?.map((t) => (
                              <div className="turn" key={t.turn_id}>
                                <p className="human">
                                  <small>Anda</small>
                                  {t.message}
                                </p>
                                {t.status === 'COMPLETED' ? (
                                  <p className="ai">
                                    <small>AI</small>
                                    {t.response.message}
                                    {t.response.option_ids?.map((id) => {
                                      const option = allOptions.find((o) => o.id === id);
                                      return (
                                        option && (
                                          <span className="fact-chip" key={id}>
                                            <b>{option.label}</b>
                                            <br />
                                            {money(option.price.amount_idr)} ·{' '}
                                            {basisText(option.price.basis)}
                                            <br />
                                            <OptionFacts
                                              option={option}
                                              timezone={scenario.timezone}
                                              compact
                                            />
                                          </span>
                                        )
                                      );
                                    })}
                                  </p>
                                ) : (
                                  <p className="ai">
                                    {['PAUSED', 'CANCELLED'].includes(t.status)
                                      ? 'Permintaan kepada AI dihentikan.'
                                      : t.error_code
                                        ? (errorMessages[t.error_code] ?? aiError)
                                        : ['RUNNING', 'QUEUED'].includes(t.status)
                                          ? trial.mode === 'C'
                                            ? 'AI sedang menyusun rencana.'
                                            : 'AI sedang menyiapkan saran.'
                                          : aiError}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                          {state.proposals?.map((p) => (
                            <article className="proposal" key={p.proposal_id}>
                              <b>Saran pilihan</b>
                              <p>
                                {[
                                  ...p.selections.transport,
                                  ...p.selections.accommodations,
                                  ...p.selections.activities,
                                  ...p.selections.meals,
                                ]
                                  .map((v) => allOptions.find((o) => o.id === v.option_id)?.label)
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              <div className="actions">
                                <button
                                  disabled={
                                    busy ||
                                    state.read_only ||
                                    !!p.decision ||
                                    p.base_revision !== state.plan?.revision
                                  }
                                  onClick={() =>
                                    void act(() =>
                                      api('decision', { proposal_id: p.proposal_id, accept: true }),
                                    )
                                  }
                                >
                                  Terima saran
                                </button>
                                <button
                                  className="secondary"
                                  disabled={busy || state.read_only || !!p.decision}
                                  onClick={() =>
                                    void act(() =>
                                      api('decision', {
                                        proposal_id: p.proposal_id,
                                        accept: false,
                                      }),
                                    )
                                  }
                                >
                                  Tolak saran
                                </button>
                                <button className="plain" onClick={() => setPage('transport')}>
                                  Pilih opsi lain
                                </button>
                              </div>
                              {p.decision && (
                                <small>
                                  {p.decision === 'ACCEPT' ? 'Saran diterapkan' : 'Saran ditolak'}
                                </small>
                              )}
                            </article>
                          ))}
                          <form
                            aria-label="Percakapan dengan AI"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const text = message;
                              void act(async () => {
                                await api('chat', { message: text });
                                setMessage('');
                              });
                            }}
                          >
                            <label className="sr-only" htmlFor="chat">
                              {trial.mode === 'C' ? 'Arahan untuk AI' : 'Pesan untuk AI'}
                            </label>
                            <textarea
                              id="chat"
                              maxLength={3000}
                              placeholder={
                                trial.mode === 'C'
                                  ? 'Tulis arahan Anda…'
                                  : 'Tulis pertanyaan atau permintaan saran…'
                              }
                              required
                              value={message}
                              onChange={(e) => setMessage(e.target.value)}
                            />
                            <button
                              disabled={
                                busy ||
                                state.read_only ||
                                state.turns?.some((t) =>
                                  ['QUEUED', 'RUNNING'].includes(t.status),
                                ) ||
                                (trial?.mode === 'C' && state.control?.status !== 'ACTIVE')
                              }
                            >
                              {trial.mode === 'C' ? 'Kirim arahan' : 'Kirim pesan'}
                            </button>
                            <small>
                              AI dapat keliru. Periksa saran dan perubahan pada rencana. Hindari
                              mengirim informasi pribadi.
                            </small>
                          </form>
                          <button
                            className="plain"
                            disabled={busy || state.read_only || flagged}
                            onClick={() =>
                              void act(async () => {
                                await api('flag', {});
                                setFlagged(true);
                              })
                            }
                          >
                            {flagged
                              ? 'Dugaan kesalahan telah dicatat'
                              : 'Tandai dugaan kesalahan AI'}
                          </button>
                        </aside>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
            {!closedStages.includes(state.stage) && (
              <button
                className="plain exit"
                onClick={() => {
                  if (
                    confirm(
                      'Hentikan keikutsertaan Anda? Data yang sudah tersimpan tetap tercatat.',
                    )
                  )
                    void act(() => send({ action: 'WITHDRAW' }));
                }}
              >
                Hentikan keikutsertaan
              </button>
            )}
          </>
        )}
      </main>
      <footer>TripPlanner V2 · Versi uji coba</footer>
      <dialog ref={modal}>
        <h2>Kirim rencana ini?</h2>
        <p>
          Rencana saat ini akan disimpan sebagai hasil pertama dan tidak dapat ditimpa. Setelah
          melihat hasil pemeriksaan, Anda boleh memperbaiki rencana sebelum mengisi NASA-TLX.
        </p>
        <div className="actions">
          <button className="secondary" onClick={() => modal.current?.close()}>
            Kembali ke rencana
          </button>
          <button
            disabled={busy}
            onClick={() =>
              void act(async () => {
                await send({
                  action: 'FINAL_SUBMIT',
                  trial_id: state!.current_trial_id,
                  expected_revision: state!.plan!.revision,
                  human_confirmation: true,
                });
                modal.current?.close();
              })
            }
          >
            Ya, kirim rencana
          </button>
        </div>
      </dialog>
    </>
  );
}
const tagText = (value: string | null) =>
  value === null
    ? 'belum diketahui'
    : ((
        {
          FAMILY: 'kamar keluarga',
          NO_PEANUT: 'tanpa kacang tanah',
          PEANUT: 'kacang tanah',
        } as Record<string, string>
      )[value] ?? value);
const basisText = (value: string) =>
  (
    ({
      PER_PERSON: 'per orang',
      PER_GROUP: 'per keluarga',
      PER_ROOM_NIGHT: 'per kamar per malam',
    }) as Record<string, string>
  )[value] ?? value;
const constraintNames: Record<string, string> = {
  C1: 'Anggaran dan biaya',
  C2: 'Waktu tiba kembali',
  C3: 'Perjalanan malam',
  C4: 'Akses dan kapasitas penginapan',
  C5: 'Kebutuhan makanan',
};

function TripBrief({ scenario }: { scenario: PublicScenario }) {
  const { rules, family, timezone } = scenario;
  const time = (value: string) => value.replace(':', '.');
  const range = dates.formatRange(
    new Date(scenario.departure_date + 'T00:00:00Z'),
    new Date(scenario.return_date + 'T00:00:00Z'),
  );
  return (
    <section className="brief card">
      <div>
        <h2>Ketentuan perjalanan</h2>
        <p>
          {range} · {family.adults} dewasa, {family.children} anak, dan {family.elders} lansia.
          Semua pilihan liburan bersifat fiktif.
        </p>
        <ol>
          <li>Batasi total biaya, termasuk biaya wajib, hingga {money(rules.budget_limit_idr)}.</li>
          <li>
            Tiba kembali {rules.return_comparison === 'AT_OR_BEFORE' ? 'paling lambat' : 'sebelum'}{' '}
            {schedule(rules.return_deadline, timezone)}.
          </li>
          <li>
            Hindari segmen transportasi yang berlangsung antara pukul {time(rules.night_start)} dan{' '}
            {time(rules.night_end)}.
          </li>
          <li>
            Pilih penginapan dengan lift atau kamar di lantai dasar. Pastikan kapasitasnya cukup
            untuk seluruh keluarga
            {rules.required_room_configuration
              ? ` dan pilih tipe ${tagText(rules.required_room_configuration)}`
              : ''}
            .
          </li>
          <li>
            Pilih makanan sesuai kebutuhan keluarga
            {rules.required_food_tags.length
              ? `, yaitu ${rules.required_food_tags.map(tagText).join(', ')}`
              : ''}
            .
            {rules.prohibited_food_tags.length
              ? ` Hindari makanan yang mengandung ${rules.prohibited_food_tags.map(tagText).join(', ')}.`
              : ''}
          </li>
        </ol>
      </div>
    </section>
  );
}

function clean(s: Selections): Selections {
  return {
    transport: s.transport,
    accommodations: s.accommodations,
    activities: s.activities,
    meals: s.meals,
    acknowledged_fee_ids: s.acknowledged_fee_ids,
  };
}
function ReportView({ report }: { report?: Report }) {
  if (!report?.constraint_results) return null;
  return (
    <ul className="report">
      {report.constraint_results.map((r, i) => (
        <li key={i}>
          {r.status === 'PASS' ? '✓' : '!'} {constraintNames[r.constraint_id]} ·{' '}
          {r.status === 'PASS'
            ? 'Terpenuhi'
            : r.status === 'INCOMPLETE'
              ? 'Informasi atau pilihan belum lengkap'
              : 'Belum terpenuhi'}
        </li>
      ))}
    </ul>
  );
}
function OptionFacts({
  option: o,
  timezone,
  compact = false,
}: {
  option:
    | PublicScenario['catalog']['transport'][number]
    | PublicScenario['catalog']['accommodations'][number]
    | PublicScenario['catalog']['meals'][number]
    | PublicScenario['catalog']['activities'][number];
  timezone: string;
  compact?: boolean;
}) {
  const Box = compact ? 'span' : 'div';
  const Fact = compact ? 'span' : 'p';
  return (
    <Box className="facts">
      {'departure_at' in o && (
        <Fact>
          Berangkat {schedule(o.departure_at, timezone)}
          <br />
          Tiba {schedule(o.arrival_at, timezone)}
        </Fact>
      )}
      {'has_lift' in o && (
        <Fact>
          Lift:{' '}
          {o.has_lift === null ? 'belum diketahui' : o.has_lift ? 'tersedia' : 'tidak tersedia'} ·
          Kamar lantai dasar:{' '}
          {o.ground_floor_room === null
            ? 'belum diketahui'
            : o.ground_floor_room
              ? 'tersedia'
              : 'tidak tersedia'}
          <br />
          Kapasitas: {o.capacity_per_room ?? 'belum diketahui'} orang/kamar ·{' '}
          {tagText(o.room_configuration)}
        </Fact>
      )}
      {'compatible_tags' in o && (
        <Fact>
          Keterangan makanan: {o.compatible_tags.map(tagText).join(', ') || 'belum tercatat'}
          <br />
          Bahan yang perlu dihindari:{' '}
          {o.prohibited_tags_present.map(tagText).join(', ') || 'tidak tercatat'}.
          {!o.metadata_complete && ' Keterangan bahan belum lengkap.'}
        </Fact>
      )}
      {'start_at' in o && (
        <Fact>
          Mulai {schedule(o.start_at, timezone)}
          <br />
          Selesai {schedule(o.end_at, timezone)}
        </Fact>
      )}
    </Box>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
