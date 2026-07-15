import type { RawRunner } from '@/features/ai/claude-runner';

export function extractGeminiText(json: unknown): string {
  const parts = (json as { candidates?: { content?: { parts?: { text?: string }[] } }[] })
    .candidates?.[0]?.content?.parts;
  const text = parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Gemini 応答に text がありません');
  return text;
}

// Gemini generateContent を叩く RawRunner。key はクエリ文字列で渡す。
export function createGeminiRunner(apiKey: string): RawRunner {
  return async (prompt, model) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Gemini API ${res.status}: ${t.slice(0, 200)}`);
    }
    return extractGeminiText(await res.json());
  };
}
