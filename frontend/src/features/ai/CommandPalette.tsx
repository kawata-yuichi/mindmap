'use client';
import { useEffect, useState } from 'react';
import { useMindmapStore } from '@/features/mindmap/model/store';
import { runAi } from '@/lib/ai-client';
import type { GapsResult, SuggestResult, RewriteResult } from './types';
import styles from './CommandPalette.module.css';

type OpId = 'suggest' | 'gaps' | 'rewrite';
const ITEMS: { id: OpId; label: string; desc: string }[] = [
  { id: 'suggest', label: '次に決める内容を提案', desc: '選択ノードの配下に子項目を提案' },
  { id: 'gaps', label: '漏れ確認', desc: 'ツリー全体から不足トピックを洗い出し' },
  { id: 'rewrite', label: '修正（指示を入力）', desc: '選択ノードを指示に従って書き換え' },
];

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState(0);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (op: OpId) => {
    setBusy(true);
    setError(null);
    try {
      const { doc, selectedId } = useMindmapStore.getState();
      if (op === 'suggest') {
        const r = (await runAi({ op, doc, targetId: selectedId })) as SuggestResult;
        useMindmapStore.getState().aiSuggest(r);
      } else if (op === 'gaps') {
        const r = (await runAi({ op, doc })) as GapsResult;
        useMindmapStore.getState().aiGaps(r);
      } else {
        if (!instruction.trim()) {
          setError('指示を入力してください');
          setBusy(false);
          return;
        }
        const r = (await runAi({ op, doc, targetId: selectedId, instruction })) as RewriteResult;
        useMindmapStore.getState().aiRewrite(selectedId, r);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (busy) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((a) => (a + 1) % ITEMS.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => (a - 1 + ITEMS.length) % ITEMS.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void run(ITEMS[active].id);
      }
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  });

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-label="AIコマンド"
        onClick={(e) => e.stopPropagation()}
      >
        {ITEMS.map((it, i) => (
          <div
            key={it.id}
            className={`${styles.item} ${i === active ? styles.active : ''}`}
            onMouseEnter={() => setActive(i)}
            onClick={() => void run(it.id)}
          >
            <div>{it.label}</div>
            <div className={styles.desc}>{it.desc}</div>
          </div>
        ))}
        {ITEMS[active].id === 'rewrite' && (
          <input
            className={styles.input}
            placeholder="修正の指示（例: もっと具体的に）"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            autoFocus
          />
        )}
        {busy && <div className={styles.status}>実行中…（数秒かかります）</div>}
        {error && <div className={`${styles.status} ${styles.error}`}>{error}</div>}
      </div>
    </div>
  );
}
