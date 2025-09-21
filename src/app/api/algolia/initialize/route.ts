export const runtime = 'nodejs';

import { NextResponse } from 'next/server';

async function putSettings(appId: string, apiKey: string, indexName: string, body: any) {
  const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/${indexName}/settings`;
  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Algolia-Application-Id': appId,
      'X-Algolia-API-Key': apiKey,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Algolia settings error ${res.status}: ${await res.text()}`);
  return res.json() as Promise<{ taskID: number }>; // v1 task response
}

async function waitTask(appId: string, apiKey: string, indexName: string, taskID: number) {
  const endpoint = `https://${appId}-dsn.algolia.net/1/indexes/${indexName}/task/${taskID}`;
  for (let i = 0; i < 20; i++) {
    const res = await fetch(endpoint, {
      headers: {
        'X-Algolia-Application-Id': appId,
        'X-Algolia-API-Key': apiKey,
      },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Algolia task error ${res.status}: ${await res.text()}`);
    const data = await res.json();
    if (data.status === 'published') return;
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error('Algolia task wait timeout');
}

export async function POST() {
  try {
    const appId = process.env.ALGOLIA_APP_ID!;
    const adminKey = process.env.ALGOLIA_ADMIN_API_KEY!;
    if (!appId || !adminKey) {
      return NextResponse.json({ success: false, error: 'Algolia env missing' }, { status: 500 });
    }

    const e = await putSettings(appId, adminKey, 'emineon_entities', {
      searchableAttributes: ['name','title','skills','summary','content'],
      attributesForFaceting: ['type','location','seniority','clientName','tags'],
    });
    await waitTask(appId, adminKey, 'emineon_entities', e.taskID);

    const d = await putSettings(appId, adminKey, 'emineon_docs', {
      searchableAttributes: ['content','title','summary'],
      attributesForFaceting: ['type','entityType','lang','tags'],
    });
    await waitTask(appId, adminKey, 'emineon_docs', d.taskID);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('algolia initialize failed', err);
    return NextResponse.json({ success: false, error: err?.message ?? 'Internal error' }, { status: 500 });
  }
}
