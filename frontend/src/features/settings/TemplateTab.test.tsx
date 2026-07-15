import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TemplateTab } from './TemplateTab';
import { listTemplates, getTemplateNodes, DEFAULT_TEMPLATE_ID } from '@/lib/storage/templates';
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
  it('初期表示はトップレベルのみ（子は折りたたみ）', () => {
    render(<TemplateTab />);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(DEFAULT_TEMPLATE.length);
  });

  it('展開トグルで子が表示され、再クリックで隠れる', async () => {
    render(<TemplateTab />);
    const kids = DEFAULT_TEMPLATE[0].children?.length ?? 0;
    await userEvent.click(screen.getAllByLabelText('展開')[0]);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(DEFAULT_TEMPLATE.length + kids);
    await userEvent.click(screen.getAllByLabelText('折りたたむ')[0]);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(DEFAULT_TEMPLATE.length);
  });

  it('トップレベル項目のテキストを編集して保存すると反映される', async () => {
    render(<TemplateTab />);
    const first = screen.getAllByLabelText('項目テキスト')[0];
    await userEvent.clear(first);
    await userEvent.type(first, '編集済みカテゴリ');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)![0].text).toBe('編集済みカテゴリ');
  });

  it('入れ子項目の編集は展開してから正しいパスに反映される', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getAllByLabelText('展開')[0]);
    const inputs = screen.getAllByLabelText('項目テキスト');
    // 展開後: [0]=基本情報, [1]=目的, [2]=背景, [3]=スコープ, ...
    await userEvent.clear(inputs[1]);
    await userEvent.type(inputs[1], '目的(編集)');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    const saved = getTemplateNodes(DEFAULT_TEMPLATE_ID)!;
    expect(saved[0].children![0].text).toBe('目的(編集)');
    expect(saved[0].children![1].text).toBe('背景');
    expect(saved[1].text).toBe('スコープ');
  });

  it('＋子で子が追加され、自動で展開される', async () => {
    render(<TemplateTab />);
    const before = screen.getAllByLabelText('項目テキスト').length;
    await userEvent.click(screen.getAllByLabelText('子追加')[0]);
    expect(screen.getAllByLabelText('項目テキスト').length).toBeGreaterThan(before);
  });

  it('既定に戻すと DEFAULT_TEMPLATE の内容へ', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getByRole('button', { name: '＋カテゴリ追加' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    await userEvent.click(screen.getByRole('button', { name: '既定に戻す' }));
    expect(getTemplateNodes(DEFAULT_TEMPLATE_ID)).toHaveLength(DEFAULT_TEMPLATE.length);
  });

  it('入れ子項目を削除するとその子だけが除去される', async () => {
    render(<TemplateTab />);
    await userEvent.click(screen.getAllByLabelText('展開')[0]);
    // 展開後の削除ボタン順は項目テキストと同じDFS順。[1]=基本情報の第1子（目的）。
    await userEvent.click(screen.getAllByLabelText('項目を削除')[1]);
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    const saved = getTemplateNodes(DEFAULT_TEMPLATE_ID)!;
    expect(saved).toHaveLength(DEFAULT_TEMPLATE.length);
    expect(saved[0].children).toHaveLength((DEFAULT_TEMPLATE[0].children?.length ?? 0) - 1);
    expect(saved[0].children!.some((c) => c.text === '目的')).toBe(false);
    expect(saved[0].children!.some((c) => c.text === '背景')).toBe(true);
  });

  it('展開中の行より前の行を削除しても展開位置がずれない（stale パス回帰）', async () => {
    render(<TemplateTab />);
    // top[1] を展開（先頭2トップは両方 children を持つため、展開ボタンの[1]がtop[1]に対応）。
    await userEvent.click(screen.getAllByLabelText('展開')[1]);
    // top[0] を削除。削除ボタンはDFS順のため、折りたたまれたtop[0]の行が先頭（[0]）。
    await userEvent.click(screen.getAllByLabelText('項目を削除')[0]);
    const expectedCount = DEFAULT_TEMPLATE.length - 1 + (DEFAULT_TEMPLATE[1].children?.length ?? 0);
    expect(screen.getAllByLabelText('項目テキスト')).toHaveLength(expectedCount);
    // 旧top[1]（スコープ）が正しく展開されたまま＝別の行が誤って展開されていない。
    expect(screen.getByDisplayValue('含む')).toBeInTheDocument();
  });

  it('複製で新規テンプレが作られ選択が切り替わり、既定ではリネーム/削除が無効', async () => {
    vi.spyOn(window, 'prompt').mockReturnValue('マイテンプレ');
    render(<TemplateTab />);
    expect(screen.getByRole('button', { name: 'リネーム' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '削除' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: '＋新規（現在を複製）' }));
    expect(listTemplates().some((t) => t.name === 'マイテンプレ')).toBe(true);
    const select = screen.getByLabelText('編集するテンプレート') as HTMLSelectElement;
    expect(select.value).not.toBe(DEFAULT_TEMPLATE_ID);
    expect(screen.getByRole('button', { name: 'リネーム' })).toBeEnabled();
  });
});
