import { describe, it, expect } from 'vitest';
import type { MindmapDoc } from './types';
import {
  addSibling,
  addChild,
  editText,
  editNote,
  setStatus,
  setOrigin,
  deleteNode,
  moveUp,
  moveDown,
  indent,
  outdent,
  toggleCollapse,
  setCollapsed,
} from './tree-ops';

function baseDoc(): MindmapDoc {
  return {
    version: 1,
    projectName: 'test',
    rootId: 'root',
    nodes: {
      root: { id: 'root', text: 'root', parentId: null, childrenIds: ['a', 'b'], status: 'todo' },
      a: { id: 'a', text: 'A', parentId: 'root', childrenIds: [], status: 'todo' },
      b: { id: 'b', text: 'B', parentId: 'root', childrenIds: [], status: 'todo' },
    },
  };
}

describe('tree-ops', () => {
  it('addChild appends a child in order', () => {
    const d = addChild(baseDoc(), 'a', 'c', 'C');
    expect(d.nodes.a.childrenIds).toEqual(['c']);
    expect(d.nodes.c).toMatchObject({ id: 'c', text: 'C', parentId: 'a', status: 'todo' });
  });

  it('addSibling inserts right after target under same parent', () => {
    const d = addSibling(baseDoc(), 'a', 'x', 'X');
    expect(d.nodes.root.childrenIds).toEqual(['a', 'x', 'b']);
    expect(d.nodes.x.parentId).toBe('root');
  });

  it('editText updates text without mutating input', () => {
    const input = baseDoc();
    const d = editText(input, 'a', 'A2');
    expect(d.nodes.a.text).toBe('A2');
    expect(input.nodes.a.text).toBe('A'); // 入力は不変
  });

  it('editNote updates note without mutating input', () => {
    const input = baseDoc();
    const d = editNote(input, 'a', 'my note');
    expect(d.nodes.a.note).toBe('my note');
    expect(input.nodes.a.note).toBeUndefined(); // 入力は不変
  });

  it('setStatus updates status', () => {
    const d = setStatus(baseDoc(), 'a', 'decided');
    expect(d.nodes.a.status).toBe('decided');
  });

  it('deleteNode removes node and descendants and unlinks from parent', () => {
    const input = addChild(baseDoc(), 'a', 'a1', 'A1');
    const d = deleteNode(input, 'a');
    expect(d.nodes.a).toBeUndefined();
    expect(d.nodes.a1).toBeUndefined();
    expect(d.nodes.root.childrenIds).toEqual(['b']);
    expect(input.nodes.a).toBeDefined(); // 入力は不変
    expect(input.nodes.a.parentId).toBe('root');
  });

  it('deleteNode refuses to delete root', () => {
    const d = deleteNode(baseDoc(), 'root');
    expect(d.nodes.root).toBeDefined();
  });

  it('moveDown/moveUp reorder within siblings and clamp at ends', () => {
    expect(moveDown(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['b', 'a']);
    expect(moveUp(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['a', 'b']); // すでに先頭→変化なし
  });

  it('indent makes node a child of its previous sibling', () => {
    const d = indent(baseDoc(), 'b');
    expect(d.nodes.root.childrenIds).toEqual(['a']);
    expect(d.nodes.a.childrenIds).toEqual(['b']);
    expect(d.nodes.b.parentId).toBe('a');
  });

  it('indent is a no-op without a previous sibling', () => {
    expect(indent(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['a', 'b']);
  });

  it('outdent makes node a sibling of its parent', () => {
    let d = addChild(baseDoc(), 'a', 'a1', 'A1'); // a -> a1
    d = outdent(d, 'a1');
    expect(d.nodes.a.childrenIds).toEqual([]);
    expect(d.nodes.root.childrenIds).toEqual(['a', 'a1', 'b']); // a の直後
    expect(d.nodes.a1.parentId).toBe('root');
  });

  it('outdent is a no-op when parent is root', () => {
    expect(outdent(baseDoc(), 'a').nodes.root.childrenIds).toEqual(['a', 'b']);
  });

  it('toggleCollapse flips collapsed', () => {
    const d = toggleCollapse(baseDoc(), 'a');
    expect(d.nodes.a.collapsed).toBe(true);
    expect(toggleCollapse(d, 'a').nodes.a.collapsed).toBe(false);
  });

  it('setCollapsed sets collapse state directionally', () => {
    const d0 = addChild(baseDoc(), 'a', 'a1', 'A1');
    const d1 = setCollapsed(d0, 'a', true);
    expect(d1.nodes.a.collapsed).toBe(true);
    const d2 = setCollapsed(d1, 'a', false);
    expect(d2.nodes.a.collapsed).toBe(false);
  });

  it('setCollapsed is a no-op (same reference) when already in that state', () => {
    const d0 = addChild(baseDoc(), 'a', 'a1', 'A1');
    expect(setCollapsed(d0, 'a', false)).toBe(d0);
    const d1 = setCollapsed(d0, 'a', true);
    expect(setCollapsed(d1, 'a', true)).toBe(d1);
  });

  it('setCollapsed is a no-op on nodes without children', () => {
    const d0 = baseDoc();
    expect(setCollapsed(d0, 'b', true)).toBe(d0);
  });

  it('setOrigin sets and clears the origin field immutably', () => {
    const input = baseDoc();
    const d = setOrigin(input, 'a', 'ai');
    expect(d.nodes.a.origin).toBe('ai');
    expect(input.nodes.a.origin).toBeUndefined();
    expect(setOrigin(d, 'a', undefined).nodes.a.origin).toBeUndefined();
  });
});
