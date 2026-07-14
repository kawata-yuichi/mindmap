import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './model/types';
import { layoutDoc } from './layout';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: ['a1'], status: 'decided' },
      a1: { id: 'a1', text: 'A1', parentId: 'a', childrenIds: [], status: 'todo' },
    },
  };
}

describe('layoutDoc', () => {
  it('produces one node per visible node and edges for parent links', () => {
    const { nodes, edges } = layoutDoc(doc());
    expect(nodes.map((n) => n.id).sort()).toEqual(['a', 'a1', 'root']);
    expect(edges).toEqual([
      { id: 'root-a', source: 'root', target: 'a' },
      { id: 'a-a1', source: 'a', target: 'a1' },
    ]);
    expect(nodes.every((n) => typeof n.position.x === 'number')).toBe(true);
    expect(nodes.find((n) => n.id === 'a')?.data.status).toBe('decided');
    expect(nodes.find((n) => n.id === 'a')?.data.hasChildren).toBe(true);
  });

  it('excludes collapsed descendants', () => {
    const d = doc();
    d.nodes.a.collapsed = true;
    const { nodes } = layoutDoc(d);
    expect(nodes.map((n) => n.id).sort()).toEqual(['a', 'root']);
  });
});
