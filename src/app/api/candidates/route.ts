import { NextRequest, NextResponse } from 'next/server';
import { candidateQueries } from '@/lib/db/queries';
import { handleAuth } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';
import { reindexCandidate } from '@/lib/embeddings/reindex-service';
import { uploadFileToVercelBlob } from '@/lib/vercel-blob';
import { v4 as uuidv4 } from 'uuid';

// Helper function to generate candidate rating
async function generateCandidateRating(candidate: any): Promise<number> {
  // Simple rating based on available data
  let score = 0;
  if (candidate.experience_years > 5) score += 2;
  else if (candidate.experience_years > 2) score += 1;
  
  if (candidate.technical_skills?.length > 5) score += 2;
  else if (candidate.technical_skills?.length > 3) score += 1;
  
  if (candidate.certifications?.length > 0) score += 1;
  
  return Math.min(5, score);
}

// Helper function to get score label from rating
function getScoreFromRating(rating: number): string {
  if (rating >= 4.5) return 'Very Strong';
  if (rating >= 3.5) return 'Strong';
  if (rating >= 2.5) return 'Good';
  if (rating >= 1.5) return 'Average';
  return 'Needs Review';
}

export async function GET(request: NextRequest) {
  console.log('🎯 GET /api/candidates - Request received');
  
  try {
    logger.api.request('GET', '/api/candidates');
    
    // Handle authentication
    console.log('🔐 Checking authentication...');
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      console.log('❌ Authentication failed');
      logger.api.response('GET', '/api/candidates', 401);
      return authResult.response;
    }
    console.log('✅ Authentication passed:', authResult.userId);
    
    logger.api.auth('/api/candidates', authResult.userId || undefined);

    // Parse search params
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    console.log('🔍 Search param:', search);

    // Build filters for search
    const filters: any = {};
    if (search) {
      // For Neon, we'll use the text search function
      filters.search = search;
    }

    // Fetch candidates from database
    console.log('📊 Fetching candidates from database...');
    logger.db.query('findMany', 'candidates');
    const candidates = await candidateQueries.findAll(search);

    console.log(`✅ Found ${candidates.length} candidates in database`);
    logger.db.query('findMany', 'candidates', candidates.length);

    // Transform candidates for frontend
    const transformedCandidates = await Promise.all(
      candidates.map(async (candidate, index) => {
        const rating = candidate.matching_score || await generateCandidateRating(candidate);
    
      return {
        id: index + 1,
        databaseId: candidate.id,
        
        // 📋 Basic Information
        firstName: candidate.first_name,
        lastName: candidate.last_name,
        name: `${candidate.first_name || 'Unknown'} ${candidate.last_name || 'User'}`,
        email: candidate.email || 'no-email@example.com',
        phone: candidate.phone || '',
        
        // 💼 Professional Profile
        currentTitle: candidate.current_title || 'Not specified',
        currentRole: candidate.current_title || 'Not specified', // Alias for backward compatibility
        professionalHeadline: candidate.professional_headline,
        location: candidate.current_location || 'Not specified',
        currentLocation: candidate.current_location,
        summary: candidate.summary || 'No summary available',
        experience: `${candidate.experience_years || 0} years`,
        experienceYears: candidate.experience_years,
        seniorityLevel: candidate.seniority_level,
        
        // 🛠 Skills & Expertise (ALL 6 CATEGORIES)
        technicalSkills: candidate.technical_skills || [],
        skills: candidate.technical_skills || [], // Alias for backward compatibility
        softSkills: candidate.soft_skills || [],
        programmingLanguages: candidate.programming_languages || [],
        frameworks: candidate.frameworks || [],
        toolsAndPlatforms: candidate.tools_and_platforms || [],
        methodologies: candidate.methodologies || [],
        
        // 🎓 Education
        educationLevel: candidate.education_level,
        universities: candidate.universities || [],
        degrees: candidate.degrees || [],
        education: candidate.degrees?.join(', ') || 'Not specified', // Formatted for display
        graduationYear: candidate.graduation_year,
        certifications: candidate.certifications || [],
        
        // 💰 Work Preferences
        expectedSalary: candidate.expected_salary || 'Not specified',
        preferredContractType: candidate.preferred_contract_type,
        freelancer: candidate.freelancer || false,
        remotePreference: candidate.remote_preference,
        relocationWillingness: candidate.relocation_willingness || false,
        mobilityCountries: candidate.mobility_countries || [],
        mobilityCities: candidate.mobility_cities || [],
        workPermitType: candidate.work_permit_type,
        availableFrom: candidate.available_from,
        availability: candidate.available_from ? new Date(candidate.available_from).toLocaleDateString() : 'Available',
        noticePeriod: candidate.notice_period,
        
        // 🏢 Industry & Experience
        primaryIndustry: candidate.primary_industry,
        functionalDomain: candidate.functional_domain,
        companies: candidate.companies || {},
        company: candidate.companies?.current || 'Not specified', // For display
        notableProjects: candidate.notable_projects || [],
        
        // 🌍 Personal Details
        nationality: candidate.nationality,
        spokenLanguages: candidate.spoken_languages || [],
        languages: candidate.spoken_languages || [], // Alias
        timezone: candidate.timezone,
        address: candidate.address,
        dateOfBirth: candidate.date_of_birth,
        
        // 🔗 Online Presence
        linkedinUrl: candidate.linkedin_url,
        githubUrl: candidate.github_url,
        portfolioUrl: candidate.portfolio_url,
        videoInterviewUrl: candidate.video_interview_url,
        personalWebsite: candidate.personal_website,
        
        // 📝 Notes & Metadata
        recruiterNotes: candidate.recruiter_notes || [],
        motivationalFitNotes: candidate.motivational_fit_notes,
        culturalFitScore: candidate.cultural_fit_score,
        tags: candidate.tags || [],
        source: candidate.source || 'database',
        sourceDetails: candidate.source_details,
        referees: candidate.referees,
        referencesChecked: candidate.references_checked || false,
        
        // 📄 Document Content
        originalCvUrl: candidate.original_cv_url,
        originalCvFileName: candidate.original_cv_file_name,
        originalCvUploadedAt: candidate.original_cv_uploaded_at,
        competenceFileUrl: candidate.competence_file_url,
        competenceFileUploadedAt: candidate.competence_file_uploaded_at,
        
        // Video content
        videoTitle: candidate.video_title,
        videoDescription: candidate.video_description,
        videoUrl: candidate.video_url,
        videoThumbnailUrl: candidate.video_thumbnail_url,
        videoDuration: candidate.video_duration,
        videoUploadedAt: candidate.video_uploaded_at,
        videoStatus: candidate.video_status,
        
        // UI/Display fields
        avatar: (candidate.first_name?.charAt(0) || 'U') + (candidate.last_name?.charAt(0) || 'U'),
        score: getScoreFromRating(rating),
        rating: rating,
        matchingScore: candidate.matching_score,
        
        // Status and tracking
        status: candidate.status || 'active',
        conversionStatus: candidate.conversion_status || 'NEW',
        archived: candidate.archived || false,
        lastInteraction: candidate.updated_at || candidate.created_at || new Date().toISOString(),
        createdAt: candidate.created_at,
        updatedAt: candidate.updated_at,
        
        // Client visibility
        clientVisible: candidate.client_visible || false,
        shareWithClient: candidate.share_with_client || false,
        clientRating: candidate.client_rating,
        
        // Background check
        backgroundCheckStatus: candidate.background_check_status,
        backgroundCheckDate: candidate.background_check_date,
        
        // GDPR
        gdprConsent: candidate.gdpr_consent,
        gdprConsentDate: candidate.gdpr_consent_date,
        
        // Timeline (for UI)
        timeline: [
          {
            date: candidate.created_at || new Date().toISOString(),
            action: 'Candidate added',
            type: 'application',
            details: 'Added to database'
          }
        ],
        
        // Placeholder for future work experience extraction
        workExperience: candidate.companies?.positions || [],
      };
      })
    );

    console.log(`✅ Returning ${transformedCandidates.length} transformed candidates`);
    
    return NextResponse.json({
      success: true,
      data: transformedCandidates,
      total: transformedCandidates.length
    });
  } catch (error) {
    console.error('❌ Database error fetching candidates:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    return NextResponse.json({
      success: false,
      error: 'Database connection failed',
      message: error instanceof Error ? error.message : 'Unknown database error',
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Handle authentication
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    // Handle both JSON and FormData
    const contentType = request.headers.get('content-type');
    let body: any;
    let cvFile: File | null = null;

    if (contentType?.includes('multipart/form-data')) {
      const formData = await request.formData();
      cvFile = formData.get('cvFile') as File;
      
      const candidateDataString = formData.get('candidateData') as string;
      if (candidateDataString) {
        body = JSON.parse(candidateDataString);
      } else {
        body = {
          firstName: formData.get('firstName'),
          lastName: formData.get('lastName'),
          email: formData.get('email'),
          phone: formData.get('phone'),
          currentTitle: formData.get('currentTitle'),
          currentLocation: formData.get('currentLocation'),
          summary: formData.get('summary'),
        };
      }
    } else {
      body = await request.json();
    }

    // Validate required fields
    if (!body.firstName || !body.lastName || !body.email) {
      return NextResponse.json({
        success: false,
        error: 'Missing required fields: firstName, lastName, and email are required'
      }, { status: 400 });
    }

    // Map ALL fields from frontend to database columns - COMPREHENSIVE
    const candidateData: any = {
      // 📋 Basic Information
      first_name: body.firstName,
      last_name: body.lastName,
      email: body.email?.toLowerCase().trim(),
      phone: body.phone,
      
      // 💼 Professional Profile  
      current_title: body.currentTitle,
      professional_headline: body.professionalHeadline,
      current_location: body.currentLocation,
      summary: body.summary,
      experience_years: body.experienceYears ? parseInt(body.experienceYears.toString()) : null,
      seniority_level: body.seniorityLevel,
      
      // 🛠 Skills & Expertise (ALL 6 CATEGORIES!)
      technical_skills: body.technicalSkills || [],
      soft_skills: body.softSkills || [],
      programming_languages: body.programmingLanguages || [],
      frameworks: body.frameworks || [],
      tools_and_platforms: body.toolsAndPlatforms || [],
      methodologies: body.methodologies || [],
      
      // 🎓 Education
      education_level: body.educationLevel,
      universities: body.universities || [],
      degrees: body.degrees || [],
      graduation_year: body.graduationYear ? parseInt(body.graduationYear.toString()) : null,
      certifications: body.certifications || [],
      
      // 💰 Work Preferences
      expected_salary: body.expectedSalary,
      preferred_contract_type: body.preferredContractType,
      freelancer: body.freelancer === true || body.freelancer === 'true',
      remote_preference: body.remotePreference,
      relocation_willingness: body.relocationWillingness === true || body.relocationWillingness === 'true',
      mobility_countries: body.mobilityCountries || [],
      mobility_cities: body.mobilityCities || [],
      work_permit_type: body.workPermitType,
      available_from: body.availableFrom ? new Date(body.availableFrom) : null,
      notice_period: body.noticePeriod,
      
      // 🏢 Industry & Experience
      primary_industry: body.primaryIndustry,
      functional_domain: body.functionalDomain,
      companies: body.companies || body.pastCompanies || null, // JSONB - accepts both field names
      notable_projects: body.notableProjects || [],
      
      // 🌍 Personal Details
      nationality: body.nationality,
      spoken_languages: body.spokenLanguages || [],
      timezone: body.timezone,
      address: body.address,
      date_of_birth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
      
      // 🔗 Online Presence
      linkedin_url: body.linkedinUrl,
      github_url: body.githubUrl,
      portfolio_url: body.portfolioUrl,
      video_interview_url: body.videoInterviewUrl,
      personal_website: body.personalWebsite,
      
      // 📝 Notes & Metadata
      recruiter_notes: body.recruiterNotes || [],
      motivational_fit_notes: body.motivationalFitNotes,
      cultural_fit_score: body.culturalFitScore ? parseInt(body.culturalFitScore.toString()) : null,
      tags: body.tags || [],
      source: body.source || 'manual',
      source_details: body.sourceDetails || null, // JSONB
      referees: body.referees || body.references || null, // JSONB - accepts both field names
      references_checked: body.referencesChecked === true || body.referencesChecked === 'true',
      
      // 📄 Document Content (these will be populated when files are uploaded)
      original_cv_url: body.originalCvUrl || body.cvUrl,
      original_cv_file_name: body.originalCvFileName || body.cvFileName,
      original_cv_uploaded_at: body.originalCvUploadedAt ? new Date(body.originalCvUploadedAt) : null,
      competence_file_url: body.competenceFileUrl,
      competence_file_uploaded_at: body.competenceFileUploadedAt ? new Date(body.competenceFileUploadedAt) : null,
      
      // Video fields (part of Online Presence)
      video_title: body.videoTitle,
      video_description: body.videoDescription,
      video_url: body.videoUrl,
      video_thumbnail_url: body.videoThumbnailUrl,
      video_duration: body.videoDuration ? parseInt(body.videoDuration.toString()) : null,
      video_uploaded_at: body.videoUploadedAt ? new Date(body.videoUploadedAt) : null,
      video_status: body.videoStatus,
      
      // Additional fields for AI and matching
      matching_score: body.matchingScore ? parseInt(body.matchingScore.toString()) : null,
      interview_scores: body.interviewScores || null, // JSONB
      conversion_status: body.conversionStatus || 'NEW',
      
      // Client visibility settings
      client_visible: body.clientVisible === true || body.clientVisible === 'true',
      share_with_client: body.shareWithClient === true || body.shareWithClient === 'true',
      client_rating: body.clientRating ? parseInt(body.clientRating.toString()) : null,
      
      // Background check
      background_check_status: body.backgroundCheckStatus,
      background_check_date: body.backgroundCheckDate ? new Date(body.backgroundCheckDate) : null,
      
      // System fields
      status: body.status || 'active',
      archived: false,
      gdpr_consent: body.gdprConsent !== false, // Default true unless explicitly false
      gdpr_consent_date: body.gdprConsentDate ? new Date(body.gdprConsentDate) : new Date(),
    };

    // Filter out undefined/null values to avoid SQL errors
    const cleanedData = Object.fromEntries(
      Object.entries(candidateData).filter(([_, value]) => value !== undefined)
    );

    // Create candidate
    const newCandidate = await candidateQueries.create(cleanedData);

    // Reindex candidate asynchronously
    if (process.env.OPENAI_API_KEY) {
      reindexCandidate(newCandidate.id, 'create').catch(err => {
        console.error('Failed to reindex candidate:', err);
      });
    }

    return NextResponse.json({
      success: true,
      data: newCandidate,
      message: 'Candidate created successfully'
    });

  } catch (error: any) {
    console.error('Error creating candidate:', error);
    
    if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
      return NextResponse.json({
        success: false,
        error: 'A candidate with this email already exists'
      }, { status: 409 });
    }
    
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to create candidate'
    }, { status: 500 });
  }
} 
