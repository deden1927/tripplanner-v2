import { test, expect } from '@playwright/test';
test('refresh and offline reconnect preserve committed plan and deadline; other document remains read-only', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Lihat panduan' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Lanjut ke persetujuan' }).click();
  await page.getByLabel('Nama peserta').fill('Peserta Fiktif Koneksi');
  await page.getByLabel('Seberapa sering Anda menggunakan AI?').selectOption('SOMETIMES');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Setuju dan lanjutkan' }).click();
  await page.getByRole('button', { name: 'Mulai tugas' }).click();
  await page
    .locator('.option')
    .first()
    .getByRole('button', { name: 'Pilih opsi', exact: true })
    .click();
  await expect(page.locator('.option.selected')).toHaveCount(1);
  const auth = await page.evaluate(() => sessionStorage.getItem('v2-token'));
  const state = async () => {
    const response = await page.request.get('/api/state?client_id=' + crypto.randomUUID(), {
      headers: { Authorization: 'Bearer ' + auth },
    });
    return response.json();
  };
  const before = await state();
  await context.setOffline(true);
  await page.waitForTimeout(250);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Ambil kontrol sesi', exact: true })).toBeVisible();
  await expect(
    page.locator('.option').first().getByRole('button', { name: 'Sudah dipilih' }),
  ).toBeDisabled();
  await expect
    .poll(
      async () => {
        const button = page.getByRole('button', { name: 'Ambil kontrol sesi', exact: true });
        if (await button.isVisible()) await button.click();
        return button.isVisible();
      },
      { timeout: 25000, intervals: [1000, 1500] },
    )
    .toBe(false);
  const after = await state();
  expect(after.state_hash).toBe(before.state_hash);
  expect(after.plan.revision).toBe(before.plan.revision);
  expect(
    after.trials.find((t: { trial_id: string }) => t.trial_id === after.current_trial_id)
      .deadline_at,
  ).toBe(
    before.trials.find((t: { trial_id: string }) => t.trial_id === before.current_trial_id)
      .deadline_at,
  );
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Hentikan keikutsertaan' }).click();
  await expect(page.getByRole('heading', { name: 'Sesi dihentikan.' })).toBeVisible();
});
