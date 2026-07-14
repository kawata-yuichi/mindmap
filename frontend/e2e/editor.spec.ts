import { test, expect } from '@playwright/test';
import { rm } from 'node:fs/promises';
import path from 'node:path';

// 各テスト前に作業ファイルを削除し、初期テンプレート（root: new-project）から開始する。
// 自動保存で残った data/mindmap.json による多重ノード生成を防ぎ、再実行を冪等にする。
test.beforeEach(async () => {
  await rm(path.join(process.cwd(), 'data', 'mindmap.json'), { force: true });
});

test('キーボードでノードを追加し編集できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('new-project')).toBeVisible({ timeout: 20_000 });

  // ルートを選択して子を追加 → 即編集
  await page.getByText('new-project').click();
  await page.keyboard.press('Tab');
  // 追加された子ノードの編集用 input が表示・フォーカスされるのを待ってから入力する
  // （フォーカスは useEffect で非同期に当たるため、待たずに打鍵すると入力が失われる）。
  const editInput = page.getByRole('textbox');
  await expect(editInput).toBeVisible();
  await editInput.fill('新しい観点');
  await page.keyboard.press('Enter');
  await expect(page.getByText('新しい観点')).toBeVisible();

  // ショートカット参照が開く
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});
