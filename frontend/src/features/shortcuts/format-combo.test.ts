import { describe, it, expect } from 'vitest';
import { formatCombo, comboLabel } from './format-combo';

describe('formatCombo', () => {
  it('Mod は Mac=⌘ / Win=Ctrl に変換される', () => {
    expect(formatCombo('Mod+k', 'mac')).toBe('⌘K');
    expect(formatCombo('Mod+k', 'win')).toBe('Ctrl+K');
  });

  it('Shift は Mac=⇧ / Win=Shift、Alt は Mac=⌥ / Win=Alt', () => {
    expect(formatCombo('Shift+l', 'mac')).toBe('⇧L');
    expect(formatCombo('Shift+l', 'win')).toBe('Shift+L');
    expect(formatCombo('Alt+ArrowUp', 'mac')).toBe('⌥↑');
    expect(formatCombo('Alt+ArrowUp', 'win')).toBe('Alt+↑');
  });

  it('修飾キーが複数でも順に連結される', () => {
    expect(formatCombo('Mod+Shift+z', 'mac')).toBe('⌘⇧Z');
    expect(formatCombo('Mod+Shift+z', 'win')).toBe('Ctrl+Shift+Z');
  });

  it('矢印キーは ↑↓←→ に変換される', () => {
    expect(formatCombo('ArrowUp', 'mac')).toBe('↑');
    expect(formatCombo('ArrowDown', 'win')).toBe('↓');
    expect(formatCombo('Shift+ArrowLeft', 'mac')).toBe('⇧←');
    expect(formatCombo('Shift+ArrowRight', 'win')).toBe('Shift+→');
  });

  it('スペースは Space、単字キーは大文字化、その他はそのまま', () => {
    expect(formatCombo(' ', 'mac')).toBe('Space');
    expect(formatCombo(' ', 'win')).toBe('Space');
    expect(formatCombo('e', 'mac')).toBe('E');
    expect(formatCombo('Enter', 'win')).toBe('Enter');
    expect(formatCombo('F2', 'mac')).toBe('F2');
    expect(formatCombo('?', 'win')).toBe('?');
  });
});

describe('comboLabel', () => {
  it('Mac/Win 表記が異なる場合は「mac / win」で併記する', () => {
    expect(comboLabel('Mod+k')).toBe('⌘K / Ctrl+K');
    expect(comboLabel('Shift+ArrowUp')).toBe('⇧↑ / Shift+↑');
  });

  it('両者が同じ場合は1つだけ表示する', () => {
    expect(comboLabel('ArrowUp')).toBe('↑');
    expect(comboLabel('Enter')).toBe('Enter');
    expect(comboLabel(' ')).toBe('Space');
  });
});
