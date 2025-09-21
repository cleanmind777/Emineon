import { query } from '@/lib/db/neon-client';
import { NextRequest, NextResponse } from 'next/server';
import { handleAuth } from '@/lib/auth-utils';
import { generateEmbedding } from '@/lib/embeddings/neon-embeddings';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const authResult = await handleAuth();
  if (!authResult.isAuthenticated && authResult.response) {
    return authResult.response;
  }
  
  try {
    const body = await req.json();
    const { query: searchQuery, sourceTypes, limit = 20 } = body as {
      query: string;
      sourceTypes?: ('CANDIDATE' | 'JOB' | 'PROJECT' | 'CLIENT')[];
      limit?: number;
    };
    
    if (!searchQuery || typeof searchQuery !== 'string') {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    console.log('🔍 AI Search called with query:', searchQuery);
    console.log('Source types:', sourceTypes);

    // Generate embedding for the search query
    const queryEmbedding = await generateEmbedding(searchQuery);
    const vecLiteral = `[${queryEmbedding.join(',')}]`;

    let results: any[] = [];

    // Search based on source types
    if (!sourceTypes || sourceTypes.length === 0 || sourceTypes.includes('CANDIDATE')) {
      // Search candidates
      const candidateResults = await query(
        `SELECT 
          id,
          first_name,
          last_name,
          email,
          current_title,
          current_location,
          summary,
          1 - (embedding <=> $1::vector) as similarity,
          'CANDIDATE' as source_type
        FROM candidates
        WHERE embedding IS NOT NULL
        ORDER BY embedding <=> $1::vector
        LIMIT $2`,
        [vecLiteral, limit]
      );

      results.push(...candidateResults.map(r => ({
        id: r.id,
        sourceType: 'CANDIDATE',
        sourceId: r.id,
        title: `${r.first_name} ${r.last_name} - ${r.current_title || 'Candidate'}`,
        snippet: r.summary || `${r.current_title} at ${r.current_location}`,
        metadata: {
          email: r.email,
          location: r.current_location
        },
        score: r.similarity,
        vecScore: r.similarity,
        lexScore: 0
      })));
    }

    if (!sourceTypes || sourceTypes.length === 0 || sourceTypes.includes('JOB')) {
      // Search jobs
      const jobResults = await query(
        `SELECT 
          id,
          title,
          description,
          location,
          status,
          1 - (embedding <=> $1::vector) as similarity,
          'JOB' as source_type
        FROM jobs
        WHERE embedding IS NOT NULL
        ORDER BY embedding <=> $1::vector
        LIMIT $2`,
        [vecLiteral, limit]
      );

      results.push(...jobResults.map(r => ({
        id: r.id,
        sourceType: 'JOB',
        sourceId: r.id,
        title: `${r.title} - ${r.location}`,
        snippet: r.description ? r.description.substring(0, 400) : '',
        metadata: {
          status: r.status,
          location: r.location
        },
        score: r.similarity,
        vecScore: r.similarity,
        lexScore: 0
      })));
    }

    if (!sourceTypes || sourceTypes.length === 0 || sourceTypes.includes('PROJECT')) {
      // Search projects - Note: projects table doesn't have embeddings yet
      // For now, do a simple text search
      const projectResults = await query(
        `SELECT 
          id,
          name,
          description,
          status,
          'PROJECT' as source_type
        FROM projects
        WHERE name ILIKE $1 OR description ILIKE $1
        LIMIT $2`,
        [`%${searchQuery}%`, limit]
      );

      results.push(...projectResults.map(r => ({
        id: r.id,
        sourceType: 'PROJECT',
        sourceId: r.id,
        title: r.name,
        snippet: r.description || '',
        metadata: {
          status: r.status
        },
        score: 0.5, // Default score for text search
        vecScore: 0,
        lexScore: 0.5
      })));
    }

    if (!sourceTypes || sourceTypes.length === 0 || sourceTypes.includes('CLIENT')) {
      // Search clients - Note: clients table doesn't have embeddings yet
      // For now, do a simple text search
      const clientResults = await query(
        `SELECT 
          id,
          name,
          industry,
          website,
          'CLIENT' as source_type
        FROM clients
        WHERE name ILIKE $1 OR industry ILIKE $1
        LIMIT $2`,
        [`%${searchQuery}%`, limit]
      );

      results.push(...clientResults.map(r => ({
        id: r.id,
        sourceType: 'CLIENT',
        sourceId: r.id,
        title: r.name,
        snippet: r.industry || '',
        metadata: {
          website: r.website
        },
        score: 0.5, // Default score for text search
        vecScore: 0,
        lexScore: 0.5
      })));
    }

    // Sort all results by score
    results.sort((a, b) => b.score - a.score);

    // Limit to requested number
    results = results.slice(0, limit);

    console.log(`✅ AI Search returning ${results.length} results`);

    return NextResponse.json({
      data: results
    });

  } catch (err: any) {
    console.error('AI search error:', err);
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}


