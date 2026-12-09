import { build } from 'esbuild';
import { build as buildWeb } from 'vite';

await build({
  entryPoints: ['apps/api/src/server.ts'],
  outfile: 'dist/api/server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  sourcemap: false,
  external: ['fastify', 'zod', 'pg', 'kysely', 'kysely/*', '@js-temporal/polyfill'],
});
await buildWeb({ configFile: 'apps/web/vite.config.ts', mode: 'production' });
console.log('API and participant-safe foundation shell built; developer preview excluded.');
