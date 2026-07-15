'use client';
import { useState } from 'react';
import { useProjectsStore } from './projects-store';
import { SettingsPanel } from '@/features/settings/SettingsPanel';
import styles from './ProjectSidebar.module.css';

export function ProjectSidebar() {
  const projects = useProjectsStore((s) => s.projects);
  const activeId = useProjectsStore((s) => s.activeId);
  const create = useProjectsStore((s) => s.create);
  const select = useProjectsStore((s) => s.select);
  const rename = useProjectsStore((s) => s.rename);
  const remove = useProjectsStore((s) => s.remove);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <aside className={styles.sidebar}>
        <div className={styles.list}>
          {projects.map((p) => (
            <div
              key={p.id}
              className={`${styles.item} ${p.id === activeId ? styles.active : ''}`}
              onClick={() => select(p.id)}
            >
              <span className={styles.name}>{p.name}</span>
              <span className={styles.actions}>
                <button
                  aria-label={`${p.name} をリネーム`}
                  onClick={(e) => {
                    e.stopPropagation();
                    const name = window.prompt('新しい名前', p.name);
                    if (name && name.trim()) rename(p.id, name.trim());
                  }}
                >
                  ✎
                </button>
                <button
                  aria-label={`${p.name} を削除`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`「${p.name}」を削除しますか？`)) remove(p.id);
                  }}
                >
                  🗑
                </button>
              </span>
            </div>
          ))}
        </div>
        <button className={styles.new} onClick={() => create(`プロジェクト${projects.length + 1}`)}>
          ＋ 新規
        </button>
        <button className={styles.settings} onClick={() => setSettingsOpen(true)}>
          ⚙ 設定
        </button>
      </aside>
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
