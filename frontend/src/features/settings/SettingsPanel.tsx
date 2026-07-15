'use client';
import { useState } from 'react';
import { ProvidersTab } from './ProvidersTab';
import { TemplateTab } from './TemplateTab';
import { DataTab } from './DataTab';
import styles from './SettingsPanel.module.css';

type Tab = 'providers' | 'template' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'providers', label: 'プロバイダ' },
  { id: 'template', label: 'テンプレート' },
  { id: 'data', label: 'データ' },
];

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('providers');
  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-label="設定"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={t.id === tab ? styles.activeTab : ''}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
          <button className={styles.close} onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>
        <div className={styles.body}>
          {tab === 'providers' && <ProvidersTab />}
          {tab === 'template' && <TemplateTab />}
          {tab === 'data' && <DataTab />}
        </div>
      </div>
    </div>
  );
}
