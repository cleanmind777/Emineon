import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';
import { z } from 'zod';
import { getTools } from '@/lib/copilot/registry';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const tools = getTools();
  return NextResponse.json({
    success: true,
    tools: Object.values(tools).map(t => ({ name: t.name, description: t.description })),
  });
}

export async function POST(req: NextRequest) {
  const { userId } = auth();
  if (!userId) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const schema = z.object({
    tool: z.string().min(1),
    input: z.any(),
    idempotencyKey: z.string().min(8).max(120).optional(),
    role: z.string().optional(),
    dryRun: z.boolean().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.flatten() }, { status: 400 });

  const { tool: toolName, input, idempotencyKey, role, dryRun } = parsed.data;
  const tools = getTools();
  const tool = tools[toolName];
  if (!tool) return NextResponse.json({ success: false, error: 'Unknown tool' }, { status: 404 });

  // Idempotency check
  if (idempotencyKey) {
    const existing = await prisma.copilotAudit.findUnique({ where: { idempotencyKey } }).catch(() => null);
    if (existing) return NextResponse.json({ success: true, idempotent: true, result: existing.result, auditId: existing.id });
  }

  // Validate + authorize
  const inputParsed = tool.inputSchema.safeParse(input);
  if (!inputParsed.success) return NextResponse.json({ success: false, error: inputParsed.error.flatten() }, { status: 400 });
  const ctx = { userId, role };
  const allowed = await tool.authorize(ctx, inputParsed.data);
  if (!allowed) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });

  const audit = await prisma.copilotAudit.create({
    data: {
      tool: tool.name,
      userId,
      role: role || 'user',
      input: inputParsed.data as any,
      status: dryRun ? 'accepted' : 'in_progress',
      idempotencyKey: idempotencyKey || `${tool.name}_${userId}_${Date.now()}`,
    },
  });

  if (dryRun) {
    return NextResponse.json({ success: true, dryRun: true, auditId: audit.id });
  }

  try {
    const result = await tool.handler(ctx, inputParsed.data);
    await prisma.copilotAudit.update({ where: { id: audit.id }, data: { status: 'completed', result: result as any } });
    return NextResponse.json({ success: true, result, auditId: audit.id });
  } catch (error: any) {
    await prisma.copilotAudit.update({ where: { id: audit.id }, data: { status: 'failed', error: String(error?.message || error) } });
    return NextResponse.json({ success: false, error: String(error?.message || error), auditId: audit.id }, { status: 500 });
  }
}


