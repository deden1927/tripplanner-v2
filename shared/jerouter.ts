import { z } from 'zod';

export const jeRouterUrl = 'https://je.jerouter.web.id/v1';
export const recommendedRouterModel = 'qwen3.8-27b';
export const routerModel = z
  .string()
  .min(1)
  .max(144)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/);
export const routerOptions = z.strictObject({
  model_id: routerModel,
  temperature: z.number().min(0).max(1),
  max_output_tokens: z.number().int().min(256).max(16384),
  timeout_ms: z.number().int().min(1000).max(120000),
});
export const routerDefaults: z.infer<typeof routerOptions> = {
  model_id: recommendedRouterModel,
  temperature: 0.2,
  max_output_tokens: 4096,
  timeout_ms: 120000,
};
export const routerScenario = z.enum(['S1', 'S2', 'S3']);
export const routerErrors: Record<string, string> = {
  AI_ACTIVE_SESSIONS:
    'Masih ada sesi peserta aktif. Selesaikan atau hentikan sesi tersebut sebelum mengubah pengaturan AI.',
  JEROUTER_KEY_MISSING: 'API Key JE Router belum dikonfigurasi. Silakan buka Pengaturan AI.',
  JEROUTER_AUTH_FAILED: 'API Key tidak valid atau tidak memiliki izin.',
  JEROUTER_ACCESS_DENIED: 'Akses ke layanan ditolak.',
  JEROUTER_RATE_LIMIT: 'Kuota atau batas penggunaan API tercapai.',
  JEROUTER_QUOTA: 'Kuota atau saldo JE Router tidak mencukupi.',
  JEROUTER_TIMEOUT: 'JE Router tidak merespons dalam batas waktu.',
  JEROUTER_NETWORK: 'Koneksi ke JE Router gagal. Coba lagi.',
  JEROUTER_MODEL_MISSING: 'Model tersebut tidak tersedia untuk API Key ini.',
  JEROUTER_TOOLS_UNSUPPORTED: 'Chat tersedia, Agent-led belum kompatibel dengan respons model ini.',
  JEROUTER_INVALID_TOOL: 'Tindakan AI gagal diperiksa. Coba ulangi permintaan.',
  JEROUTER_INVALID_RESPONSE: 'Respons JE Router tidak dapat dibaca.',
  JEROUTER_OUTPUT_LIMIT:
    'Respons model terpotong. Coba tambah batas keluaran atau gunakan permintaan yang lebih singkat.',
  JEROUTER_PARAMETERS:
    'Model menolak konfigurasi inferensi ini. Periksa pilihan model dan batas keluaran.',
  JEROUTER_SERVICE: 'JE Router sedang mengalami gangguan. Silakan coba kembali.',
  JEROUTER_SECRET_STORAGE: 'Penyimpanan kunci JE Router tidak dapat diakses.',
  JEROUTER_SECURE_ORIGIN: 'Kelola API Key dari dashboard di komputer ini atau melalui HTTPS.',
  JEROUTER_QA_RATE_LIMIT: 'Batas uji JE Router tercapai. Coba lagi dalam satu menit.',
  JEROUTER_DRAFT_EXPIRED: 'Uji kunci baru lagi sebelum menyimpan. Masa uji kunci sudah berakhir.',
};
