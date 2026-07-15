// localStorage への型付き JSON 読み書き（SSR/未対応環境では安全に no-op / null）。
export function readJSON<T>(key: string): T | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(key);
}
