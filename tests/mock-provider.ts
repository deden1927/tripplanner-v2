import type { Provider, Config } from '../backend/gemini.js';
// Dependency injection for automated QA only. Never selected by missing credentials.
export function testProvider(config: Config): Provider {
  if (config.env.NODE_ENV !== 'test' || config.publicConfig.provider !== 'TEST_ONLY_MOCK')
    throw new Error('TEST_ONLY_MOCK_REQUIRED');
  return {
    async generate(contents, system, signal) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 50);
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(new Error('AUTHORITY_REVOKED'));
          },
          { once: true },
        );
      });
      const last = contents.at(-1)?.parts ?? [];
      const match = /Tugas: (.*)\. Rencana awal: (.*)$/s.exec(system);
      if (!match) throw new Error('MOCK_CONTEXT');
      const scenario = JSON.parse(match[1]!);
      if (last.some((p) => p.functionResponse))
        return {
          content: {
            role: 'model',
            parts: [
              {
                functionCall: {
                  id: 'answer',
                  name: 'respond_to_participant',
                  args: {
                    message:
                      'Silakan periksa usulan dan rincian katalog sebelum menyelesaikan rencana.',
                    option_ids: [scenario.slots[0].option_ids[0]],
                  },
                },
              },
            ],
          },
          modelVersion: 'TEST_ONLY_MOCK',
          usage: {},
        };
      const slot = scenario.slots[0];
      return {
        content: {
          role: 'model',
          parts: [
            {
              functionCall: {
                id: 'selection',
                name: 'select_transport',
                args: { slot_id: slot.slot_id, option_id: slot.option_ids[0] },
              },
            },
          ],
        },
        modelVersion: 'TEST_ONLY_MOCK',
        usage: {},
      };
    },
  };
}
