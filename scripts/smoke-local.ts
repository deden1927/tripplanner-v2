import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const url = 'http://127.0.0.1:5175';
const health = (await fetch(url + '/api/health').then((r) => r.json())) as {
  provider: string;
  gemini_configured: boolean;
};
if (health.provider !== 'GEMINI' || health.gemini_configured)
  throw new Error('MISSING_KEY_REAL_PROVIDER_QA_ONLY');
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
});
await mkdir('artifacts/screenshots', { recursive: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.name));
const records: Record<string, unknown>[] = [];
try {
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Satu perjalanan.' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `artifacts/screenshots/home-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Kenali cara kerjanya' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Lanjut ke persetujuan' }).click();
  await page.getByLabel('Nama Peserta').fill('Peserta Fiktif Smoke Lokal');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Setuju dan mulai sesi' }).click();
  for (let period = 1; period <= 3; period++) {
    await page.getByRole('button', { name: 'Mulai tugas' }).click();
    await expect(page.getByRole('heading', { name: 'Rancang perjalanan keluarga.' })).toBeVisible();
    const c = await page.getByRole('button', { name: 'Lanjutkan AI', exact: true }).isVisible(),
      b = await page.getByRole('heading', { name: 'Diskusikan pilihan.' }).isVisible();
    if (c) await page.getByRole('button', { name: 'Lanjutkan AI', exact: true }).click();
    if (c || b) {
      await page.getByLabel('Pesan untuk AI').fill('Bantu memilih transport dari katalog.');
      await page.getByRole('button', { name: 'Kirim pesan' }).click();
      await expect(
        page.locator('.ai').filter({ hasText: 'Gemini belum dikonfigurasi.' }),
      ).toBeVisible();
      if (c) await page.getByRole('button', { name: 'Ambil alih', exact: true }).click();
      records.push({
        mode: c ? 'C' : 'B',
        provider: 'GEMINI',
        key_missing_error: 'PASS',
        fake_answer: false,
        live_request: 'NOT_RUN',
      });
    }
    await page
      .locator('.option')
      .first()
      .getByRole('button', { name: 'Pilih opsi', exact: true })
      .click();
    await expect(page.locator('.option.selected')).toHaveCount(1);
    await page.getByRole('button', { name: 'Selesaikan rencana', exact: false }).first().click();
    await page.getByRole('button', { name: 'Ya, selesaikan rencana' }).click();
    await expect(
      page.getByRole('heading', { name: 'Hasil pertama telah disimpan.' }),
    ).toBeVisible();
    if (c || b)
      await expect(
        page.getByText('Hasil utama ditandai hilang karena gangguan teknis.', { exact: false }),
      ).toBeVisible();
    await page.getByRole('button', { name: 'Lewati koreksi' }).click();
    await page.getByRole('button', { name: 'Tidak bersedia menjawab' }).click();
  }
  await page.getByRole('button', { name: 'Lewati tanggapan' }).click();
  await expect(
    page.getByRole('heading', { name: 'Terima kasih, sesi telah selesai.' }),
  ).toBeVisible();
  records.push({
    participant_flow: 'PASS',
    scope: 'DEVELOPMENT_QA',
    real_provider_without_key: true,
    live_b_c: 'NOT_RUN',
  });
  const ownToken = await page.evaluate(() => sessionStorage.getItem('v2-token'));
  const own = await (
    await page.request.get(url + '/api/state?client_id=' + crypto.randomUUID(), {
      headers: { Authorization: 'Bearer ' + ownToken },
    })
  ).json();
  await page.goto(url + '/research');
  await page
    .getByLabel('Kata sandi', { exact: true })
    .fill((await readFile('.local/tripplanner-v2/researcher-password.txt', 'utf8')).trim());
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pantau sesi penelitian.' })).toBeVisible();
  const response = await page.request.get(url + '/api/research/data');
  const data = await response.json();
  expect(
    data.results.some(
      (r: { outcome_classification: string }) => r.outcome_classification === 'TECHNICAL_MISSING',
    ),
  ).toBe(true);
  const ownTurns = new Set(
    data.turns
      .filter((t: { session_id: string }) => t.session_id === own.session_id)
      .map((t: { turn_id: string }) => t.turn_id),
  );
  expect(
    data.exchanges.filter(
      (e: { status: string; turn_id: string }) => e.status === 'FAILED' && ownTurns.has(e.turn_id),
    ),
  ).toHaveLength(2);
  expect(errors).toHaveLength(0);
  records.push({
    researcher_flow: 'PASS',
    captured_failed_exchanges: 2,
    browser_errors: errors.length,
  });
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await writeFile(
    'artifacts/local-real-missing-key-smoke.json',
    JSON.stringify(
      {
        at: new Date().toISOString(),
        url,
        health,
        records,
        scope: 'QA_ONLY',
        live_gemini: 'NOT_RUN',
      },
      null,
      2,
    ),
  );
  console.log('LOCAL_REAL_PROVIDER_MISSING_KEY_SMOKE_PASS — no live Gemini claim');
} finally {
  await browser.close();
}
