import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

// Opt-in mode for a single-process deployment behind HTTPS (e.g. cPanel Node.js/Passenger).
// Local development keeps the loopback-only supervisor + Vite proxy path.
export function hostingSettings(raw: Record<string, string | undefined> = process.env) {
  if (raw.HOSTING_MODE !== 'true') return null;
  // Tolerate common .env slips (spaces, quotes, trailing slash) instead of failing startup.
  const publicOrigin = (raw.PUBLIC_ORIGIN ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(publicOrigin))
    throw new Error(
      `PUBLIC_ORIGIN_MUST_BE_HTTPS_ORIGIN: terbaca ${JSON.stringify(raw.PUBLIC_ORIGIN ?? null)}; ` +
        'contoh yang benar: https://trip.domainmu.com',
    );
  const env = z
    .object({
      PUBLIC_ORIGIN: z.string(),
      DATABASE_URL: z.string().regex(/^postgres(?:ql)?:\/\//, 'DATABASE_URL_REQUIRED'),
      HOSTING_SECRET: z.string().min(32, 'HOSTING_SECRET_TOO_SHORT'),
      PORT: z.coerce.number().int().min(1).max(65535).default(3000),
      HOST: z.string().default('127.0.0.1'),
      WEB_DIR: z.string().default('web'),
    })
    .parse(raw);
  return {
    publicOrigin: publicOrigin.toLowerCase(),
    port: env.PORT,
    host: env.HOST,
    webDir: resolve(env.WEB_DIR),
  };
}

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export function registerStatic(app: FastifyInstance, webDir: string) {
  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'same-origin');
    reply.header('Strict-Transport-Security', 'max-age=15552000');
    return payload;
  });
  app.get('/*', async (req, reply) => {
    const path = decodeURIComponent(req.url.split('?')[0] ?? '/');
    if (path.startsWith('/api/')) return reply.code(404).send({ code: 'NOT_FOUND' });
    const file = resolve(webDir, '.' + path);
    if (file !== webDir && !file.startsWith(webDir + sep))
      return reply.code(404).send({ code: 'NOT_FOUND' });
    const isFile = await stat(file).then(
      (s) => s.isFile(),
      () => false,
    );
    if (isFile) {
      reply.header('Content-Type', types[extname(file)] ?? 'application/octet-stream');
      reply.header(
        'Cache-Control',
        path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
      return reply.send(await readFile(file));
    }
    // Unknown asset files are real 404s; page routes like /research fall back to the SPA.
    if (extname(path)) return reply.code(404).send({ code: 'NOT_FOUND' });
    reply.header('Content-Type', types['.html']).header('Cache-Control', 'no-cache');
    return reply.send(await readFile(resolve(webDir, 'index.html')));
  });
}
