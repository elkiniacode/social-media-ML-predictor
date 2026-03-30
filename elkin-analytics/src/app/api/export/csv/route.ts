import { NextRequest, NextResponse } from 'next/server';
import Papa from 'papaparse';
import { checkAuth } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';
import { MODEL_VERSION } from '@/lib/constants';

// GET /api/export/csv
export async function GET(request: NextRequest) {
  const authError = checkAuth(request, 'api-key');
  if (authError) {
    return NextResponse.json(
      { data: null, error: authError, meta: { model_version: MODEL_VERSION, video_count: 0 } },
      { status: 401 }
    );
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('v_full_analytics')
      .select('*')
      .order('post_date', { ascending: false });

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      return new NextResponse('No data to export', { status: 204 });
    }

    const csvString = Papa.unparse(data);

    return new NextResponse(csvString, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="elkin-analytics-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { data: null, error: err instanceof Error ? err.message : 'Export failed', meta: { model_version: MODEL_VERSION, video_count: 0 } },
      { status: 500 }
    );
  }
}
