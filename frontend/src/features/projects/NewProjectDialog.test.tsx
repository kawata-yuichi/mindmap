import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewProjectDialog } from './NewProjectDialog';
import { useProjectsStore } from './projects-store';
import { loadProjectDoc } from '@/lib/storage/projects';
import { createTemplate } from '@/lib/storage/templates';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
  useProjectsStore.getState().refresh();
});

describe('NewProjectDialog', () => {
  it('テンプレートを選んで作成すると、その内容で doc が生成される', async () => {
    createTemplate({
      id: 'tpl1',
      name: 'マイテンプレ',
      nodes: [{ text: 'X', children: [{ text: 'Y' }] }],
      now: '2026-07-15T00:00:00.000Z',
    });
    const onClose = vi.fn();
    render(<NewProjectDialog onClose={onClose} />);
    await userEvent.clear(screen.getByLabelText('名前'));
    await userEvent.type(screen.getByLabelText('名前'), 'P1');
    await userEvent.click(screen.getByRole('radio', { name: 'マイテンプレ' }));
    await userEvent.click(screen.getByRole('button', { name: '作成' }));
    expect(onClose).toHaveBeenCalled();
    const s = useProjectsStore.getState();
    expect(s.projects.some((p) => p.name === 'P1')).toBe(true);
    const doc = loadProjectDoc(s.activeId!)!;
    const rootChildren = doc.nodes[doc.rootId].childrenIds;
    expect(rootChildren.map((c) => doc.nodes[c].text)).toEqual(['X']);
  });

  it('「空（ルートのみ）」で作成するとルートのみの doc になる', async () => {
    render(<NewProjectDialog onClose={() => {}} />);
    await userEvent.click(screen.getByRole('radio', { name: '空（ルートのみ）' }));
    await userEvent.click(screen.getByRole('button', { name: '作成' }));
    const s = useProjectsStore.getState();
    const doc = loadProjectDoc(s.activeId!)!;
    expect(doc.nodes[doc.rootId].childrenIds).toHaveLength(0);
  });

  it('名前が空だと作成できない', async () => {
    render(<NewProjectDialog onClose={() => {}} />);
    await userEvent.clear(screen.getByLabelText('名前'));
    expect(screen.getByRole('button', { name: '作成' })).toBeDisabled();
  });
});
