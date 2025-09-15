import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleAuth } from '@/lib/auth-utils';
import { embedText } from '@/lib/ai/embeddings';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const authResult = await handleAuth();
  if (!authResult.isAuthenticated && authResult.response) {
    return authResult.response;
  }
  try {
    const body = await req.json();
    const { query, sourceTypes, limit = 20 } = body as {
      query: string;
      sourceTypes?: ('CANDIDATE' | 'JOB' | 'PROJECT' | 'CLIENT')[];
      limit?: number;
    };
    if (!query || typeof query !== 'string') {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    // Compute query embedding
    const queryEmbedding = await embedText(query);

    // Prefer pgvector if available, else fall back to JSON-embedding scoring
    const where: any = {};
    if (sourceTypes && sourceTypes.length > 0) {
      where.sourceType = { in: sourceTypes };
    }

    let docs: any[] = [];
    let usedPgVector = false;
    try {
      const vecLiteral = `[${queryEmbedding.join(',')}]`;
      // pgvector prefilter + lexical rerank in SQL if embedding_vec exists
      const results = await prisma.$queryRawUnsafe(
        `WITH vec AS (
           SELECT id, 1 - (embedding_vec <=> $1::vector) AS vec_score
           FROM search_documents
           WHERE ($2::text[] IS NULL OR source_type = ANY($2))
           ORDER BY embedding_vec <=> $1::vector
           LIMIT $3
         ),
         lex AS (
           SELECT id, ts_rank(tsv, plainto_tsquery('simple', $4)) AS lex_score
           FROM search_documents
           WHERE ($2::text[] IS NULL OR source_type = ANY($2))
         )
         SELECT d.*, COALESCE(v.vec_score,0)*0.7 + COALESCE(l.lex_score,0)*0.3 AS score,
                COALESCE(v.vec_score,0) AS vec_score,
                COALESCE(l.lex_score,0) AS lex_score
         FROM search_documents d
         LEFT JOIN vec v ON v.id = d.id
         LEFT JOIN lex l ON l.id = d.id
         WHERE ($2::text[] IS NULL OR d.source_type = ANY($2))
         ORDER BY score DESC
         LIMIT $5`,
        vecLiteral,
        sourceTypes && sourceTypes.length > 0 ? sourceTypes : null,
        Math.max(limit * 5, 50),
        query,
        Math.min(limit, 50),
      );
      docs = results as any[];
      usedPgVector = true;
    } catch (e) {
      // Fallback if pgvector/tsvector not present
      docs = await prisma.searchDocument.findMany({
        where,
        take: Math.max(limit * 5, 50),
        orderBy: { updatedAt: 'desc' },
      });
    }

    function cosine(a: number[], b: number[]): number {
      const len = Math.min(a.length, b.length);
      let dot = 0, na = 0, nb = 0;
      for (let i = 0; i < len; i++) {
        const ai = a[i] || 0;
        const bi = b[i] || 0;
        dot += ai * bi;
        na += ai * ai;
        nb += bi * bi;
      }
      const denom = Math.sqrt(na) * Math.sqrt(nb) || 1;
      return dot / denom;
    }

    // Simple lexical score: occurrences count
    function lexicalScore(text: string, q: string): number {
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      const t = (text || '').toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (t.includes(term)) score += 1;
      }
      return score;
    }

    const ranked = usedPgVector
      ? docs.map((d: any) => ({ doc: d, score: (d as any).score, vecScore: (d as any).vec_score, lexScore: (d as any).lex_score }))
      : docs.map(d => {
          const emb = (d as any).embedding as number[] | undefined;
          const vecScore = emb ? cosine(queryEmbedding, emb) : 0;
          const lexScore = lexicalScore(`${d.title || ''}\n${d.text}`, query);
          return { doc: d, score: vecScore * 0.7 + lexScore * 0.3, vecScore, lexScore };
        }).sort((a, b) => b.score - a.score).slice(0, Math.min(limit, 50));

    return NextResponse.json({
      data: ranked.map(r => ({
        id: r.doc.id,
        sourceType: r.doc.sourceType,
        sourceId: r.doc.sourceId,
        title: r.doc.title,
        snippet: (r.doc.text || '').slice(0, 400),
        metadata: r.doc.metadata,
        score: r.score,
        vecScore: r.vecScore,
        lexScore: r.lexScore,
        updatedAt: r.doc.updatedAt,
      })),
    });
  } catch (err: any) {
    console.error('AI search error:', err);
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}


