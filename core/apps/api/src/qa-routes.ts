import { createHmac, randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Database } from '../../../database/client.js';
import { FoundationError } from '../../../packages/domain/src/index.js';
import { LocalTreatments } from '../../../packages/session-runtime/src/treatments.js';
const equal = (a: string, b: string) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const cookie = (request: FastifyRequest, name: string) =>
  request.headers.cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(name + '='))
    ?.slice(name.length + 1) ?? '';
export async function registerQaRoutes(
  app: FastifyInstance,
  db: Kysely<Database>,
  o: { root: string; accessToken: string; proxySecret: string; frontendOrigin: string },
) {
  const service = new LocalTreatments(db, { environment: 'test', root: o.root });
  await service.assertReady();
  const accessCookie = createHmac('sha256', o.accessToken)
    .update('m4-local-access-v1')
    .digest('base64url');
  const buckets = new Map<string, { n: number; end: number }>();
  function gate(request: FastifyRequest, authorized = true) {
    if (
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.ip) ||
      !equal(String(request.headers['x-qa-proxy-secret'] ?? ''), o.proxySecret)
    )
      throw new FoundationError('LOCAL_PROXY_REQUIRED', 403);
    if (
      request.headers['x-qa-frontend-origin'] !== o.frontendOrigin ||
      (request.headers.origin && request.headers.origin !== o.frontendOrigin)
    )
      throw new FoundationError('QA_ORIGIN_FORBIDDEN', 403);
    if (request.method === 'POST' && request.headers['x-qa-request'] !== '1')
      throw new FoundationError('QA_REQUEST_HEADER_REQUIRED', 403);
    const key = createHash('sha256')
        .update(
          String(request.headers.authorization ?? cookie(request, 'm4_qa_access') ?? request.ip),
        )
        .digest('hex'),
      now = Date.now();
    if (buckets.size > 1024) for (const [k, v] of buckets) if (v.end < now) buckets.delete(k);
    if (buckets.size > 2048) throw new FoundationError('QA_RATE_LIMITED', 429);
    const b = buckets.get(key);
    if (b && b.end > now) {
      if (++b.n > 240) throw new FoundationError('QA_RATE_LIMITED', 429);
    } else buckets.set(key, { n: 1, end: now + 10000 });
    if (authorized && !equal(cookie(request, 'm4_qa_access'), accessCookie))
      throw new FoundationError('QA_ACCESS_REQUIRED', 401);
  }
  function parse<T>(schema: z.ZodType<T>, value: unknown) {
    const p = schema.safeParse(value);
    if (!p.success) throw new FoundationError('QA_INPUT_INVALID', 400);
    return p.data;
  }
  const client = (request: FastifyRequest) =>
    parse(z.strictObject({ client_id: z.uuid() }), request.query).client_id;
  async function session(request: FastifyRequest) {
    gate(request);
    const params = parse(z.strictObject({ session_id: z.uuid() }), request.params),
      token = cookie(request, 'm4_session');
    if ((await service.sessionId(token)) !== params.session_id)
      throw new FoundationError('SESSION_SCOPE_MISMATCH', 403);
    return token;
  }
  function sessionCookie(reply: FastifyReply, id: string, token: string) {
    reply.header(
      'Set-Cookie',
      `m4_session=${token}; HttpOnly; SameSite=Strict; Path=/api/qa/sessions/${id}; Max-Age=86400`,
    );
  }
  app.get('/api/qa/config', async (request) => {
    gate(request, false);
    return {
      enabled: true,
      scope: 'LOCAL_SYNTHETIC_QA_ONLY',
      main_study_enabled: false,
      version: '0.4.0',
      authenticated: equal(cookie(request, 'm4_qa_access'), accessCookie),
    };
  });
  app.post('/api/qa/access', async (request, reply) => {
    gate(request, false);
    const bearer = request.headers.authorization?.slice(7) ?? '';
    if (!request.headers.authorization?.startsWith('Bearer ') || !equal(bearer, o.accessToken))
      throw new FoundationError('QA_ACCESS_REQUIRED', 401);
    reply.header(
      'Set-Cookie',
      `m4_qa_access=${accessCookie}; HttpOnly; SameSite=Strict; Path=/api/qa; Max-Age=43200`,
    );
    return { authenticated: true };
  });
  app.post('/api/qa/launch', async (request, reply) => {
    gate(request);
    const b = parse(
        z.strictObject({
          mode: z.enum(['A', 'B', 'C']),
          scenario: z.enum(['S1', 'S2', 'S3']),
          client_id: z.uuid(),
        }),
        request.body,
      ),
      created = await service.launch(b.mode, b.scenario, b.client_id);
    sessionCookie(reply, created.session_id, created.token);
    return {
      session_id: created.session_id,
      trial_id: created.trial_id,
      assignment: created.assignment,
      label: 'SYNTHETIC QA — NOT RESEARCH DATA',
    };
  });
  app.get('/api/qa/sessions/:session_id', async (request) =>
    service.state(await session(request), client(request)),
  );
  app.get('/api/qa/sessions/:session_id/catalog', async (request) =>
    service.catalog(await session(request), client(request)),
  );
  app.get('/api/qa/sessions/:session_id/proposal', async (request) =>
    service.proposal(await session(request), client(request)),
  );
  app.get('/api/qa/sessions/:session_id/feed', async (request) =>
    service.feed(await session(request), client(request)),
  );
  app.get('/api/qa/sessions/:session_id/result', async (request) =>
    service.result(await session(request), client(request)),
  );
  app.get('/api/qa/sessions/:session_id/receipts/:command_id', async (request) => {
    gate(request);
    const p = parse(z.strictObject({ session_id: z.uuid(), command_id: z.uuid() }), request.params),
      token = cookie(request, 'm4_session');
    if ((await service.sessionId(token)) !== p.session_id)
      throw new FoundationError('SESSION_SCOPE_MISMATCH', 403);
    return service.runtime.getReceipt(token, p.command_id);
  });
  app.post('/api/qa/sessions/:session_id/commands', async (request) => {
    const token = await session(request);
    const action = (request.body as { action?: string } | null)?.action;
    return [
      'PAUSE',
      'RESUME',
      'TAKEOVER',
      'HEARTBEAT',
      'RECOVER',
      'HUMAN_ACCEPT',
      'HUMAN_REJECT',
      'AI_SUGGESTION_SHOWN',
    ].includes(action ?? '')
      ? service.command(token, request.body)
      : service.baseCommand(token, request.body);
  });
  await service.tick(true);
  let running: Promise<unknown> | null = null;
  const timer = setInterval(() => {
    if (running) return;
    running = service
      .tick()
      .catch(() => app.log.warn({ code: 'QA_SCHEDULER_FAILED' }, 'qa_scheduler_failed'))
      .finally(() => {
        running = null;
      });
  }, 250);
  timer.unref();
  app.addHook('onClose', async () => {
    clearInterval(timer);
    await running;
  });
  // No administrative mutations, questionnaire bypass endpoint, raw event writer or public answer keys.
  return { service, instance_id: randomUUID() };
}
