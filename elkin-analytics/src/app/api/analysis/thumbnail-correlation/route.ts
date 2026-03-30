import { NextRequest } from 'next/server';
import { envelope } from '@/lib/api-envelope';
import { mlFetch } from '@/lib/ml-client';

export async function GET(request: NextRequest) {
  return envelope(request, () => mlFetch('/analysis/thumbnail-correlation'));
}
