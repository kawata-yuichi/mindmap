import { test, expect } from '@playwright/test';
import { rm } from 'node:fs/promises';
import path from 'node:path';

test.beforeEach(async () => {
  await rm(path.join(process.cwd(), 'data', 'mindmap.json'), { force: true });
});

test('Cmd+E で requirements.md をダウンロードできる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible({ timeout: 20_000 });

  await page.getByText('new-project').click();

  // Cmd/Ctrl+E でブラウザダウンロードが発火する
  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+e' : 'Control+e');
  const download = await downloadPromise;

  // ダウンロードバナーが表示される
  await expect(page.getByRole('status')).toContainText('requirements.md');

  // ファイル名と中身（シードのカテゴリ）を検証
  expect(download.suggestedFilename()).toBe('requirements.md');
  const stream = await download.createReadStream();
  const md = (await streamToString(stream)).toString();
  expect(md).toContain('# 要件定義: new-project');
  expect(md).toContain('## 非機能要件');
});

async function streamToString(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf-8');
}
