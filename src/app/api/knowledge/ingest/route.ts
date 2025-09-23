// PRISMA_REMOVED: This file needs to be updated to use new database queries
import { db } from '@/lib/db/queries';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';
import { z } from 'zod';
import { embedTextSmall1536, toVectorLiteral } from '@/lib/embeddings';

export async function POST(req: NextRequest) {
  // Allow either Clerk user or internal token for automation
  const { userId } = auth();
  const token = req.headers.get('x-ingest-token');
  const internalOk = token && process.env.KNOWLEDGE_INGEST_TOKEN && token === process.env.KNOWLEDGE_INGEST_TOKEN;
  if (!userId && !internalOk) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const schema = z.object({
    title: z.string().min(2),
    text: z.string().min(10),
    sourceType: z.enum(['CANDIDATE','JOB','PROJECT','CLIENT']).optional(),
    sourceId: z.string().optional(),
    namespace: z.string().optional(),
  });
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.flatten() }, { status: 400 });
  const { title, text, sourceType, sourceId } = parsed.data;

  // compute embedding
  const vec = await embedTextSmall1536(`${title}\n\n${text}`);

  // store in SearchDocument; pgvector column named embedding
  const doc = await db.searchDocument.create({
    data: {
      title,
      text,
      sourceType: (sourceType as any) ?? 'CLIENT',
      sourceId: sourceId ?? 'manual',
      embedding: (vec as any),
    },
  });

  return NextResponse.json({ success: true, id: doc.id });
}


