import { NextRequest, NextResponse } from 'next/server';
import { handleAuth } from '@/lib/auth-utils';

export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const authResult = await handleAuth();
    if (!authResult.isAuthenticated || !authResult.isEmineonUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    console.log('--- Vercel Environment Debug ---');
    console.log(`GCS_BUCKET_NAME: ${process.env.GCS_BUCKET_NAME || 'Not Found'}`);
    console.log(`USE_GOOGLE_DOCAI: ${process.env.USE_GOOGLE_DOCAI || 'Not Found'}`);
    console.log(`GOOGLE_PROJECT_ID: ${process.env.GOOGLE_PROJECT_ID || 'Not Found'}`);
    console.log(`BLOB_READ_WRITE_TOKEN is present: ${!!process.env.BLOB_READ_WRITE_TOKEN}`);
    console.log('--- End Vercel Environment Debug ---');
    
    return NextResponse.json({
        gcsBucketName: process.env.GCS_BUCKET_NAME || 'Not Found',
        useGoogleDocAI: process.env.USE_GOOGLE_DOCAI || 'Not Found',
        googleProjectId: process.env.GOOGLE_PROJECT_ID || 'Not Found',
        blobTokenIsPresent: !!process.env.BLOB_READ_WRITE_TOKEN,
    });
  } catch (error: any) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json({ error: 'Failed to fetch debug info' }, { status: 500 });
  }
}
