import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MindmapEditor } from './MindmapEditor';
import { useMindmapStore } from './model/store';
import type { MindmapDoc } from './model/types';

// React Flow は jsdom で計測できないため、キャンバスをスタブ化
vi.mock('./MindmapCanvas', () => ({ MindmapCanvas: () => <div data-testid="canvas" /> }));
// ダウンロードの DOM 副作用は download-markdown 側の単体テストで検証するためスタブ化
vi.mock('@/features/export/download-markdown', () => ({
  downloadRequirements: vi.fn(() => 'requirements.md'),
}));

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('MindmapEditor keyboard', () => {
  beforeEach(() => useMindmapStore.getState().loadDoc(doc()));

  it('Tab adds a child to the selected node', async () => {
    useMindmapStore.setState({ selectedId: 'a', editingId: null });
    render(<MindmapEditor />);
    await userEvent.keyboard('{Tab}');
    expect(useMindmapStore.getState().doc.nodes.a.childrenIds).toHaveLength(1);
  });

  it('Enter adds a sibling', async () => {
    useMindmapStore.setState({ selectedId: 'a', editingId: null });
    render(<MindmapEditor />);
    await userEvent.keyboard('{Enter}');
    expect(useMindmapStore.getState().doc.nodes.root.childrenIds).toHaveLength(2);
  });

  it('? opens the shortcuts overlay', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: null });
    const { findByRole } = render(<MindmapEditor />);
    await userEvent.keyboard('?');
    expect(await findByRole('dialog')).toBeInTheDocument();
  });

  it('Mod+K opens the command palette', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: null });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ claudeAvailable: true }), { status: 200 })),
    );
    const { findByRole } = render(<MindmapEditor />);
    await userEvent.keyboard('{Meta>}k{/Meta}');
    const dialog = await findByRole('dialog');
    expect(dialog).toHaveTextContent('次に決める内容を提案');
    vi.unstubAllGlobals();
  });

  it('does not navigate the map while the palette is open', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: null });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ claudeAvailable: true }), { status: 200 })),
    );
    const { findByRole } = render(<MindmapEditor />);
    await userEvent.keyboard('{Meta>}k{/Meta}');
    await findByRole('dialog');
    await userEvent.keyboard('{ArrowDown}');
    expect(useMindmapStore.getState().selectedId).toBe('root');
    vi.unstubAllGlobals();
  });

  it('Cmd+E downloads requirements.md and shows the filename', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: null });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ claudeAvailable: false }), { status: 200 })),
    );
    const { findByRole } = render(<MindmapEditor />);
    await userEvent.keyboard('{Meta>}e{/Meta}');
    expect(await findByRole('status')).toHaveTextContent(/requirements\.md/);
    vi.unstubAllGlobals();
  });
});
