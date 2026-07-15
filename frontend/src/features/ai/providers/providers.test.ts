import { describe, it, expect, vi, afterEach } from 'vitest';
import { extractOpenAIText, createOpenAIRunner } from './openai';
import { extractGeminiText, createGeminiRunner } from './gemini';

afterEach(() => vi.restoreAllMocks());

describe('extractOpenAIText', () => {
  it('choices[0].message.content を返す', () => {
    expect(extractOpenAIText({ choices: [{ message: { content: 'hi' } }] })).toBe('hi');
  });
  it('content が無ければ throw', () => {
    expect(() => extractOpenAIText({ choices: [] })).toThrow();
  });
});

describe('extractGeminiText', () => {
  it('candidates[0].content.parts の text を連結して返す', () => {
    expect(
      extractGeminiText({ candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] }),
    ).toBe('ab');
  });
  it('text が無ければ throw', () => {
    expect(() => extractGeminiText({ candidates: [{ content: { parts: [] } }] })).toThrow();
  });
});

describe('createOpenAIRunner', () => {
  it('POSTs to OpenAI endpoint with correct headers and body, returns text', async () => {
    const f = vi.fn(
      async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), {
          status: 200,
        }),
    );
    vi.stubGlobal('fetch', f);
    const run = createOpenAIRunner('sk');
    const out = await run('hi', 'gpt-4o-mini');
    expect(out).toBe('ok');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['authorization']).toBe('Bearer sk');
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'hi' }],
    });
  });

  it('throws with status code on non-OK response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('bad key', { status: 401 })),
    );
    const run = createOpenAIRunner('sk');
    await expect(run('hi', 'gpt-4o-mini')).rejects.toThrow(/401/);
  });
});

describe('createGeminiRunner', () => {
  it('POSTs to Gemini endpoint with key in query, correct body, returns text', async () => {
    const f = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', f);
    const run = createGeminiRunner('gk');
    const out = await run('hi', 'gemini-2.0-flash');
    expect(out).toBe('ok');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=gk',
    );
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      contents: [{ parts: [{ text: 'hi' }] }],
    });
  });

  it('throws with status code on non-OK response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('bad', { status: 400 })),
    );
    const run = createGeminiRunner('gk');
    await expect(run('hi', 'gemini-2.0-flash')).rejects.toThrow(/400/);
  });
});
