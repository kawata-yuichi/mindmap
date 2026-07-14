import { describe, it, expect } from 'vitest';
import { initHistory, pushHistory, undo, redo, canUndo, canRedo } from './history';

describe('history', () => {
  it('push/undo/redo cycle', () => {
    let h = initHistory(0);
    h = pushHistory(h, 1);
    h = pushHistory(h, 2);
    expect(h.present).toBe(2);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe(1);
    h = undo(h);
    expect(h.present).toBe(0);
    expect(canUndo(h)).toBe(false);
    h = redo(h);
    expect(h.present).toBe(1);
  });
  it('push clears future', () => {
    let h = pushHistory(pushHistory(initHistory(0), 1), 2);
    h = undo(h); // present=1, future=[2]
    h = pushHistory(h, 9);
    expect(h.present).toBe(9);
    expect(canRedo(h)).toBe(false);
  });
  it('undo/redo at ends are no-ops', () => {
    const h = initHistory(0);
    expect(undo(h).present).toBe(0);
    expect(redo(h).present).toBe(0);
  });
});
