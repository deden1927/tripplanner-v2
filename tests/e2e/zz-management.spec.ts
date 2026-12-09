import { mkdir, readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { qaServer } from '../qa-server.js';

const first = 'QA Identitas Alpha';
const second = 'QA Identitas Beta';

async function register(page: Page, name: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Lihat panduan' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Lanjut ke persetujuan' }).click();
  await page.getByRole('checkbox').check();
  const registerButton = page.getByRole('button', { name: 'Setuju dan lanjutkan' });
  await expect(registerButton).toBeDisabled();
  await page.getByLabel('Nama peserta').fill(name);
  await page.getByLabel('Seberapa sering Anda menggunakan AI?').selectOption('SOMETIMES');
  await registerButton.click();
  await expect(page.getByRole('button', { name: 'Mulai tugas' })).toBeVisible();
}

async function closeSession(page: Page) {
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Hentikan keikutsertaan' }).click();
  await expect(page.getByRole('heading', { name: 'Sesi dihentikan.' })).toBeVisible();
}

test('researcher manages synthetic data, preserves audit and reloads the persisted reset', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const a = await browser.newPage();
  const b = await browser.newPage();
  try {
    for (const path of ['preview', 'apply', 'cohort', 'close-qa-session']) {
      expect(
        (
          await request.post('/api/research/manage/' + path, {
            headers: { 'x-tripplanner-request': 'v2' },
            data: {},
          })
        ).status(),
      ).toBe(401);
    }
    await register(a, first);
    await a.getByRole('button', { name: 'Mulai tugas' }).click();
    await expect(
      a.getByRole('heading', { name: 'Misi: Rencanakan liburan keluarga' }),
    ).toBeVisible();
    await register(b, second);
    await closeSession(b);

    await page.goto('/research');
    const dataDir = process.env.PLAYWRIGHT_DATA_DIR ?? '.local/e2e';
    await page
      .getByLabel('Kata sandi', { exact: true })
      .fill((await readFile(dataDir + '/researcher-password.txt', 'utf8')).trim());
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    const dashboard = page.getByRole('heading', { name: 'Ringkasan eksperimen' });
    await expect(dashboard).toBeVisible();
    const tab = (name: string) =>
      page
        .getByRole('navigation', { name: 'Tabel penelitian' })
        .getByRole('button', { name, exact: true });
    const search = page.getByRole('searchbox');
    const dialog = page.getByRole('dialog');
    const cancel = dialog.getByRole('button', { name: 'Batal' });
    const confirm = dialog.getByRole('button', { name: /^(Hapus|Kecualikan)$/ });
    const status = page.getByRole('status');
    await tab('Peserta').click();
    await search.fill('identitas alpha');
    const row = () => page.getByRole('row').filter({ hasText: first });
    await expect(row()).toHaveCount(1);
    await expect(page.getByRole('row').filter({ hasText: second })).toHaveCount(0);
    const personId = await row().locator('.person-cell small').last().textContent();
    await search.fill(personId!);
    await expect(row()).toHaveCount(1);
    await row()
      .getByRole('button', { name: /Hapus data/ })
      .click();
    await expect(dialog.getByRole('alert')).toContainText('sesi aktif');
    await expect(confirm).toBeDisabled();
    await cancel.click();
    await expect(row()).toHaveCount(1);
    const closeQa = row().getByRole('button', { name: 'Tutup sesi uji', exact: true });
    await closeQa.click();
    await expect(dialog.getByRole('button', { name: 'Tutup sesi', exact: true })).toBeDisabled();
    await cancel.click();
    await expect(closeQa).toBeVisible();
    await closeQa.click();
    await dialog.getByLabel('Alasan penutupan').selectOption('QA_SESSION_ABANDONED');
    await expect(dialog).toContainText(first);
    await dialog.getByRole('button', { name: 'Tutup sesi', exact: true }).click();
    await expect(status).toContainText('Sesi uji ditutup.');
    await expect(closeQa).toHaveCount(0);
    await expect(a.getByRole('heading', { name: 'Sesi ditutup oleh peneliti.' })).toBeVisible();
    await expect(a.getByRole('button', { name: 'Hentikan keikutsertaan' })).toHaveCount(0);
    await tab('Gangguan teknis').click();
    await expect(
      page.getByRole('row').filter({ hasText: first }).getByText('Pengujian ditinggalkan'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Perbarui data' }).click();
    await search.fill('');
    await page.getByLabel('Filter peserta').selectOption(personId!);
    await tab('Peserta').click();
    await expect(row()).toHaveCount(1);
    await expect(page.getByRole('row').filter({ hasText: second })).toHaveCount(0);
    await mkdir('artifacts/ux-writing', { recursive: true });
    await page.screenshot({ path: 'artifacts/ux-writing/peserta-1440.png', fullPage: true });
    await row()
      .getByRole('button', { name: /Hapus data/ })
      .click();
    await expect(dialog).toContainText('Hapus permanen data peserta uji');
    await expect(dialog).toContainText('giliran chat');
    await expect(confirm).toBeEnabled();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: 'artifacts/ux-writing/dialog-hapus-390.png' });
    await cancel.click();
    await page.setViewportSize({ width: 1440, height: 1000 });

    await tab('Log aktivitas').click();
    const visibleEvents = page.locator('tbody tr');
    expect(await visibleEvents.count()).toBeGreaterThan(1);
    const eventLabels = () =>
      visibleEvents
        .getByRole('checkbox')
        .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label')));
    const selectedEvents = await eventLabels();
    await page.getByRole('checkbox', { name: 'Pilih semua baris yang ditampilkan' }).check();
    await expect(page.getByRole('checkbox', { name: /Pilih data/ }).first()).toBeChecked();
    await page.getByRole('button', { name: 'Hapus Terpilih' }).click();
    await expect(dialog).toContainText('yang dipilih');
    await confirm.click();
    await expect(status).toContainText('dicatat dalam riwayat pengelolaan data');
    await search.fill(first);
    // A late, rejected request from the former session can append a different log row.
    expect((await eventLabels()).some((label) => selectedEvents.includes(label))).toBe(false);
    await page.getByLabel('Tampilkan data yang dikecualikan').check();
    await expect(
      visibleEvents.filter({
        has: page.getByRole('checkbox', { name: selectedEvents[0]!, exact: true }),
      }),
    ).toContainText('Dikecualikan');
    await page.getByRole('button', { name: 'Hapus Semua' }).click();
    await expect(dialog).toContainText('di luar filter aktif');
    await cancel.click();
    await page.getByRole('button', { name: 'Hapus Semua' }).click();
    await confirm.click();
    await expect(status).toContainText('dicatat dalam riwayat pengelolaan data');
    const normal = await page.request.get('/api/research/export/participants');
    const named = await page.request.get('/api/research/export/participants?identity=named');
    expect(await normal.text()).not.toContain(first);
    expect(await named.text()).toContain(first);
    const audit = await page.request.get('/api/research/export/events?audit=true');
    expect(await audit.text()).toContain('QA_CLEANUP');
    await tab('Peserta').click();
    await row()
      .getByRole('button', { name: /Hapus data/ })
      .click();
    await confirm.click();
    await expect(row()).toHaveCount(0);
    await a.reload();
    await expect(a.getByRole('button', { name: 'Lihat panduan' })).toBeVisible();
    await search.fill(second);
    await expect(page.getByRole('row').filter({ hasText: second })).toHaveCount(1);

    await page.getByRole('button', { name: 'Kelola Data Penelitian' }).click();
    await page.getByRole('button', { name: 'Bersihkan seluruh data uji', exact: true }).click();
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Ketik HAPUS').fill('HAPUS');
    await confirm.click();
    await expect(status).toContainText('berhasil dihapus');
    await page.reload();
    await expect(dashboard).toBeVisible();
    await tab('Peserta').click();
    await expect(page.locator('tbody tr')).toHaveCount(0);
    // Keep the researcher cookie, but leave the page before Vite restarts its live-reload connection.
    await page.goto('about:blank');
    await qaServer('stop');
    await qaServer('start');
    await page.goto('/research');
    await expect(dashboard).toBeVisible();
    await tab('Peserta').click();
    await expect(page.locator('tbody tr')).toHaveCount(0);
    await page.getByRole('button', { name: 'Kelola Data Penelitian' }).click();
    await page.getByRole('button', { name: 'Buat gelombang uji baru', exact: true }).click();
    await dialog.getByRole('button', { name: 'Buat gelombang', exact: true }).click();
    await expect(status).toContainText('30 slot seimbang');
    await register(a, 'QA Cohort Baru');
    await closeSession(a);
    await page.getByRole('button', { name: 'Perbarui data' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'QA Cohort Baru' })).toHaveCount(1);
  } finally {
    await a.close();
    await b.close();
  }
});
