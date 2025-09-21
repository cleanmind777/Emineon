export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { syncOutboxToAlgolia } from '@/lib/algolia/outboxSync';

export async function POST(req: NextRequest) {
  try {
    // Allow either Vercel Cron header or Bearer token via CRON_SECRET
    const isVercelCron = req.headers.get('x-vercel-cron') != null;
    if (!isVercelCron) {
      const auth = req.headers.get('authorization') || '';
      const token = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length) : undefined;
      const expected = process.env.CRON_SECRET;
      if (!expected || token !== expected) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }
    }

    const { processed } = await syncOutboxToAlgolia(500);
    return NextResponse.json({ success: true, processed });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message ?? 'Internal error' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ status: 'ok' });
}


