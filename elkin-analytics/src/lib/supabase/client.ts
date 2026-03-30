import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  const isDev = process.env.NEXT_PUBLIC_SUPABASE_ENV === 'dev';

  const url = isDev
    ? process.env.NEXT_PUBLIC_SUPABASE_URL_DEV!
    : process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = isDev
    ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY_DEV!
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createBrowserClient(url, anonKey);
}
