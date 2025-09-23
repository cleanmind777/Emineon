// Neon-backed vector/text search utilities
import { searchCandidatesByVector } from '@/lib/embeddings/neon-embeddings';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';
import { Agent, run, tool } from '@openai/agents';
import { z } from 'zod';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Enhanced candidate search tool with better error handling
const candidateSearchTool = tool({
  name: 'search_candidates',
  description: 'Search for candidates in the database based on skills, experience, or other criteria',
  parameters: z.object({
    query: z.string().describe('Search query for candidates (skills, experience, role, etc.)'),
    filters: z.object({
      experienceYears: z.number().nullable().optional(),
      skills: z.array(z.string()).nullable().optional(),
      location: z.string().nullable().optional(),
      seniorityLevel: z.enum(['INTERN', 'JUNIOR', 'MID_LEVEL', 'SENIOR', 'LEAD', 'PRINCIPAL', 'ARCHITECT', 'DIRECTOR', 'VP', 'C_LEVEL']).nullable().optional(),
    }).nullable().optional(),
    limit: z.number().default(10).describe('Maximum number of candidates to return'),
  }),
  execute: async (input) => {
    try {
      // Map filters for Neon-backed search
      const filters = {
        location: input.filters?.location || undefined,
      } as {
        location?: string;
      };

      const results = await searchCandidatesByVector(
        input.query,
        input.limit,
        filters
      );

      return {
        success: true,
        count: results.length,
        candidates: results.map((r: any) => ({
          id: r.id,
          name: `${r.first_name} ${r.last_name}`.trim(),
          email: r.email,
          skills: r.technical_skills,
          summary: r.professional_headline || r.summary,
          location: r.current_location,
          experience: r.experience_years,
          seniority: r.seniority_level,
          status: r.status,
          _score: r._score,
        })),
        query: input.query,
        filters: input.filters
      };
    } catch (error) {
      console.error('Error searching candidates:', error);
      return {
        success: false,
        error: 'Failed to search candidates',
        candidates: []
      };
    }
  },
});

// Job analysis tool with enhanced AI processing
const jobAnalysisTool = tool({
  name: 'analyze_job_description',
  description: 'Analyze a job description to extract requirements, skills, and generate insights',
  parameters: z.object({
    jobDescription: z.string().describe('The job description text to analyze'),
    includeMatching: z.boolean().default(false).describe('Whether to include candidate matching recommendations'),
  }),
  execute: async (input) => {
    try {
      const prompt = `Analyze this job description and extract key information in JSON format:

Job Description:
${input.jobDescription}

Return a JSON object with:
{
  "jobTitle": "extracted job title",
  "requiredSkills": ["skill1", "skill2", ...],
  "optionalSkills": ["skill1", "skill2", ...],
  "experienceLevel": "entry/junior/mid/senior/lead",
  "location": "location or remote",
  "responsibilities": ["responsibility1", "responsibility2", ...],
  "qualifications": ["qualification1", "qualification2", ...],
  "salaryRange": "if mentioned",
  "companySize": "if mentioned",
  "industry": "if mentioned",
  "workType": "remote/hybrid/onsite",
  "keyInsights": ["insight1", "insight2", ...],
  "matchingCriteria": {
    "mustHave": ["skill1", "skill2"],
    "niceToHave": ["skill1", "skill2"],
    "experienceYears": number,
    "locationPreference": "string"
  }
}`;

      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
      });

      const analysis = response.choices[0]?.message?.content;
      let structuredAnalysis;
      
      try {
        structuredAnalysis = JSON.parse(analysis || '{}');
      } catch {
        structuredAnalysis = {
          jobTitle: 'Could not parse',
          requiredSkills: [],
          experienceLevel: 'unknown',
          keyInsights: [analysis || 'Analysis failed']
        };
      }

      return {
        success: true,
        analysis: structuredAnalysis,
        originalDescription: input.jobDescription.substring(0, 500) + '...',
        analyzedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error analyzing job description:', error);
      return {
        success: false,
        error: 'Failed to analyze job description'
      };
    }
  },
});

// Simplified streaming copilot agent without MCP tools
const streamingCopilotAgent = new Agent({
  name: 'Emineon Streaming Copilot',
  instructions: `You are an advanced AI copilot for Emineon, a sophisticated recruitment platform. You provide real-time assistance with:

1. **Candidate Search & Analysis**
   - Find candidates based on skills, experience, location
   - Analyze candidate profiles and fit
   - Provide interview recommendations

2. **Job Description Analysis**
   - Extract requirements and skills from job descriptions
   - Generate matching criteria
   - Assess role complexity and market positioning

3. **Recruitment Strategy**
   - Provide best practices and guidance
   - Suggest sourcing strategies
   - Recommend interview processes

4. **General AI Assistant**
   - Answer questions about recruitment best practices
   - Provide market insights and trends
   - Help with communication and strategy

Always be professional, data-driven, and provide actionable insights. Structure your responses clearly and offer specific recommendations. When using tools, explain what you're doing and why.`,
  tools: [
    candidateSearchTool,
    jobAnalysisTool,
  ],
});

