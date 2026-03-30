import { NextRequest } from 'next/server';
import { envelope, parsePagination } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';

// GET /api/experiments?page=1&limit=50&status=in_progress
export async function GET(request: NextRequest) {
  const { page, limit, offset } = parsePagination(request);
  const url = new URL(request.url);
  const status = url.searchParams.get('status');

  return envelope(
    request,
    async () => {
      const supabase = createAdminClient();
      let query = supabase
        .from('experiments')
        .select('*', { count: 'exact' });

      // Apply filters before pagination modifiers
      if (status) query = query.eq('status', status);

      const { data, error, count } = await query
        .order('register_date', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw new Error(error.message);
      return { experiments: data, total: count ?? 0 };
    },
    { page, limit }
  );
}

// POST /api/experiments
export async function POST(request: NextRequest) {
  return envelope(request, async () => {
    const body = await request.json();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('experiments')
      .insert(body)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  });
}
