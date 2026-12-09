import { mkdir, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import {
  ScenarioEnvelopeSchema,
  PublicScenarioSchema,
  TripPlanSchema,
  ConfigurationEnvelopeSchema,
  ValidationResultSchema,
  EventEnvelopeSchema,
  BrowserCommandIntentSchema,
} from '../packages/shared-contracts/src/index.js';

const schemas = {
  scenario: ScenarioEnvelopeSchema,
  'public-scenario': PublicScenarioSchema,
  plan: TripPlanSchema,
  'research-configuration': ConfigurationEnvelopeSchema,
  'validation-result': ValidationResultSchema,
  'future-event': EventEnvelopeSchema,
  'future-command-intent': BrowserCommandIntentSchema,
};
await mkdir('packages/shared-contracts/json-schema', { recursive: true });
for (const [name, schema] of Object.entries(schemas)) {
  await writeFile(
    `packages/shared-contracts/json-schema/${name}.schema.json`,
    JSON.stringify(z.toJSONSchema(schema), null, 2) + '\n',
  );
}
console.log('Generated seven JSON Schemas from executable Zod contracts.');
