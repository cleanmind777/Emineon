import { prisma } from '@/lib/prisma';

type BatchRequest = { action: 'deleteObject' | 'updateObject'; body: any };

export async function syncOutboxToAlgolia(limitPerRun = 500): Promise<{ processed: number }> {
  const appId = process.env.ALGOLIA_APP_ID as string | undefined;
  const apiKey = (process.env.ALGOLIA_ADMIN_API_KEY || process.env.ALGOLIA_WRITE_API_KEY) as string | undefined;
  if (!appId || !apiKey) throw new Error('Missing Algolia env (ALGOLIA_APP_ID and ALGOLIA_ADMIN_API_KEY/WRITE_API_KEY)');

  const batch = await prisma.syncOutbox.findMany({
    where: { processedAt: null },
    orderBy: { createdAt: 'asc' },
    take: limitPerRun,
  });
  if (batch.length === 0) return { processed: 0 };

  const toEntities: BatchRequest[] = [];
  const toDocs: BatchRequest[] = [];

  for (const r of batch) {
    const isDelete = r.op === 'delete';
    const objectID = `${r.entityType}:${r.entityId}`;
    const request: BatchRequest = isDelete
      ? { action: 'deleteObject', body: { objectID } }
      : { action: 'updateObject', body: { objectID, type: r.entityType, ...(r.payload as any) } };

    if (r.entityType === 'doc') toDocs.push(request);
    else toEntities.push(request);
  }

  const headers = {
    'Content-Type': 'application/json',
    'X-Algolia-Application-Id': appId,
    'X-Algolia-API-Key': apiKey,
  } as const;

  if (toEntities.length) {
    const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/emineon_entities/batch`;
    const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ requests: toEntities }) });
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Algolia entities batch failed: ${res.status} ${msg}`);
    }
  }

  if (toDocs.length) {
    const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/emineon_docs/batch`;
    const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ requests: toDocs }) });
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Algolia docs batch failed: ${res.status} ${msg}`);
    }
  }

  const ids = batch.map((r) => r.id);
  await prisma.syncOutbox.updateMany({ where: { id: { in: ids } }, data: { processedAt: new Date() } });

  return { processed: batch.length };
}


