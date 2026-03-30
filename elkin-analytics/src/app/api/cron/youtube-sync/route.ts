import { NextRequest, NextResponse } from 'next/server';
import { checkAuth } from '@/lib/api-envelope';
import { MODEL_VERSION } from '@/lib/constants';

// GET /api/cron/youtube-sync
// Called by Vercel cron (0 6 * * *) or manually from dashboard
// Wired to real YouTube API in Session 3
export async function GET(request: NextRequest) {
  const authError = checkAuth(request, 'cron-secret');
  if (authError) {
    return NextResponse.json(
      { data: null, error: authError, meta: { model_version: MODEL_VERSION, video_count: 0 } },
      { status: 401 }
    );
  }

  // TODO (Session 3): call lib/youtube-api.ts sync logic here
  return NextResponse.json({
    data: { message: 'YouTube sync not yet configured. Wire up in Session 3.', synced: 0 },
    error: null,
    meta: { model_version: MODEL_VERSION, video_count: 0 },
  });
}
