'use client';
import type { SeedNode } from '@/features/seed/load-seed';
import styles from './TemplateNodeList.module.css';

interface Props {
  nodes: SeedNode[];
  path: string; // 親までのパス（"0.2" 形式）。ルートは ''
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onChange: (next: SeedNode[]) => void;
  onRemoved: (path: string) => void; // 削除された行の絶対パスを親へ通知（展開状態の補正用）
}

// テンプレの再帰編集リスト。子を持つ行は ▸/▾ で折りたたみできる（初期は折りたたみ）。
export function TemplateNodeList({ nodes, path, expanded, onToggle, onChange, onRemoved }: Props) {
  const isTop = path === '';
  const update = (i: number, next: SeedNode) => {
    const copy = [...nodes];
    copy[i] = next;
    onChange(copy);
  };
  const remove = (i: number) => {
    const p = isTop ? String(i) : `${path}.${i}`;
    onChange(nodes.filter((_, j) => j !== i));
    onRemoved(p);
  };

  return (
    <ul className={styles.list}>
      {nodes.map((n, i) => {
        const p = isTop ? String(i) : `${path}.${i}`;
        const hasChildren = !!n.children && n.children.length > 0;
        const open = expanded.has(p);
        return (
          <li key={i} className={isTop ? styles.topItem : styles.item}>
            <span className={styles.row}>
              {hasChildren ? (
                <button
                  className={styles.toggle}
                  aria-label={open ? '折りたたむ' : '展開'}
                  onClick={() => onToggle(p)}
                >
                  {open ? '▾' : '▸'}
                </button>
              ) : (
                <span className={styles.togglePlaceholder} />
              )}
              <input
                aria-label="項目テキスト"
                value={n.text}
                onChange={(e) => update(i, { ...n, text: e.target.value })}
              />
              <button
                aria-label="子追加"
                onClick={() => {
                  update(i, { ...n, children: [...(n.children ?? []), { text: '新項目' }] });
                  if (!open) onToggle(p); // 追加した子が見えるよう自動展開
                }}
              >
                ＋子
              </button>
              <button aria-label="項目を削除" onClick={() => remove(i)}>
                ✕
              </button>
            </span>
            {hasChildren && open && (
              <TemplateNodeList
                nodes={n.children!}
                path={p}
                expanded={expanded}
                onToggle={onToggle}
                onChange={(childNext) => update(i, { ...n, children: childNext })}
                onRemoved={onRemoved}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
