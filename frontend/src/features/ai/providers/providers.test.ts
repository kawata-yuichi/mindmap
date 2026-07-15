import { describe, it, expect } from 'vitest';
import { extractOpenAIText } from './openai';
import { extractGeminiText } from './gemini';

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
