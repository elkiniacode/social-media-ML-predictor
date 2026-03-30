import { NextRequest } from 'next/server';
import { envelope } from '@/lib/api-envelope';
import { createAdminClient } from '@/lib/supabase/server';

// PATCH /api/experiments/:id
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return envelope(request, async () => {
    const body = await request.json();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('experiments')
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  });
}
