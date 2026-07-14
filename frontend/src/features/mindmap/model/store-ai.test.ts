import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import { applySuggest, applyGaps, applyRewrite } from './store-ai';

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

describe('store-ai', () => {
  it('applySuggest inserts ai-origin children and returns their ids', () => {
    let i = 0;
    const { doc: d, stagedIds } = applySuggest(
      doc(),
      'a',
      { suggestions: [{ text: 'X' }, { text: 'Y', note: 'n' }] },
      () => `s${i++}`,
    );
    expect(d.nodes.a.childrenIds).toEqual(['s0', 's1']);
    expect(d.nodes.s0.origin).toBe('ai');
    expect(d.nodes.s1.note).toBe('n');
    expect(stagedIds).toEqual(['s0', 's1']);
  });

  it('applyGaps skips entries whose parentId does not exist', () => {
    let i = 0;
    const { doc: d, stagedIds } = applyGaps(
      doc(),
      {
        missing: [
          { parentId: 'a', text: 'G' },
          { parentId: 'ghost', text: 'Z' },
        ],
      },
      () => `g${i++}`,
    );
    expect(stagedIds).toHaveLength(1);
    expect(d.nodes[stagedIds[0]].parentId).toBe('a');
    expect(d.nodes[stagedIds[0]].origin).toBe('ai');
  });

  it('applyRewrite updates text and note of the target', () => {
    const d = applyRewrite(doc(), 'a', { text: 'A2', note: 'nn' });
    expect(d.nodes.a.text).toBe('A2');
    expect(d.nodes.a.note).toBe('nn');
  });
});
