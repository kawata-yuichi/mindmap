import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitForElementToBeRemoved } from '@testing-library/react';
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
  it('初期表示はLLM選択ボタンのみ（キー入力欄なし）', () => {
    render(<ProvidersTab />);
    expect(screen.getByRole('button', { name: 'Claude' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ChatGPT' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gemini' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/API キー/)).toBeNull();
  });

  it('LLMボタンで使用LLMが切り替わり、そのLLMの欄だけが表示される', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    expect(getAiSettings().activeProvider).toBe('openai');
    expect(screen.getByLabelText('ChatGPT API キー')).toBeInTheDocument();
    expect(screen.queryByLabelText('Claude API キー')).toBeNull();
  });

  it('キー入力→保存で永続化され「保存しました」が表示される', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    await userEvent.type(screen.getByLabelText('ChatGPT API キー'), 'sk-openai');
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(getAiSettings().providers.openai.key).toBe('sk-openai');
    expect(screen.getByRole('status')).toHaveTextContent('保存しました');
  });

  it('LLMを切り替えても編集途中のキーは保持される', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    await userEvent.type(screen.getByLabelText('ChatGPT API キー'), 'sk-openai');
    await userEvent.click(screen.getByRole('button', { name: 'Claude' }));
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    expect(screen.getByLabelText('ChatGPT API キー')).toHaveValue('sk-openai');
  });

  it('「保存しました」は約2秒で消える', async () => {
    render(<ProvidersTab />);
    await userEvent.click(screen.getByRole('button', { name: 'ChatGPT' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByRole('status')).toBeInTheDocument();
    await waitForElementToBeRemoved(() => screen.queryByRole('status'), { timeout: 3500 });
  });
});
