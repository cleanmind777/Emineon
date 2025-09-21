import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});


export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const { userId } = await auth();
    
    if (!userId) {
      console.log('❌ Authentication required for AI copilot');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('✅ User authenticated for AI copilot:', userId);

    const body = await request.json();
    const { message, fileIds } = body;
    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL && process.env.NEXT_PUBLIC_SITE_URL.length > 0)
      ? process.env.NEXT_PUBLIC_SITE_URL
      : request.nextUrl.origin;

    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Context counts
    const candidateCount = await prisma.candidate.count();
    const jobCount = await prisma.job.count();

    const hybridSearch = async (q: string, types?: string[], limit = 5) => {
      try {
        const res = await fetch(`${baseUrl}/api/ai/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, sourceTypes: types, limit })
        });
        if (!res.ok) return [] as any[];
        const data = await res.json();
        return (data as any).data || [];
      } catch {
        return [] as any[];
      }
    };

    const listLatestJobs = async (limit = 3) => {
      try {
        const url = new URL(`${baseUrl}/api/jobs`);
        url.searchParams.set('page', '1');
        url.searchParams.set('limit', String(limit));
        const res = await fetch(url.toString());
        if (!res.ok) return [] as any[];
        const data = await res.json();
        return (data as any).jobs || [];
      } catch {
        return [] as any[];
      }
    };

    const searchTerms = message.toLowerCase();
    let hybridResults: any[] = [];
    let jobs: any[] = [];
    if (searchTerms.includes('mongo') || searchTerms.includes('find') || searchTerms.includes('search') || searchTerms.includes('candidate')) {
      hybridResults = await hybridSearch(message, ['CANDIDATE','JOB','PROJECT'], 8);
    }
    if (searchTerms.includes('latest jobs') || searchTerms.includes('list') || searchTerms.includes('jobs')) {
      jobs = await listLatestJobs(3);
    }

    const systemPrompt = `You are an AI assistant for Emineon. You have access to real data and can search the database.

Current database context:
- Total candidates: ${candidateCount}
- Total jobs: ${jobCount}
- Search results returned: ${hybridResults.length}

${hybridResults.length > 0 ? `\nTop matches:\n${hybridResults.map((r: any) => `- [${r.sourceType}] ${r.title || r.sourceId} (score ${(r.score || 0).toFixed(2)})`).slice(0,5).join('\n')}` : ''}

${jobs.length > 0 ? `\nLatest Jobs:\n${jobs.map((j: any) => `- ${j.title} in ${j.location || 'Remote'} - ${j.status}`).join('\n')}` : ''}

You can help with:
- Searching and analyzing real candidate data
- Finding specific candidates or jobs
- Analyzing uploaded documents (CVs, job descriptions, company documents)
- Matching candidates to job requirements based on uploaded documents
- General recruitment advice and best practices
- Interview questions and strategies
- Job description writing
- Candidate evaluation criteria
- Market insights and trends
- Communication templates
- Recruitment process optimization

Provide detailed, actionable insights based on real data when available. If you found specific candidates or jobs, include them in your response with details. When working with uploaded documents, reference specific content and provide detailed analysis.`;

    // Prepare messages array
    const messages: any[] = [
      { role: 'system', content: systemPrompt }
    ];

    // If there are file IDs, include them in the user message
    if (fileIds && fileIds.length > 0) {
      const safeFileIds = (fileIds as string[]).filter(f => typeof f === 'string' && f.length > 0);
      const userContent: any[] = [];

      // Add file inputs
      safeFileIds.forEach((fileId: string) => {
        userContent.push({ type: 'input_file', file_id: fileId });
      });

      // Add text input
      userContent.push({ type: 'input_text', text: message });

      messages.push({ role: 'user', content: userContent });
    } else {
      // Regular text message
      messages.push({
        role: 'user',
        content: message
      });
    }

    // Quick intent router for candidates/jobs and unified search
    const intent = message.toLowerCase();
    try {
      if (/^search\b|\bfind\b/.test(intent)) {
        const res = await fetch(`${baseUrl}/api/copilot/tools`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: 'searchCandidatesAndJobs', input: { q: message, limit: 10 } }),
        });
        if (res.ok) {
          const js = await res.json();
          if (js.success) {
            const { candidates, jobs } = js.result || {};
            const parts: string[] = [];
            if (Array.isArray(candidates) && candidates.length) {
              parts.push(`**Candidates (${candidates.length})**`);
              parts.push(...candidates.slice(0, 10).map((c: any, i: number) => `${i + 1}. **${c.name}** — ${c.currentTitle || ''}`));
            }
            if (Array.isArray(jobs) && jobs.length) {
              parts.push(`\n**Jobs (${jobs.length})**`);
              parts.push(...jobs.slice(0, 10).map((j: any, i: number) => `${i + 1}. **${j.title}** — ${j.location || 'Remote'} [${j.status}]`));
            }
            if (parts.length) {
              return NextResponse.json({ message: parts.join('\n') });
            }
          }
        }
      }
    } catch {}

    // Use the responses API if we have files, otherwise use chat completions
    if (fileIds && fileIds.length > 0) {
      const response = await openai.responses.create({
        model: 'gpt-4o',
        input: [
          { role: 'system', content: [{ type: 'input_text', text: systemPrompt }] },
          messages.find((m) => m.role === 'user') as any,
        ],
      });

      return NextResponse.json({
        message: response.output_text,
        role: 'assistant'
      });
    } else {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: messages,
        temperature: 0.7,
        max_tokens: 1000,
      });

      const assistantMessage = completion.choices[0]?.message?.content || 'I apologize, but I was unable to generate a response.';

      return NextResponse.json({
        message: assistantMessage,
        role: 'assistant'
      });
    }

  } catch (error: any) {
    console.error('Chat API error:', error);
    
    // Handle specific OpenAI errors
    if (error.status === 400) {
      return NextResponse.json(
        { error: error?.message || error?.error?.message || 'Invalid request or file format' },
        { status: 400 }
      );
    } else if (error.status === 404) {
      return NextResponse.json(
        { error: 'File not found. Please re-upload the file.' },
        { status: 404 }
      );
    } else {
      return NextResponse.json(
        { error: 'Failed to process your request' },
        { status: 500 }
      );
    }
  }
} 