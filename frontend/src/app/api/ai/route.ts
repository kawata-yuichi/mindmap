import { NextResponse } from 'next/server';
import type { MindmapDoc } from '@/features/mindmap/model/types';
import type { AiOp } from '@/features/ai/types';
import {
  buildSuggestPrompt,
  buildGapsPrompt,
  buildRewritePrompt,
  SuggestSchema,
  GapsSchema,
  RewriteSchema,
} from '@/features/ai/ops';
import { runStructured, spawnClaude } from '@/features/ai/claude-runner';
import { createApiRunner } from '@/features/ai/api-runner';

const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

interface Body {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function POST(req: Request) {
  try {
    // ハッカソン版: x-anthropic-key があれば Anthropic API を使い、無ければ claude -p にフォールバック。
    const apiKey = req.headers.get('x-anthropic-key');
    const model = req.headers.get('x-anthropic-model') || DEFAULT_MODEL;
    const runner = apiKey ? createApiRunner(apiKey) : spawnClaude;

    const { op, doc, targetId, instruction } = (await req.json()) as Body;
    if (op === 'suggest') {
      if (!targetId) throw new Error('targetId が必要です');
      const r = await runStructured(
        runner,
        buildSuggestPrompt(doc, targetId),
        SuggestSchema,
        model,
      );
      return NextResponse.json(r);
    }
    if (op === 'gaps') {
      const r = await runStructured(runner, buildGapsPrompt(doc), GapsSchema, model);
      return NextResponse.json(r);
    }
    if (op === 'rewrite') {
      if (!targetId || !instruction) throw new Error('targetId と instruction が必要です');
      const r = await runStructured(
        runner,
        buildRewritePrompt(doc, targetId, instruction),
        RewriteSchema,
        model,
      );
      return NextResponse.json(r);
    }
    throw new Error(`未知の op: ${String(op)}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
