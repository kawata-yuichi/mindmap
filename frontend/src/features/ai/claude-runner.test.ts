import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { parseClaudeEnvelope, runStructured } from './claude-runner';

const ok = (result: string) =>
  JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result });

describe('parseClaudeEnvelope', () => {
  it('returns the result string on success', () => {
    expect(parseClaudeEnvelope(ok('{"a":1}'))).toBe('{"a":1}');
  });
  it('throws on is_error', () => {
    expect(() =>
      parseClaudeEnvelope(JSON.stringify({ subtype: 'error', is_error: true, result: '' })),
    ).toThrow();
  });
  it('throws on non-JSON stdout', () => {
    expect(() => parseClaudeEnvelope('not json')).toThrow();
  });
});

describe('runStructured', () => {
  const schema = z.object({ text: z.string() });

  it('parses and validates a good response', async () => {
    const run = vi.fn(async () => '{"text":"hi"}');
    expect(await runStructured(run, 'p', schema, 'm')).toEqual({ text: 'hi' });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('retries once then succeeds', async () => {
    const run = vi.fn().mockResolvedValueOnce('garbage').mockResolvedValueOnce('{"text":"ok"}');
    expect(await runStructured(run, 'p', schema, 'm')).toEqual({ text: 'ok' });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('throws after two failures', async () => {
    const run = vi.fn(async () => 'garbage');
    await expect(runStructured(run, 'p', schema, 'm')).rejects.toThrow();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('strips code fences before parsing', async () => {
    const run = vi.fn(async () => '```json\n{"text":"fenced"}\n```');
    expect(await runStructured(run, 'p', schema, 'm')).toEqual({ text: 'fenced' });
  });
});
