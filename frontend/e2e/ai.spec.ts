import { test, expect } from '@playwright/test';
import { rm } from 'node:fs/promises';
import path from 'node:path';

test.beforeEach(async () => {
  await rm(path.join(process.cwd(), 'data', 'mindmap.json'), { force: true });
});

test('Mod+K → 提案 → ステージング → 確定', async ({ page }) => {
  // /api/ai をモック（claude -p を呼ばない）
  await page.route('**/api/ai', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ suggestions: [{ text: 'AI提案項目' }] }),
    });
  });

  await page.goto('/');
  // dev サーバの初回コンパイルが 5s を超えることがあるため初期表示は余裕を持って待つ
  await expect(page.getByText('new-project')).toBeVisible({ timeout: 20_000 });
  await page.getByText('new-project').click();

  // パレットを開いて先頭項目（提案）を Enter で実行
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await expect(page.getByRole('dialog')).toContainText('次に決める内容を提案');
  await page.keyboard.press('Enter');

  // ステージングされたノードとバナー
  await expect(page.getByText('AI提案項目')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('確定');

  // 確定
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
  await expect(page.getByText('AI提案項目')).toBeVisible();
});
