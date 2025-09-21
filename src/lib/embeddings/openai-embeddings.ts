import { OpenAI } from 'openai';
import { prisma } from '@/lib/prisma';

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Cache for embeddings to avoid redundant API calls
const embeddingCache = new Map<string, number[]>();

/**
 * Generate embedding for a text using OpenAI
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  // Check cache first
  const cached = embeddingCache.get(text);
  if (cached) return cached;

  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small', // Newer, cheaper model
      input: text,
    });

    const embedding = response.data[0].embedding;
    
    // Cache the result
    embeddingCache.set(text, embedding);
    
    return embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    throw error;
  }
}

/**
 * Generate embedding for a candidate profile - includes ALL candidate fields
 */
export async function generateCandidateEmbedding(candidate: {
  // Basic info
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string | null;
  
  // Professional info
  currentTitle?: string | null;
  currentLocation?: string | null;
  professionalHeadline?: string | null;
  summary?: string | null;
  experienceYears?: number | null;
  seniorityLevel?: string | null;
  
  // Skills and expertise
  technicalSkills?: string[];
  softSkills?: string[];
  programmingLanguages?: string[];
  frameworks?: string[];
  toolsAndPlatforms?: string[];
  methodologies?: string[];
  
  // Education and certifications
  education?: string | null;
  educationLevel?: string | null;
  universities?: string[];
  degrees?: string[];
  graduationYear?: number | null;
  certifications?: string[] | null;
  
  // Work preferences
  expectedSalary?: string | null;
  preferredContractType?: string | null;
  freelancer?: boolean | null;
  remotePreference?: string | null;
  relocationWillingness?: boolean | null;
  mobilityCountries?: string[];
  mobilityCities?: string[];
  workPermitType?: string | null;
  availableFrom?: Date | null;
  noticePeriod?: string | null;
  
  // Industry and domain
  primaryIndustry?: string | null;
  functionalDomain?: string | null;
  companies?: any | null; // JSON field with past companies
  notableProjects?: string[];
  
  // Personal details
  nationality?: string | null;
  spokenLanguages?: string[];
  timezone?: string | null;
  address?: string | null;
  dateOfBirth?: Date | null;
  
  // Online presence
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  videoInterviewUrl?: string | null;
  
  // Notes and scores
  recruiterNotes?: string[];
  motivationalFitNotes?: string | null;
  culturalFitScore?: number | null;
  matchingScore?: number | null;
  interviewScores?: any | null;
  
  // Tags and metadata
  tags?: string[];
  source?: string | null;
  conversionStatus?: string | null;
  referees?: any | null;
  
  // Document content
  cvContent?: string | null;
  competenceFileContent?: string | null;
  linkedinSummary?: string | null;
  
  // Video content metadata
  videoTitle?: string | null;
  videoDescription?: string | null;
}): Promise<number[]> {
  // Create comprehensive searchable text from ALL fields
  const parts = [
    // Name and basic info
    `${candidate.firstName} ${candidate.lastName}`,
    candidate.email,
    candidate.phone,
    
    // Professional headline
    candidate.currentTitle,
    candidate.professionalHeadline,
    candidate.currentLocation,
    candidate.summary,
    candidate.experienceYears ? `${candidate.experienceYears} years experience` : null,
    candidate.seniorityLevel,
    
    // All skills combined
    candidate.technicalSkills?.join(' '),
    candidate.softSkills?.join(' '),
    candidate.programmingLanguages?.join(' '),
    candidate.frameworks?.join(' '),
    candidate.toolsAndPlatforms?.join(' '),
    candidate.methodologies?.join(' '),
    
    // Education
    candidate.education,
    candidate.educationLevel,
    candidate.universities?.join(' '),
    candidate.degrees?.join(' '),
    candidate.graduationYear ? `graduated ${candidate.graduationYear}` : null,
    candidate.certifications?.join(' '),
    
    // Work preferences
    candidate.expectedSalary,
    candidate.preferredContractType,
    candidate.freelancer ? 'freelancer freelance' : null,
    candidate.remotePreference,
    candidate.relocationWillingness ? 'willing to relocate' : null,
    candidate.mobilityCountries?.join(' '),
    candidate.mobilityCities?.join(' '),
    candidate.workPermitType,
    candidate.availableFrom ? `available from ${candidate.availableFrom}` : null,
    candidate.noticePeriod,
    
    // Industry
    candidate.primaryIndustry,
    candidate.functionalDomain,
    candidate.notableProjects?.join(' '),
    
    // Personal
    candidate.nationality,
    candidate.spokenLanguages?.join(' '),
    candidate.timezone,
    candidate.address,
    
    // URLs (include domain names for searchability)
    candidate.linkedinUrl ? 'linkedin profile' : null,
    candidate.githubUrl ? 'github profile' : null,
    candidate.portfolioUrl ? 'portfolio website' : null,
    candidate.videoInterviewUrl ? 'video interview' : null,
    
    // Notes
    candidate.recruiterNotes?.join(' '),
    candidate.motivationalFitNotes,
    
    // Tags
    candidate.tags?.join(' '),
    candidate.source,
    
    // Full document content
    candidate.cvContent,
    candidate.competenceFileContent,
    candidate.linkedinSummary,
    
    // Video metadata
    candidate.videoTitle,
    candidate.videoDescription,
    
    // Companies (if JSON, extract company names)
    candidate.companies ? extractCompanyNames(candidate.companies) : null,
    
    // Referees (if JSON, extract names)
    candidate.referees ? extractRefereeInfo(candidate.referees) : null,
  ].filter(Boolean);

  const text = parts.join(' | ');
  
  // OpenAI has a token limit, so we might need to truncate very long texts
  const maxLength = 8000; // Roughly 2000 tokens
  const truncatedText = text.length > maxLength 
    ? text.substring(0, maxLength) + '...' 
    : text;
  
  return generateEmbedding(truncatedText);
}

