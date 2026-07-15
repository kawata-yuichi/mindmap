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
  | 'collapse'
  | 'expand'
  | 'extend-up'
  | 'extend-down'
  | 'undo'
  | 'redo'
  | 'palette'
  | 'save'
  | 'export'
  | 'help'
  | 'arrange';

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

// バインディング一覧は行数分割のため keymap-data.ts へ移動。
// 既存の import パス（'./keymap' / '@/features/mindmap/keymap'）を維持するため re-export する。
import { keymap } from './keymap-data';
export { keymap };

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
