import { NextRequest } from 'next/server';
import { envelope } from '@/lib/api-envelope';
import { mlFetch } from '@/lib/ml-client';
import type { AudienceProfile } from '@/types';

export async function GET(request: NextRequest) {
  return envelope(request, () => mlFetch<AudienceProfile>('/analysis/audience-profile'));
}