// Helper to extract company names from JSON
function extractCompanyNames(companies: any): string | null {
  try {
    if (Array.isArray(companies)) {
      return companies.map(c => c.name || c.company || '').filter(Boolean).join(' ');
    }
    if (typeof companies === 'object') {
      return Object.values(companies).join(' ');
    }
    return JSON.stringify(companies);
  } catch {
    return null;
  }
}

// Helper to extract referee information
function extractRefereeInfo(referees: any): string | null {
  try {
    if (Array.isArray(referees)) {
      return referees.map(r => `${r.name || ''} ${r.company || ''} ${r.title || ''}`).filter(Boolean).join(' ');
    }
    return JSON.stringify(referees);
  } catch {
    return null;
  }
}

/**
 * Extract text from CV URL
 */
async function extractCVText(cvUrl: string | null): Promise<string | null> {
  if (!cvUrl) return null;
  
  try {
    // Use the existing extract-text API
    const formData = new FormData();
    const response = await fetch(cvUrl);
    const blob = await response.blob();
    const file = new File([blob], 'cv.pdf', { type: blob.type });
    formData.append('file', file);
    
    const extractResponse = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/files/extract-text`, {
      method: 'POST',
      body: formData,
    });
    
    if (extractResponse.ok) {
      const result = await extractResponse.json();
      return result.text || null;
    }
  } catch (error) {
    console.error('Failed to extract CV text:', error);
  }
  
  return null;
}

/**
 * Update candidate with embedding
 */
export async function updateCandidateEmbedding(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      // Basic info
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      
      // Professional info
      currentTitle: true,
      currentLocation: true,
      professionalHeadline: true,
      summary: true,
      experienceYears: true,
      seniorityLevel: true,
      
      // Skills
      technicalSkills: true,
      softSkills: true,
      programmingLanguages: true,
      frameworks: true,
      toolsAndPlatforms: true,
      methodologies: true,
      
      // Education
      educationLevel: true,
      universities: true,
      degrees: true,
      graduationYear: true,
      certifications: true,
      
      // Work preferences
      expectedSalary: true,
      preferredContractType: true,
      freelancer: true,
      remotePreference: true,
      relocationWillingness: true,
      mobilityCountries: true,
      mobilityCities: true,
      workPermitType: true,
      availableFrom: true,
      
      // Industry
      primaryIndustry: true,
      functionalDomain: true,
      companies: true,
      notableProjects: true,
      
      // Personal
      nationality: true,
      spokenLanguages: true,
      timezone: true,
      address: true,
      dateOfBirth: true,
      
      // Online presence
      linkedinUrl: true,
      githubUrl: true,
      portfolioUrl: true,
      videoInterviewUrl: true,
      
      // Notes and scores
      recruiterNotes: true,
      motivationalFitNotes: true,
      culturalFitScore: true,
      matchingScore: true,
      interviewScores: true,
      
      // Tags and metadata
      tags: true,
      source: true,
      conversionStatus: true,
      referees: true,
      
      // Document URLs
      originalCvUrl: true,
      competenceFileUrl: true,
      
      // Video metadata
      videoTitle: true,
      videoDescription: true,
    },
  });

  if (!candidate) {
    throw new Error('Candidate not found');
  }

  // Extract CV content if available
  const cvContent = await extractCVText(candidate.originalCvUrl);

  // Get competence file metadata if exists (content not stored in DB)
  const competenceFile = await prisma.competenceFile.findFirst({
    where: { candidateId },
    select: { 
      fileName: true,
      metadata: true,
    },
    orderBy: { updatedAt: 'desc' },
  });

  const embeddingData = {
    ...candidate,
    cvContent,
    competenceFileContent: null, // TODO: Extract from file if needed
  };

  const embedding = await generateCandidateEmbedding(embeddingData);
  
  // Create comprehensive searchable text including ALL fields
  const searchableText = [
    // Basic info
    candidate.firstName,
    candidate.lastName,
    candidate.email,
    candidate.phone,
    
    // Professional
    candidate.currentTitle,
    candidate.professionalHeadline,
    candidate.currentLocation,
    candidate.summary,
    candidate.experienceYears ? `${candidate.experienceYears} years` : null,
    candidate.seniorityLevel,
    
    // All skills
    candidate.technicalSkills?.join(' '),
    candidate.softSkills?.join(' '),
    candidate.programmingLanguages?.join(' '),
    candidate.frameworks?.join(' '),
    candidate.toolsAndPlatforms?.join(' '),
    candidate.methodologies?.join(' '),
    
    // Education
    candidate.educationLevel,
    candidate.universities?.join(' '),
    candidate.degrees?.join(' '),
    candidate.graduationYear,
    candidate.certifications?.join(' '),
    
    // Work preferences
    candidate.expectedSalary,
    candidate.preferredContractType,
    candidate.freelancer ? 'freelancer' : null,
    candidate.remotePreference,
    candidate.relocationWillingness ? 'willing to relocate' : null,
    candidate.mobilityCountries?.join(' '),
    candidate.mobilityCities?.join(' '),
    candidate.workPermitType,
    
    // Industry
    candidate.primaryIndustry,
    candidate.functionalDomain,
    candidate.notableProjects?.join(' '),
    extractCompanyNames(candidate.companies),
    
    // Personal
    candidate.nationality,
    candidate.spokenLanguages?.join(' '),
    candidate.timezone,
    candidate.address,
    
    // Notes and tags
    candidate.recruiterNotes?.join(' '),
    candidate.motivationalFitNotes,
    candidate.tags?.join(' '),
    candidate.source,
    extractRefereeInfo(candidate.referees),
    
    // Video metadata
    candidate.videoTitle,
    candidate.videoDescription,
    
    // Full document content
    cvContent,
    // competenceFile?.content, // Not available directly
  ].filter(Boolean).join(' | ');
  
  // Store in search_documents table
  await prisma.searchDocument.upsert({
    where: {
      sourceType_sourceId: {
        sourceType: 'CANDIDATE',
        sourceId: candidateId,
      },
    },
    update: {
      text: searchableText.substring(0, 10000), // Limit for DB field
      embedding: embedding as any,
      metadata: {
        hasCvContent: !!cvContent,
        hasCompetenceFile: !!competenceFile,
        lastIndexed: new Date().toISOString(),
      },
      updatedAt: new Date(),
    },
    create: {
      sourceType: 'CANDIDATE',
      sourceId: candidateId,
      title: `${candidate.firstName} ${candidate.lastName}`,
      text: searchableText.substring(0, 10000),
      embedding: embedding as any,
      metadata: {
        hasCvContent: !!cvContent,
        hasCompetenceFile: !!competenceFile,
        lastIndexed: new Date().toISOString(),
      },
    },
  });

  return embedding;
}

/**
 * Search candidates using vector similarity
 */
export async function searchCandidatesByVector(
  query: string,
  limit: number = 10
): Promise<Array<{ candidateId: string; score: number }>> {
  // Generate embedding for the search query
  const queryEmbedding = await generateEmbedding(query);
  
  // For now, we'll do similarity search in application code
  // In production, you'd want to use pgvector for efficient search
  const searchDocs = await prisma.searchDocument.findMany({
    where: { sourceType: 'CANDIDATE' },
    select: { sourceId: true, embedding: true },
  });

  // Calculate cosine similarity
  const results = searchDocs
    .map(doc => {
      if (!doc.embedding || !Array.isArray(doc.embedding)) {
        return null;
      }
      const similarity = cosineSimilarity(
        queryEmbedding,
        doc.embedding as number[]
      );
      return {
        candidateId: doc.sourceId,
        score: similarity,
      };
    })
    .filter((r): r is { candidateId: string; score: number } => r !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return results;
}

/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  normA = Math.sqrt(normA);
  normB = Math.sqrt(normB);

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (normA * normB);
}

/**
 * Batch update embeddings for all candidates
 */
export async function updateAllCandidateEmbeddings() {
  const candidates = await prisma.candidate.findMany({
    where: { archived: false },
    select: { id: true },
  });

  console.log(`Updating embeddings for ${candidates.length} candidates...`);

  for (const candidate of candidates) {
    try {
      await updateCandidateEmbedding(candidate.id);
      console.log(`✓ Updated embedding for candidate ${candidate.id}`);
    } catch (error) {
      console.error(`✗ Failed to update embedding for candidate ${candidate.id}:`, error);
    }
    
    // Rate limiting - OpenAI has limits
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log('Embedding update complete!');
}
