import type { RawRunner } from './claude-runner';

// Anthropic Messages API のレスポンスから最初の text ブロックを取り出す（純粋）。
export function extractAnthropicText(json: unknown): string {
  const content = (json as { content?: { type: string; text?: string }[] }).content;
  const block = content?.find((b) => b.type === 'text' && typeof b.text === 'string');
  if (!block?.text) throw new Error('Anthropic API 応答に text ブロックがありません');
  return block.text;
}

// UI 登録の API キーで Anthropic Messages API を直接呼ぶ RawRunner を生成する。
// サーバ（Node）から呼ぶため CORS は発生しない。claude -p の代替。
export function createApiRunner(apiKey: string): RawRunner {
  return async (prompt, model) => {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Anthropic API ${res.status}: ${text.slice(0, 200)}`);
    }
    return extractAnthropicText(await res.json());
  };
}
