import { test, expect, type Page } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
async function snapshot(page: Page, name: string) {
  await assertFit(page);
  await mkdir('artifacts/ux-writing', { recursive: true });
  await page.screenshot({
    path: `artifacts/ux-writing/${name}-${page.viewportSize()!.width}.png`,
    fullPage: true,
  });
}
async function enter(page: Page) {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Rencanakan liburan keluarga dalam tiga cara.' }),
  ).toBeVisible();
  await snapshot(page, 'beranda');
  if (page.viewportSize()?.width === 390)
    await page.getByRole('button', { name: 'Lihat panduan' }).tap();
  else await page.getByRole('button', { name: 'Lihat panduan' }).click();
  if (page.viewportSize()?.width === 820) await snapshot(page, 'panduan');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Lanjut ke persetujuan' }).click();
  const experience = page.getByLabel('Seberapa sering Anda menggunakan AI?');
  await expect(experience).toHaveValue('');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  if (page.viewportSize()?.width === 390) await snapshot(page, 'persetujuan');
  await page.getByLabel('Nama peserta').fill('Peserta Fiktif Alur Penuh');
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: 'Setuju dan lanjutkan' })).toBeDisabled();
  await experience.selectOption('SOMETIMES');
  await page.getByRole('button', { name: 'Setuju dan lanjutkan' }).click();
  await expect(page.getByRole('button', { name: 'Mulai tugas' })).toBeVisible();
}
async function assertFit(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
for (const width of [390, 820, 1440])
  test(`full participant A/B/C, optional recovery then TLX and qualitative at ${width}px — TEST_ONLY_MOCK`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await enter(page);
    for (let period = 1; period <= 3; period++) {
      if (width === 390 && period === 1) await snapshot(page, 'pengantar-tugas');
      await page.getByRole('button', { name: 'Mulai tugas' }).click();
      await expect(
        page.getByRole('heading', { name: 'Misi: Rencanakan liburan keluarga' }),
      ).toBeVisible();
      await assertFit(page);
      await expect(page.locator('.brief li')).toHaveCount(5);
      await expect(page.locator('.brief')).toContainText('Hindari segmen transportasi');
      await expect(page.locator('.brief')).toContainText('Rp9.000.000');
      await expect(page.locator('.brief')).toContainText('pukul 18.00');
      await expect(page.locator('.option h3').first()).not.toContainText(/fiktif|out-day|safe/i);
      const isC = await page.getByRole('button', { name: 'Lanjutkan AI', exact: true }).isVisible();
      const isB = await page.getByRole('button', { name: 'Kirim pesan', exact: true }).isVisible();
      if (isC) await page.getByRole('button', { name: 'Lanjutkan AI', exact: true }).click();
      if (isB || isC) {
        const catalogNames = await page.locator('.option h3').allTextContents();
        await page
          .getByLabel(isC ? 'Arahan untuk AI' : 'Pesan untuk AI')
          .fill('Bantu memilih transport dari katalog.');
        await page.getByRole('button', { name: isC ? 'Kirim arahan' : 'Kirim pesan' }).click();
        await expect(
          page.locator('.ai').filter({
            hasText: 'Silakan periksa usulan dan rincian katalog sebelum menyelesaikan rencana.',
          }),
        ).toBeVisible();
        expect(catalogNames).toContain(await page.locator('.fact-chip b').first().textContent());
        if (isB)
          await page.getByRole('button', { name: 'Terima saran', exact: true }).first().click();
        if (isC) {
          await page.getByRole('button', { name: 'Jeda AI', exact: true }).click();
          await expect(page.getByText('AI sedang dijeda.', { exact: true })).toBeVisible();
        }
      }
      if (width === 390) await snapshot(page, isC ? 'misi-c' : isB ? 'misi-b' : 'misi-a');
      for (const tab of ['Penginapan', 'Kegiatan wisata', 'Makanan']) {
        await page.getByRole('button', { name: tab, exact: true }).click();
        if (width === 390 && period === 1) {
          await snapshot(page, tab.toLowerCase().replaceAll(' ', '-'));
        }
        const slots = page.locator('.slot');
        for (let i = 0; i < (await slots.count()); i++) {
          const choice = slots.nth(i).locator('.option').first();
          await choice.getByRole('button', { name: 'Pilih opsi', exact: true }).click();
          await expect(choice.getByRole('button', { name: 'Sudah dipilih' })).toBeVisible();
        }
      }
      if (width === 390 && period === 1) {
        await page.getByRole('button', { name: 'Anggaran', exact: true }).click();
        await snapshot(page, 'anggaran');
      }
      await page.getByRole('button', { name: 'Tinjau rencana', exact: true }).click();
      await assertFit(page);
      if (period === 2) await snapshot(page, 'tinjau-rencana');
      await page.getByRole('button', { name: 'Kirim rencana', exact: true }).first().click();
      if (period === 2 && width === 390) await snapshot(page, 'konfirmasi-kirim');
      await page.getByRole('button', { name: 'Ya, kirim rencana' }).click();
      await expect(page.getByRole('heading', { name: 'Hasil pemeriksaan rencana' })).toBeVisible();
      if (period === 1) {
        if (width === 390) await snapshot(page, 'hasil-pemeriksaan');
        await page.getByRole('button', { name: 'Perbaiki rencana' }).click();
        await page.getByRole('button', { name: 'Periksa perbaikan' }).click();
        await expect(
          page.getByText('Percobaan yang digunakan: 1/2.', { exact: false }),
        ).toBeVisible();
        if (width === 390) await snapshot(page, 'perbaikan');
        await page.getByRole('button', { name: 'Akhiri perbaikan' }).click();
      } else await page.getByRole('button', { name: 'Lewati perbaikan' }).click();
      await expect(
        page.getByRole('heading', { name: 'Bagaimana pengalaman Anda mengerjakan tugas tadi?' }),
      ).toBeVisible();
      if (period === 1 && width === 390) await snapshot(page, 'nasa-tlx');
      for (const [i, label] of [
        'Mental Demand',
        'Physical Demand',
        'Temporal Demand',
        'Performance',
        'Effort',
        'Frustration',
      ].entries())
        await page
          .getByRole('spinbutton', { name: label, exact: true })
          .fill(String(i === 3 ? 100 : (i + 1) * 10));
      await page.getByRole('button', { name: 'Simpan jawaban dan lanjutkan' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Kuesioner akhir' })).toBeVisible();
    if (width === 390) await snapshot(page, 'kuesioner-akhir');
    const areas = page.locator('textarea');
    for (let i = 0; i < 6; i++)
      await areas.nth(i).fill('Jawaban QA sintetis, bukan respons peserta penelitian.');
    await page.getByRole('button', { name: 'Kirim jawaban dan selesai' }).click();
    await expect(
      page.getByRole('heading', { name: 'Terima kasih telah mengikuti uji coba' }),
    ).toBeVisible();
    await assertFit(page);
    if (width === 390) await snapshot(page, 'sesi-selesai');
  });
test('researcher authentication, six actual CSV exports and private source protection', async ({
  page,
  request,
}) => {
  expect((await request.get('/api/research/data')).status()).toBe(401);
  expect((await request.get('/api/research/ai')).status()).toBe(401);
  for (const path of ['models', 'key/delete', 'key/draft/discard']) {
    expect(
      (
        await request.post('/api/research/ai/jerouter/' + path, {
          headers: { 'x-tripplanner-request': 'v2' },
          data: {},
        })
      ).status(),
    ).toBe(401);
  }
  expect(
    (
      await request.post('/api/research/ai/settings', {
        headers: { 'x-tripplanner-request': 'v2' },
        data: { provider: 'ollama' },
      })
    ).status(),
  ).toBe(401);
  expect((await request.get('/api/research/export/participants')).status()).toBe(401);
  for (const url of [
    '/@fs/D:/Mata%20Kuliah%20S2/IMK/Human%20AI%20Task%20Delegation/tripplanner-v2/.env',
    '/../backend/service.ts',
    '/core/scenarios/drafts/S1.json',
  ])
    expect((await request.get(url)).status()).toBeGreaterThanOrEqual(400);
  await page.goto('/research');
  await page
    .getByLabel('Kata sandi', { exact: true })
    .fill(
      (
        await readFile(
          `${process.env.PLAYWRIGHT_DATA_DIR ?? '.local/e2e'}/researcher-password.txt`,
          'utf8',
        )
      ).trim(),
    );
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ringkasan eksperimen' })).toBeVisible();
  await page.getByRole('button', { name: 'Pengaturan AI', exact: true }).click();
  await expect(page.getByRole('radio', { name: /Google Gemini/ })).toBeChecked();
  await page.getByRole('radio', { name: /Ollama/ }).check();
  await expect(page.getByRole('button', { name: 'Uji Agent', exact: true })).toBeVisible();
  await expect(page.locator('.ai-settings')).toContainText('qwen3.5:4b-q4_K_M');
  await page.getByRole('radio', { name: /JE Router/ }).check();
  await expect(page.locator('.jerouter-settings')).toContainText('https://je.jerouter.web.id/v1');
  const routerKey = page.getByLabel('API Key JE Router', { exact: true });
  await expect(routerKey).toHaveAttribute('type', 'password');
  const missingKey = await page.request.post('/api/research/ai/jerouter/models', {
    headers: { 'x-tripplanner-request': 'v2' },
    data: {},
  });
  expect(await missingKey.json()).toEqual({ code: 'JEROUTER_KEY_MISSING' });
  await page.route('**/api/research/ai/jerouter/models', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ api_key: 'fixture-key-automatic-browser' });
    await route.fulfill({
      json: {
        status: 'JEROUTER_CONNECTED',
        draft_ready: true,
        models: [{ id: 'qwen3.8-27b' }, { id: 'fixture-extra-model' }],
      },
    });
  });
  await routerKey.fill('fixture-key-automatic-browser');
  await page.getByRole('button', { name: 'Ambil Daftar Model' }).click();
  await expect(routerKey).toHaveValue('');
  await expect(page.getByText('Koneksi JE Router berhasil.')).toBeVisible();
  await page.getByLabel('Cari model').fill('fixture-extra');
  const model = page.getByRole('combobox', { name: 'Model', exact: true });
  await model.selectOption('fixture-extra-model');
  await expect(model).toHaveValue('fixture-extra-model');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    'fixture-key-automatic-browser',
  );
  expect(await page.request.get('/api/research/ai').then((r) => r.text())).not.toContain(
    'GEMINI_API_KEY',
  );
  await page.getByRole('button', { name: 'Pengaturan AI', exact: true }).click();
  for (const name of ['participants', 'trial_results', 'tlx', 'events', 'chat', 'qualitative']) {
    const response = await page.request.get('/api/research/export/' + name);
    expect(response.status()).toBe(200);
    const csv = await response.text();
    expect(csv).toContain('DEVELOPMENT_QA_ONLY');
    expect(csv).toContain('study_configurations');
    expect(csv).not.toContain('GEMINI_API_KEY');
  }
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await snapshot(page, 'ringkasan-eksperimen');
  }
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  expect((await page.request.get('/api/research/data')).status()).toBe(401);
});
