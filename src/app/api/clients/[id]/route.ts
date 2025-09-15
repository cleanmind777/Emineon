import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleAuth } from '@/lib/auth-utils';
import { indexClientById, removeFromIndex } from '@/lib/ai/search-index';

export const runtime = 'nodejs';

// GET /api/clients/[id]
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) return authResult.response;

    const client = await prisma.client.findUnique({
      where: { id: params.id },
      include: {
        projects: { select: { id: true, name: true, status: true, endDate: true } },
        jobs: { select: { id: true, title: true, status: true, createdAt: true } },
        _count: { select: { projects: true, jobs: true, comments: true, activities: true } },
      },
    });
    if (!client) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: client });
  } catch (error) {
    console.error('Error fetching client:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch client' }, { status: 500 });
  }
}

// PUT /api/clients/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) return authResult.response;
    const body = await request.json();
    const updated = await prisma.client.update({ where: { id: params.id }, data: body });

    // Incremental indexing (non-blocking)
    indexClientById(params.id).catch(err => console.error('Index client failed:', err));
    try {
      const { revalidateTag } = await import('next/cache');
      revalidateTag('clients:list');
      revalidateTag(`client:${params.id}`);
    } catch {}
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating client:', error);
    if ((error as any)?.code === 'P2025') {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ success: false, error: 'Failed to update client' }, { status: 500 });
  }
}

// DELETE /api/clients/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) return authResult.response;
    await prisma.client.delete({ where: { id: params.id } });
    // Remove from index (non-blocking)
    removeFromIndex('CLIENT', params.id).catch(err => console.error('Remove from index failed:', err));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting client:', error);
    if ((error as any)?.code === 'P2025') {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ success: false, error: 'Failed to delete client' }, { status: 500 });
  }
}


