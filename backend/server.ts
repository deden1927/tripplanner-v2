import { Readable } from 'node:stream';
import Fastify from 'fastify';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import { sql } from 'kysely';
import { createDatabase, initialize } from './db.js';
import { configuration } from './config.js';
import { localDefaults, localProfile, ProviderChoice, providerError } from './ai-config.js';
import { ollamaConversation, ollamaHealth, verifyLocalPin } from './ollama.js';
import { geminiConnection, geminiConversation } from './gemini.js';
import { qaAgent, qaScenario, qaToolAgent } from './ai-diagnostics.js';
import { apiKeyInput, jerouterProvider, routerConversation, routerModels } from './jerouter.js';
import { jeRouterUrl, routerErrors, routerOptions, routerScenario } from '../shared/jerouter.js';
import { ResearchService } from './service.js';
import { Common } from '../shared/contracts.js';
import { researchData, researchCsv } from './research.js';
import { managementPreview, applyManagement } from './management.js';
import { CloseQaSession, Confirmation, Reason, Selection } from '../shared/management.js';
import { testProvider } from '../tests/mock-provider.js';
import { hostingSettings, registerStatic } from './hosting.js';
const hosting = hostingSettings();
const config = configuration();
const coreRoot = resolve('core');
await mkdir('config', { recursive: true });
await writeFile('config/runtime-public.json', JSON.stringify(config.publicConfig, null, 2));
const dbUrl = hosting?.databaseUrl ?? process.env.DATABASE_URL ?? '';
if (!hosting && !/^postgresql:\/\/[^@]+@127\.0\.0\.1:\d+\/tripplanner_v2_(?:dev|test)$/.test(dbUrl))
  throw new Error('V2_SEPARATE_LOOPBACK_DATABASE_REQUIRED');
