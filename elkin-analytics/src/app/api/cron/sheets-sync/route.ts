import { NextRequest, NextResponse } from 'next/server';
import { checkAuth } from '@/lib/api-envelope';
import { MODEL_VERSION } from '@/lib/constants';

// GET /api/cron/sheets-sync
// Called by Vercel cron (0 7 * * *) — 1 hour after YouTube sync
// Wired to real Google Sheets export in Session 5a
export async function GET(request: NextRequest) {
  const authError = checkAuth(request, 'cron-secret');
  if (authError) {
    return NextResponse.json(
      { data: null, error: authError, meta: { model_version: MODEL_VERSION, video_count: 0 } },
      { status: 401 }
    );
  }

  // TODO (Session 5a): call lib/google-sheets.ts sync logic here
  return NextResponse.json({
    data: { message: 'Google Sheets sync not yet configured. Wire up in Session 5a.', rows_synced: 0 },
    error: null,
    meta: { model_version: MODEL_VERSION, video_count: 0 },
  });
}
