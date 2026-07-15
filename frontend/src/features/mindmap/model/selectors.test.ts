import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import {
  getParent,
  getPrevSibling,
  getNextSibling,
  getFirstChild,
  getSameDepthNeighbor,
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

// root ── a ── a1, a2 / b ── b1 / c（子なし）
function deepDoc(): MindmapDoc {
  return {
    version: 1,
    projectName: 't',
    rootId: 'root',
    nodes: {
      root: {
        id: 'root',
        text: 'r',
        parentId: null,
        childrenIds: ['a', 'b', 'c'],
        status: 'todo',
      },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: ['a1', 'a2'], status: 'todo' },
      a1: { id: 'a1', text: 'A1', parentId: 'a', childrenIds: [], status: 'todo' },
      a2: { id: 'a2', text: 'A2', parentId: 'a', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: ['b1'], status: 'todo' },
      b1: { id: 'b1', text: 'B1', parentId: 'b', childrenIds: [], status: 'todo' },
      c: { id: 'c', text: 'C', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('getSameDepthNeighbor', () => {
  it('同一親内で前後に移動する', () => {
    expect(getSameDepthNeighbor(deepDoc(), 'a1', 1)).toBe('a2');
    expect(getSameDepthNeighbor(deepDoc(), 'a2', -1)).toBe('a1');
  });
  it('親をまたいで同じ深さのノードへ移動する（可視ツリー順）', () => {
    expect(getSameDepthNeighbor(deepDoc(), 'a2', 1)).toBe('b1');
    expect(getSameDepthNeighbor(deepDoc(), 'b1', -1)).toBe('a2');
    expect(getSameDepthNeighbor(deepDoc(), 'a', 1)).toBe('b');
    expect(getSameDepthNeighbor(deepDoc(), 'b', 1)).toBe('c');
  });
  it('端では null を返す（停止）', () => {
    expect(getSameDepthNeighbor(deepDoc(), 'a1', -1)).toBeNull();
    expect(getSameDepthNeighbor(deepDoc(), 'b1', 1)).toBeNull();
    expect(getSameDepthNeighbor(deepDoc(), 'c', 1)).toBeNull();
    expect(getSameDepthNeighbor(deepDoc(), 'root', 1)).toBeNull();
    expect(getSameDepthNeighbor(deepDoc(), 'root', -1)).toBeNull();
  });
  it('折りたたまれた部分木のノードは同深さ列に含まれない', () => {
    const d = deepDoc();
    d.nodes.a.collapsed = true;
    // a 配下が不可視になるため、深さ2の可視列は b1 のみ
    expect(getSameDepthNeighbor(d, 'b1', -1)).toBeNull();
    // 不可視ノード自身を起点にした移動は null
    expect(getSameDepthNeighbor(d, 'a2', 1)).toBeNull();
  });
});
