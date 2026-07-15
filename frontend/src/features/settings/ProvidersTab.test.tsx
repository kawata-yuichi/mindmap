import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProvidersTab } from './ProvidersTab';
import { getAiSettings } from '@/lib/storage/ai-settings';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
});

describe('ProvidersTab', () => {
  it('アクティブプロバイダを変更すると保存される', async () => {
    render(<ProvidersTab />);
    await userEvent.selectOptions(screen.getByLabelText('使用プロバイダ'), 'openai');
    expect(getAiSettings().activeProvider).toBe('openai');
  });

  it('キー入力が保存される', async () => {
    render(<ProvidersTab />);
    await userEvent.type(screen.getByLabelText('ChatGPT API キー'), 'sk-openai');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getAiSettings().providers.openai.key).toBe('sk-openai');
  });
});
