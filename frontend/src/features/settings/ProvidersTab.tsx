'use client';
import { useState } from 'react';
import {
  getAiSettings,
  setActiveProvider,
  setProviderKey,
  setProviderModel,
  type Provider,
} from '@/lib/storage/ai-settings';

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
  const [settings, setSettings] = useState(getAiSettings);
  const [edits, setEdits] = useState<Edits>(() => editsFrom(settings));
  const refresh = () => setSettings(getAiSettings());

  const save = () => {
    for (const p of ORDER) {
      setProviderKey(p, edits[p].key);
      setProviderModel(p, edits[p].model);
    }
    refresh();
  };

  const clear = (p: Provider) => {
    setProviderKey(p, null);
    setEdits((prev) => ({ ...prev, [p]: { ...prev[p], key: '' } }));
    refresh();
  };

  return (
    <div>
      <label htmlFor="active-provider">使用プロバイダ</label>
      <select
        id="active-provider"
        value={settings.activeProvider}
        onChange={(e) => {
          setActiveProvider(e.target.value as Provider);
          refresh();
        }}
      >
        {ORDER.map((p) => (
          <option key={p} value={p}>
            {LABELS[p]}
          </option>
        ))}
      </select>

      {ORDER.map((p) => (
        <fieldset key={p}>
          <legend>{LABELS[p]}</legend>
          <label htmlFor={`key-${p}`}>{LABELS[p]} API キー</label>
          <input
            id={`key-${p}`}
            type="password"
            value={edits[p].key}
            onChange={(e) =>
              setEdits((prev) => ({ ...prev, [p]: { ...prev[p], key: e.target.value } }))
            }
            placeholder="未設定"
          />
          <label htmlFor={`model-${p}`}>モデル</label>
          <input
            id={`model-${p}`}
            value={edits[p].model}
            onChange={(e) =>
              setEdits((prev) => ({ ...prev, [p]: { ...prev[p], model: e.target.value } }))
            }
          />
          <button onClick={() => clear(p)}>クリア</button>
        </fieldset>
      ))}

      <button onClick={save}>保存</button>
    </div>
  );
}
