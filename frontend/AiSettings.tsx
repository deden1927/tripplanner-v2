import { useEffect, useState } from 'react';
import { JerouterSettings, type RouterDashboard } from './JerouterSettings.js';
import { routerErrors } from '../shared/jerouter.js';

type Choice = 'gemini' | 'ollama' | 'jerouter';
type Test = 'connection' | 'chat' | 'agent';
type Request = (path: string, body?: unknown) => Promise<unknown>;
type Options = {
  model_id: string;
  context_length: number;
  temperature: number;
  timeout_ms: number;
  thinking_enabled: boolean;
  max_output_tokens: number;
};
type Settings = {
  active: { provider: string; model_id: string } & Partial<Options>;
  gemini: { model: string; key_configured: boolean };
  ollama: Options;
  jerouter: RouterDashboard;
};
type TestResult = {
  status: string;
  version?: string | null;
  models?: { name: string }[];
  digest?: string | null;
  text?: string;
  duration_ms?: number;
  code?: string;
  complete?: boolean;
  constraints_passed?: number;
  tool_calls?: string[];
};
const providers = {
  gemini: 'Google Gemini — Online',
  ollama: 'Ollama — Lokal',
  jerouter: 'JE Router — Online',
};
const descriptions: Record<Choice, string> = {
  gemini: 'Menggunakan AI melalui internet.',
  ollama: 'Menggunakan AI yang berjalan di komputer ini.',
  jerouter: 'AI online dengan berbagai pilihan model.',
};
const activeNames: Record<string, string> = {
  GEMINI: 'Gemini',
  OLLAMA: 'Ollama',
  JEROUTER: 'JE Router',
  TEST_ONLY_MOCK: 'AI simulasi',
};
const statuses: Record<string, string> = {
  MODEL_LOOKUP_PASS_ONLY: 'Akses model berhasil diperiksa. Percakapan belum diuji.',
  MODEL_AVAILABLE:
    'Layanan aktif dan model tersedia. Jalankan Uji Percakapan untuk memeriksa inferensi.',
  SERVER_UNAVAILABLE: 'Layanan Ollama belum aktif di komputer ini.',
  MODEL_MISSING: 'Layanan aktif. Model Qwen3.5 belum tersedia pada komputer.',
  CHAT_RECEIVED: 'Model berhasil menjawab permintaan uji.',
  AGENT_EXECUTED_QA: 'AI memilih dan menjalankan alat pada skenario uji S1.',
  FAILED: 'Pengujian gagal.',
};
const errors: Record<string, string> = {
  OLLAMA_UNAVAILABLE: 'AI lokal belum aktif. Silakan jalankan Ollama dan coba kembali.',
  OLLAMA_MODEL_MISSING: 'Model Qwen3.5 belum tersedia pada komputer.',
  OLLAMA_BUSY: 'Ollama sedang memproses satu permintaan. Silakan tunggu sebentar.',
  OLLAMA_PIN_CHANGED:
    'Versi Ollama atau isi model berubah. Uji ulang sebelum menyimpan pengaturan untuk sesi baru.',
  OLLAMA_TIMEOUT: 'Ollama belum menjawab hingga batas waktu.',
  OLLAMA_TOOL_REQUIRED:
    'Respons model belum memuat tindakan atau jawaban terstruktur yang dapat dipakai.',
  OLLAMA_OUTPUT_LIMIT: 'Respons model mencapai batas panjang keluaran.',
  GEMINI_KEY_MISSING: 'API Key Gemini belum tersedia di konfigurasi lokal.',
  GEMINI_RATE_LIMIT: 'Gemini sedang membatasi permintaan.',
  GEMINI_MODEL_UNAVAILABLE: 'Model Gemini belum tersedia untuk API Key ini.',
  AI_TEST_BUSY: 'Pengujian AI lain sedang berjalan.',
  MOCK_PROVIDER_TEST_ONLY: 'Pengujian Gemini langsung dinonaktifkan dalam pengujian otomatis.',
};
const errorText = (code?: string) =>
  errors[code ?? ''] ??
  routerErrors[code ?? ''] ??
  'Permintaan belum berhasil. Coba uji koneksi kembali.';
