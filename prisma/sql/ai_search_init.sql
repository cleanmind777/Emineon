-- Minimal, DDL-safe (no pgvector requirement)
CREATE TABLE IF NOT EXISTS "search_documents" (
  "id"         text PRIMARY KEY,
  "sourceType" text NOT NULL,
  "sourceId"   text NOT NULL,
  "title"      text,
  "text"       text NOT NULL,
  "html"       text,
  "metadata"   jsonb,
  "permissions" jsonb,
  "embedding"  jsonb,
  "createdAt"  timestamptz DEFAULT now(),
  "updatedAt"  timestamptz DEFAULT now()
);

ALTER TABLE "search_documents"
  ADD CONSTRAINT IF NOT EXISTS "search_documents_source_unique"
  UNIQUE ("sourceType","sourceId");


