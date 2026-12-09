import { z } from 'zod';

const BooleanText = z.enum(['true', 'false']).transform((v) => v === 'true');
const EnvironmentConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.enum(['127.0.0.1', '::1']).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  ENABLE_DEVELOPER_PREVIEW: BooleanText.default(false),
  ENABLE_EXPERIMENT_RUNTIME: BooleanText.default(false),
  ENABLE_DEV_HARNESS: BooleanText.default(false),
  MAIN_STUDY_ENABLED: z.literal('false').default('false'),
  RESEARCH_DATA_MODE: z.literal('synthetic_only').default('synthetic_only'),
  ENABLE_LIVE_LLM: z.literal('false').default('false'),
  QA_ACCESS_TOKEN: z.string().min(32).max(256).optional(),
  QA_PROXY_SECRET: z.string().min(32).max(256).optional(),
  QA_FRONTEND_ORIGIN: z.url().optional(),
  RUNTIME_OPERATOR_TOKEN: z.string().min(32).max(256).optional(),
  DATABASE_URL: z
    .url()
    .refine((v) => ['postgres:', 'postgresql:'].includes(new URL(v).protocol))
    .optional(),
});
export function parseEnvironment(raw: Record<string, string | undefined>) {
  const result = EnvironmentConfigSchema.safeParse(raw);
  if (!result.success) throw new Error('ENVIRONMENT_CONFIGURATION_INVALID');
  if (result.data.NODE_ENV === 'production' && result.data.ENABLE_DEVELOPER_PREVIEW)
    throw new Error('DEVELOPER_PREVIEW_FORBIDDEN_IN_PRODUCTION');
  if (result.data.ENABLE_EXPERIMENT_RUNTIME) {
    if (result.data.NODE_ENV === 'production')
      throw new Error('DEVELOPER_RUNTIME_FORBIDDEN_IN_PRODUCTION');
    if (!result.data.DATABASE_URL || !result.data.RUNTIME_OPERATOR_TOKEN)
      throw new Error('RUNTIME_DATABASE_AND_OPERATOR_TOKEN_REQUIRED');
  }
  if (result.data.ENABLE_DEV_HARNESS) {
    const e = result.data;
    if (
      e.NODE_ENV !== 'test' ||
      process.env.NODE_ENV !== 'test' ||
      e.ENABLE_EXPERIMENT_RUNTIME ||
      e.ENABLE_DEVELOPER_PREVIEW ||
      !e.DATABASE_URL ||
      !e.QA_ACCESS_TOKEN ||
      !e.QA_PROXY_SECRET ||
      !e.QA_FRONTEND_ORIGIN
    )
      throw new Error('ISOLATED_LOCAL_QA_CONFIGURATION_REQUIRED');
    const db = new URL(e.DATABASE_URL),
      origin = new URL(e.QA_FRONTEND_ORIGIN);
    if (
      !['127.0.0.1', 'localhost'].includes(db.hostname) ||
      !/^\/tripplanner_m4_qa(?:_[a-z0-9]+)?$/.test(db.pathname) ||
      origin.protocol !== 'http:' ||
      !/^(127\.0\.0\.1|localhost|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(
        origin.hostname,
      )
    )
      throw new Error('LOCAL_QA_DATABASE_AND_ORIGIN_REQUIRED');
  }
  return Object.freeze(result.data);
}
