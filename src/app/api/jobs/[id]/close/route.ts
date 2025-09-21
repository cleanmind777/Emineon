import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

// POST /api/jobs/[id]/close
// Body: { outcome: 'WON' | 'LOST', reason: string, notes?: string }
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const jobId = params.id;
    const { outcome, reason, notes } = await request.json();

    if (!jobId) {
      return NextResponse.json({ error: 'Missing job id' }, { status: 400 });
    }
    if (!outcome || !['WON', 'LOST'].includes(outcome)) {
      return NextResponse.json({ error: 'Invalid outcome' }, { status: 400 });
    }
    if (!reason || typeof reason !== 'string') {
      return NextResponse.json({ error: 'Reason is required' }, { status: 400 });
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // Update status to CLOSED with robust fallback if close columns are missing
    let updated;
    try {
      updated = await prisma.job.update({
        where: { id: jobId },
        data: { 
          status: 'CLOSED' as any, 
          closeOutcome: outcome as any,
          closeReason: reason,
          closedAt: new Date(),
          updatedAt: new Date() 
        },
      });
    } catch (e: any) {
      console.warn('Primary close update failed, trying fallback without close columns:', e?.code || e?.message);
      // Fallback: update only status if the DB hasn't been migrated yet
      updated = await prisma.job.update({
        where: { id: jobId },
        data: { status: 'CLOSED' as any, updatedAt: new Date() },
      });
    }

    // Record project activity with outcome/reason (if project exists)
    try {
      if ((job as any).projectId) {
        await prisma.projectActivity.create({
          data: {
            projectId: (job as any).projectId as string,
            type: 'STATUS_UPDATED' as any,
            title: `Job ${outcome === 'WON' ? 'Closed as Won' : 'Closed as Lost'}`,
            description: `Reason: ${reason}${notes ? `\nNotes: ${notes}` : ''}`,
            metadata: { jobId, outcome, reason, notes } as any,
          },
        });
      }
    } catch (e) {
      console.warn('Failed to create project activity for close event:', e);
    }

    try { const { revalidateTag } = await import('next/cache'); revalidateTag('jobs:list'); revalidateTag(`job:${jobId}`); } catch {}
    return NextResponse.json({ success: true, job: updated });
  } catch (error: any) {
    console.error('Error closing job:', error);
    const body: any = { error: 'Internal server error', details: error?.message, code: error?.code };
    if (process.env.NODE_ENV === 'development') body.stack = error?.stack;
    return NextResponse.json(body, { status: 500 });
  }
}


