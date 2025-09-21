export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { OpenAI } from 'openai';

type ToolResult = { type: string; payload: any };

async function runDbQuery(payload: any): Promise<ToolResult> {
  const { prisma } = await import('@/lib/prisma');
  // Very simple passthrough; in production restrict/validate
  const { model, where = {}, take = 20 } = payload || {};
  if (!model || !prisma[model]) throw new Error('Invalid model');
  // @ts-ignore dynamic access
  const items = await prisma[model].findMany({ where, take });
  return { type: 'db_query', payload: { items } };
}

async function runSearch(payload: any): Promise<ToolResult> {
  const appId = process.env.ALGOLIA_APP_ID!;
  const searchKey = process.env.ALGOLIA_SEARCH_KEY!;
  const q = payload?.q ?? '';
  const limit = Math.min(Number(payload?.limit ?? 20), 100);
  const filters = payload?.filters;
  const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/emineon_entities/query`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Algolia-Application-Id': appId,
      'X-Algolia-API-Key': searchKey,
    },
    body: JSON.stringify({ query: q, hitsPerPage: limit, filters }),
  });
  if (!res.ok) throw new Error(`Algolia error ${res.status}`);
  const data = await res.json();
  return { type: 'search', payload: { items: data.hits || [], total: data.nbHits || 0 } };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    // Define simple tools contract
    const tools = [
      { name: 'db_query', type: 'function', input_schema: { type: 'object', additionalProperties: true } as any },
      { name: 'search_entities', type: 'function', input_schema: { type: 'object', additionalProperties: true } as any },
    ] as any;

    const plan = await openai.responses.create({
      model: process.env.OPENAI_RESPONSES_MODEL || 'gpt-4.1-mini',
      input: [
        { role: 'system', content: 'You are a planner. Choose the best tool and return structured JSON.' },
        { role: 'user', content: JSON.stringify(body || {}) },
      ],
      tools,
      tool_choice: 'auto' as any,
      temperature: 0,
    });

    const toolCall = (plan as any)?.output?.find?.((o: any) => o.type === 'tool_use') || (plan as any)?.output?.[0];

    // Fallback routing if model didn't pick a tool
    if (!toolCall) {
      if (typeof body?.query === 'string' && body.query.trim().length > 0) {
        const result = await runSearch({ q: body.query, limit: body.limit, filters: body.filters });
        return NextResponse.json({ ok: true, result });
      }
      if (body?.model) {
        const result = await runDbQuery(body);
        return NextResponse.json({ ok: true, result });
      }
      return NextResponse.json({ error: 'No tool selected' }, { status: 400 });
    }

    let result: ToolResult;
    const toolName = toolCall.name || toolCall?.tool_name;
    const toolArgs = toolCall.arguments || toolCall?.input || {};
    switch (toolName) {
      case 'db_query':
        result = await runDbQuery(toolArgs);
        break;
      case 'search_entities':
        result = await runSearch(toolArgs);
        break;
      default:
        return NextResponse.json({ error: 'Unsupported tool' }, { status: 400 });
    }

    return NextResponse.json({ ok: true, result });
  } catch (err: any) {
    console.error('/agent/execute failed', err);
    return NextResponse.json({ error: err?.message ?? 'Internal error' }, { status: 500 });
  }
}


