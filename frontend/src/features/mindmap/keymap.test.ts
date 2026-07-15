import { describe, it, expect } from 'vitest';
import { keymap, matchCombo, resolveBinding } from './keymap';

const ev = (o: Partial<KeyboardEvent>) =>
  ({
    key: '',
    altKey: false,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    ...o,
  }) as KeyboardEvent;

describe('matchCombo', () => {
  it('matches a plain key only without modifiers', () => {
    expect(matchCombo(ev({ key: 'Enter' }), 'Enter')).toBe(true);
    expect(matchCombo(ev({ key: 'Enter', altKey: true }), 'Enter')).toBe(false);
  });
  it('matches Alt combos', () => {
    expect(matchCombo(ev({ key: 'ArrowUp', altKey: true }), 'Alt+ArrowUp')).toBe(true);
    expect(matchCombo(ev({ key: 'ArrowUp' }), 'Alt+ArrowUp')).toBe(false);
  });
  it('matches Mod as meta OR ctrl', () => {
    expect(matchCombo(ev({ key: 'k', metaKey: true }), 'Mod+k')).toBe(true);
    expect(matchCombo(ev({ key: 'k', ctrlKey: true }), 'Mod+k')).toBe(true);
    expect(matchCombo(ev({ key: 'k' }), 'Mod+k')).toBe(false);
  });
  it('distinguishes Shift+Arrow from Arrow', () => {
    expect(matchCombo(ev({ key: 'ArrowUp', shiftKey: true }), 'Shift+ArrowUp')).toBe(true);
    expect(matchCombo(ev({ key: 'ArrowUp', shiftKey: true }), 'ArrowUp')).toBe(false);
  });
  it('symbol keys ignore shift enforcement (?)', () => {
    expect(matchCombo(ev({ key: '?', shiftKey: true }), '?')).toBe(true);
  });
});

describe('resolveBinding', () => {
  it('resolves Enter in nav mode to add-sibling', () => {
    expect(resolveBinding(ev({ key: 'Enter' }), 'nav')?.action).toBe('add-sibling');
  });
  it('Escape in edit mode commits', () => {
    expect(resolveBinding(ev({ key: 'Escape' }), 'edit')?.action).toBe('commit-edit');
  });
  it('nav-only bindings do not fire in edit mode', () => {
    expect(resolveBinding(ev({ key: 'ArrowUp' }), 'edit')).toBeUndefined();
  });
  it('every binding has a description and group', () => {
    for (const b of keymap) {
      expect(b.description.length).toBeGreaterThan(0);
      expect(b.group.length).toBeGreaterThan(0);
    }
  });
});

describe('arrange ショートカット', () => {
  it('Shift+L で arrange を解決する', () => {
    const e = { key: 'L', altKey: false, shiftKey: true, ctrlKey: false, metaKey: false };
    expect(resolveBinding(e, 'nav')?.action).toBe('arrange');
  });
});
