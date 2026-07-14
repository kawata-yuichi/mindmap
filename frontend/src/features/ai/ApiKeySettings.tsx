'use client';
import { useState } from 'react';
import { getApiSettings, setApiSettings, clearApiSettings, DEFAULT_MODEL } from '@/lib/api-key';
import styles from './ApiKeySettings.module.css';

const MODELS = [
  { id: DEFAULT_MODEL, label: 'Haiku 4.5（速い・安い / 既定）' },
  { id: 'claude-sonnet-5', label: 'Sonnet 5（バランス）' },
  { id: 'claude-opus-4-8', label: 'Opus 4.8（最高性能）' },
];

export function ApiKeySettings() {
  const [open, setOpen] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [hasKey, setHasKey] = useState(() => getApiSettings().apiKey !== null);

  const openModal = () => {
    const s = getApiSettings();
    setKeyInput(s.apiKey ?? '');
    setModel(s.model);
    setOpen(true);
  };

  const save = () => {
    if (!keyInput.trim()) return;
    setApiSettings({ apiKey: keyInput.trim(), model });
    setHasKey(true);
    setOpen(false);
  };

  const clear = () => {
    clearApiSettings();
    setKeyInput('');
    setModel(DEFAULT_MODEL);
    setHasKey(false);
    setOpen(false);
  };

  return (
    <>
      <button
        className={`${styles.trigger} ${hasKey ? styles.set : styles.unset}`}
        onClick={openModal}
      >
        🔑 APIキー: {hasKey ? '設定済み' : '未設定'}
      </button>
      {open && (
        <div className={styles.backdrop} onClick={() => setOpen(false)}>
          <div
            className={styles.panel}
            role="dialog"
            aria-label="APIキー設定"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Anthropic API キー設定</h2>
            <label className={styles.label}>API キー</label>
            <input
              className={styles.input}
              type="password"
              placeholder="sk-ant-..."
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              autoFocus
            />
            <label className={styles.label}>モデル</label>
            <select
              className={styles.select}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className={styles.note}>
              キーはこのブラウザ（localStorage）にのみ保存され、AI実行時にローカルサーバ経由で
              Anthropic API に送られます。未設定の場合は、起動中の Claude Code（claude
              -p）を使います。
            </p>
            <div className={styles.row}>
              <button className={styles.primary} onClick={save}>
                保存
              </button>
              <button className={styles.ghost} onClick={clear}>
                クリア
              </button>
              <button className={styles.ghost} onClick={() => setOpen(false)}>
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
