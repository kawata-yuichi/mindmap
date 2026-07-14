export type EditorMode = 'nav' | 'edit';

export type ActionId =
  | 'nav-up'
  | 'nav-down'
  | 'nav-parent'
  | 'nav-child'
  | 'add-sibling'
  | 'add-child'
  | 'edit'
  | 'commit-edit'
  | 'delete'
  | 'move-up'
  | 'move-down'
  | 'outdent'
  | 'indent'
  | 'toggle-collapse'
  | 'extend-up'
  | 'extend-down'
  | 'undo'
  | 'redo'
  | 'palette'
  | 'save'
  | 'export'
  | 'help';

export interface KeyBinding {
  action: ActionId;
  combo: string;
  group: string;
  description: string;
  mode: EditorMode | 'both';
}

export interface KeyLike {
  key: string;
  altKey: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export const keymap: KeyBinding[] = [
  {
    action: 'nav-up',
    combo: 'ArrowUp',
    group: 'ナビゲーション',
    description: '前の兄弟へ移動',
    mode: 'nav',
  },
  {
    action: 'nav-down',
    combo: 'ArrowDown',
    group: 'ナビゲーション',
    description: '次の兄弟へ移動',
    mode: 'nav',
  },
  {
    action: 'nav-parent',
    combo: 'ArrowLeft',
    group: 'ナビゲーション',
    description: '親へ移動',
    mode: 'nav',
  },
  {
    action: 'nav-child',
    combo: 'ArrowRight',
    group: 'ナビゲーション',
    description: '最初の子へ（折りたたみ時は展開）',
    mode: 'nav',
  },
  {
    action: 'add-sibling',
    combo: 'Enter',
    group: '編集',
    description: '弟ノードを追加',
    mode: 'nav',
  },
  { action: 'add-child', combo: 'Tab', group: '編集', description: '子ノードを追加', mode: 'nav' },
  { action: 'edit', combo: 'F2', group: '編集', description: 'ノードを編集', mode: 'nav' },
  { action: 'edit', combo: 'e', group: '編集', description: 'ノードを編集', mode: 'nav' },
  { action: 'commit-edit', combo: 'Enter', group: '編集', description: '編集を確定', mode: 'edit' },
  {
    action: 'commit-edit',
    combo: 'Escape',
    group: '編集',
    description: '編集を確定して戻る',
    mode: 'edit',
  },
  { action: 'delete', combo: 'Delete', group: '編集', description: 'ノードを削除', mode: 'nav' },
  { action: 'delete', combo: 'Backspace', group: '編集', description: 'ノードを削除', mode: 'nav' },
  {
    action: 'move-up',
    combo: 'Alt+ArrowUp',
    group: '構造',
    description: '兄弟内で上へ',
    mode: 'nav',
  },
  {
    action: 'move-down',
    combo: 'Alt+ArrowDown',
    group: '構造',
    description: '兄弟内で下へ',
    mode: 'nav',
  },
  {
    action: 'outdent',
    combo: 'Alt+ArrowLeft',
    group: '構造',
    description: 'アウトデント（親の弟へ）',
    mode: 'nav',
  },
  {
    action: 'indent',
    combo: 'Alt+ArrowRight',
    group: '構造',
    description: 'インデント（前兄弟の子へ）',
    mode: 'nav',
  },
  {
    action: 'toggle-collapse',
    combo: ' ',
    group: '構造',
    description: '折りたたみ/展開',
    mode: 'nav',
  },
  {
    action: 'extend-up',
    combo: 'Shift+ArrowUp',
    group: '選択',
    description: '選択を上へ拡張',
    mode: 'nav',
  },
  {
    action: 'extend-down',
    combo: 'Shift+ArrowDown',
    group: '選択',
    description: '選択を下へ拡張',
    mode: 'nav',
  },
  { action: 'undo', combo: 'Mod+z', group: '履歴', description: '元に戻す', mode: 'nav' },
  { action: 'redo', combo: 'Mod+Shift+z', group: '履歴', description: 'やり直す', mode: 'nav' },
  {
    action: 'palette',
    combo: 'Mod+k',
    group: 'AI',
    description: 'AIコマンドパレット',
    mode: 'nav',
  },
  { action: 'save', combo: 'Mod+s', group: 'ファイル', description: '保存', mode: 'both' },
  {
    action: 'export',
    combo: 'Mod+e',
    group: 'ファイル',
    description: 'requirements.md を出力',
    mode: 'nav',
  },
  { action: 'help', combo: '?', group: 'ヘルプ', description: 'ショートカット一覧', mode: 'nav' },
];

export function matchCombo(e: KeyLike, combo: string): boolean {
  const parts = combo.split('+');
  const key = parts[parts.length - 1];
  const mods = parts.slice(0, -1).map((p) => p.toLowerCase());
  const wantAlt = mods.includes('alt');
  const wantShift = mods.includes('shift');
  const wantMod = mods.includes('mod');
  const isMod = e.metaKey || e.ctrlKey;
  if (wantMod !== isMod) return false;
  if (wantAlt !== e.altKey) return false;
  const isSymbol = key.length === 1 && !/[a-z0-9]/i.test(key);
  if (!isSymbol && wantShift !== e.shiftKey) return false;
  return e.key === key || e.key.toLowerCase() === key.toLowerCase();
}

export function resolveBinding(e: KeyLike, mode: EditorMode): KeyBinding | undefined {
  return keymap.find((b) => (b.mode === mode || b.mode === 'both') && matchCombo(e, b.combo));
}
