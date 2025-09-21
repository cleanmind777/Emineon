#!/usr/bin/env tsx
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const appId = process.env.ALGOLIA_APP_ID as string | undefined;
  const adminOrWriteKey = (process.env.ALGOLIA_ADMIN_API_KEY || process.env.ALGOLIA_WRITE_API_KEY) as string | undefined;
  if (!appId || !adminOrWriteKey) throw new Error('Missing Algolia env');

  while (true) {
    const batch = await prisma.syncOutbox.findMany({
      where: { processedAt: null },
      orderBy: { createdAt: 'asc' },
      take: 500,
    });
    if (batch.length === 0) break;

    // Split requests by target index
    const toEntities: Array<{ action: 'deleteObject' | 'updateObject'; body: any }> = [];
    const toDocs: Array<{ action: 'deleteObject' | 'updateObject'; body: any }> = [];

    for (const r of batch) {
      const isDelete = r.op === 'delete';
      const objectID = `${r.entityType}:${r.entityId}`;
      const payload = isDelete ? {} : { objectID, type: r.entityType, ...(r.payload as any) };
      const request = isDelete
        ? { action: 'deleteObject' as const, body: { objectID } }
        : { action: 'updateObject' as const, body: payload };

      if (r.entityType === 'doc') toDocs.push(request);
      else toEntities.push(request);
    }

    const commonHeaders = {
      'Content-Type': 'application/json',
      'X-Algolia-Application-Id': appId,
      'X-Algolia-API-Key': adminOrWriteKey,
    } as const;

    // Send batches per index if any
    if (toEntities.length) {
      const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/emineon_entities/batch`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: commonHeaders,
        body: JSON.stringify({ requests: toEntities }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(`Algolia entities batch failed: ${res.status} ${msg}`);
      }
    }

    if (toDocs.length) {
      const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/emineon_docs/batch`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: commonHeaders,
        body: JSON.stringify({ requests: toDocs }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(`Algolia docs batch failed: ${res.status} ${msg}`);
      }
    }

    const ids = batch.map((r) => r.id);
    await prisma.syncOutbox.updateMany({
      where: { id: { in: ids } },
      data: { processedAt: new Date() },
    });
  }
}

main().then(() => {
  console.log('Outbox sync complete');
  process.exit(0);
}).catch((err) => {
  console.error('Outbox worker failed', err);
  process.exit(1);
});


