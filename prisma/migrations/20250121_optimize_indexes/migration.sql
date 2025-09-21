-- Optimize database with strategic indexes

-- Applications table indexes
CREATE INDEX IF NOT EXISTS idx_applications_job_candidate ON applications (job_id, candidate_id);
CREATE INDEX IF NOT EXISTS idx_applications_stage ON applications (stage);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications (status);
CREATE INDEX IF NOT EXISTS idx_applications_created ON applications (created_at DESC);

-- Candidates table indexes
CREATE INDEX IF NOT EXISTS idx_candidates_email ON candidates (email);
CREATE INDEX IF NOT EXISTS idx_candidates_updated ON candidates (last_updated DESC);
CREATE INDEX IF NOT EXISTS idx_candidates_status ON candidates (status) WHERE status IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_candidates_location ON candidates (current_location) WHERE current_location IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_candidates_title ON candidates (current_title) WHERE current_title IS NOT NULL;

-- Jobs table indexes
CREATE INDEX IF NOT EXISTS idx_jobs_project_status ON jobs (project_id, status);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs (status);
CREATE INDEX IF NOT EXISTS idx_jobs_close_outcome ON jobs (close_outcome) WHERE close_outcome IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_owner ON jobs (owner) WHERE owner IS NOT NULL;

-- Projects table indexes
CREATE INDEX IF NOT EXISTS idx_projects_client_status ON projects (client_id, status);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects (status);

-- Full-text search indexes for candidates
CREATE INDEX IF NOT EXISTS idx_candidates_search ON candidates USING GIN(
  to_tsvector('english', 
    COALESCE(first_name, '') || ' ' || 
    COALESCE(last_name, '') || ' ' || 
    COALESCE(email, '') || ' ' || 
    COALESCE(current_title, '') || ' ' ||
    COALESCE(current_location, '') || ' ' ||
    COALESCE(professional_headline, '') || ' ' ||
    array_to_string(technical_skills, ' ') || ' ' ||
    array_to_string(soft_skills, ' ')
  )
);

-- Full-text search indexes for jobs
CREATE INDEX IF NOT EXISTS idx_jobs_search ON jobs USING GIN(
  to_tsvector('english', 
    COALESCE(title, '') || ' ' || 
    COALESCE(description, '') || ' ' || 
    COALESCE(location, '') || ' ' ||
    array_to_string(required_skills, ' ')
  )
);

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_applications_job_stage_status ON applications (job_id, stage, status);
CREATE INDEX IF NOT EXISTS idx_candidates_skills ON candidates USING GIN(technical_skills);
CREATE INDEX IF NOT EXISTS idx_jobs_skills ON jobs USING GIN(required_skills);

-- Index for activity tracking
CREATE INDEX IF NOT EXISTS idx_project_activity_project_created ON project_activities (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_activity_type ON project_activities (type);

-- Partial indexes for performance
CREATE INDEX IF NOT EXISTS idx_active_jobs ON jobs (id, title, project_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_pending_applications ON applications (candidate_id, job_id) WHERE status = 'PENDING';