export function AiSettings({ request }: { request: Request }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Settings | null>(null);
  const [choice, setChoice] = useState<Choice>('gemini');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [inventory, setInventory] = useState<TestResult | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open || data) return;
    void request('/research/ai')
      .then((value) => {
        const settings = value as Settings;
        setData(settings);
        setChoice(
          settings.active.provider === 'OLLAMA'
            ? 'ollama'
            : settings.active.provider === 'JEROUTER'
              ? 'jerouter'
              : 'gemini',
        );
      })
      .catch((error) => setError(errorText((error as Error).message)));
  }, [open, data, request]);
  async function change(test?: Test) {
    setBusy(true);
    setError('');
    setNotice('');
    setResult(null);
    try {
      if (test) {
        const outcome = (await request('/research/ai/test', {
          provider: choice,
          test,
        })) as TestResult;
        if (choice === 'ollama' && test === 'connection') setInventory(outcome);
        setResult(outcome);
      } else {
        const active = (await request('/research/ai/settings', {
          provider: choice,
        })) as Settings['active'];
        setData(
          (current) =>
            current && {
              ...current,
              active,
              jerouter: { ...current.jerouter, draft_ready: false },
            },
        );
        setNotice(
          'Pengaturan disimpan untuk sesi baru. Sesi yang sudah terdaftar tetap memakai pengaturannya.',
        );
      }
    } catch (error) {
      setError(errorText((error as Error).message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card ai-settings">
      <button className="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        Pengaturan AI
      </button>
      {open && (
        <>
          {data ? (
            <>
              <p>
                Sesi baru memakai{' '}
                <strong>
                  {activeNames[data.active.provider]} · {data.active.model_id}
                </strong>
                . Pilihan ini berlaku untuk mode B dan C.
              </p>
              <fieldset disabled={busy}>
                <legend>Pilih penyedia AI</legend>
                {(Object.keys(providers) as Choice[]).map((value) => (
                  <label className="check" key={value}>
                    <input
                      type="radio"
                      name="ai-provider"
                      checked={choice === value}
                      onChange={() => {
                        setChoice(value);
                        setResult(null);
                        setNotice('');
                        setError('');
                      }}
                    />
                    <span>
                      <strong>{providers[value]}</strong>
                      <br />
                      {descriptions[value]}
                    </span>
                  </label>
                ))}
              </fieldset>
              {choice === 'jerouter' ? (
                <JerouterSettings
                  data={data.jerouter}
                  request={request}
                  busy={busy}
                  setBusy={setBusy}
                  setDraft={(draft_ready) =>
                    setData(
                      (current) =>
                        current && {
                          ...current,
                          jerouter: { ...current.jerouter, draft_ready },
                        },
                    )
                  }
                  onSaved={(active, jerouter) =>
                    setData(
                      (current) =>
                        current && {
                          ...current,
                          active: active ?? current.active,
                          jerouter,
                        },
                    )
                  }
                />
              ) : choice === 'gemini' ? (
                <>
                  <p>
                    Model <strong>{data.gemini.model}</strong> ·{' '}
                    {data.gemini.key_configured ? 'API Key tersedia' : 'API Key belum diisi'}
                  </p>
                  <p>
                    Uji Koneksi memeriksa akses model. Uji Percakapan mengirim pesan uji ke Google
                    dan dapat memakai kuota akun.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Model <strong>{data.ollama.model_id}</strong>. Konteks{' '}
                    {data.ollama.context_length.toLocaleString('id-ID')} token, batas keluaran{' '}
                    {data.ollama.max_output_tokens.toLocaleString('id-ID')} token, temperatur{' '}
                    {data.ollama.temperature.toLocaleString('id-ID')}, batas waktu{' '}
                    {data.ollama.timeout_ms / 1000} detik. Thinking{' '}
                    {data.ollama.thinking_enabled ? 'aktif' : 'nonaktif'}.
                  </p>
                  {inventory ? (
                    <p>
                      Ollama {inventory.version ?? 'belum terdeteksi'}. Model lokal:{' '}
                      {inventory.models?.map((model) => model.name).join(', ') ||
                        'belum terdeteksi'}
                      .
                    </p>
                  ) : (
                    <p>Jalankan Uji Koneksi untuk melihat status layanan dan daftar model lokal.</p>
                  )}
                  <p>
                    Uji Agent memakai skenario fiktif S1 dan menyimpan rencana hanya selama
                    pengujian.
                  </p>
                </>
              )}
              {choice !== 'jerouter' && (
                <div className="actions">
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => void change('connection')}
                  >
                    Uji Koneksi
                  </button>
                  <button className="secondary" disabled={busy} onClick={() => void change('chat')}>
                    Uji Percakapan
                  </button>
                  {choice === 'ollama' && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => void change('agent')}
                    >
                      Uji Agent
                    </button>
                  )}
                  <button disabled={busy} onClick={() => void change()}>
                    Simpan Pengaturan
                  </button>
                </div>
              )}
            </>
          ) : (
            !error && <p>Memuat pengaturan…</p>
          )}
          <div aria-live="polite">
            {busy && <p>Permintaan sedang diproses…</p>}
            {notice && <p className="success-notice">{notice}</p>}
            {error && (
              <p className="error-notice" role="alert">
                {error}
              </p>
            )}
            {result && (
              <div className={result.status === 'FAILED' ? 'error-notice' : 'success-notice'}>
                <strong>{statuses[result.status] ?? 'Pemeriksaan selesai.'}</strong>
                {result.code && <p>{errorText(result.code)}</p>}
                {result.text && <p>{result.text}</p>}
                {result.duration_ms !== undefined && (
                  <p>Waktu respons {(result.duration_ms / 1000).toLocaleString('id-ID')} detik.</p>
                )}
                {result.constraints_passed !== undefined && (
                  <p>
                    {result.complete ? 'Rencana lengkap.' : 'Rencana belum lengkap.'}{' '}
                    {result.constraints_passed} dari 5 ketentuan terpenuhi.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