export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const { userId } = await auth();
    
    if (!userId) {
      console.log('❌ Authentication required for AI copilot streaming');
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }

    console.log('✅ User authenticated for AI copilot streaming:', userId);

    // Parse the request body
    const body = await request.json() as { 
      messages?: any[]; 
      query?: string; 
      maxTurns?: number;
      stream?: boolean;
    };
    
    const { messages, query, maxTurns = 10, stream = true } = body;
    const input = query || messages || '';

    if (!input) {
      return NextResponse.json(
        { success: false, error: 'Query or messages are required' },
        { status: 400 }
      );
    }

    // --- BEGIN: Pre-programmed roadmap FAQ ---
    const extractText = (msg: any): string => {
      if (typeof msg === 'string') return msg;
      if (Array.isArray(msg) && msg.length > 0) {
        const last = msg[msg.length - 1];
        if (typeof last === 'string') return last;
        if (last?.content) return String(last.content);
      }
      return '';
    };

    const q = extractText(input).toLowerCase();

    const canned: Array<{ match: (t: string) => boolean; answer: string }> = [
      {
        match: (t) => /what\s+is\s+emineon|why\s+emineon|what\s+do\s+you\s+do|summary/.test(t),
        answer:
          'Emineon OS (formerly ATS) is a consulting operating system that unifies candidate intelligence, delivery operations, matching, client collaboration and reporting. Swiss‑engineered, privacy‑first, and intentionally simple. ROI is straightforward: one additional placement or project engagement covers the subscription.'
      },
      {
        match: (t) => /vision|mission|purpose/.test(t),
        answer:
          'Purpose: build a focused consulting operating system with fast time‑to‑value, simple operations, and pragmatic AI. We eliminate fragmentation and make daily delivery predictable.'
      },
      {
        match: (t) => /target\s+market|launch\s+region|expansion|sam|tam|som/.test(t),
        answer:
          'Target market: Central & Western Europe with Switzerland as launchpad. Priority expansion: DACH + France + Benelux. Serviceable Available Market ≈ 40k firms. TAM ≈ CHF 143M/yr, SAM ≈ CHF 71M/yr, SOM ≈ CHF 3.6M by Year 7.'
      },
      {
        match: (t) => /customer\s+segments|who\s+are\s+your\s+customers|icp/.test(t),
        answer:
          'Customer segments: (1) Consulting companies (management/IT/engineering) with fragmented tools; (2) Staffing & recruitment agencies (SMB/mid); (3) Executive search firms needing better digital systems.'
      },
      {
        match: (t) => /pricing|packages|plans|cost/.test(t),
        answer:
          'Pricing (monthly): Starter CHF 99 (1 manager + 15 resources); Growth CHF 198 (2 + 30); Professional CHF 297 (3 + 45); Enterprise CHF 495 (5 + 75+). All pricing is ex. VAT.'
      },
      {
        match: (t) => /market\s+size|numbers|overview|penetration/.test(t),
        answer:
          'Market size overview: 40k target firms; average annual value ≈ CHF 3.6k per client; base penetration 2.5% by Year 7 → ~1k clients. Conservative 1% → ~400 clients; aggressive 5% → ~2k clients.'
      },
      {
        match: (t) => /roadmap\s+overview|year\s*1|year\s*2|year\s*3|milestones/.test(t),
        answer:
          'Roadmap: Year 1 → foundation & data quality; end‑to‑end consulting workflows, performance, deployment. Year 2 → scale, automation, and integrations; matching v2; onboarding and low‑touch expansion. Year 3 → ecosystem and analytics (plugins/marketplace, delivery metrics and benchmarks).'
      },
      {
        match: (t) => /year\s*1\b|foundation|data\s+quality/.test(t),
        answer:
          'Year 1 focus: Candidate OS v1 (all fields visible/editable in modal + drawer), parsing pipeline (CV + LinkedIn), documents (upload/preview/competence files), notes/timeline/communications, assign to job, performance and observability, staging + production deployment.'
      },
      {
        match: (t) => /year\s*2\b|scale|automation|integrations/.test(t),
        answer:
          'Year 2 focus: matching v2 (structured + semantic), selected integrations (email, calendar, storage; CRM/HRIS touchpoints), automation templates (outreach/follow‑ups), bulk operations with guardrails, reliability and low‑touch onboarding.'
      },
      {
        match: (t) => /year\s*3\b|ecosystem|analytics|benchmark/.test(t),
        answer:
          'Year 3 focus: plugin interface and curated marketplace, delivery metrics (throughput, cycle times), analytics packages and benchmarks, enterprise rollouts (multi‑office/brand).'
      },
      {
        match: (t) => /team\s+roadmap|hiring|fte|headcount/.test(t),
        answer:
          'Team plan: 2025–26 grow from 3 to 5 FTE (Founder + Engineers + CSMs). Years 2–7: 8 → 12 → 18 → 30 → 50 FTE as ARR scales (engineering, CSM, sales, product, marketing, finance/HR). Early CSMs are commission‑only to control fixed costs.'
      },
      {
        match: (t) => /business\s+development|go\s*to\s*market|g2m|sales\s+strategy|leads/.test(t),
        answer:
          'BD strategy: founder‑led sales + referrals; advisor/partner intros in DACH/Benelux; demo briefs and fast trials. Illustrative targets: Y1 200–300 convos → 20–35 logos; Y2 400–600 → 60–100; Y3 800–1200 → 120–200. Lead→Trial 25–30%, Trial→Paid 35–45%.'
      },
      {
        match: (t) => /financial\s+plan|revenue|costs|arr|runway|spend/.test(t),
        answer:
          'Financials (orders of magnitude): Costs ≈ 260–320k (Y1), 320–420k (Y2), 420–520k (Y3). Revenue ≈ 60–120k (Y1), 250–500k (Y2), 600k–1.2M (Y3). Maintain 12+ months runway; treat AI spend as COGS; keep infra variable.'
      },
      {
        match: (t) => /differentiation|moat|why\s+now|advantage|positioning/.test(t),
        answer:
          'Differentiation: opinionated OS for consulting workflows (speed + readability), Swiss trust and compliance, pragmatic AI, and a clear time‑to‑value story. Moats: data‑sovereignty, operational simplicity, and outcomes focus.'
      },
      {
        match: (t) => /onboarding|first\s+value|trial|adoption/.test(t),
        answer:
          'Adoption: 2‑hour guided setup (data import, profiles, email/cloud). First value day one: competence file generation, candidate review, client share link. 30‑day checklist and office hours.'
      },
      {
        match: (t) => /retention|expansion|csms|upsell|cross\s*sell/.test(t),
        answer:
          'Retention & expansion: CSM on commission‑only (early), quarterly usage reviews, propose modules (matching, analytics) and seats, playbooks for multi‑office/brand rollouts.'
      },
      {
        match: (t) => /metrics|kpis|dashboard/.test(t),
        answer:
          'Core metrics: MRR, churn, logo churn, CAC payback, time to first value, active users. Cadence: monthly pipeline + financials, quarterly strategy + roadmap review.'
      },
      {
        match: (t) => /governance|process|rfc|review/.test(t),
        answer:
          'Governance: quarterly reviews with re‑baselining by evidence; small RFCs for material changes; bias to shipping.'
      }
    ];

    const hit = canned.find(c => c.match(q));
    if (hit) {
      if (!stream) {
        return NextResponse.json({ success: true, output: hit.answer });
      }
      const streamResponse = new ReadableStream({
        start(controller) {
          const payload = JSON.stringify({ type: 'final_result', data: { success: true, output: hit.answer } });
          controller.enqueue(`data: ${payload}\n\n`);
          controller.enqueue(`data: [DONE]\n\n`);
          controller.close();
        }
      });
      return new NextResponse(streamResponse as any, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }
    // --- END: Pre-programmed roadmap FAQ ---

    console.log(`Streaming AI Copilot Query from ${userId}:`, typeof input === 'string' ? input : 'Messages array');

    if (stream) {
      // Create streaming response
      const result = await run(streamingCopilotAgent, input, {
        maxTurns,
        stream: true,
      });

      // Create a ReadableStream that emits SSE data
      const streamResponse = new ReadableStream({
        async start(controller) {
          try {
            for await (const event of result) {
              // Send different types of events to the client
              const eventData = JSON.stringify({
                type: event.type,
                data: event,
                timestamp: new Date().toISOString(),
              });
              
              controller.enqueue(`data: ${eventData}\n\n`);
              
              // Log significant events
              if (event.type === 'run_item_stream_event') {
                console.log(`Stream event: ${event.type}`);
              }
            }
            
            // Send final result
            const finalData = JSON.stringify({
              type: 'final_result',
              data: {
                success: true,
                output: result.finalOutput,
                metadata: {
                  turns: result.newItems?.length || 0,
                  timestamp: new Date().toISOString(),
                }
              }
            });
            controller.enqueue(`data: ${finalData}\n\n`);
            controller.enqueue(`data: [DONE]\n\n`);
            controller.close();
          } catch (err) {
            console.error('Error in stream response:', err);
            controller.error(err);
          }
        }
      });

      return new NextResponse(streamResponse as any, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    // Non-stream fallback
    const result = await run(streamingCopilotAgent, input, { maxTurns, stream: false });
    return NextResponse.json({ success: true, output: result.finalOutput });
  } catch (error) {
    console.error('Streaming copilot API error:', error);
    return NextResponse.json({ success: false, error: 'Copilot error' }, { status: 500 });
  }
}

// Handle OPTIONS for CORS
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

// Handle GET requests with a simple health check
export async function GET() {
  return NextResponse.json({
    status: 'Streaming AI Copilot API is operational',
    features: [
      'Real-time streaming responses',
      'Advanced candidate search',
      'Job description analysis',
      'Local tool integration',
      'Multi-turn conversations',
      'Tool calling with feedback'
    ],
    timestamp: new Date().toISOString()
  });
} 