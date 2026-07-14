// ハッカソン版: UI から登録した Anthropic API キーをブラウザ(localStorage)に保存する。
// キーはリクエスト時にサーバの /api/ai へ渡され、サーバが Anthropic Messages API を呼ぶ。
// （claude -p を使う版と同一挙動にするため、モデル既定値は Phase C と揃えて haiku。）
export const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

const KEY_STORAGE = 'mindmap.anthropicApiKey';
const MODEL_STORAGE = 'mindmap.anthropicModel';

export interface ApiSettings {
  apiKey: string | null;
  model: string;
}

export function getApiSettings(): ApiSettings {
  if (typeof localStorage === 'undefined') return { apiKey: null, model: DEFAULT_MODEL };
  const apiKey = localStorage.getItem(KEY_STORAGE);
  const model = localStorage.getItem(MODEL_STORAGE);
  return { apiKey: apiKey || null, model: model || DEFAULT_MODEL };
}

export function setApiSettings({ apiKey, model }: { apiKey: string; model: string }): void {
  localStorage.setItem(KEY_STORAGE, apiKey);
  localStorage.setItem(MODEL_STORAGE, model || DEFAULT_MODEL);
}

export function clearApiSettings(): void {
  localStorage.removeItem(KEY_STORAGE);
  localStorage.removeItem(MODEL_STORAGE);
}
