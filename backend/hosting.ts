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
  const databaseUrl = hostingDatabaseUrl(raw);
  const env = z
    .object({
      PUBLIC_ORIGIN: z.string(),
      HOSTING_SECRET: z.string().min(32, 'HOSTING_SECRET_TOO_SHORT'),
      PORT: z.coerce.number().int().min(1).max(65535).default(3000),
      HOST: z.string().default('127.0.0.1'),
      WEB_DIR: z.string().default('web'),
    })
    .parse(raw);
  return {
    databaseUrl,
    publicOrigin: publicOrigin.toLowerCase(),
    port: env.PORT,
    host: env.HOST,
    webDir: resolve(env.WEB_DIR),
  };
}

// Either DB_USER/DB_PASSWORD/DB_NAME (+ optional DB_HOST/DB_PORT), which needs no URL
// encoding, or a full DATABASE_URL. Errors never include the password.
function hostingDatabaseUrl(raw: Record<string, string | undefined>) {
  const v = (key: string) => (raw[key] ?? '').trim();
  if (v('DB_USER') || v('DB_NAME')) {
    for (const key of ['DB_USER', 'DB_PASSWORD', 'DB_NAME'])
      if (!v(key)) throw new Error(`DATABASE_CONFIG_INVALID: ${key} kosong di .env`);
    const host = v('DB_HOST') || 'localhost';
    const port = v('DB_PORT') || '5432';
    const e = encodeURIComponent;
    return `postgresql://${e(v('DB_USER'))}:${e(raw.DB_PASSWORD!)}@${host}:${port}/${e(v('DB_NAME'))}`;
  }
  const text = v('DATABASE_URL');
  let url: URL | undefined;
  try {
    url = new URL(text);
  } catch {
    // reported below
  }
  if (!url || !/^postgres(?:ql)?:$/.test(url.protocol) || !url.username || url.pathname.length < 2)
    throw new Error(
      'DATABASE_CONFIG_INVALID: DATABASE_URL tidak terbaca ' +
        JSON.stringify({
          user: url?.username || null,
          host: url?.hostname || null,
          database: url?.pathname.slice(1) || null,
        }) +
        '. Jika password berisi karakter khusus (@ # / ? % :), pakai DB_USER, DB_PASSWORD, DB_NAME terpisah.',
    );
  return text;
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
