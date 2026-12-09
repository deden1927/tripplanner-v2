import { z } from 'zod';
export const PROMPT_VERSION = 'tripplanner-gemini-v2-prompt-2';
export const TOOL_VERSION = 'tripplanner-tools-v2-2';
export const INSTRUMENT_VERSION = 'raw-tlx-draft-id-v2-1';
export const Common = z.object({
  command_id: z.uuid(),
  client_id: z.uuid(),
  writer_epoch: z.uuid(),
  expected_session_revision: z.number().int().nonnegative(),
});
export const EnrollSchema = z.strictObject({
  participant_name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .transform((name) => name.normalize('NFC').replace(/\s+/gu, ' ')),
  command_id: z.uuid(),
  client_id: z.uuid(),
  tutorial_completed: z.literal(true),
  consent: z.literal(true),
  adult: z.literal(true),
  understands_human_final: z.literal(true),
  ai_experience: z.enum(['NEVER', 'SOMETIMES', 'OFTEN']),
  network_consent: z.literal(true),
});
export const TlxFields = [
  'mental',
  'physical',
  'temporal',
  'performance',
  'effort',
  'frustration',
] as const;
export const TlxSchema = z
  .strictObject({
    status: z.enum(['COMPLETE', 'REFUSED']),
    answers: z
      .strictObject({
        mental: z.number().int().min(0).max(100),
        physical: z.number().int().min(0).max(100),
        temporal: z.number().int().min(0).max(100),
        performance: z.number().int().min(0).max(100),
        effort: z.number().int().min(0).max(100),
        frustration: z.number().int().min(0).max(100),
      })
      .nullable(),
  })
  .refine((v) => (v.status === 'COMPLETE') === (v.answers !== null));
export const QualitativeSchema = z
  .strictObject({
    status: z.enum(['COMPLETE', 'REFUSED']),
    answers: z.array(z.string().trim().max(2000)).length(6),
  })
  .refine((v) => v.status === 'REFUSED' || v.answers.every((x) => x.length > 0));
export const QualitativeQuestions = [
  'Bagaimana kemudahan Anda menyusun rencana pada setiap mode? Apa yang memengaruhinya?',
  'Bagaimana usaha yang Anda perlukan pada setiap mode?',
  'Seberapa yakin Anda terhadap rencana dari setiap mode? Apa yang memengaruhi keyakinan Anda?',
  'Bagian mana dari saran atau tindakan AI yang Anda periksa, jika ada? Mengapa?',
  'Apa yang Anda amati tentang ketepatan saran atau tindakan AI? Bagaimana Anda menanggapinya?',
  'Jika Anda menyusun perjalanan serupa, mode mana yang akan Anda pilih? Mengapa?',
];
export const TlxLabels = [
  ['mental', 'Mental Demand', 'Tuntutan mental'],
  ['physical', 'Physical Demand', 'Tuntutan fisik'],
  ['temporal', 'Temporal Demand', 'Tekanan waktu'],
  ['performance', 'Performance', 'Penilaian kinerja'],
  ['effort', 'Effort', 'Usaha'],
  ['frustration', 'Frustration', 'Frustrasi'],
] as const;
export function rawTlx(answers: NonNullable<z.infer<typeof TlxSchema>['answers']>) {
  return TlxFields.reduce((n, k) => n + answers[k], 0) / 6;
}
