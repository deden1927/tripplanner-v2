import Fastify, { LogController } from 'fastify';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Writable } from 'node:stream';
import { sql } from 'kysely';
import { parseEnvironment } from './environment.js';
import { readDraftScenario } from '../../../packages/scenario-engine/src/repository.js';
import { publicScenario } from '../../../packages/scenario-engine/src/index.js';
import { loadResearchConfiguration } from '../../../packages/domain/src/configuration.js';
import { FoundationError } from '../../../packages/domain/src/index.js';
import { createDatabase } from '../../../database/client.js';
import { registerRuntimeRoutes } from './runtime-routes.js';
import { registerQaRoutes } from './qa-routes.js';

export async function createApp(
  rawEnvironment: Record<string, string | undefined> = process.env,
  root = process.cwd(),
  logStream?: Writable,
) {
  const env = parseEnvironment(rawEnvironment);
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: [
        'req.headers.authorization',
        'req.headers.cookie',
        'database_url',
        'password',
        'token',
      ],
      ...(logStream ? { stream: logStream } : {}),
    },
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 65536,
    genReqId: () => randomUUID(),
  });
  const db = env.DATABASE_URL ? createDatabase(env.DATABASE_URL) : null;
  if (db)
    app.addHook('onClose', async () => {
      await db.destroy();
    });
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff');
  });
  app.setErrorHandler((error, request, reply) => {
    const known = error instanceof FoundationError;
    const candidateStatus =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? error.statusCode
        : null;
    const status = known
      ? error.statusCode
      : typeof candidateStatus === 'number' && candidateStatus >= 400 && candidateStatus < 500
        ? candidateStatus
        : 500;
    const code = known ? error.code : status < 500 ? 'REQUEST_INVALID' : 'REQUEST_FAILED';
    // Never log request bodies, query strings, secrets, validation answers or raw exception messages.
    app.log.warn({ code, request_id: request.id }, 'foundation_request_failed');
    void reply.status(status).send({ error: code, request_id: request.id });
  });
  app.setNotFoundHandler((_request, reply) => {
    void reply.status(404).send({ error: 'NOT_FOUND' });
  });
  app.get('/api/health', async () => ({
    status: 'ok',
    app_version: '0.2.0',
    scope: 'M1_M2_FOUNDATION',
    participant_collection_enabled: false,
  }));
  app.get('/api/ready', async (_request, reply) => {
    if (!db) return { database: 'not_configured', participant_collection_enabled: false };
    try {
      await sql`select 1`.execute(db);
      return { database: 'connected', participant_collection_enabled: false };
    } catch {
      return reply
        .status(503)
        .send({ database: 'unavailable', participant_collection_enabled: false });
    }
  });
  if (env.NODE_ENV === 'development' && env.ENABLE_DEVELOPER_PREVIEW) {
    const config = loadResearchConfiguration(
      JSON.parse(await readFile(`${root}/config/research.draft.json`, 'utf8')) as unknown,
      'development',
    );
    app.get('/api/developer/scenarios', async (request) => {
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.ip))
        throw new FoundationError('LOOPBACK_ONLY', 403);
      let host: string;
      try {
        host = new URL(`http://${request.headers.host}`).hostname;
      } catch {
        throw new FoundationError('LOCAL_HOST_REQUIRED', 403);
      }
      if (!['localhost', '127.0.0.1', '[::1]'].includes(host))
        throw new FoundationError('LOCAL_HOST_REQUIRED', 403);
      if (
        request.headers.origin &&
        !['http://localhost:5173', 'http://127.0.0.1:5173'].includes(request.headers.origin)
      )
        throw new FoundationError('LOCAL_ORIGIN_REQUIRED', 403);
      const packs = await Promise.all(
        ['S1', 'S2', 'S3', 'X', 'Y'].map((id) =>
          readDraftScenario(root, id, {
            environment: 'development',
            expectedScenarioVersion: config.content.scenario_version,
            expectedCatalogVersion: config.content.catalog_version,
          }),
        ),
      );
      return {
        status: 'developer_only',
        approval_status: 'UNAPPROVED',
        main_study_enabled: false,
        configuration_checksum: config.checksum,
        scenarios: packs.map((pack) => publicScenario(pack, 'A')),
      };
    });
  }
  if (
    env.ENABLE_EXPERIMENT_RUNTIME &&
    db &&
    env.RUNTIME_OPERATOR_TOKEN &&
    env.NODE_ENV !== 'production'
  ) {
    await registerRuntimeRoutes(app, db, {
      root,
      environment: env.NODE_ENV,
      operatorToken: env.RUNTIME_OPERATOR_TOKEN,
    });
  }
  if (
    env.ENABLE_DEV_HARNESS &&
    db &&
    env.QA_ACCESS_TOKEN &&
    env.QA_PROXY_SECRET &&
    env.QA_FRONTEND_ORIGIN
  )
    await registerQaRoutes(app, db, {
      root,
      accessToken: env.QA_ACCESS_TOKEN,
      proxySecret: env.QA_PROXY_SECRET,
      frontendOrigin: env.QA_FRONTEND_ORIGIN,
    });
  // M4 QA routes require a separate synthetic database, private local proxy and QA authorization.
  return app;
}
