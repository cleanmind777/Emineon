import { NextRequest, NextResponse } from 'next/server';
import { handleAuth } from '@/lib/auth-utils';
import { candidateQueries } from '@/lib/db/queries';
import { reindexCandidate } from '@/lib/embeddings/reindex-service';
import { CVParserService } from '@/lib/services/cv-parser';
import { FileTypeUtils } from '@/lib/universal-storage';

const cvParser = new CVParserService();

export async function POST(request: NextRequest) {
  try {
    // Handle authentication
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated && authResult.response) {
      return authResult.response;
    }

    // Get form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const candidateId = formData.get('candidateId') as string | null;
    
    if (!file) {
      return NextResponse.json({
        success: false,
        error: 'No file provided',
      }, { status: 400 });
    }

    // Validate file type
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/html',
      'text/markdown'
    ];

    if (!validTypes.includes(file.type)) {
      return NextResponse.json({
        success: false,
        error: 'Invalid file type. Please upload PDF, DOCX, TXT, HTML, or MD files.',
      }, { status: 400 });
    }

    // Extract text from file
    const buffer = Buffer.from(await file.arrayBuffer());
    let fileContent: string;

    // For text files, directly convert to string
    if (file.type === 'text/plain' || file.type === 'text/markdown' || file.type === 'text/html') {
      fileContent = buffer.toString('utf-8');
    } else {
      // For other file types, we'll need to use the file extraction API
      const extractResponse = await fetch(`${request.url.origin}/api/files/extract-text`, {
        method: 'POST',
        body: formData,
      });

      if (!extractResponse.ok) {
        return NextResponse.json({
          success: false,
          error: 'Could not extract text from file',
        }, { status: 400 });
      }

      const extractResult = await extractResponse.json();
      fileContent = extractResult.texts?.[0] || '';
    }

    if (!fileContent) {
      return NextResponse.json({
        success: false,
        error: 'No text content found in file',
      }, { status: 400 });
    }

    // Parse CV content
    const parsedData = await cvParser.parseCV(fileContent, file.name);

    // If candidateId is provided, update existing candidate
    if (candidateId) {
      // Upload CV file
      const uploadResult = await FileTypeUtils.uploadCV(buffer, file.name, candidateId, authResult.userId || 'system');

      // Update candidate with parsed data and CV URL
      const updateData: any = {
        original_cv_url: uploadResult.url,
        original_cv_file_name: file.name,
        original_cv_uploaded_at: new Date(),
      };

      // Map parsed data to database fields
      if (parsedData.firstName) updateData.first_name = parsedData.firstName;
      if (parsedData.lastName) updateData.last_name = parsedData.lastName;
      if (parsedData.email) updateData.email = parsedData.email;
      if (parsedData.phone) updateData.phone = parsedData.phone;
      if (parsedData.currentTitle) updateData.current_title = parsedData.currentTitle;
      if (parsedData.currentLocation) updateData.current_location = parsedData.currentLocation;
      if (parsedData.summary) updateData.summary = parsedData.summary;
      if (parsedData.experienceYears) updateData.experience_years = parsedData.experienceYears;
      if (parsedData.technicalSkills) updateData.technical_skills = parsedData.technicalSkills;
      if (parsedData.softSkills) updateData.soft_skills = parsedData.softSkills;
      if (parsedData.linkedinUrl) updateData.linkedin_url = parsedData.linkedinUrl;
      if (parsedData.githubUrl) updateData.github_url = parsedData.githubUrl;
      if (parsedData.portfolioUrl) updateData.portfolio_url = parsedData.portfolioUrl;
      if (parsedData.certifications) updateData.certifications = parsedData.certifications;
      if (parsedData.languages) updateData.spoken_languages = parsedData.languages;

      // Handle education
      if (parsedData.education && parsedData.education.length > 0) {
        updateData.universities = parsedData.education.map(e => e.institution);
        updateData.degrees = parsedData.education.map(e => e.degree);
        const latestGraduation = parsedData.education
          .filter(e => e.year)
          .sort((a, b) => (b.year || 0) - (a.year || 0))[0];
        if (latestGraduation?.year) {
          updateData.graduation_year = latestGraduation.year;
        }
      }

      // Handle work history
      if (parsedData.workHistory && parsedData.workHistory.length > 0) {
        const companies = parsedData.workHistory.map(w => ({
          company: w.company,
          position: w.title,
          startDate: w.startDate,
          endDate: w.endDate,
          description: w.description
        }));
        updateData.companies = JSON.stringify({ history: companies });
        
        // Set current company
        const currentJob = parsedData.workHistory.find(w => !w.endDate || w.endDate === 'Present');
        if (currentJob) {
          updateData.current_title = currentJob.title;
        }
      }

      const updatedCandidate = await candidateQueries.update(candidateId, updateData);

      // Trigger reindexing
      reindexCandidate(candidateId, 'cv-upload').catch(err => {
        console.error('Failed to reindex after CV upload:', err);
      });

      return NextResponse.json({
        success: true,
        data: updatedCandidate,
        message: 'CV uploaded and candidate updated successfully',
      });

    } else {
      // Create new candidate from parsed data
      const candidateData: any = {
        first_name: parsedData.firstName || 'Unknown',
        last_name: parsedData.lastName || 'Candidate',
        email: parsedData.email || `candidate_${Date.now()}@example.com`,
        phone: parsedData.phone,
        current_title: parsedData.currentTitle,
        current_location: parsedData.currentLocation,
        summary: parsedData.summary,
        experience_years: parsedData.experienceYears,
        technical_skills: parsedData.technicalSkills || [],
        soft_skills: parsedData.softSkills || [],
        linkedin_url: parsedData.linkedinUrl,
        github_url: parsedData.githubUrl,
        portfolio_url: parsedData.portfolioUrl,
        certifications: parsedData.certifications || [],
        spoken_languages: parsedData.languages || [],
        source: 'cv_upload',
        gdpr_consent: true,
        gdpr_consent_date: new Date(),
      };

      // Handle education
      if (parsedData.education && parsedData.education.length > 0) {
        candidateData.universities = parsedData.education.map(e => e.institution);
        candidateData.degrees = parsedData.education.map(e => e.degree);
        const latestGraduation = parsedData.education
          .filter(e => e.year)
          .sort((a, b) => (b.year || 0) - (a.year || 0))[0];
        if (latestGraduation?.year) {
          candidateData.graduation_year = latestGraduation.year;
        }
      }

      // Handle work history
      if (parsedData.workHistory && parsedData.workHistory.length > 0) {
        const companies = parsedData.workHistory.map(w => ({
          company: w.company,
          position: w.title,
          startDate: w.startDate,
          endDate: w.endDate,
          description: w.description
        }));
        candidateData.companies = JSON.stringify({ history: companies });
      }

      // Create candidate
      const newCandidate = await candidateQueries.create(candidateData);

      // Upload CV file
      const uploadResult = await FileTypeUtils.uploadCV(buffer, file.name, newCandidate.id, authResult.userId || 'system');

      // Update with CV URL
      await candidateQueries.update(newCandidate.id, {
        original_cv_url: uploadResult.url,
        original_cv_file_name: file.name,
        original_cv_uploaded_at: new Date(),
      });

      // Trigger reindexing
      reindexCandidate(newCandidate.id, 'create').catch(err => {
        console.error('Failed to reindex new candidate:', err);
      });

      return NextResponse.json({
        success: true,
        data: newCandidate,
        message: 'Candidate created from CV successfully',
      });
    }

  } catch (error: any) {
    console.error('CV upload error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to process CV',
    }, { status: 500 });
  }
}
