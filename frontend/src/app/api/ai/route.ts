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
import { runStructured } from '@/features/ai/claude-runner';
import { resolveRunner } from '@/features/ai/select-runner';

interface Body {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function POST(req: Request) {
  try {
    const { runner, model } = resolveRunner({
      provider: req.headers.get('x-ai-provider'),
      key: req.headers.get('x-ai-key'),
      model: req.headers.get('x-ai-model'),
    });

    const { op, doc, targetId, instruction } = (await req.json()) as Body;
    if (op === 'suggest') {
      if (!targetId) throw new Error('targetId が必要です');
      return NextResponse.json(
        await runStructured(runner, buildSuggestPrompt(doc, targetId), SuggestSchema, model),
      );
    }
    if (op === 'gaps') {
      return NextResponse.json(
        await runStructured(runner, buildGapsPrompt(doc), GapsSchema, model),
      );
    }
    if (op === 'rewrite') {
      if (!targetId || !instruction) throw new Error('targetId と instruction が必要です');
      return NextResponse.json(
        await runStructured(
          runner,
          buildRewritePrompt(doc, targetId, instruction),
          RewriteSchema,
          model,
        ),
      );
    }
    throw new Error(`未知の op: ${String(op)}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
