import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';
import { prisma } from '@/lib/prisma';
import { indexJobById, removeFromIndex } from '@/lib/ai/search-index';

export const runtime = 'nodejs';

// GET /api/jobs/[id] - Get job details by ID
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Temporarily bypass auth for development (like main jobs API)
    console.log('🔓 Bypassing auth for job detail GET endpoint in development...');
    
    // TODO: Re-enable authentication after testing
    // const { userId } = auth();
    // if (!userId) {
    //   return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // }

    const jobId = params.id;

    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        title: true,
        description: true,
        department: true,
        location: true,
        status: true,
        salaryMin: true,
        salaryMax: true,
        salaryCurrency: true,
        experienceLevel: true,
        benefits: true,
        requirements: true,
        responsibilities: true,
        isRemote: true,
        publicToken: true,
        employmentType: true,
        projectId: true,
        publishedAt: true,
        expiresAt: true,
        createdAt: true,
        updatedAt: true,
        pipelineStages: true,
        slaDeadline: true,
        slaDays: true,
        client: { select: { id: true, name: true, logoUrl: true } },
        project: { select: { id: true, name: true, clientName: true } },
        applications: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            candidate: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                currentLocation: true,
                technicalSkills: true,
                experienceYears: true,
                currentTitle: true,
                status: true,
                createdAt: true,
                originalCvUrl: true,
                originalCvFileName: true,
              }
            }
          }
        },
        _count: { select: { applications: true } },
      }
    });

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    try { const { revalidateTag } = await import('next/cache'); revalidateTag('jobs:list'); revalidateTag(`job:${jobId}`); } catch {}
    return NextResponse.json(job);
  } catch (error) {
    console.error('Error fetching job:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/jobs/[id] - Update job
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Temporarily bypass auth for development (like main jobs API)
    console.log('🔓 Bypassing auth for job detail PUT endpoint in development...');
    
    // TODO: Re-enable authentication after testing
    // const { userId } = auth();
    // if (!userId) {
    //   return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // }

    const jobId = params.id;
    const body = await request.json();

    const job = await prisma.job.update({
      where: {
        id: jobId
      },
      data: {
        ...body,
        updatedAt: new Date()
      },
      include: {
        applications: true,
        _count: {
          select: {
            applications: true,
          }
        }
      }
    });

    // Incremental indexing (non-blocking)
    indexJobById(jobId).catch(err => console.error('Index job failed:', err));

    return NextResponse.json(job);
  } catch (error) {
    console.error('Error updating job:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/jobs/[id] - Delete job
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Temporarily bypass auth for development (like main jobs API)
    console.log('🔓 Bypassing auth for job detail DELETE endpoint in development...');
    
    // TODO: Re-enable authentication after testing
    // const { userId } = auth();
    // if (!userId) {
    //   return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // }

    const jobId = params.id;

    await prisma.job.delete({
      where: {
        id: jobId
      }
    });

    // Remove from proprietary index (non-blocking)
    removeFromIndex('JOB', jobId).catch(err => console.error('Remove from index failed:', err));

    try { const { revalidateTag } = await import('next/cache'); revalidateTag('jobs:list'); } catch {}
    return NextResponse.json({ message: 'Job deleted successfully' });
  } catch (error) {
    console.error('Error deleting job:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 