import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';
import { prisma } from '@/lib/prisma';
import { indexCandidateById, removeFromIndex } from '@/lib/ai/search-index';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = auth();
    const { id } = params;

    // Fetch candidate with rich fields
    const candidate = await prisma.candidate.findUnique({
      where: { id },
      select: {
        id: true,
        createdAt: true,
        lastUpdated: true,
        archived: true,
        status: true,
        // Personal
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        nationality: true,
        timezone: true,
        workPermitType: true,
        address: true,
        currentLocation: true,
        mobilityCountries: true,
        mobilityCities: true,
        // Profile
        professionalHeadline: true,
        experienceYears: true,
        seniorityLevel: true,
        primaryIndustry: true,
        functionalDomain: true,
        linkedinUrl: true,
        githubUrl: true,
        portfolioUrl: true,
        // Preferences
        remotePreference: true,
        preferredContractType: true,
        relocationWillingness: true,
        availableFrom: true,
        expectedSalary: true,
        // Skills
        programmingLanguages: true,
        frameworks: true,
        toolsAndPlatforms: true,
        technicalSkills: true,
        softSkills: true,
        spokenLanguages: true,
        methodologies: true,
        // Education
        educationLevel: true,
        degrees: true,
        universities: true,
        graduationYear: true,
        certifications: true,
        // Summary and titles
        summary: true,
        currentTitle: true,
        // Media & docs
        originalCvUrl: true,
        originalCvFileName: true,
        originalCvUploadedAt: true,
      }
    });

    if (!candidate) {
      return NextResponse.json({ success: false, error: 'Candidate not found' }, { status: 404 });
    }

    const uiCandidate = {
      id: candidate.id,
      name: `${candidate.firstName || ''} ${candidate.lastName || ''}`.trim() || 'Unknown Candidate',
      email: candidate.email,
      phone: candidate.phone || 'Not specified',
      currentRole: candidate.currentTitle || 'Not specified',
      location: candidate.currentLocation || 'Not specified',
      rating:  Math.max(1, Math.min(5, Number.isFinite((candidate as any).matchingScore) ? (candidate as any).matchingScore : 3.0)),
      status: candidate.status || 'NEW',
      avatar: `${(candidate.firstName||'U').charAt(0)}${(candidate.lastName||'U').charAt(0)}`,
      // Overview blocks
      summary: candidate.summary || '',
      professionalHeadline: candidate.professionalHeadline || '',
      experienceYears: candidate.experienceYears || 0,
      seniorityLevel: candidate.seniorityLevel || undefined,
      primaryIndustry: candidate.primaryIndustry || undefined,
      functionalDomain: candidate.functionalDomain || undefined,
      linkedinUrl: candidate.linkedinUrl || undefined,
      // Personal & address
      dateOfBirth: candidate.dateOfBirth ? candidate.dateOfBirth.toISOString() : undefined,
      nationality: candidate.nationality || undefined,
      timezone: candidate.timezone || undefined,
      workPermitType: candidate.workPermitType || undefined,
      address: candidate.address || undefined,
      mobilityCountries: candidate.mobilityCountries || [],
      mobilityCities: candidate.mobilityCities || [],
      // Preferences
      remotePreference: candidate.remotePreference || undefined,
      preferredContractType: candidate.preferredContractType || undefined,
      relocationWillingness: candidate.relocationWillingness || false,
      availableFrom: candidate.availableFrom ? candidate.availableFrom.toISOString() : undefined,
      expectedSalary: candidate.expectedSalary || undefined,
      // Skills
      programmingLanguages: candidate.programmingLanguages || [],
      frameworks: candidate.frameworks || [],
      toolsAndPlatforms: candidate.toolsAndPlatforms || [],
      technicalSkills: candidate.technicalSkills || [],
      softSkills: candidate.softSkills || [],
      spokenLanguages: candidate.spokenLanguages || [],
      methodologies: candidate.methodologies || [],
      // Education
      educationLevel: candidate.educationLevel || undefined,
      degrees: candidate.degrees || [],
      universities: candidate.universities || [],
      graduationYear: candidate.graduationYear || undefined,
      certifications: candidate.certifications || [],
      // Docs
      originalCvUrl: candidate.originalCvUrl || undefined,
      originalCvFileName: candidate.originalCvFileName || undefined,
      originalCvUploadedAt: candidate.originalCvUploadedAt ? candidate.originalCvUploadedAt.toISOString() : undefined,
      // Meta
      createdAt: candidate.createdAt.toISOString(),
      updatedAt: candidate.lastUpdated?.toISOString?.() || candidate.createdAt.toISOString(),
    };

    return NextResponse.json({ success: true, data: uiCandidate, authenticated: !!userId });
  } catch (error) {
    console.error('Error fetching candidate:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch candidate' },
      { status: 500 }
    );
  }
}

// PATCH /api/candidates/[id] - Update candidate
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = auth();
    
    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required',
        },
        { status: 401 }
      );
    }

    const { id } = params;
    const body = await request.json();

    console.log(`🔄 Updating candidate ${id} with data:`, body);

    // Update candidate in database
    const updatedCandidate = await prisma.candidate.update({
      where: { id },
      data: {
        ...body,
        lastUpdated: new Date(),
      },
    });

    console.log(`✅ Candidate ${id} updated successfully`);

    // Incremental indexing (non-blocking)
    indexCandidateById(id).catch(err => console.error('Index candidate failed:', err));

    try { const { revalidateTag } = await import('next/cache'); revalidateTag('candidates:list'); revalidateTag(`candidate:${id}`); } catch {}
    return NextResponse.json({
      success: true,
      data: updatedCandidate,
      message: 'Candidate updated successfully',
    });
  } catch (error) {
    console.error('Error updating candidate:', error);
    
    if (error instanceof Error && error.message.includes('Record to update not found')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Candidate not found',
        },
        { status: 404 }
      );
    }
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update candidate',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = auth();
    
    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required',
        },
        { status: 401 }
      );
    }

    const { id } = params;
    
    console.log(`🗑️ Deleting candidate ${id}...`);
    
    // Archive the candidate instead of hard delete (soft delete)
    const deletedCandidate = await prisma.candidate.update({
      where: { id },
      data: {
        archived: true,
        lastUpdated: new Date(),
      },
    });
    
    console.log(`✅ Candidate ${id} archived successfully`);
    
    // Remove from proprietary index (non-blocking)
    removeFromIndex('CANDIDATE', id).catch(err => console.error('Remove from index failed:', err));
    
    try { const { revalidateTag } = await import('next/cache'); revalidateTag('candidates:list'); revalidateTag(`candidate:${id}`); } catch {}
    return NextResponse.json({
      success: true,
      message: 'Candidate deleted successfully',
      data: deletedCandidate,
    });
  } catch (error) {
    console.error('Error deleting candidate:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete candidate',
      },
      { status: 500 }
    );
  }
} 