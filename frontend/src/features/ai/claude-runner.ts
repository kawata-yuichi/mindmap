import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { ZodType } from 'zod';

const execFileAsync = promisify(execFile);

export function parseClaudeEnvelope(stdout: string): string {
  let env: { subtype?: string; is_error?: boolean; result?: unknown };
  try {
    env = JSON.parse(stdout);
  } catch {
    throw new Error('claude の出力を JSON として解析できませんでした');
  }
  if (env.is_error || env.subtype !== 'success' || typeof env.result !== 'string') {
    throw new Error('claude の実行に失敗しました');
  }
  return env.result;
}

function stripFences(text: string): string {
  const m = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return (m ? m[1] : text).trim();
}

export type RawRunner = (prompt: string, model: string) => Promise<string>;

export async function runStructured<T>(
  run: RawRunner,
  prompt: string,
  schema: ZodType<T>,
  model: string,
): Promise<T> {
  let lastErr = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await run(prompt, model);
    try {
      const parsed = schema.safeParse(JSON.parse(stripFences(text)));
      if (parsed.success) return parsed.data;
      lastErr = parsed.error.message;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(`AI応答の解析に失敗しました: ${lastErr}`);
}

export const spawnClaude: RawRunner = async (prompt, model) => {
  const { stdout } = await execFileAsync(
    'claude',
    ['-p', prompt, '--output-format', 'json', '--model', model],
    { maxBuffer: 10 * 1024 * 1024, timeout: 60_000 },
  );
  return parseClaudeEnvelope(stdout);
};
