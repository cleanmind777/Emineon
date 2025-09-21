export const runtime = 'nodejs';

import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const { prisma } = await import('@/lib/prisma');
    const dbStart = Date.now();
    await prisma.$queryRaw`select 1`;
    const dbMs = Date.now() - dbStart;

    const algoliaOk = Boolean(process.env.ALGOLIA_APP_ID && process.env.ALGOLIA_SEARCH_KEY);

    return NextResponse.json({ ok: true, dbMs, algoliaOk });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? 'error' }, { status: 500 });
  }
}