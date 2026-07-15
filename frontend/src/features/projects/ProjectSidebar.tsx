'use client';
import { useState } from 'react';
import { useProjectsStore } from './projects-store';
import { NewProjectDialog } from './NewProjectDialog';
import { SettingsPanel } from '@/features/settings/SettingsPanel';
import { IconDelete, IconEdit } from '@/components/ui/icons';
import styles from './ProjectSidebar.module.css';

export function ProjectSidebar() {
  const projects = useProjectsStore((s) => s.projects);
  const activeId = useProjectsStore((s) => s.activeId);
  const select = useProjectsStore((s) => s.select);
  const rename = useProjectsStore((s) => s.rename);
  const remove = useProjectsStore((s) => s.remove);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  // SSR/hydration 差異を避けるため永続化せず、初期は展開
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
        <div className={styles.header}>
          <button
            className={styles.toggle}
            aria-label={collapsed ? 'サイドバーを開く' : 'サイドバーを折りたたむ'}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? '›' : '‹'}
          </button>
        </div>
        {collapsed ? (
          <div className={styles.spacer} />
        ) : (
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
                    className={styles.edit}
                    aria-label={`${p.name} をリネーム`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const name = window.prompt('新しい名前', p.name);
                      if (name && name.trim()) rename(p.id, name.trim());
                    }}
                  >
                    <IconEdit />
                  </button>
                  <button
                    className={styles.delete}
                    aria-label={`${p.name} を削除`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`「${p.name}」を削除しますか？`)) remove(p.id);
                    }}
                  >
                    <IconDelete />
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
        <button
          className={styles.new}
          aria-label={collapsed ? '新規プロジェクト' : undefined}
          onClick={() => setNewOpen(true)}
        >
          {collapsed ? '＋' : '＋ 新規'}
        </button>
        <button
          className={styles.settings}
          aria-label={collapsed ? '設定' : undefined}
          onClick={() => setSettingsOpen(true)}
        >
          {collapsed ? '⚙' : '⚙ 設定'}
        </button>
      </aside>
      {newOpen && <NewProjectDialog onClose={() => setNewOpen(false)} />}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
