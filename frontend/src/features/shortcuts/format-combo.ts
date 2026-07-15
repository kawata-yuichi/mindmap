// keymap の combo 正準表現（'Mod+k' 等）を表示用に整形する純ロジック。
// データ側は正準表現のまま、表示だけを Mac/Windows それぞれの流儀に変換する。
export type ComboPlatform = 'mac' | 'win';

const MODS: Record<ComboPlatform, Record<string, string>> = {
  mac: { mod: '⌘', shift: '⇧', alt: '⌥' },
  win: { mod: 'Ctrl', shift: 'Shift', alt: 'Alt' },
};

const KEYS: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ' ': 'Space',
};

function formatKey(key: string): string {
  if (key in KEYS) return KEYS[key];
  return key.length === 1 ? key.toUpperCase() : key;
}

export function formatCombo(combo: string, platform: ComboPlatform): string {
  const parts = combo.split('+');
  const key = formatKey(parts[parts.length - 1] || combo);
  const mods = parts.slice(0, -1).map((m) => MODS[platform][m.toLowerCase()] ?? m);
  // Mac は記号を連結（⌘⇧Z）、Windows は + 区切り（Ctrl+Shift+Z）
  return platform === 'mac' ? [...mods, key].join('') : [...mods, key].join('+');
}

export function comboLabel(combo: string): string {
  const mac = formatCombo(combo, 'mac');
  const win = formatCombo(combo, 'win');
  return mac === win ? mac : `${mac} / ${win}`;
}
