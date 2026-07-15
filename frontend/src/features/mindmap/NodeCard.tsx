'use client';
import { useEffect, useRef, useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { FlowNodeData } from './layout';
import { useMindmapStore } from './model/store';
import styles from './NodeCard.module.css';

export function NodeCard({
  id,
  data,
  selected,
}: {
  id: string;
  data: FlowNodeData;
  selected: boolean;
}) {
  const editingId = useMindmapStore((s) => s.editingId);
  const commitEdit = useMindmapStore((s) => s.commitEdit);
  const editing = editingId === id;
  const [text, setText] = useState(data.label);
  const [prevEditing, setPrevEditing] = useState(editing);
  const ref = useRef<HTMLInputElement>(null);

  // 編集開始への遷移を検知したら、レンダー中に input の値をラベルへ同期する
  // （React 推奨の「レンダー中に state を調整する」パターン）。
  // setState をエフェクト内で呼ぶと react-hooks/set-state-in-effect に抵触するため、
  // DOM 操作（フォーカス/選択）のみエフェクトに残す。
  if (editing !== prevEditing) {
    setPrevEditing(editing);
    if (editing) setText(data.label);
  }

  useEffect(() => {
    if (!editing) return;
    // xyflow は寸法測定が終わるまでノードを visibility:hidden で描画するため、
    // マウント直後の focus() はブラウザに無視されることがある（activeElement が
    // body のままになり、editingId が残留して全ショートカットが死ぬ）。
    // 実際にフォーカスが取れるまで rAF でリトライし、成功したら select する。
    let raf = 0;
    const tryFocus = () => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      if (document.activeElement === el) {
        el.select();
        return;
      }
      raf = requestAnimationFrame(tryFocus);
    };
    tryFocus();
    return () => cancelAnimationFrame(raf);
  }, [editing]);

  const cls = [
    styles.card,
    styles[data.status],
    selected ? styles.selected : '',
    data.origin === 'ai' ? styles.ai : '',
  ].join(' ');

  return (
    <div className={cls}>
      <Handle type="target" position={Position.Left} />
      {editing ? (
        <input
          ref={ref}
          className={styles.input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') {
              e.stopPropagation();
              commitEdit(text);
            }
          }}
          onBlur={() => commitEdit(text)}
        />
      ) : (
        <span className={styles.label}>
          {data.collapsed && data.hasChildren ? '▸ ' : ''}
          {data.label}
        </span>
      )}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
