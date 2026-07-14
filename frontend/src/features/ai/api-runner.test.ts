import { describe, it, expect, vi, afterEach } from 'vitest';
import { extractAnthropicText, createApiRunner } from './api-runner';

afterEach(() => vi.restoreAllMocks());

describe('extractAnthropicText', () => {
  it('returns the first text block content', () => {
    const env = { content: [{ type: 'text', text: '{"suggestions":[]}' }] };
    expect(extractAnthropicText(env)).toBe('{"suggestions":[]}');
  });
  it('skips non-text blocks and finds the text block', () => {
    const env = { content: [{ type: 'thinking' }, { type: 'text', text: 'hi' }] };
    expect(extractAnthropicText(env)).toBe('hi');
  });
  it('throws when there is no text content', () => {
    expect(() => extractAnthropicText({ content: [] })).toThrow();
    expect(() => extractAnthropicText({})).toThrow();
  });
});

describe('createApiRunner', () => {
  it('POSTs to the Anthropic messages endpoint with the key and returns the text', async () => {
    const f = vi.fn(
      async () =>
        new Response(JSON.stringify({ content: [{ type: 'text', text: 'RESULT' }] }), {
          status: 200,
        }),
    );
    vi.stubGlobal('fetch', f);
    const run = createApiRunner('sk-ant-test');
    const out = await run('my prompt', 'claude-haiku-4-5-20251001');
    expect(out).toBe('RESULT');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('sk-ant-test');
    expect((init.headers as Record<string, string>)['anthropic-version']).toBe('2023-06-01');
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe('claude-haiku-4-5-20251001');
    expect(body.messages[0]).toEqual({ role: 'user', content: 'my prompt' });
  });

  it('throws with the API error text on a non-2xx response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{"error":{"message":"bad key"}}', { status: 401 })),
    );
    const run = createApiRunner('sk-ant-bad');
    await expect(run('p', 'm')).rejects.toThrow(/401/);
  });
});
