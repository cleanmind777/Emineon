import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleAuth } from '@/lib/auth-utils';
import { indexClientById } from '@/lib/ai/search-index';

export const runtime = 'nodejs';

// GET /api/clients?search=&page=1&limit=20
export async function GET(request: NextRequest) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) return authResult.response;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
    const search = (searchParams.get('search') || '').trim();

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { industry: { contains: search, mode: 'insensitive' } },
        { contactPerson: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.client.findMany({
        where,
        include: {
          _count: {
            select: { projects: true, jobs: true, comments: true, activities: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.client.count({ where }),
    ]);

    // @ts-ignore
    (NextResponse as any).revalidateTag?.('clients:list');
    return NextResponse.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Error listing clients:', error);
    return NextResponse.json({ success: false, error: 'Failed to list clients' }, { status: 500 });
  }
}

// POST /api/clients
export async function POST(request: NextRequest) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) return authResult.response;

    const body = await request.json();
    const { name, industry, contactPerson, email, phone, address, logoUrl, isActive } = body || {};
    if (!name || typeof name !== 'string') {
      return NextResponse.json({ success: false, error: 'Name is required' }, { status: 400 });
    }

    const client = await prisma.client.create({
      data: {
        name,
        industry: industry || null,
        contactPerson: contactPerson || null,
        email: email || null,
        phone: phone || null,
        address: address || null,
        logoUrl: logoUrl || null,
        isActive: typeof isActive === 'boolean' ? isActive : true,
      },
    });

    // Incremental indexing (non-blocking)
    indexClientById(client.id).catch(err => console.error('Index client failed:', err));

    try {
      const { revalidateTag } = await import('next/cache');
      revalidateTag('clients:list');
      revalidateTag(`client:${client.id}`);
    } catch {}
    return NextResponse.json({ success: true, data: client }, { status: 201 });
  } catch (error) {
    console.error('Error creating client:', error);
    return NextResponse.json({ success: false, error: 'Failed to create client' }, { status: 500 });
  }
}


