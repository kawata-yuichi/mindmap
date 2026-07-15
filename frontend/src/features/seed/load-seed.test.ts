import { describe, it, expect } from 'vitest';
import { loadSeed, DEFAULT_TEMPLATE } from './load-seed';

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

describe('loadSeed template 引数', () => {
  const ids = () => {
    let n = 0;
    return () => `id${n++}`;
  };

  it('template 未指定なら DEFAULT_TEMPLATE を使う（15カテゴリ）', () => {
    const doc = loadSeed('proj', ids());
    const root = doc.nodes[doc.rootId];
    expect(root.childrenIds.length).toBe(DEFAULT_TEMPLATE.length);
    expect(DEFAULT_TEMPLATE.length).toBe(15);
  });

  it('渡した template のトップレベル件数が root の子になる', () => {
    const doc = loadSeed('proj', ids(), [{ text: 'A' }, { text: 'B', children: [{ text: 'b1' }] }]);
    const root = doc.nodes[doc.rootId];
    expect(root.childrenIds.length).toBe(2);
    const b = doc.nodes[root.childrenIds[1]];
    expect(b.text).toBe('B');
    expect(doc.nodes[b.childrenIds[0]].text).toBe('b1');
  });
});
