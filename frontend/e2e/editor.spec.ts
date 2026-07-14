import { test, expect } from '@playwright/test';

test('キーボードでノードを追加し編集できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible();

  // ルートを選択して子を追加 → 即編集
  await page.getByText('new-project').click();
  await page.keyboard.press('Tab');
  await page.keyboard.type('新しい観点');
  await page.keyboard.press('Enter');
  await expect(page.getByText('新しい観点')).toBeVisible();

  // ショートカット参照が開く
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});
