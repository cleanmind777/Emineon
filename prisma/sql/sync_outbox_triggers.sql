-- Create outbox functions and triggers for candidates and jobs
-- Run with: npx prisma db execute --file=prisma/sql/sync_outbox_triggers.sql

create or replace function public.sync_outbox_enqueue()
returns trigger as $$
declare
  v_op text;
  v_payload jsonb;
  v_entity text;
  v_id text;
begin
  if (TG_OP = 'DELETE') then
    v_op := 'delete';
    v_payload := '{}'::jsonb;
    v_id := OLD.id::text;
  else
    v_op := 'upsert';
    v_payload := to_jsonb(NEW);
    v_id := NEW.id::text;
  end if;

  v_entity := TG_ARGV[0];

  insert into sync_outbox("entityType", "entityId", op, payload)
  values (v_entity, v_id, v_op, v_payload)
  on conflict do nothing;

  return null;
end;
$$ language plpgsql;

-- Candidates
drop trigger if exists trg_sync_outbox_candidates on candidates;
create trigger trg_sync_outbox_candidates
after insert or update or delete on candidates
for each row execute function public.sync_outbox_enqueue('candidate');

-- Jobs
drop trigger if exists trg_sync_outbox_jobs on jobs;
create trigger trg_sync_outbox_jobs
after insert or update or delete on jobs
for each row execute function public.sync_outbox_enqueue('job');

-- Clients
drop trigger if exists trg_sync_outbox_clients on clients;
create trigger trg_sync_outbox_clients
after insert or update or delete on clients
for each row execute function public.sync_outbox_enqueue('client');

-- Knowledge documents (docs index)
drop trigger if exists trg_sync_outbox_knowledge_documents on knowledge_documents;
create trigger trg_sync_outbox_knowledge_documents
after insert or update or delete on knowledge_documents
for each row execute function public.sync_outbox_enqueue('doc');


