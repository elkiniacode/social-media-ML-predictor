import { NextRequest, NextResponse } from 'next/server';
import { checkAuth } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';
import { parseTikTokCsv, computeDiff } from '@/lib/csv-parser';
import { MODEL_VERSION } from '@/lib/constants';
import type { Video } from '@/types';

// POST /api/videos/tiktok-csv
// Phase 1: pass action=preview to get diff without writing
// Phase 2: pass action=confirm to apply the diff
export async function POST(request: NextRequest) {
  const authError = checkAuth(request, 'api-key');
  if (authError) {
    return NextResponse.json({ data: null, error: authError, meta: { model_version: MODEL_VERSION, video_count: 0 } }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const action = (formData.get('action') as string) ?? 'preview';

    if (!file) {
      return NextResponse.json({ data: null, error: 'No file provided. Send as multipart/form-data with field "file".', meta: { model_version: MODEL_VERSION, video_count: 0 } }, { status: 400 });
    }

    const csvText = await file.text();
    const { rows, errors: parseErrors } = parseTikTokCsv(csvText);

    const supabase = createAdminClient();

    // Fetch existing TikTok videos for diff computation
    const { data: existing, error: fetchError } = await supabase
      .from('videos')
      .select('video_code, title, platform, post_date, views')
      .eq('platform', 'tiktok');

    if (fetchError) throw new Error(fetchError.message);

    const diff = computeDiff(rows, (existing ?? []) as Pick<Video, 'video_code' | 'title' | 'platform' | 'post_date' | 'views'>[]);
    diff.errors.push(...parseErrors);

    const { count } = await supabase
      .from('videos')
      .select('*', { count: 'exact', head: true });

    if (action === 'preview') {
      return NextResponse.json({
        data: { diff, rows_parsed: rows.length },
        error: null,
        meta: { model_version: MODEL_VERSION, video_count: count ?? 0 },
      });
    }

    if (action === 'confirm') {
      const results = { inserted: 0, updated: 0, errors: [...parseErrors] };

      for (const row of rows) {
        const key = `${row.title}|tiktok|${row.post_date}`;
        const existingVideo = (existing ?? []).find(
          (v) => `${v.title}|${v.platform}|${v.post_date}` === key
        );

        if (existingVideo) {
          const { error: updateError } = await supabase
            .from('videos')
            .update({
              views: row.views ? parseInt(row.views, 10) : undefined,
              likes: row.likes ? parseInt(row.likes, 10) : undefined,
              comments: row.comments ? parseInt(row.comments, 10) : undefined,
              saves: row.saves ? parseInt(row.saves, 10) : undefined,
              shares: row.shares ? parseInt(row.shares, 10) : undefined,
              new_followers: row.new_followers ? parseInt(row.new_followers, 10) : undefined,
              updated_at: new Date().toISOString(),
            })
            .eq('video_code', existingVideo.video_code)
            .eq('platform', 'tiktok');

          if (updateError) {
            results.errors.push({ row: 0, message: `Failed to update "${row.title}": ${updateError.message}` });
          } else {
            results.updated++;
          }
        } else {
          const { error: insertError } = await supabase
            .from('videos')
            .insert({
              title: row.title,
              platform: 'tiktok',
              post_date: row.post_date,
              views: row.views ? parseInt(row.views, 10) : null,
              likes: row.likes ? parseInt(row.likes, 10) : null,
              comments: row.comments ? parseInt(row.comments, 10) : null,
              saves: row.saves ? parseInt(row.saves, 10) : null,
              shares: row.shares ? parseInt(row.shares, 10) : null,
              new_followers: row.new_followers ? parseInt(row.new_followers, 10) : null,
            });

          if (insertError) {
            results.errors.push({ row: 0, message: `Failed to insert "${row.title}": ${insertError.message}` });
          } else {
            results.inserted++;
          }
        }
      }

      const { count: newCount } = await supabase
        .from('videos')
        .select('*', { count: 'exact', head: true });

      return NextResponse.json({
        data: results,
        error: null,
        meta: { model_version: MODEL_VERSION, video_count: newCount ?? 0 },
      });
    }

    return NextResponse.json({ data: null, error: 'Invalid action. Use "preview" or "confirm".', meta: { model_version: MODEL_VERSION, video_count: count ?? 0 } }, { status: 400 });
  } catch (err) {
    return NextResponse.json({
      data: null,
      error: err instanceof Error ? err.message : 'Internal server error',
      meta: { model_version: MODEL_VERSION, video_count: 0 },
    }, { status: 500 });
  }
}
