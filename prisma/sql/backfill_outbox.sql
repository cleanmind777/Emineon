insert into sync_outbox ("entityType", "entityId", op, payload)
select 'candidate'::text, c.id::text, 'upsert'::text, to_jsonb(c)
from candidates c
order by c."createdAt" asc;

insert into sync_outbox ("entityType", "entityId", op, payload)
select 'job'::text, j.id::text, 'upsert'::text, to_jsonb(j)
from jobs j
order by j."createdAt" asc;
