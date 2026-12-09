import { useRef, useState } from 'react';
import { recommendedRouterModel, routerErrors, routerOptions } from '../shared/jerouter.js';
import type { RouterOptions } from '../backend/jerouter.js';

export type RouterDashboard = {
  options: RouterOptions;
  key_configured: boolean;
  draft_ready: boolean;
  base_url: string;
  secure_dashboard: boolean;
};
type Request = (path: string, body?: unknown) => Promise<unknown>;
type Model = { id: string; context_length?: number | null };
type Usage = {
  promptTokenCount?: number | null;
  candidatesTokenCount?: number | null;
  totalTokenCount?: number | null;
};
type Result = {
  status: string;
  code?: string;
  text?: string;
  requested_model?: string;
  response_model?: string | null;
  duration_ms?: number;
  usage?: Usage | { model: string | null; usage: Usage }[];
  scenario_id?: string;
  tool_calls?: string[];
  accepted_tool_call_count?: number;
  grounding_errors?: number;
  committed?: boolean;
  complete?: boolean;
  constraints_passed?: number;
  constraints?: { constraint_id: string; status: string }[];
};
type Run = Result & { kind: 'chat' | 'agent' };
const labels: Record<string, string> = {
  JEROUTER_CONNECTED: 'Koneksi JE Router berhasil.',
  CHAT_RECEIVED: 'Percakapan berhasil.',
  AGENT_EXECUTED_QA: 'Agen menjalankan alat pada skenario uji.',
  FAILED: 'Pengujian belum berhasil.',
};
const errorText = (code: string | undefined) =>
  code === 'AGENT_LIMIT'
    ? 'Agen belum menyelesaikan rencana dalam batas pengujian.'
    : code === 'AI_TEST_BUSY'
      ? 'Pengujian AI lain sedang berjalan.'
      : code === 'INVALID_REQUEST'
        ? 'Periksa format API Key dan pengaturan model.'
        : (routerErrors[code ?? ''] ?? 'Permintaan belum berhasil. Coba lagi.');
const seconds = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

function TestResult({ result }: { result: Result }) {
  const usage = Array.isArray(result.usage)
    ? result.usage.map((row) => row.usage)
    : result.usage
      ? [result.usage]
      : [];
  const total = (field: keyof Usage) => {
    const counts = usage.map((row) => row[field]);
    return counts.length && counts.every((n) => typeof n === 'number')
      ? counts.reduce<number>((sum, n) => sum + (n ?? 0), 0)
      : undefined;
  };
  return (
    <div className={result.status === 'FAILED' ? 'error-notice' : 'success-notice'}>
      <strong>{labels[result.status]}</strong>
      {result.code && <p>{errorText(result.code)}</p>}
      {result.requested_model && (
        <p>
          Model yang diminta <b>{result.requested_model}</b>. Model yang dilaporkan layanan{' '}
          <b>{result.response_model ?? 'Tidak tersedia'}</b>.
        </p>
      )}
      {result.duration_ms !== undefined && (
        <p>Waktu respons {seconds.format(result.duration_ms / 1000)} detik.</p>
      )}
      {total('totalTokenCount') !== undefined && (
        <p>
          Token {total('totalTokenCount')} total. Masukan {total('promptTokenCount') ?? '—'},
          keluaran {total('candidatesTokenCount') ?? '—'}.
        </p>
      )}
      {result.scenario_id && (
        <p>
          Skenario {result.scenario_id}
          {result.tool_calls &&
            ` · ${result.accepted_tool_call_count ?? 0}/${result.tool_calls.length} panggilan alat valid · ${result.grounding_errors ?? 0} kesalahan validasi`}
          .
        </p>
      )}
      {result.constraints_passed !== undefined && (
        <p>
          {result.committed ? 'Rencana tersimpan selama uji. ' : ''}
          {result.complete ? 'Rencana lengkap.' : 'Rencana belum lengkap.'} Validator{' '}
          {result.constraints_passed}/5.
        </p>
      )}
      {result.constraints && (
        <p>
          {result.constraints.map((item) => item.constraint_id + ' ' + item.status).join(' · ')}
        </p>
      )}
      {result.text && <p>{result.text}</p>}
    </div>
  );
}

