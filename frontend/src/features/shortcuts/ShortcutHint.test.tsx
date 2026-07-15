import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ShortcutHint } from './ShortcutHint';

describe('ShortcutHint', () => {
  it('左上ヒント文言を表示する', () => {
    render(<ShortcutHint />);
    expect(screen.getByText('ショートカット一覧は shift + /')).toBeInTheDocument();
  });
});
