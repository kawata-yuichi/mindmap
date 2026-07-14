import { test, expect } from '@playwright/test';
import { rm, readFile } from 'node:fs/promises';
import path from 'node:path';

const EXPORT_DIR = path.join(process.cwd(), 'e2e', '.artifacts');
const OUT = path.join(EXPORT_DIR, 'requirements.md');

test.beforeEach(async () => {
  await rm(path.join(process.cwd(), 'data', 'mindmap.json'), { force: true });
  await rm(OUT, { force: true });
});

test('Cmd+E で requirements.md を出力できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible({ timeout: 20_000 });

  await page.getByText('new-project').click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+e' : 'Control+e');

  // 出力バナーが表示される
  await expect(page.getByRole('status')).toContainText('requirements.md');

  // ファイルが書き出され、シードのカテゴリを含む
  const md = await readFile(OUT, 'utf-8');
  expect(md).toContain('# 要件定義: new-project');
  expect(md).toContain('## 非機能要件');
});
