import { NextRequest, NextResponse } from 'next/server';
import { AlgoliaService } from '@/lib/services/algolia-service';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Math.max(1, Math.min(100, Number(limitParam))) : 50;

    if (!q) {
      return NextResponse.json({ success: true, data: [], meta: { total: 0, processingTime: 0 } });
    }

    const result = await AlgoliaService.searchCandidates(q, {}, { limit });

    const hits = result?.hits || [];
    const processingTime = result?.processingTimeMS ?? result?.processingTime ?? 0;
    const total = result?.nbHits ?? hits.length;

    return NextResponse.json({
      success: true,
      data: hits,
      meta: { total, processingTime },
    });
  } catch (error: any) {
    console.error('Candidates search API error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Search failed' },
      { status: 500 }
    );
  }
}


