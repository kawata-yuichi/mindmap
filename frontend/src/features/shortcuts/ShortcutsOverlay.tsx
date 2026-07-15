'use client';
import { useEffect, useMemo } from 'react';
import { keymap } from '@/features/mindmap/keymap';
import { comboLabel } from './format-combo';
import styles from './ShortcutsOverlay.module.css';

export function ShortcutsOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const groups = useMemo(() => {
    const m = new Map<string, typeof keymap>();
    for (const b of keymap) {
      const arr = m.get(b.group) ?? [];
      arr.push(b);
      m.set(b.group, arr);
    }
    return [...m.entries()];
  }, []);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-label="ショートカット一覧"
        onClick={(e) => e.stopPropagation()}
      >
        <h2>キーボードショートカット</h2>
        {groups.map(([group, items]) => (
          <div key={group} className={styles.group}>
            <div className={styles.groupTitle}>{group}</div>
            {items.map((b) => (
              <div key={`${b.action}-${b.combo}`} className={styles.row}>
                <span>{b.description}</span>
                <span className={styles.combo}>{comboLabel(b.combo)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
