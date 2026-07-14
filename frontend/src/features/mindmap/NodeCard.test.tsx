import type { ReactElement } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReactFlowProvider } from '@xyflow/react';
import { NodeCard } from './NodeCard';
import { useMindmapStore } from './model/store';
import type { MindmapDoc } from './model/types';

// NodeCard は <Handle> を描画するため、React Flow v12 では
// テスト時にも ReactFlowProvider でラップする必要がある
// （素の <NodeCard /> だけを render すると "Seems like you have not
// used ReactFlowProvider as an ancestor" エラーで落ちる）。
function renderNodeCard(ui: ReactElement) {
  return render(<ReactFlowProvider>{ui}</ReactFlowProvider>);
}

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: { root: { id: 'root', text: 'Hello', parentId: null, childrenIds: [], status: 'todo' } },
  };
}

describe('NodeCard', () => {
  beforeEach(() => useMindmapStore.getState().loadDoc(doc()));

  it('renders the label in nav mode', () => {
    renderNodeCard(
      <NodeCard id="root" data={{ label: 'Hello', status: 'todo', hasChildren: false }} selected />,
    );
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('shows an input while editing and commits on Enter', async () => {
    useMindmapStore.setState({ selectedId: 'root', editingId: 'root' });
    renderNodeCard(
      <NodeCard id="root" data={{ label: 'Hello', status: 'todo', hasChildren: false }} selected />,
    );
    const input = screen.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, 'World{Enter}');
    expect(useMindmapStore.getState().doc.nodes.root.text).toBe('World');
    expect(useMindmapStore.getState().editingId).toBeNull();
  });
});
