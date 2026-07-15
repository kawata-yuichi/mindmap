'use client';
import { useState } from 'react';
import type { SeedNode } from '@/features/seed/load-seed';
import { DEFAULT_TEMPLATE } from '@/features/seed/load-seed';
import { getTemplate, setTemplate, resetTemplate } from '@/lib/storage/template';

// 破壊的編集を避けるため常にディープコピーで扱う。
const clone = (t: SeedNode[]): SeedNode[] => structuredClone(t);

export function TemplateTab() {
  const [tree, setTree] = useState<SeedNode[]>(() => clone(getTemplate()));

  const save = () => setTemplate(tree);
  const reset = () => {
    resetTemplate();
    setTree(clone(DEFAULT_TEMPLATE));
  };

  return (
    <div>
      <p>新規プロジェクトはこのテンプレから作成されます。</p>
      <NodeList nodes={tree} onChange={(next) => setTree([...next])} />
      <button onClick={() => setTree([...tree, { text: '新しいカテゴリ' }])}>＋カテゴリ追加</button>
      <div style={{ marginTop: 12 }}>
        <button onClick={save}>保存</button>
        <button onClick={reset}>既定に戻す</button>
      </div>
    </div>
  );
}

function NodeList({ nodes, onChange }: { nodes: SeedNode[]; onChange: (n: SeedNode[]) => void }) {
  const update = (i: number, next: SeedNode) => {
    const copy = [...nodes];
    copy[i] = next;
    onChange(copy);
  };
  const remove = (i: number) => onChange(nodes.filter((_, j) => j !== i));
  return (
    <ul style={{ listStyle: 'none', paddingLeft: 16 }}>
      {nodes.map((n, i) => (
        <li key={i} style={{ margin: '4px 0' }}>
          <input
            aria-label="項目テキスト"
            value={n.text}
            onChange={(e) => update(i, { ...n, text: e.target.value })}
          />
          <button
            aria-label="子追加"
            onClick={() =>
              update(i, { ...n, children: [...(n.children ?? []), { text: '新項目' }] })
            }
          >
            ＋子
          </button>
          <button aria-label="削除" onClick={() => remove(i)}>
            ✕
          </button>
          {n.children && n.children.length > 0 && (
            <NodeList
              nodes={n.children}
              onChange={(childNext) => update(i, { ...n, children: childNext })}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