// Shared hosting is slower than the local cluster, and a second app process may wait on the
// migration lock while the first migrates, so hosting gets longer database timeouts.
const db = createDatabase(dbUrl, hosting ? { connectMs: 10000, queryMs: 30000 } : {});
const initDb = hosting ? createDatabase(dbUrl, { connectMs: 10000, queryMs: 120000 }) : db;
try {
  await initialize(initDb, coreRoot);
} catch (error) {
  if (!hosting) throw error;
  // Hosted PostgreSQL versions vary; put the version next to the failure for diagnosis.
  const version = await sql<{ server_version: string }>`show server_version`
    .execute(db)
    .then((r) => r.rows[0]?.server_version ?? 'unknown')
    .catch(() => 'unknown');
  throw new Error(
    `DATABASE_INIT_FAILED (PostgreSQL ${version}): ${error instanceof Error ? error.message : String(error)}`,
    { cause: error },
  );
} finally {
  if (initDb !== db) await initDb.destroy();
}
const service = new ResearchService(
  db,
  coreRoot,
  config,
  config.publicConfig.provider === 'TEST_ONLY_MOCK' ? testProvider(config) : undefined,
);
await service.initialize();
const dir = resolve(process.env.V2_DATA_DIR ?? '.local/tripplanner-v2');
await mkdir(dir, { recursive: true });
let password: string;
try {
  password = (await readFile(resolve(dir, 'researcher-password.txt'), 'utf8')).trim();
} catch {
  password = randomBytes(24).toString('base64url');
  await writeFile(resolve(dir, 'researcher-password.txt'), password, { mode: 0o600 });
}
const digest = (v: string) => createHash('sha256').update(v).digest('hex');
const researcherToken = (req: { headers: { cookie?: string } }) =>
  digest(/researcher=([^;]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '');
const drafts = new Map<string, { key: string; timer: ReturnType<typeof setTimeout> }>();
function clearRouterDraft(session: string) {
  const draft = drafts.get(session);
  if (draft) clearTimeout(draft.timer);
  drafts.delete(session);
}
function stageRouterDraft(session: string, key: string) {
  clearRouterDraft(session);
  if (drafts.size >= 16) clearRouterDraft(drafts.keys().next().value!);
  drafts.set(session, { key, timer: setTimeout(() => drafts.delete(session), 600000).unref() });
}
const app = Fastify({ logger: false, bodyLimit: 40000 });
const origin = hosting?.publicOrigin ?? process.env.QA_FRONTEND_ORIGIN ?? 'http://127.0.0.1:5175';
const secureCookie = hosting ? '; Secure' : '';
const dashboardUrl = new URL(origin);
const secureDashboard =
  dashboardUrl.protocol === 'https:' ||
  ['127.0.0.1', 'localhost', '[::1]'].includes(dashboardUrl.hostname);
function requireSecureDashboard() {
  if (!secureDashboard)
    throw Object.assign(new Error('JEROUTER_SECURE_ORIGIN'), { statusCode: 403 });
}
let loginAttempts: { at: number; count: number } = { at: Date.now(), count: 0 };
let adminQueue: Promise<unknown> = Promise.resolve();
function serializeEnrollment<T>(action: () => Promise<T>) {
  const next = adminQueue.then(action);
  adminQueue = next.catch(() => {});
  return next;
}
app.addHook('onRequest', async (req, reply) => {
  if (req.url === '/api/health') return;
  // Hosting mode has no Vite proxy; it relies on the HTTPS origin check and the custom
  // request header below (which cross-site forms cannot send without a CORS preflight).
  if (
    !hosting &&
    (req.headers['x-local-proxy'] !== process.env.QA_PROXY_SECRET || !process.env.QA_PROXY_SECRET)
  )
    return reply.code(403).send({ code: 'LOCAL_PROXY_REQUIRED' });
  if (req.headers.origin && req.headers.origin !== origin)
    return reply.code(403).send({ code: 'ORIGIN_REJECTED' });
  if (req.method !== 'GET' && req.headers['x-tripplanner-request'] !== 'v2')
    return reply.code(403).send({ code: 'REQUEST_HEADER_REQUIRED' });
  const path = req.url.split('?')[0];
  if (path?.startsWith('/api/research/')) reply.header('Cache-Control', 'no-store');
  if (
    path?.startsWith('/api/research/') &&
    !(path === '/api/research/login' && req.method === 'POST')
  ) {
    const token = /researcher=([^;]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
    const row = await db
      .selectFrom('v2_researcher_sessions')
      .selectAll()
      .where('token_hash', '=', digest(token))
      .executeTakeFirst();
    if (!row || row.expires_at < new Date())
      return reply.code(401).send({ code: 'RESEARCHER_LOGIN_REQUIRED' });
  }
});
app.setErrorHandler((error, req, reply) => {
  const e = error as { code?: string; status?: number; message?: string; name?: string };
  const code =
    e.name === 'ZodError'
      ? 'INVALID_REQUEST'
      : e.code && /^[A-Z_0-9]+$/.test(e.code)
        ? e.code
        : e.message && /^[A-Z_0-9]+$/.test(e.message)
          ? e.message
          : 'REQUEST_FAILED';
  reply
    .code(
      e.status ??
        (error as { statusCode?: number }).statusCode ??
        (code === 'INVALID_REQUEST' ? 400 : 409),
    )
    .send({ code });
});
const token = (req: { headers: { authorization?: string } }) => {
  const t = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(t)) throw new Error('UNAUTHORIZED');
  return t;
};
app.get('/api/health', async () => ({
  ok: true,
  version: '2.0.0-dev',
  scope: 'DEVELOPMENT_QA',
  main_study_enabled: false,
  provider: service.enrollmentConfig.publicConfig.provider,
  ai_model: service.enrollmentConfig.publicConfig.model_id,
  ...(service.enrollmentConfig.publicConfig.provider === 'OLLAMA'
    ? {
        ollama_status: (await ollamaHealth()).status,
      }
    : {}),
  ...(service.enrollmentConfig.publicConfig.provider === 'JEROUTER'
    ? {
        jerouter_status: (await service.routerSettings()).key_configured
          ? 'KEY_CONFIGURED'
          : 'KEY_MISSING',
      }
    : {}),
  gemini_configured: !!config.env.GEMINI_API_KEY,
}));
app.post('/api/enroll', async (req) => serializeEnrollment(() => service.enroll(req.body)));
app.get('/api/state', async (req) =>
  service.state(token(req), z.object({ client_id: z.uuid() }).parse(req.query).client_id),
);
app.post('/api/command', async (req) => service.command(token(req), req.body));
app.post('/api/trial/:id/:action', async (req) => {
  const { id, action } = req.params as { id: string; action: string };
  const body = z.object({ base: Common, payload: z.unknown() }).parse(req.body);
  const p = body.payload as Record<string, unknown>;
  if (action === 'flag')
    return service.context(token(req), body.base, id, async (c) => {
      await service.event(
        c,
        'ERROR_FLAGGED',
        { reason: 'PARTICIPANT_REPORTED_POSSIBLE_AI_ERROR' },
        'human',
        body.base.command_id,
      );
      return { ok: true };
    });
  if (action === 'chat')
    return service.chat(token(req), body.base, id, z.string().parse(p.message));
  if (action === 'control')
    return service.control(
      token(req),
      body.base,
      id,
      z.enum(['PAUSE', 'RESUME', 'TAKEOVER']).parse(p.action),
      z.uuid().parse(p.document_id),
    );
  if (action === 'heartbeat')
    return service.heartbeat(
      token(req),
      body.base,
      id,
      z.uuid().parse(p.document_id),
      z.boolean().parse(p.visible),
    );
  if (action === 'decision')
    return service.decide(
      token(req),
      body.base,
      id,
      z.uuid().parse(p.proposal_id),
      z.boolean().parse(p.accept),
    );
  if (action === 'recovery')
    return service.recovery(
      token(req),
      body.base,
      id,
      z.enum(['START', 'SKIP', 'SUBMIT', 'END']).parse(p.action),
      p.selections,
    );
  if (action === 'observe')
    return service.observe(
      token(req),
      body.base,
      id,
      z
        .strictObject({
          document_id: z.uuid(),
          kind: z.enum(['REVIEW', 'OPTION']),
          entity_id: z.string().nullable(),
          visible: z.boolean(),
          open: z.boolean(),
        })
        .parse(p),
    );
  throw new Error('ACTION_NOT_ALLOWED');
});
app.post('/api/form', async (req) => {
  const body = z
    .strictObject({
      base: Common,
      stage: z.string(),
      trial_id: z.uuid().nullable(),
      response: z.unknown(),
    })
    .parse(req.body);
  return service.form(token(req), body.base, body.stage, body.trial_id, body.response);
});
app.post('/api/research/login', async (req, reply) => {
  if (Date.now() - loginAttempts.at > 60000) loginAttempts = { at: Date.now(), count: 0 };
  if (++loginAttempts.count > 10) return reply.code(429).send({ code: 'LOGIN_RATE_LIMIT' });
  const input = z.strictObject({ password: z.string().max(200) }).parse(req.body);
  if (!timingSafeEqual(Buffer.from(digest(input.password)), Buffer.from(digest(password))))
    return reply.code(401).send({ code: 'LOGIN_FAILED' });
  const token = randomBytes(32).toString('base64url');
  await db
    .insertInto('v2_researcher_sessions')
    .values({ token_hash: digest(token), expires_at: new Date(Date.now() + 8 * 3600000) })
    .execute();
  reply.header(
    'set-cookie',
    `researcher=${token}; HttpOnly; SameSite=Strict; Path=/api/research; Max-Age=28800${secureCookie}`,
  );
  return { ok: true };
});
app.post('/api/research/logout', async (req, reply) => {
  clearRouterDraft(researcherToken(req));
  const token = /researcher=([^;]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
  await db.deleteFrom('v2_researcher_sessions').where('token_hash', '=', digest(token)).execute();
  reply.header(
    'set-cookie',
    `researcher=; HttpOnly; SameSite=Strict; Path=/api/research; Max-Age=0${secureCookie}`,
  );
  return { ok: true };
});
const researchSnapshot = () =>
  db.transaction().setIsolationLevel('repeatable read').execute(researchData);
app.get('/api/research/data', async () => ({
  ...(await researchSnapshot()),
  active_study: service.activeStudy,
}));
app.get('/api/research/ai', async (req) => ({
  active: service.enrollmentConfig.publicConfig,
  gemini: { model: config.publicConfig.model_id, key_configured: !!config.env.GEMINI_API_KEY },
  ollama: localDefaults(),
  jerouter: {
    ...(await service.routerSettings()),
    base_url: jeRouterUrl,
    secure_dashboard: secureDashboard,
    draft_ready: secureDashboard && drafts.has(researcherToken(req)),
  },
}));
app.post('/api/research/ai/settings', async (req) => {
  const input = z
    .discriminatedUnion('provider', [
      z.strictObject({ provider: z.literal('gemini') }),
      z.strictObject({ provider: z.literal('ollama') }),
      z.strictObject({
        provider: z.literal('jerouter'),
        options: routerOptions,
        api_key: apiKeyInput.optional(),
        use_draft: z.boolean().optional(),
      }),
    ])
    .parse(req.body);
  if (input.provider === 'jerouter') requireSecureDashboard();
  const session = researcherToken(req);
  return serializeEnrollment(async () => {
    if (input.provider === 'jerouter' && input.api_key) clearRouterDraft(session);
    const pending = drafts.get(session)?.key;
    if (input.provider === 'jerouter' && input.use_draft && !input.api_key && !pending)
      throw new Error('JEROUTER_DRAFT_EXPIRED');
    const active = await service.chooseProvider(
      input.provider,
      input.provider === 'jerouter'
        ? {
            options: input.options,
            api_key: input.api_key ?? (input.use_draft ? pending : undefined),
          }
        : undefined,
    );
    clearRouterDraft(session);
    return active;
  });
});
app.post('/api/research/ai/jerouter/key/draft/discard', async (req) => {
  requireSecureDashboard();
  clearRouterDraft(researcherToken(req));
  return { draft_ready: false };
});
app.post('/api/research/ai/jerouter/key/delete', async (req) => {
  requireSecureDashboard();
  return serializeEnrollment(async () => {
    const result = await service.deleteRouterKey();
    for (const session of drafts.keys()) clearRouterDraft(session);
    return result;
  });
});
let providerTestRunning = false;
let routerTestWindow = { start: 0, calls: 0 };
function recordRouterTest() {
  if (Date.now() - routerTestWindow.start >= 60000)
    routerTestWindow = { start: Date.now(), calls: 0 };
  if (routerTestWindow.calls >= 6) throw new Error('JEROUTER_QA_RATE_LIMIT');
  routerTestWindow.calls++;
}
app.post('/api/research/ai/jerouter/models', async (req) => {
  requireSecureDashboard();
  const { api_key } = z.strictObject({ api_key: apiKeyInput.optional() }).parse(req.body);
  recordRouterTest();
  return loadRouterModels(researcherToken(req), api_key);
});
async function loadRouterModels(session: string, proposed?: string) {
  if (proposed) clearRouterDraft(session);
  const key = await service.routerKey(proposed ?? drafts.get(session)?.key);
  const models = await routerModels(key);
  if (proposed) stageRouterDraft(session, key);
  return { status: 'JEROUTER_CONNECTED', models, draft_ready: drafts.has(session) };
}
app.post('/api/research/ai/test', async (req) => {
  const { provider, test, options, api_key, scenario } = z
    .strictObject({
      provider: ProviderChoice,
      test: z.enum(['connection', 'chat', 'agent']),
      options: routerOptions.optional(),
      api_key: apiKeyInput.optional(),
      scenario: routerScenario.optional(),
    })
    .parse(req.body);
  if (provider === 'jerouter') requireSecureDashboard();
  else if (options || api_key || scenario) return { status: 'FAILED', code: 'INVALID_REQUEST' };
  if (providerTestRunning) return { status: 'FAILED', code: 'AI_TEST_BUSY' };
  if (config.publicConfig.provider === 'TEST_ONLY_MOCK' && provider === 'gemini')
    return { status: 'FAILED', code: 'MOCK_PROVIDER_TEST_ONLY' };
  const started = performance.now();
  let profile = service.enrollmentConfig;
  providerTestRunning = true;
  try {
    if (provider === 'jerouter') {
      recordRouterTest();
      const session = researcherToken(req);
      if (test === 'connection') return await loadRouterModels(session, api_key);
      if (!options) return { status: 'FAILED', code: 'INVALID_REQUEST' };
      if (api_key) await loadRouterModels(session, api_key);
      const key = await service.routerKey(drafts.get(session)?.key);
      if (test === 'chat') {
        const { scenario: fixture } = await qaScenario(coreRoot, scenario ?? 'S1');
        return {
          ...(await routerConversation(key, options, fetch, JSON.stringify(fixture))),
          scenario_id: fixture.scenario_id,
        };
      }
      const result = await qaToolAgent(
        jerouterProvider(key, options),
        options.model_id,
        options.timeout_ms,
        coreRoot,
        scenario ?? 'S1',
      );
      return {
        ...result,
        ...('code' in result &&
        !Object.hasOwn(routerErrors, result.code) &&
        result.code !== 'AGENT_LIMIT'
          ? { code: 'JEROUTER_SERVICE' }
          : {}),
      };
    }
    if (provider === 'gemini') {
      profile = config;
      if (test === 'connection')
        return { status: 'MODEL_LOOKUP_PASS_ONLY', model: (await geminiConnection(config)).name };
      if (test !== 'chat') return { status: 'FAILED', code: 'AI_TEST_NOT_SUPPORTED' };
      return {
        status: 'CHAT_RECEIVED',
        text: await geminiConversation(config),
        duration_ms: Math.round(performance.now() - started),
      };
    }
    if (test === 'connection') return ollamaHealth();
    const pin = await verifyLocalPin(localDefaults());
    profile = localProfile(config, pin);
    if (test === 'agent') return await qaAgent(pin, coreRoot);
    const result = await ollamaConversation(pin, [
      { role: 'user', content: 'Balas singkat dalam Bahasa Indonesia: pengujian lokal berjalan.' },
    ]);
    return {
      status: 'CHAT_RECEIVED',
      ...result,
      duration_ms: Math.round(performance.now() - started),
    };
  } catch (error) {
    if (provider === 'jerouter') {
      const code =
        error instanceof Error && Object.hasOwn(routerErrors, error.message)
          ? error.message
          : 'JEROUTER_SERVICE';
      return { status: 'FAILED', code, duration_ms: Math.round(performance.now() - started) };
    }
    const code =
      error instanceof Error && /^OLLAMA_[A-Z_]+$/.test(error.message)
        ? error.message
        : providerError(profile, error);
    return { status: 'FAILED', code, duration_ms: Math.round(performance.now() - started) };
  } finally {
    providerTestRunning = false;
  }
});
app.post('/api/research/manage/preview', async (req) => {
  const selection = Selection.parse(req.body);
  return db
    .transaction()
    .setIsolationLevel('repeatable read')
    .execute(async (tx) => (await managementPreview(tx, selection)).preview);
});
app.post('/api/research/manage/apply', async (req) => {
  const input = Confirmation.parse(req.body);
  return serializeEnrollment(() => db.transaction().execute((tx) => applyManagement(tx, input)));
});
app.post('/api/research/manage/close-qa-session', async (req) => {
  const input = CloseQaSession.parse(req.body);
  return serializeEnrollment(() => service.closeQaSession(input));
});
app.post('/api/research/manage/cohort', async (req) => {
  const { reason } = z.strictObject({ reason: Reason }).parse(req.body);
  const created = await serializeEnrollment(() => service.createQaCohort(reason));
  return { cohort_id: created.cohort_id, study_id: created.study_id, slots: 30 };
});
app.get('/api/research/export/:name', async (req, reply) => {
  const { name } = req.params as { name: string };
  const query = z
    .strictObject({
      identity: z.enum(['anonymous', 'named']).default('anonymous'),
      audit: z.enum(['true', 'false']).default('false'),
      scope: z.enum(['QA', 'DEVELOPMENT_QA', 'AUTOMATED_QA']).default('QA'),
    })
    .parse(req.query);
  const file = researchCsv(await researchSnapshot(), name, {
    named: query.identity === 'named',
    audit: query.audit === 'true',
    scope: query.scope,
  });
  if (!file) return reply.code(404).send({ code: 'EXPORT_NOT_FOUND' });
  reply
    .header('Content-Type', 'text/csv; charset=utf-8')
    .header('Content-Disposition', `attachment; filename="tripplanner-v2-${name}.csv"`);
  return reply.send(Readable.from(file, { objectMode: false }));
});
let ticking = false;
const timeout = setInterval(() => {
  if (ticking) return;
  ticking = true;
  void service.runtime
    .expireDueTrials()
    .then(() => service.expireVisibility())
    .catch(() => {})
    .finally(() => {
      ticking = false;
    });
}, 1000);
timeout.unref();
const close = async () => {
  clearInterval(timeout);
  for (const a of service.aborts.values()) a.abort();
  await app.close();
  await db.destroy();
  process.exit(0);
};
process.on('SIGTERM', () => void close());
process.on('SIGINT', () => void close());
if (hosting) registerStatic(app, hosting.webDir);
await app.listen(
  hosting
    ? { host: hosting.host, port: hosting.port }
    : { host: '127.0.0.1', port: Number(process.env.LOCAL_API_PORT ?? 3003) },
);
if (hosting) console.log(`TripPlanner hosting mode ready: ${hosting.publicOrigin}`);
