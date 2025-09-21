-- CreateEnum
CREATE TYPE "public"."TaskStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."OpportunityStage" AS ENUM ('LEAD', 'QUALIFIED', 'PROPOSAL', 'SHORTLIST', 'NEGOTIATION', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "public"."ConfidentialityLevel" AS ENUM ('PUBLIC', 'NAMED_NO_LOGO', 'ANONYMOUS', 'INTERNAL_ONLY');

-- CreateEnum
CREATE TYPE "public"."ReferenceStatus" AS ENUM ('DRAFT', 'LEGAL_APPROVED', 'LIVE', 'RESTRICTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "public"."KnowledgeType" AS ENUM ('CASE_STUDY', 'CLIENT_REFERENCE', 'PROJECT_REFERENCE', 'TEMPLATE', 'WHITEPAPER', 'PLAYBOOK', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."SearchSourceType" AS ENUM ('CANDIDATE', 'JOB', 'PROJECT', 'CLIENT');

-- CreateTable
CREATE TABLE "public"."ai_jobs" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "progress" JSONB,
    "payload" JSONB,
    "result" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."copilot_audit" (
    "id" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT,
    "input" JSONB NOT NULL,
    "result" JSONB,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "copilot_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_tasks" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "projectId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TIMESTAMP(3),
    "status" "public"."TaskStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "public"."ProjectPriority" NOT NULL DEFAULT 'MEDIUM',
    "ownerEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."meeting_events" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "projectId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "location" TEXT,
    "organizer" TEXT,
    "attendees" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."opportunities" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "name" TEXT NOT NULL,
    "value" INTEGER,
    "currency" TEXT DEFAULT 'EUR',
    "probability" INTEGER,
    "stage" "public"."OpportunityStage" NOT NULL DEFAULT 'LEAD',
    "ownerEmail" TEXT,
    "nextStep" TEXT,
    "closeDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."client_references" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "projectId" TEXT,
    "clientName" TEXT NOT NULL,
    "anonymizedLabel" TEXT,
    "logoPermission" BOOLEAN NOT NULL DEFAULT false,
    "industryVertical" TEXT,
    "subvertical" TEXT,
    "region" TEXT,
    "sizeBracket" TEXT,
    "services" TEXT[],
    "capabilities" TEXT[],
    "techStack" TEXT[],
    "timeframeStart" TIMESTAMP(3),
    "timeframeEnd" TIMESTAMP(3),
    "durationMonths" INTEGER,
    "quoteText" TEXT,
    "quoteAuthor" TEXT,
    "quotePermission" BOOLEAN NOT NULL DEFAULT false,
    "referenceContactPermission" BOOLEAN NOT NULL DEFAULT false,
    "confidentialityLevel" "public"."ConfidentialityLevel" NOT NULL DEFAULT 'PUBLIC',
    "languages" TEXT[],
    "ownerEmail" TEXT,
    "lastReviewDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "status" "public"."ReferenceStatus" NOT NULL DEFAULT 'DRAFT',
    "proofSheetUrl" TEXT,
    "narrativeUrl" TEXT,
    "slidesUrl" TEXT,
    "evidenceLinks" TEXT[],
    "sourceUrl" TEXT,
    "extractedText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."client_reference_outcomes" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "baseline" TEXT,
    "achieved" TEXT,
    "delta" TEXT,
    "method" TEXT,
    "measurementWindow" TEXT,

    CONSTRAINT "client_reference_outcomes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."knowledge_documents" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "url" TEXT,
    "content" TEXT,
    "tags" TEXT[],
    "industry" TEXT,
    "clientId" TEXT,
    "projectId" TEXT,
    "type" "public"."KnowledgeType" NOT NULL DEFAULT 'CASE_STUDY',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."team_posts" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tags" TEXT[],
    "authorEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."resumes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "photoUrl" TEXT,
    "colorHex" TEXT NOT NULL DEFAULT '#000000',
    "borderStyle" TEXT NOT NULL DEFAULT 'squircle',
    "summary" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "jobTitle" TEXT,
    "city" TEXT,
    "country" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "skills" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resumes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."work_experiences" (
    "id" TEXT NOT NULL,
    "position" TEXT,
    "company" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "description" TEXT,
    "resumeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_experiences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."educations" (
    "id" TEXT NOT NULL,
    "degree" TEXT,
    "school" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "resumeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "educations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."candidate_job_matches" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "reasoning" TEXT,
    "keyMatches" TEXT[],
    "gaps" TEXT[],
    "recommendations" TEXT[],
    "matchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidate_job_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."search_documents" (
    "id" TEXT NOT NULL,
    "sourceType" "public"."SearchSourceType" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "title" TEXT,
    "text" TEXT NOT NULL,
    "html" TEXT,
    "metadata" JSONB,
    "permissions" JSONB,
    "embedding" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "search_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sync_outbox" (
    "id" BIGSERIAL NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "op" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "sync_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_jobs_status_createdAt_idx" ON "public"."ai_jobs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ai_jobs_type_createdAt_idx" ON "public"."ai_jobs"("type", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "copilot_audit_idempotencyKey_key" ON "public"."copilot_audit"("idempotencyKey");

-- CreateIndex
CREATE INDEX "copilot_audit_tool_idx" ON "public"."copilot_audit"("tool");

-- CreateIndex
CREATE INDEX "copilot_audit_userId_idx" ON "public"."copilot_audit"("userId");

-- CreateIndex
CREATE INDEX "activity_tasks_clientId_idx" ON "public"."activity_tasks"("clientId");

-- CreateIndex
CREATE INDEX "activity_tasks_projectId_idx" ON "public"."activity_tasks"("projectId");

-- CreateIndex
CREATE INDEX "meeting_events_startsAt_idx" ON "public"."meeting_events"("startsAt");

-- CreateIndex
CREATE INDEX "meeting_events_clientId_idx" ON "public"."meeting_events"("clientId");

-- CreateIndex
CREATE INDEX "opportunities_stage_idx" ON "public"."opportunities"("stage");

-- CreateIndex
CREATE INDEX "opportunities_clientId_idx" ON "public"."opportunities"("clientId");

-- CreateIndex
CREATE INDEX "client_references_clientId_idx" ON "public"."client_references"("clientId");

-- CreateIndex
CREATE INDEX "client_references_projectId_idx" ON "public"."client_references"("projectId");

-- CreateIndex
CREATE INDEX "client_references_status_idx" ON "public"."client_references"("status");

-- CreateIndex
CREATE INDEX "client_references_timeframeStart_idx" ON "public"."client_references"("timeframeStart");

-- CreateIndex
CREATE INDEX "client_references_timeframeEnd_idx" ON "public"."client_references"("timeframeEnd");

-- CreateIndex
CREATE INDEX "client_reference_outcomes_referenceId_idx" ON "public"."client_reference_outcomes"("referenceId");

-- CreateIndex
CREATE INDEX "knowledge_documents_clientId_idx" ON "public"."knowledge_documents"("clientId");

-- CreateIndex
CREATE INDEX "knowledge_documents_projectId_idx" ON "public"."knowledge_documents"("projectId");

-- CreateIndex
CREATE INDEX "knowledge_documents_type_idx" ON "public"."knowledge_documents"("type");

-- CreateIndex
CREATE INDEX "knowledge_documents_createdAt_idx" ON "public"."knowledge_documents"("createdAt");

-- CreateIndex
CREATE INDEX "knowledge_documents_updatedAt_idx" ON "public"."knowledge_documents"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_job_matches_candidateId_jobId_key" ON "public"."candidate_job_matches"("candidateId", "jobId");

-- CreateIndex
CREATE INDEX "search_documents_sourceType_sourceId_idx" ON "public"."search_documents"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "search_documents_sourceType_sourceId_key" ON "public"."search_documents"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "sync_outbox_processedAt_createdAt_idx" ON "public"."sync_outbox"("processedAt", "createdAt");

-- CreateIndex
CREATE INDEX "candidates_createdAt_idx" ON "public"."candidates"("createdAt");

-- CreateIndex
CREATE INDEX "candidates_lastUpdated_idx" ON "public"."candidates"("lastUpdated");

-- CreateIndex
CREATE INDEX "candidates_status_idx" ON "public"."candidates"("status");

-- CreateIndex
CREATE INDEX "candidates_currentLocation_idx" ON "public"."candidates"("currentLocation");

-- CreateIndex
CREATE INDEX "candidates_currentTitle_idx" ON "public"."candidates"("currentTitle");

-- CreateIndex
CREATE INDEX "jobs_createdAt_idx" ON "public"."jobs"("createdAt");

-- AddForeignKey
ALTER TABLE "public"."activity_tasks" ADD CONSTRAINT "activity_tasks_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."activity_tasks" ADD CONSTRAINT "activity_tasks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."meeting_events" ADD CONSTRAINT "meeting_events_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."meeting_events" ADD CONSTRAINT "meeting_events_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."opportunities" ADD CONSTRAINT "opportunities_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."client_references" ADD CONSTRAINT "client_references_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."client_references" ADD CONSTRAINT "client_references_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."client_reference_outcomes" ADD CONSTRAINT "client_reference_outcomes_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "public"."client_references"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."knowledge_documents" ADD CONSTRAINT "knowledge_documents_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."knowledge_documents" ADD CONSTRAINT "knowledge_documents_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "public"."projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_experiences" ADD CONSTRAINT "work_experiences_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "public"."resumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."educations" ADD CONSTRAINT "educations_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "public"."resumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."candidate_job_matches" ADD CONSTRAINT "candidate_job_matches_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."candidate_job_matches" ADD CONSTRAINT "candidate_job_matches_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "public"."jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
