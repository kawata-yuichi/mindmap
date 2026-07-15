import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TemplateTab } from './TemplateTab';
import { getTemplate } from '@/lib/storage/template';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('TemplateTab', () => {
  it('トップレベル項目のテキストを編集して保存すると反映される', async () => {
    render(<TemplateTab />);
    const first = screen.getAllByLabelText('項目テキスト')[0];
    await userEvent.clear(first);
    await userEvent.type(first, '編集済みカテゴリ');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getTemplate()[0].text).toBe('編集済みカテゴリ');
  });

  it('＋カテゴリ追加で件数が増える', async () => {
    render(<TemplateTab />);
    const before = screen.getAllByLabelText('項目テキスト').length;
    await userEvent.click(screen.getByRole('button', { name: '＋カテゴリ追加' }));
    expect(screen.getAllByLabelText('項目テキスト').length).toBe(before + 1);
  });

  it('既定に戻すと DEFAULT_TEMPLATE の件数へ', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getByRole('button', { name: '＋カテゴリ追加' }));
    await userEvent.click(screen.getByRole('button', { name: '既定に戻す' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getTemplate().length).toBe(DEFAULT_TEMPLATE.length);
  });

  it('入れ子項目を編集すると正しいパスに反映される', async () => {
    render(<TemplateTab />);
    const inputs = screen.getAllByLabelText('項目テキスト');
    // inputs: [0]=基本情報, [1]=目的, [2]=背景, [3]=スコープ, ...
    await userEvent.clear(inputs[1]);
    await userEvent.type(inputs[1], '目的(編集)');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    const saved = getTemplate();
    expect(saved[0].children![0].text).toBe('目的(編集)');
    expect(saved[0].children![1].text).toBe('背景');
    expect(saved[1].text).toBe('スコープ');
  });

  it('入れ子項目を削除するとその子だけが除去される', async () => {
    render(<TemplateTab />);
    const before = getTemplate()[0].children!.length;
    const deleteButtons = screen.getAllByLabelText('削除');
    // deleteButtons: [0]=基本情報, [1]=目的, [2]=背景, [3]=スコープ, ...
    await userEvent.click(deleteButtons[1]);
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    const saved = getTemplate();
    expect(saved[0].children!.length).toBe(before - 1);
    expect(saved[0].children![0].text).toBe('背景');
    expect(saved[0].text).toBe('基本情報');
    expect(saved[1].text).toBe('スコープ');
  });
});
