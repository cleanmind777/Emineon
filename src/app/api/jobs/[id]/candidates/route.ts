import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleAuth } from '@/lib/auth-utils';

export const runtime = 'nodejs';

// Helper: map kanban stage id/name to ApplicationStatus enum
function mapStageToStatus(stage: string): any {
  const key = (stage || '').toLowerCase();
  switch (key) {
    case 'sourced':
    case 'applied':
      return 'PENDING';
    case 'screened':
      return 'REVIEWING';
    case 'interviewing':
      return 'INTERVIEW_SCHEDULED';
    case 'submitted':
      return 'INTERVIEWED';
    case 'offer':
      return 'OFFER_EXTENDED';
    case 'hired':
      return 'HIRED';
    case 'rejected':
      return 'REJECTED';
    case 'withdrawn':
      return 'WITHDRAWN';
    default:
      return 'REVIEWING';
  }
}

// GET /api/jobs/[id]/candidates — list candidates (applications) for a job
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    const jobId = params.id;

    const applications = await prisma.application.findMany({
      where: { jobId },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            currentTitle: true,
            currentLocation: true,
            technicalSkills: true,
            experienceYears: true,
            summary: true,
            status: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // @ts-ignore
    (NextResponse as any).revalidateTag?.(`job:${jobId}:candidates`);
    return NextResponse.json(applications);
  } catch (error) {
    console.error('Error fetching job candidates:', error);
    return NextResponse.json({ error: 'Failed to fetch candidates' }, { status: 500 });
  }
}

// POST /api/jobs/[id]/candidates — add one or many candidates to a job
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    const jobId = params.id;
    const body = await request.json();
    const candidateIds = body.candidateIds || (body.candidateId ? [body.candidateId] : []);

    if (!candidateIds || candidateIds.length === 0) {
      return NextResponse.json({ error: 'No candidate IDs provided' }, { status: 400 });
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    const candidates = await prisma.candidate.findMany({
      where: { id: { in: candidateIds } }
    });
    if (candidates.length !== candidateIds.length) {
      const foundIds = candidates.map(c => c.id);
      const missingIds = candidateIds.filter((id: string) => !foundIds.includes(id));
      return NextResponse.json({ error: `Candidates not found: ${missingIds.join(', ')}` }, { status: 404 });
    }

    const existingApplications = await prisma.application.findMany({
      where: { jobId, candidateId: { in: candidateIds } }
    });

    const existingCandidateIds = existingApplications.map(app => app.candidateId);
    const newCandidateIds = candidateIds.filter((id: string) => !existingCandidateIds.includes(id));

    const results = {
      success: true,
      added: [] as Array<{
        applicationId: string;
        candidate: {
          id: string;
          firstName: string;
          lastName: string;
          email: string;
          currentTitle: string | null;
        };
      }>,
      skipped: [] as Array<{ id: string; name: string; reason: string }>,
      total: candidateIds.length
    };

    if (existingCandidateIds.length > 0) {
      const skippedCandidates = candidates.filter(c => existingCandidateIds.includes(c.id));
      results.skipped = skippedCandidates.map(c => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        reason: 'Already assigned to this job'
      }));
    }

    if (newCandidateIds.length > 0) {
      await prisma.application.createMany({
        data: newCandidateIds.map((candidateId: string) => ({
          jobId,
          candidateId,
          status: 'PENDING',
          source: 'manual_assignment',
          updatedAt: new Date(),
        }))
      });

      const createdApplications = await prisma.application.findMany({
        where: { jobId, candidateId: { in: newCandidateIds } },
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              currentTitle: true,
            }
          }
        }
      });

      results.added = createdApplications.map(app => ({
        applicationId: app.id,
        candidate: app.candidate
      }));
    }

    try { const { revalidateTag } = await import('next/cache'); revalidateTag(`job:${jobId}:candidates`); } catch {}
    return NextResponse.json(results);
  } catch (error: any) {
    console.error('Error adding candidates to job:', error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: 'One or more candidates are already assigned to this job' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to add candidates to job', details: error.message },
      { status: 500 }
    );
  }
}

// PUT /api/jobs/[id]/candidates — update candidate stage for this job
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    const jobId = params.id;
    const { candidateId, stage } = await request.json();

    if (!candidateId || !stage) {
      return NextResponse.json({ error: 'candidateId and stage are required' }, { status: 400 });
    }

    const status = mapStageToStatus(stage);

    const app = await prisma.application.update({
      where: { candidateId_jobId: { candidateId, jobId } },
      data: { status, updatedAt: new Date() },
      include: { candidate: true }
    });

    try { const { revalidateTag } = await import('next/cache'); revalidateTag(`job:${jobId}:candidates`); } catch {}
    return NextResponse.json({ success: true, application: app });
  } catch (error) {
    console.error('Error updating application stage:', error);
    return NextResponse.json({ error: 'Failed to update stage' }, { status: 500 });
  }
}

// DELETE /api/jobs/[id]/candidates — remove candidate from job
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    const jobId = params.id;
    const { candidateId } = await request.json();
    if (!candidateId) {
      return NextResponse.json({ error: 'Candidate ID is required' }, { status: 400 });
    }

    await prisma.application.delete({
      where: { candidateId_jobId: { candidateId, jobId } }
    });

    try { const { revalidateTag } = await import('next/cache'); revalidateTag(`job:${jobId}:candidates`); } catch {}
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error removing candidate from job:', error);
    return NextResponse.json(
      { error: 'Failed to remove candidate from job', details: error.message },
      { status: 500 }
    );
  }
}