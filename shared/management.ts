import { z } from 'zod';

export const managed = {
  participants: { label: 'Peserta', key: 'participant_id' },
  results: { label: 'Hasil tugas', key: 'trial_id' },
  tlx: { label: 'NASA-TLX', key: 'response_id' },
  events: { label: 'Log aktivitas', key: 'event_id' },
  turns: { label: 'Percakapan AI', key: 'turn_id' },
  qualitative: { label: 'Kuesioner akhir', key: 'response_id' },
  recovery: { label: 'Hasil perbaikan', key: 'attempt_id' },
} as const;
export type Category = keyof typeof managed;
export const Selection = z.discriminatedUnion('scope', [
  z.strictObject({
    category: z.enum(Object.keys(managed) as [Category, ...Category[]]),
    scope: z.literal('selected'),
    ids: z.array(z.uuid()).min(1).max(5000),
  }),
  z.strictObject({
    category: z.enum(Object.keys(managed) as [Category, ...Category[]]),
    scope: z.literal('category'),
  }),
  z.strictObject({ category: z.literal('participants'), scope: z.literal('all-qa') }),
]);
export type Selection = z.infer<typeof Selection>;
export const managementReasons = {
  QA_CLEANUP: 'Pembersihan data uji',
  TECHNICAL_ISSUE: 'Gangguan teknis tercatat',
  DUPLICATE_TEST: 'Data uji duplikat',
  WITHDRAWAL_REVIEW: 'Penarikan peserta atau kebijakan retensi',
  DATA_QUALITY: 'Peninjauan kualitas data',
} as const;
export const Reason = z.enum(
  Object.keys(managementReasons) as [
    keyof typeof managementReasons,
    ...(keyof typeof managementReasons)[],
  ],
);
export const Confirmation = z.strictObject({
  selection: Selection,
  preview_hash: z.string().regex(/^[a-f0-9]{64}$/),
  reason: Reason,
  confirmation: z.string().max(20).optional(),
});
export const closedStages = [
  'COMPLETE',
  'WITHDRAWN',
  'CLOSED_TECHNICAL',
  'CLOSED_NO_CONSENT',
  'CLOSED_INELIGIBLE',
];
export const qaScopes = ['DEVELOPMENT_QA', 'AUTOMATED_QA'] as const;
export const qaClosureReasons = {
  QA_SESSION_ABANDONED: 'Pengujian ditinggalkan',
  QA_SESSION_TECHNICAL_ISSUE: 'Gangguan teknis',
} as const;
export const CloseQaSession = z.strictObject({
  participant_id: z.uuid(),
  reason: z.enum(
    Object.keys(qaClosureReasons) as [
      keyof typeof qaClosureReasons,
      ...(keyof typeof qaClosureReasons)[],
    ],
  ),
});
