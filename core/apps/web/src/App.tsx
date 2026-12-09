import { lazy, Suspense, useEffect, useState } from 'react';

const DeveloperPreview = import.meta.env.DEV ? lazy(() => import('./DeveloperPreview.js')) : null;
type Page = 'overview' | 'scenarios' | 'status';

export function App() {
  const [page, setPage] = useState<Page>('overview');
  const [connection, setConnection] = useState<'checking' | 'connected' | 'unavailable'>(
    'checking',
  );
  const checkConnection = async () => {
    setConnection('checking');
    try {
      const response = await fetch('/api/health', { signal: AbortSignal.timeout(3000) });
      const data = (await response.json()) as {
        scope?: string;
        participant_collection_enabled?: boolean;
      };
      setConnection(
        response.ok &&
          data.scope === 'M1_M2_FOUNDATION' &&
          data.participant_collection_enabled === false
          ? 'connected'
          : 'unavailable',
      );
    } catch {
      setConnection('unavailable');
    }
  };
  useEffect(() => {
    void checkConnection();
  }, []);
  const connectionText = {
    checking: 'Memeriksa koneksi',
    connected: 'API terhubung',
    unavailable: 'API belum terhubung',
  }[connection];
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Langsung ke konten
      </a>
      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={() => setPage('overview')}
          aria-label="TripPlanner beranda"
        >
          <span className="brand-icon" aria-hidden="true">
            ↗
          </span>
          <span>
            TripPlanner<span className="brand-caption">RESEARCH INSTRUMENT</span>
          </span>
        </a>
        <span className="environment-tag">FOUNDATION · v0.2.0</span>
      </header>
      <div className="workspace">
        <aside className="sidebar" aria-label="Navigasi pengembangan">
          <p className="eyebrow">WORKSPACE</p>
          <nav>
            <button
              className={page === 'overview' ? 'nav-item active' : 'nav-item'}
              onClick={() => setPage('overview')}
              aria-current={page === 'overview' ? 'page' : undefined}
            >
              <span aria-hidden="true">◫</span> Ringkasan
            </button>
            {DeveloperPreview && (
              <button
                className={page === 'scenarios' ? 'nav-item active' : 'nav-item'}
                onClick={() => setPage('scenarios')}
                aria-current={page === 'scenarios' ? 'page' : undefined}
              >
                <span aria-hidden="true">▤</span> Preview skenario
              </button>
            )}
            <button
              className={page === 'status' ? 'nav-item active' : 'nav-item'}
              onClick={() => setPage('status')}
              aria-current={page === 'status' ? 'page' : undefined}
            >
              <span aria-hidden="true">⌁</span> Status sistem
            </button>
          </nav>
          <div className="sidebar-note">
            <span className="status-dot" /> Lingkungan lokal
            <p>Tidak mengumpulkan data partisipan.</p>
          </div>
        </aside>
        <main id="main" tabIndex={-1}>
          <div className="page-top">
            <span className="eyebrow">HUMAN–AI TASK DELEGATION</span>
            <span className="connection" role="status">
              <span className={`status-dot ${connection}`} />
              {connectionText}
            </span>
          </div>
          {page === 'overview' && (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <span className="hero-kicker">FONDASI PENELITIAN · M1 / M2</span>
                  <h1>
                    Delegasi berbeda.
                    <br />
                    Dasar penilaian yang sama.
                  </h1>
                  <p>
                    Workspace untuk memeriksa katalog fiktif, kontrak data, dan aturan deterministik
                    instrumen TripPlanner.
                  </p>
                  <div className="hero-label">
                    <span aria-hidden="true">◇</span> Belum disetujui untuk studi utama
                  </div>
                </div>
                <div className="hero-diagram" aria-hidden="true">
                  <div className="diagram-modes">
                    <span>A</span>
                    <span>B</span>
                    <span>C</span>
                  </div>
                  <div className="diagram-lines">↘ &nbsp; ↓ &nbsp; ↙</div>
                  <div className="diagram-core">
                    Satu katalog
                    <br />
                    <strong>Lima constraint</strong>
                  </div>
                  <span className="diagram-footer">INDEPENDENT VALIDATION</span>
                </div>
              </section>
              <section className="stats" aria-label="Cakupan fondasi">
                <article>
                  <span className="stat-label">Kandidat core</span>
                  <strong>
                    03 <small>S1 · S2 · S3</small>
                  </strong>
                  <p>Materi sintetis berstatus draft</p>
                </article>
                <article>
                  <span className="stat-label">Varian oversight</span>
                  <strong>
                    02 <small>X · Y</small>
                  </strong>
                  <p>Tanpa injeksi kesalahan pada M2</p>
                </article>
                <article>
                  <span className="stat-label">Aturan objektif</span>
                  <strong>
                    05 <small>C1–C5</small>
                  </strong>
                  <p>Validator independen dari AI</p>
                </article>
              </section>
              <section className="content-grid">
                <article className="card">
                  <div className="section-title">
                    <span className="eyebrow">BATAS IMPLEMENTASI</span>
                    <span className="pill">M1 + M2</span>
                  </div>
                  <h2>Fondasi yang dapat diperiksa</h2>
                  <ul className="foundation-list">
                    <li>
                      <span>01</span>
                      <div>
                        <strong>Kontrak dan versi</strong>
                        <p>Schema ketat, checksum, dan konfigurasi immutable.</p>
                      </div>
                    </li>
                    <li>
                      <span>02</span>
                      <div>
                        <strong>Skenario terkontrol</strong>
                        <p>Facts publik terpisah dari ground truth peneliti.</p>
                      </div>
                    </li>
                    <li>
                      <span>03</span>
                      <div>
                        <strong>Validator deterministik</strong>
                        <p>Anggaran, waktu, aksesibilitas, dan pantangan makanan.</p>
                      </div>
                    </li>
                  </ul>
                </article>
                <article className="card note-card">
                  <span className="eyebrow">CATATAN METODOLOGIS</span>
                  <h2>
                    Fondasi perangkat lunak,
                    <br />
                    belum antarmuka eksperimen.
                  </h2>
                  <p>
                    Kesetaraan struktur skenario tidak membuktikan kesetaraan kesulitan. Persetujuan
                    peneliti dan pilot tetap diperlukan.
                  </p>
                  <p>
                    Constraint satisfaction juga belum menjadi verified task success. Submission
                    manusia dan batas waktu trial akan ditangani modul sesi berikutnya.
                  </p>
                  <span className="note-footer">STUDI UTAMA BELUM AKTIF</span>
                </article>
              </section>
            </>
          )}
          {page === 'scenarios' && DeveloperPreview && (
            <Suspense fallback={<p role="status">Memuat preview…</p>}>
              <DeveloperPreview />
            </Suspense>
          )}
          {page === 'status' && (
            <section className="card system-card">
              <span className="eyebrow">STATUS PENGEMBANGAN</span>
              <h1>Status sistem</h1>
              <dl>
                <div>
                  <dt>Backend</dt>
                  <dd>{connectionText}</dd>
                </div>
                <div>
                  <dt>Versi aplikasi</dt>
                  <dd>0.2.0</dd>
                </div>
                <div>
                  <dt>Konfigurasi penelitian</dt>
                  <dd>DRAFT · UNAPPROVED</dd>
                </div>
                <div>
                  <dt>Pengumpulan data peserta</dt>
                  <dd>Dinonaktifkan</dd>
                </div>
                <div>
                  <dt>Preview pengembang</dt>
                  <dd>
                    {DeveloperPreview
                      ? 'Development only'
                      : 'Tidak disertakan dalam build produksi'}
                  </dd>
                </div>
              </dl>
              <button
                className="primary-button"
                onClick={() => {
                  void checkConnection();
                }}
              >
                Periksa koneksi
              </button>
            </section>
          )}
          <footer className="footer">
            <span>Human–AI Task Delegation</span>
            <span>Protokol V2 · Fondasi M1/M2 · Tanpa live LLM</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
