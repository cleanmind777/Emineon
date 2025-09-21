-- Add Job close-out fields (idempotent)

-- Enum for job close outcome
DO $$ BEGIN
  CREATE TYPE "JobCloseOutcome" AS ENUM ('WON','LOST');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Columns on jobs table
ALTER TABLE "jobs"
  ADD COLUMN IF NOT EXISTS "closeOutcome" "JobCloseOutcome",
  ADD COLUMN IF NOT EXISTS "closeReason" TEXT,
  ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP;


