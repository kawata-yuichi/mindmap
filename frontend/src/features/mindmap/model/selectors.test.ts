import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import {
  getParent,
  getPrevSibling,
  getNextSibling,
  getFirstChild,
  visibleNodeIds,
} from './selectors';

function doc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'r', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: ['a1'], status: 'todo' },
      a1: { id: 'a1', text: 'A1', parentId: 'a', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('selectors', () => {
  it('getParent returns parent node or null for root', () => {
    expect(getParent(doc(), 'a')?.id).toBe('root');
    expect(getParent(doc(), 'root')).toBeNull();
  });
  it('prev/next sibling', () => {
    expect(getPrevSibling(doc(), 'b')).toBe('a');
    expect(getNextSibling(doc(), 'a')).toBe('b');
    expect(getPrevSibling(doc(), 'a')).toBeNull();
    expect(getNextSibling(doc(), 'b')).toBeNull();
  });
  it('getFirstChild returns first child, or null when collapsed/none', () => {
    expect(getFirstChild(doc(), 'a')).toBe('a1');
    expect(getFirstChild(doc(), 'b')).toBeNull();
    const d = doc();
    d.nodes.a.collapsed = true;
    expect(getFirstChild(d, 'a')).toBeNull();
  });
  it('visibleNodeIds skips collapsed subtrees', () => {
    expect(visibleNodeIds(doc())).toEqual(['root', 'a', 'a1', 'b']);
    const d = doc();
    d.nodes.a.collapsed = true;
    expect(visibleNodeIds(d)).toEqual(['root', 'a', 'b']);
  });
});
