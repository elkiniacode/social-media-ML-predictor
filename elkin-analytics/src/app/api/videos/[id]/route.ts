import { NextRequest } from 'next/server';
import { envelope } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';

// Fields locked once views > 0 — changing them after posting = target leakage
const LOCKED_POST_FIELDS = ['thumbnail_score', 'script_score'] as const;

// GET /api/videos/:id
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return envelope(request, async () => {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('videos')
      .select('*, rule_checks(*)')
      .eq('id', id)
      .single();

    if (error) throw new Error(error.message);
    return data;
  });
}

// PATCH /api/videos/:id
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return envelope(request, async () => {
    const body = await request.json();
    const supabase = createAdminClient();

    // Fetch current video to check if it's already posted
    const { data: existing, error: fetchError } = await supabase
      .from('videos')
      .select('views')
      .eq('id', id)
      .single();

    if (fetchError) throw new Error(fetchError.message);

    // Target leakage prevention: lock pre-post fields once video has views
    if (existing.views && existing.views > 0) {
      const lockedFieldsAttempted = LOCKED_POST_FIELDS.filter((f) => f in body);
      if (lockedFieldsAttempted.length > 0) {
        throw new Error(
          `Cannot update ${lockedFieldsAttempted.join(', ')} after a video has been posted (views > 0). ` +
          `These fields must be scored before posting to prevent target leakage in the ML model.`
        );
      }
    }

    // Strip joined tables that can't be passed to videos.update()
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { rule_checks, ...videoUpdateData } = body;

    const { data, error } = await supabase
      .from('videos')
      .update({ ...videoUpdateData, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  });
}
