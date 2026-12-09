import { mkdir, writeFile } from 'node:fs/promises';
import { configuration } from '../backend/config.js';
import { geminiConnection, safeError } from '../backend/gemini.js';
const config = configuration();
await mkdir('artifacts', { recursive: true });
let result: Record<string, unknown> = {
  at: new Date().toISOString(),
  model: config.publicConfig.model_id,
  provider: 'GEMINI',
  status: 'NOT_RUN',
  reason: 'GEMINI_KEY_MISSING',
  b_multiturn: 'NOT_VERIFIED',
  c_tool_commit: 'NOT_VERIFIED',
  live_factuality: 'NOT_VERIFIED',
};
if (config.env.GEMINI_API_KEY) {
  try {
    const model = await geminiConnection(config);
    result = {
      ...result,
      status: 'MODEL_LOOKUP_PASS_ONLY',
      reason: null,
      returned_model: model.name ?? null,
      live_conversation: 'NOT_RUN',
      note: 'Model lookup is not evidence of live B/C correctness. Run participant B and C smoke with this exact model before any human pilot.',
    };
  } catch (error) {
    result = { ...result, status: 'FAIL', reason: safeError(error) };
  }
}
await writeFile('artifacts/gemini-live-check.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
