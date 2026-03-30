import { NextRequest, NextResponse } from 'next/server';
import { checkAuth } from '@/lib/api-envelope';
import { MODEL_VERSION } from '@/lib/constants';

// GET /api/export/google-sheets
// Wired to real Google Sheets sync in Session 5a
export async function GET(request: NextRequest) {
  const authError = checkAuth(request, 'api-key');
  if (authError) {
    return NextResponse.json(
      { data: null, error: authError, meta: { model_version: MODEL_VERSION, video_count: 0 } },
      { status: 401 }
    );
  }

  // TODO (Session 5a): call lib/google-sheets.ts sync logic here
  return NextResponse.json({
    data: { message: 'Google Sheets export not yet configured. Wire up in Session 5a.', rows_synced: 0 },
    error: null,
    meta: { model_version: MODEL_VERSION, video_count: 0 },
  });
}
