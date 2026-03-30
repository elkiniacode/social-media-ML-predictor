import { NextRequest } from 'next/server';
import { envelope, parsePagination } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';

// GET /api/videos?page=1&limit=50&platform=tiktok
export async function GET(request: NextRequest) {
  const { page, limit, offset } = parsePagination(request);
  const url = new URL(request.url);
  const platform = url.searchParams.get('platform');
  const contaminated = url.searchParams.get('contaminated');

  return envelope(
    request,
    async () => {
      const supabase = createAdminClient();
      let query = supabase
        .from('videos')
        .select('*', { count: 'exact' })
        .order('post_date', { ascending: false })
        .range(offset, offset + limit - 1);

      if (platform) query = query.eq('platform', platform);
      if (contaminated === 'false') query = query.eq('contaminated', false);

      const { data, error, count } = await query;
      if (error) throw new Error(error.message);

      return { videos: data, total: count ?? 0 };
    },
    { page, limit, videoCount: undefined }
  );
}

// POST /api/videos
export async function POST(request: NextRequest) {
  return envelope(request, async () => {
    const body = await request.json();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('videos')
      .insert(body)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  });
}
