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

const MODEL = 'claude-haiku-4-5-20251001';

interface Body {
  op: AiOp;
  doc: MindmapDoc;
  targetId?: string;
  instruction?: string;
}

export async function POST(req: Request) {
  try {
    const { op, doc, targetId, instruction } = (await req.json()) as Body;
    if (op === 'suggest') {
      if (!targetId) throw new Error('targetId が必要です');
      const r = await runStructured(
        spawnClaude,
        buildSuggestPrompt(doc, targetId),
        SuggestSchema,
        MODEL,
      );
      return NextResponse.json(r);
    }
    if (op === 'gaps') {
      const r = await runStructured(spawnClaude, buildGapsPrompt(doc), GapsSchema, MODEL);
      return NextResponse.json(r);
    }
    if (op === 'rewrite') {
      if (!targetId || !instruction) throw new Error('targetId と instruction が必要です');
      const r = await runStructured(
        spawnClaude,
        buildRewritePrompt(doc, targetId, instruction),
        RewriteSchema,
        MODEL,
      );
      return NextResponse.json(r);
    }
    throw new Error(`未知の op: ${String(op)}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
