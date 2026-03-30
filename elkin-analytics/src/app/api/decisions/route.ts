import { NextRequest } from 'next/server';
import { envelope, parsePagination } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';

// GET /api/decisions?page=1&limit=50
export async function GET(request: NextRequest) {
  const { page, limit, offset } = parsePagination(request);

  return envelope(
    request,
    async () => {
      const supabase = createAdminClient();
      const { data, error, count } = await supabase
        .from('prediction_decisions')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw new Error(error.message);
      return { decisions: data, total: count ?? 0 };
    },
    { page, limit }
  );
}

// POST /api/decisions
export async function POST(request: NextRequest) {
  return envelope(request, async () => {
    const body = await request.json();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('prediction_decisions')
      .insert(body)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  });
}
