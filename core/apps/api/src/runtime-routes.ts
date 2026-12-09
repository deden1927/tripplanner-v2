import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Kysely } from 'kysely';
import type { Database } from '../../../database/client.js';
import { FoundationError } from '../../../packages/domain/src/index.js';
import { SessionRuntime } from '../../../packages/session-runtime/src/runtime.js';
import { RuntimePolicySchema } from '../../../packages/shared-contracts/src/runtime.js';

export async function registerRuntimeRoutes(
  app: FastifyInstance,
  db: Kysely<Database>,
  options: { root: string; environment: 'development' | 'test'; operatorToken: string },
) {
  const runtime = new SessionRuntime(db, { root: options.root, environment: options.environment });
  const buckets = new Map<string, { count: number; reset: number }>();
  function gate(request: FastifyRequest) {
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.ip))
      throw new FoundationError('LOOPBACK_ONLY', 403);
    let hostname: string;
    try {
      hostname = new URL(`http://${request.headers.host}`).hostname;
    } catch {
      throw new FoundationError('LOCAL_HOST_REQUIRED', 403);
    }
    if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname))
      throw new FoundationError('LOCAL_HOST_REQUIRED', 403);
    if (
      request.headers.origin &&
      !['http://127.0.0.1:5173', 'http://localhost:5173'].includes(request.headers.origin)
    )
      throw new FoundationError('LOCAL_ORIGIN_REQUIRED', 403);
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new FoundationError('AUTHORIZATION_REQUIRED', 401);
    const token = header.slice(7),
      key = createHash('sha256').update(token).digest('hex'),
      now = Date.now();
    if (buckets.size > 2048)
      for (const [id, bucket] of buckets) if (bucket.reset < now) buckets.delete(id);
    if (buckets.size > 4096) throw new FoundationError('RUNTIME_RATE_LIMITED', 429);
    const bucket = buckets.get(key);
    if (bucket && bucket.reset > now) {
      if (++bucket.count > 100) throw new FoundationError('RUNTIME_RATE_LIMITED', 429);
    } else buckets.set(key, { count: 1, reset: now + 10_000 });
    return token;
  }
  function operator(request: FastifyRequest) {
    const token = gate(request),
      a = Buffer.from(token),
      b = Buffer.from(options.operatorToken);
    if (a.length !== b.length || !timingSafeEqual(a, b))
      throw new FoundationError('OPERATOR_UNAUTHORIZED', 401);
  }
  function parse<T>(schema: z.ZodType<T>, input: unknown): T {
    const p = schema.safeParse(input);
    if (!p.success) throw new FoundationError('RUNTIME_INPUT_INVALID', 400);
    return p.data;
  }
  app.post('/api/developer/runtime/cohorts', async (request) => {
    operator(request);
    const body = parse(
      z.strictObject({
        cohort_id: z.uuid(),
        cohort_kind: z.enum(['pilot', 'main']),
        policy: RuntimePolicySchema.optional(),
      }),
      request.body,
    );
    return runtime.createCohort({
      cohort_id: body.cohort_id,
      cohort_kind: body.cohort_kind,
      ...(body.policy ? { policy: body.policy } : {}),
    });
  });
  app.post('/api/developer/runtime/synthetic-participants', async (request) => {
    operator(request);
    const body = parse(
      z.strictObject({ cohort_id: z.uuid(), participant_id: z.uuid() }),
      request.body,
    );
    const assigned = await runtime.assignSynthetic(body.cohort_id, body.participant_id);
    const credential = await runtime.issueCredential(assigned.session_id, 'HUMAN');
    return { ...assigned, ...credential, synthetic: true, main_study_enabled: false };
  });
  app.post('/api/developer/runtime/credentials', async (request) => {
    operator(request);
    const body = parse(
      z.strictObject({ session_id: z.uuid(), kind: z.enum(['HUMAN', 'AGENT']) }),
      request.body,
    );
    return runtime.issueCredential(body.session_id, body.kind);
  });
  app.get('/api/developer/runtime/session', async (request) => {
    const token = gate(request),
      query = parse(z.strictObject({ client_id: z.uuid() }), request.query);
    return runtime.getState(token, query.client_id);
  });
  app.post('/api/developer/runtime/commands', async (request) =>
    runtime.command(gate(request), request.body),
  );
  app.get('/api/developer/runtime/receipts/:command_id', async (request) => {
    const token = gate(request),
      params = parse(z.strictObject({ command_id: z.uuid() }), request.params);
    return runtime.getReceipt(token, params.command_id);
  });
  app.post('/api/developer/runtime/technical', async (request) => {
    operator(request);
    const body = parse(
      z.strictObject({
        session_id: z.uuid(),
        operation: z.enum(['HOLD', 'RESOLVE', 'ABORT']),
        reason: z
          .enum(['NETWORK_INTERRUPTION', 'OPERATOR_TECHNICAL_FAILURE', 'UNRECOVERABLE_STATE'])
          .optional(),
      }),
      request.body,
    );
    if (body.operation === 'RESOLVE') return runtime.resolveHold(body.session_id);
    if (body.operation === 'ABORT')
      return runtime.abortSessionTechnically(
        body.session_id,
        body.reason ?? 'OPERATOR_TECHNICAL_FAILURE',
      );
    return runtime.operatorHold(body.session_id, body.reason ?? 'OPERATOR_TECHNICAL_FAILURE');
  });
  app.post('/api/developer/runtime/sweep', async (request) => {
    operator(request);
    const body = parse(z.strictObject({ cohort_id: z.uuid().optional() }), request.body ?? {});
    return { closed_trials: await runtime.expireDueTrials(body.cohort_id) };
  });
  let sweeping = false;
  const timer = setInterval(() => {
    if (sweeping) return;
    sweeping = true;
    void runtime
      .expireDueTrials()
      .catch(() => app.log.warn({ code: 'RUNTIME_SWEEP_FAILED' }, 'runtime_timeout_sweep_failed'))
      .finally(() => {
        sweeping = false;
      });
  }, 1000);
  timer.unref();
  app.addHook('onClose', async () => {
    clearInterval(timer);
  });
  return runtime;
}
