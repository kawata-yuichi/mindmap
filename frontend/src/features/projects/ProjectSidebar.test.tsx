import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectSidebar } from './ProjectSidebar';
import { useProjectsStore } from './projects-store';

// jsdom はデフォルトで localStorage を提供しないため、
// projects-store.test.ts と同じ Map ベースのスタブを用意する。
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

const reset = () => {
  localStorage.clear();
  useProjectsStore.getState().refresh();
};

describe('ProjectSidebar', () => {
  beforeEach(reset);

  it('プロジェクト一覧を表示し、＋新規はダイアログ経由で追加できる', async () => {
    useProjectsStore.getState().create('A');
    render(<ProjectSidebar />);
    expect(screen.getByText('A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '＋ 新規' }));
    await userEvent.click(screen.getByRole('button', { name: '作成' }));
    expect(useProjectsStore.getState().projects.length).toBe(2);
  });

  it('項目クリックで active 切替', async () => {
    const a = useProjectsStore.getState().create('A');
    useProjectsStore.getState().create('B'); // active=B
    render(<ProjectSidebar />);
    await userEvent.click(screen.getByText('A'));
    expect(useProjectsStore.getState().activeId).toBe(a);
  });
});
