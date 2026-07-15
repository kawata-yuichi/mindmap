'use client';
import { useEffect, useRef, useState } from 'react';
import {
  getAiSettings,
  setActiveProvider,
  setProviderKey,
  setProviderModel,
  type Provider,
} from '@/lib/storage/ai-settings';
import styles from './SettingsPanel.module.css';

const LABELS: Record<Provider, string> = { claude: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
const ORDER: Provider[] = ['claude', 'openai', 'gemini'];

type Edits = Record<Provider, { key: string; model: string }>;

function editsFrom(settings: ReturnType<typeof getAiSettings>): Edits {
  const e = {} as Edits;
  for (const p of ORDER) {
    e[p] = { key: settings.providers[p].key ?? '', model: settings.providers[p].model };
  }
  return e;
}

export function ProvidersTab() {
  const [edits, setEdits] = useState<Edits>(() => editsFrom(getAiSettings()));
  // 開いた直後は「使用LLMを選ぶボタン」だけを見せる（明示的に選ぶと欄が出る）
  const [selected, setSelected] = useState<Provider | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const choose = (p: Provider) => {
    setActiveProvider(p);
    setSelected(p);
    setSaved(false);
  };

  const save = () => {
    for (const p of ORDER) {
      setProviderKey(p, edits[p].key);
      setProviderModel(p, edits[p].model);
    }
    setSaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), 2000);
  };

  const clear = (p: Provider) => {
    setProviderKey(p, null);
    setEdits((prev) => ({ ...prev, [p]: { ...prev[p], key: '' } }));
  };

  return (
    <div>
      <p id="llm-label">使用LLM</p>
      <div role="group" aria-labelledby="llm-label" className={styles.llmButtons}>
        {ORDER.map((p) => (
          <button
            key={p}
            className={selected === p ? styles.llmActive : ''}
            aria-pressed={selected === p}
            onClick={() => choose(p)}
          >
            {LABELS[p]}
          </button>
        ))}
      </div>
      {selected && (
        <fieldset>
          <legend>{LABELS[selected]}</legend>
          <label htmlFor={`key-${selected}`}>{LABELS[selected]} API キー</label>
          <input
            id={`key-${selected}`}
            type="password"
            value={edits[selected].key}
            onChange={(e) =>
              setEdits((prev) => ({
                ...prev,
                [selected]: { ...prev[selected], key: e.target.value },
              }))
            }
            placeholder="未設定"
          />
          <label htmlFor={`model-${selected}`}>モデル</label>
          <input
            id={`model-${selected}`}
            value={edits[selected].model}
            onChange={(e) =>
              setEdits((prev) => ({
                ...prev,
                [selected]: { ...prev[selected], model: e.target.value },
              }))
            }
          />
          <button onClick={() => clear(selected)}>クリア</button>
          <button onClick={save}>保存</button>
          {saved && (
            <p role="status" className={styles.savedNote}>
              ✓ 保存しました
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
