import { describe, it, expect } from 'vitest';
import { loadSeed } from './load-seed';

describe('loadSeed', () => {
  it('builds a flat MindmapDoc from the nested seed', () => {
    let i = 0;
    const idGen = () => `n${i++}`;
    const doc = loadSeed('my-project', idGen);
    expect(doc.nodes[doc.rootId].text).toBe('my-project');
    expect(doc.nodes[doc.rootId].parentId).toBeNull();
    // 15 個のトップカテゴリ
    expect(doc.nodes[doc.rootId].childrenIds).toHaveLength(15);
    // 親子リンクの整合
    for (const id of doc.nodes[doc.rootId].childrenIds) {
      expect(doc.nodes[id].parentId).toBe(doc.rootId);
    }
    // 「基本情報」に子が2つ
    const first = doc.nodes[doc.nodes[doc.rootId].childrenIds[0]];
    expect(first.text).toBe('基本情報');
    expect(first.childrenIds).toHaveLength(2);
    // 全ノードが status:'todo'
    expect(Object.values(doc.nodes).every((n) => n.status === 'todo')).toBe(true);
  });
});