export function JerouterSettings({
  data,
  busy,
  setBusy,
  request,
  onSaved,
  setDraft,
}: {
  data: RouterDashboard;
  busy: boolean;
  setBusy: (value: boolean) => void;
  request: Request;
  onSaved: (value: { provider: string; model_id: string } | null, router: RouterDashboard) => void;
  setDraft: (value: boolean) => void;
}) {
  const keyInput = useRef<HTMLInputElement>(null);
  const configured = data.key_configured;
  const draft = data.draft_ready;
  const [replacing, setReplacing] = useState(!configured);
  const [models, setModels] = useState<Model[] | null>(null);
  const [options, setOptions] = useState(data.options);
  const [query, setQuery] = useState('');
  const [scenario, setScenario] = useState('S1');
  const [connection, setConnection] = useState<Result | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState(false);
  const contextLength = models?.find((model) => model.id === options.model_id)?.context_length;
  const modelAvailable = models?.some((model) => model.id === options.model_id);
  const visibleModels = (models ?? []).filter(
    (model) =>
      model.id === options.model_id || model.id.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const requestDraft = () => {
    const key = keyInput.current?.value.trim();
    if (keyInput.current) keyInput.current.value = '';
    return key ? { api_key: key } : {};
  };

  async function action(
    kind: 'models' | 'connection' | 'chat' | 'agent' | 'save' | 'delete' | 'discard',
  ) {
    setError('');
    setNotice('');
    if (['save', 'chat', 'agent'].includes(kind) && !routerOptions.safeParse(options).success) {
      setError('Pilih model dan periksa batas pengaturannya.');
      return;
    }
    const secret = requestDraft();
    if (replacing && !draft && !secret.api_key && !['discard', 'delete'].includes(kind)) {
      setError('Masukkan API Key JE Router terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      if (kind === 'models' || kind === 'connection') {
        setConnection(null);
        const outcome = (await request(
          kind === 'models' ? '/research/ai/jerouter/models' : '/research/ai/test',
          kind === 'models' ? secret : { provider: 'jerouter', test: 'connection', ...secret },
        )) as Result & { models?: Model[]; draft_ready?: boolean };
        if (!outcome.models) {
          setConnection(outcome);
          if (secret.api_key) setDraft(false);
          return;
        }
        setModels(outcome.models);
        setDraft(Boolean(outcome.draft_ready));
        const currentExists = outcome.models.some((model) => model.id === options.model_id);
        if (!currentExists) {
          setNotice('Model pilihan tidak tersedia untuk API Key ini. Pilih model dari daftar.');
          setOptions({ ...options, model_id: '' });
        }
        setConnection(outcome);
      } else if (kind === 'chat' || kind === 'agent') {
        const outcome = (await request('/research/ai/test', {
          provider: 'jerouter',
          test: kind,
          options,
          ...secret,
          scenario,
        })) as Result;
        setRuns((current) =>
          [
            {
              kind,
              requested_model: options.model_id,
              scenario_id: scenario,
              ...outcome,
            },
            ...current,
          ].slice(0, 40),
        );
        if (secret.api_key) {
          const status = (await request('/research/ai')) as { jerouter: RouterDashboard };
          setDraft(status.jerouter.draft_ready);
        }
      } else if (kind === 'save') {
        const active = (await request('/research/ai/settings', {
          provider: 'jerouter',
          options,
          use_draft: draft,
          ...secret,
        })) as { provider: string; model_id: string };
        setDraft(false);
        setReplacing(false);
        onSaved(active, { ...data, options, key_configured: true, draft_ready: false });
        setNotice('Pengaturan tersimpan. Pendaftaran berikutnya memakai JE Router.');
      } else if (kind === 'delete') {
        await request('/research/ai/jerouter/key/delete', {});
        setReplacing(true);
        setDeleting(false);
        setDraft(false);
        setModels(null);
        onSaved(null, { ...data, key_configured: false, draft_ready: false });
        setNotice('API Key JE Router dihapus.');
      } else {
        await request('/research/ai/jerouter/key/draft/discard', {});
        setDraft(false);
        setReplacing(!configured);
        setModels(null);
        setConnection(null);
      }
    } catch (failure) {
      if (secret.api_key || (failure as Error).message === 'JEROUTER_DRAFT_EXPIRED')
        setDraft(false);
      setError(errorText((failure as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="jerouter-settings">
      <p>
        Alamat layanan <code>{data.base_url}</code>
      </p>
      {!data.secure_dashboard ? (
        <p className="alert">
          Untuk mengelola API Key, buka dashboard di komputer peneliti atau lewat HTTPS.
        </p>
      ) : (
        <>
          <p>
            API Key {configured ? '•••••••••••••••• · Sudah dikonfigurasi' : 'belum dikonfigurasi'}
          </p>
          {(replacing || draft) && (
            <label>
              API Key JE Router
              <input
                type="password"
                ref={keyInput}
                maxLength={2048}
                autoComplete="new-password"
                spellCheck={false}
                disabled={busy}
              />
            </label>
          )}
          {draft && <p>Kunci baru berhasil diperiksa. Simpan pengaturan untuk menggunakannya.</p>}
          <div className="actions">
            {configured && !replacing && !draft && (
              <button className="secondary" disabled={busy} onClick={() => setReplacing(true)}>
                Ganti API Key
              </button>
            )}
            {(draft || (configured && replacing)) && (
              <button className="secondary" disabled={busy} onClick={() => void action('discard')}>
                Batalkan penggantian
              </button>
            )}
            {configured && (
              <button className="secondary" disabled={busy} onClick={() => setDeleting(true)}>
                Hapus API Key
              </button>
            )}
            <button className="secondary" disabled={busy} onClick={() => void action('models')}>
              Ambil Daftar Model
            </button>
            <button className="secondary" disabled={busy} onClick={() => void action('connection')}>
              Uji Koneksi
            </button>
          </div>
          {deleting && (
            <div className="alert">
              <p>
                Hapus kunci JE Router yang tersimpan? JE Router memerlukan kunci baru untuk
                menjawab.
              </p>
              <div className="actions">
                <button className="danger" disabled={busy} onClick={() => void action('delete')}>
                  Ya, hapus API Key
                </button>
                <button className="secondary" disabled={busy} onClick={() => setDeleting(false)}>
                  Batal
                </button>
              </div>
            </div>
          )}
          <fieldset className="router-model-settings" disabled={busy}>
            <legend>Model dan pengaturan</legend>
            {models && (
              <label>
                Cari model
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            )}
            <label>
              Model
              <select
                value={options.model_id}
                onChange={(event) => setOptions({ ...options, model_id: event.target.value })}
              >
                <option value="">Pilih model</option>
                {!models && options.model_id && (
                  <option value={options.model_id}>{options.model_id}</option>
                )}
                {visibleModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.id}
                  </option>
                ))}
              </select>
            </label>
            {!models && <p>Ambil daftar model untuk melihat pilihan akun Anda.</p>}
            {contextLength && <p>Konteks {contextLength.toLocaleString('id-ID')} token.</p>}
            {models && !visibleModels.length && (
              <p>Model yang cocok dengan pencarian tidak ditemukan.</p>
            )}
            {options.model_id === recommendedRouterModel && (
              <p>Model awal yang direkomendasikan untuk diuji.</p>
            )}
            {/^(auto$)|unrestricted|preview/i.test(options.model_id) && (
              <p className="alert">
                Gunakan model ini untuk QA. Identitas model yang sebenarnya dapat tidak pasti.
              </p>
            )}
            <div className="router-numbers">
              <label>
                Temperature
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.1}
                  value={options.temperature}
                  onChange={(e) => setOptions({ ...options, temperature: Number(e.target.value) })}
                />
              </label>
              <label>
                Batas token keluaran
                <input
                  type="number"
                  min={256}
                  max={16384}
                  value={options.max_output_tokens}
                  onChange={(e) =>
                    setOptions({ ...options, max_output_tokens: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Batas waktu (detik)
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={options.timeout_ms / 1000}
                  onChange={(e) =>
                    setOptions({ ...options, timeout_ms: Number(e.target.value) * 1000 })
                  }
                />
              </label>
            </div>
            <label>
              Skenario pengujian
              <select value={scenario} onChange={(e) => setScenario(e.target.value)}>
                <option>S1</option>
                <option>S2</option>
                <option>S3</option>
              </select>
            </label>
          </fieldset>
          <p>
            Uji percakapan dan agen mengirim data fiktif dan dapat memakai kuota API. Uji agen
            memakai katalog skenario pilihan tanpa mengambil slot peserta.
          </p>
          <div className="actions">
            <button
              className="secondary"
              disabled={busy || !options.model_id}
              onClick={() => void action('chat')}
            >
              Uji Percakapan
            </button>
            <button
              className="secondary"
              disabled={busy || !options.model_id}
              onClick={() => void action('agent')}
            >
              Uji Agent
            </button>
            <button
              disabled={busy || !options.model_id || modelAvailable === false}
              onClick={() => void action('save')}
            >
              Simpan Pengaturan
            </button>
          </div>
          <div aria-live="polite">
            {notice && <p>{notice}</p>}
            {error && (
              <p className="error-notice" role="alert">
                {error}
              </p>
            )}
            {connection && <TestResult result={connection} />}
            {runs.slice(0, 1).map((run) => (
              <TestResult key={run.kind} result={run} />
            ))}
          </div>
          {runs.length > 0 && (
            <details>
              <summary>Riwayat pengujian ({runs.length})</summary>
              {runs.map((run, index) => (
                <div key={runs.length - index}>
                  <h4>{run.kind === 'agent' ? 'Uji Agent' : 'Uji Percakapan'}</h4>
                  <TestResult result={run} />
                </div>
              ))}
            </details>
          )}
        </>
      )}
    </div>
  );
}
