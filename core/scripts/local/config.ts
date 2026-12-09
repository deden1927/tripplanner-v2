import { networkInterfaces } from 'node:os';
import { z } from 'zod';
const privateIp = (ip: string) =>
  /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(ip);
export const availableLanAddresses = () =>
  Object.values(networkInterfaces())
    .flatMap((x) => x ?? [])
    .filter((x) => x.family === 'IPv4' && !x.internal && privateIp(x.address))
    .map((x) => x.address);
export function localSettings(raw: Record<string, string | undefined>) {
  const e = z
    .object({
      DEV_ACCESS_MODE: z.enum(['localhost', 'lan']).default('localhost'),
      ENABLE_LOCAL_LAN: z.enum(['true', 'false']).default('false'),
      LOCAL_FRONTEND_HOST: z.string().default('127.0.0.1'),
      LOCAL_API_HOST: z.literal('127.0.0.1').default('127.0.0.1'),
      LOCAL_DATABASE_HOST: z.literal('127.0.0.1').default('127.0.0.1'),
      LOCAL_FRONTEND_PORT: z.coerce.number().int().min(1024).max(65535).default(5174),
      LOCAL_API_PORT: z.coerce.number().int().min(1024).max(65535).default(3002),
      LOCAL_DATABASE_PORT: z.coerce.number().int().min(1024).max(65535).default(55433),
      MAIN_STUDY_ENABLED: z.literal('false').default('false'),
      ENABLE_LIVE_LLM: z.literal('false').default('false'),
      RESEARCH_DATA_MODE: z.literal('synthetic_only').default('synthetic_only'),
    })
    .parse(raw);
  if (
    e.DEV_ACCESS_MODE === 'localhost' &&
    (e.ENABLE_LOCAL_LAN !== 'false' || e.LOCAL_FRONTEND_HOST !== '127.0.0.1')
  )
    throw new Error('LOCALHOST_BINDING_REQUIRED');
  if (
    e.DEV_ACCESS_MODE === 'lan' &&
    (e.ENABLE_LOCAL_LAN !== 'true' ||
      !privateIp(e.LOCAL_FRONTEND_HOST) ||
      !availableLanAddresses().includes(e.LOCAL_FRONTEND_HOST))
  )
    throw new Error('EXPLICIT_ASSIGNED_PRIVATE_LAN_INTERFACE_REQUIRED');
  if (new Set([e.LOCAL_FRONTEND_PORT, e.LOCAL_API_PORT, e.LOCAL_DATABASE_PORT]).size !== 3)
    throw new Error('DISTINCT_LOCAL_PORTS_REQUIRED');
  return { ...e, frontendOrigin: `http://${e.LOCAL_FRONTEND_HOST}:${e.LOCAL_FRONTEND_PORT}` };
}
