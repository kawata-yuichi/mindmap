import { readJSON, writeJSON } from './local-store';

export type Provider = 'claude' | 'openai' | 'gemini';
export interface ProviderConfig {
  key: string | null;
  model: string;
}
export interface AiSettings {
  activeProvider: Provider;
  providers: Record<Provider, ProviderConfig>;
}

const KEY = 'mindmap.ai';
const PROVIDERS: Provider[] = ['claude', 'openai', 'gemini'];

export const DEFAULT_MODELS: Record<Provider, string> = {
  claude: 'claude-haiku-4-5-20251001',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.0-flash',
};

function defaults(): AiSettings {
  return {
    activeProvider: 'claude',
    providers: {
      claude: { key: null, model: DEFAULT_MODELS.claude },
      openai: { key: null, model: DEFAULT_MODELS.openai },
      gemini: { key: null, model: DEFAULT_MODELS.gemini },
    },
  };
}

export function getAiSettings(): AiSettings {
  const stored = readJSON<Partial<AiSettings>>(KEY);
  const d = defaults();
  if (!stored) return d;
  const providers = { ...d.providers } as Record<Provider, ProviderConfig>;
  for (const p of PROVIDERS) {
    const s = stored.providers?.[p];
    providers[p] = { key: s?.key ?? null, model: s?.model || DEFAULT_MODELS[p] };
  }
  const activeProvider = PROVIDERS.includes(stored.activeProvider as Provider)
    ? (stored.activeProvider as Provider)
    : d.activeProvider;
  return { activeProvider, providers };
}

export function setAiSettings(s: AiSettings): void {
  writeJSON(KEY, s);
}

export function setActiveProvider(p: Provider): void {
  const s = getAiSettings();
  s.activeProvider = p;
  setAiSettings(s);
}

export function setProviderKey(p: Provider, key: string | null): void {
  const s = getAiSettings();
  s.providers[p].key = key && key.trim() ? key.trim() : null;
  setAiSettings(s);
}

export function setProviderModel(p: Provider, model: string): void {
  const s = getAiSettings();
  s.providers[p].model = model || DEFAULT_MODELS[p];
  setAiSettings(s);
}

export function activeConfig(s: AiSettings): ProviderConfig {
  return s.providers[s.activeProvider];
}

export function isActiveConfigured(s: AiSettings): boolean {
  return !!activeConfig(s).key;
}
