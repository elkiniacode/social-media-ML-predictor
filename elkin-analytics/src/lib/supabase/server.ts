import { createClient as createSupabaseClient } from '@supabase/supabase-js';

export function createAdminClient() {
  const isDev = process.env.SUPABASE_ENV === 'dev';

  const url = isDev
    ? process.env.SUPABASE_URL_DEV!
    : process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  return createSupabaseClient(url, serviceKey);
}

export async function getVideoCount(): Promise<number> {
  const supabase = createAdminClient();
  const { count } = await supabase
    .from('videos')
    .select('*', { count: 'exact', head: true });
  return count ?? 0;
}
