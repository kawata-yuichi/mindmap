'use client';
import { useState } from 'react';
import { useProjectsStore } from './projects-store';
import { listTemplates, BLANK_TEMPLATE_ID, DEFAULT_TEMPLATE_ID } from '@/lib/storage/templates';
import styles from './NewProjectDialog.module.css';

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const projects = useProjectsStore((s) => s.projects);
  const create = useProjectsStore((s) => s.create);
  const [templates] = useState(() => listTemplates());
  const [name, setName] = useState(`プロジェクト${projects.length + 1}`);
  const [templateId, setTemplateId] = useState<string>(DEFAULT_TEMPLATE_ID);

  const submit = () => {
    if (!name.trim()) return;
    create(name.trim(), templateId);
    onClose();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-label="新規プロジェクト"
        onClick={(e) => e.stopPropagation()}
      >
        <h3>新規プロジェクト</h3>
        <label htmlFor="np-name">名前</label>
        <input
          id="np-name"
          className={styles.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p id="np-tpl-label" className={styles.sectionLabel}>
          テンプレート
        </p>
        <div role="radiogroup" aria-labelledby="np-tpl-label">
          {templates.map((t) => (
            <label key={t.id} className={styles.radioRow}>
              <input
                type="radio"
                name="np-template"
                value={t.id}
                checked={templateId === t.id}
                onChange={() => setTemplateId(t.id)}
              />
              {t.name}
            </label>
          ))}
          <label className={styles.radioRow}>
            <input
              type="radio"
              name="np-template"
              value={BLANK_TEMPLATE_ID}
              checked={templateId === BLANK_TEMPLATE_ID}
              onChange={() => setTemplateId(BLANK_TEMPLATE_ID)}
            />
            空（ルートのみ）
          </label>
        </div>
        <div className={styles.actions}>
          <button className={styles.create} onClick={submit} disabled={!name.trim()}>
            作成
          </button>
          <button className={styles.cancel} onClick={onClose}>
            キャンセル
          </button>
        </div>
      </div>
    </div>
  );
}
