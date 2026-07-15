import type { RawRunner } from '@/features/ai/claude-runner';

export function extractOpenAIText(json: unknown): string {
  const content = (json as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message
    ?.content;
  if (typeof content !== 'string' || !content)
    throw new Error('OpenAI 応答に content がありません');
  return content;
}

// OpenAI Chat Completions を叩く RawRunner。サーバ（Node）から呼ぶため CORS なし。
export function createOpenAIRunner(apiKey: string): RawRunner {
  return async (prompt, model) => {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`OpenAI API ${res.status}: ${t.slice(0, 200)}`);
    }
    return extractOpenAIText(await res.json());
  };
}
