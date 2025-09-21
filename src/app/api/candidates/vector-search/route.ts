import { NextRequest, NextResponse } from 'next/server';
import { handleAuth } from '@/lib/auth-utils';
import { searchCandidatesByVector } from '@/lib/embeddings/openai-embeddings';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    // Handle authentication
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || searchParams.get('query') || '';
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!query.trim()) {
      return NextResponse.json({
        success: false,
        error: 'Query parameter is required',
      }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      console.error('OpenAI API key not configured');
      // Fallback to regular search
      return NextResponse.redirect(
        new URL(`/api/candidates?search=${encodeURIComponent(query)}`, request.url)
      );
    }

    try {
      // Perform vector search
      const results = await searchCandidatesByVector(query, limit);
      
      // Fetch full candidate data
      const candidateIds = results.map(r => r.candidateId);
      const candidates = await prisma.candidate.findMany({
        where: {
          id: { in: candidateIds },
          archived: false,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          currentTitle: true,
          currentLocation: true,
          experienceYears: true,
          summary: true,
          technicalSkills: true,
          softSkills: true,
          spokenLanguages: true,
          expectedSalary: true,
          programmingLanguages: true,
          frameworks: true,
          toolsAndPlatforms: true,
          methodologies: true,
          nationality: true,
          freelancer: true,
          relocationWillingness: true,
          remotePreference: true,
          primaryIndustry: true,
          functionalDomain: true,
          universities: true,
          degrees: true,
          certifications: true,
          tags: true,
          status: true,
          source: true,
          lastUpdated: true,
          createdAt: true,
          originalCvUrl: true,
          originalCvFileName: true,
        },
      });

      // Sort candidates by their vector similarity score
      const sortedCandidates = candidates
        .map(candidate => {
          const result = results.find(r => r.candidateId === candidate.id);
          return {
            ...candidate,
            vectorScore: result?.score || 0,
          };
        })
        .sort((a, b) => b.vectorScore - a.vectorScore);

      return NextResponse.json({
        success: true,
        data: sortedCandidates,
        total: sortedCandidates.length,
        searchType: 'vector',
      });

    } catch (vectorError: any) {
      console.error('Vector search failed:', vectorError);
      
      // Fallback to regular search if vector search fails
      if (vectorError.message?.includes('API key')) {
        return NextResponse.json({
          success: false,
          error: 'OpenAI API key not configured properly',
          fallbackUrl: `/api/candidates?search=${encodeURIComponent(query)}`,
        }, { status: 500 });
      }

      throw vectorError;
    }

  } catch (error: any) {
    console.error('Error in vector search:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Internal server error',
    }, { status: 500 });
  }
}
