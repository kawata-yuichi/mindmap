import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShortcutsOverlay } from './ShortcutsOverlay';
import { keymap } from '@/features/mindmap/keymap';

describe('ShortcutsOverlay', () => {
  it('lists every keymap description (single source of truth)', () => {
    render(<ShortcutsOverlay onClose={() => {}} />);
    for (const b of keymap) {
      expect(screen.getAllByText(b.description).length).toBeGreaterThan(0);
    }
  });
  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<ShortcutsOverlay onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
