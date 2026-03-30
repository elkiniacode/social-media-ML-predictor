import { NextRequest, NextResponse } from 'next/server';
import { MODEL_VERSION, DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT } from './constants';
import { getVideoCount } from './supabase/server';
import type { ApiResponse } from '@/types';

type AuthMode = 'api-key' | 'cron-secret' | 'none';

interface EnvelopeOptions {
  auth?: AuthMode;
  page?: number;
  limit?: number;
  total?: number;
  includeVideoCount?: boolean;
  videoCount?: number;
}

export function checkAuth(request: NextRequest, mode: AuthMode): string | null {
  if (mode === 'none') return null;

  if (mode === 'cron-secret') {
    const authHeader = request.headers.get('authorization');
    const secret = authHeader ? authHeader.replace('Bearer ', '') : null;

    if (!secret || secret !== process.env.CRON_SECRET) {
      return 'Unauthorized: invalid or missing CRON_SECRET';
    }
    return null;
  }

  const apiKey = request.headers.get('x-api-key');
  if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
    return 'Unauthorized: invalid or missing x-api-key';
  }
  return null;
}

export async function envelope<T>(
  request: NextRequest,
  handler: () => Promise<T>,
  options: EnvelopeOptions = {}
): Promise<NextResponse<ApiResponse<T | null>>> {
  const {
    auth = 'api-key',
    page,
    limit,
    total,
    includeVideoCount = true,
    videoCount: precomputedCount,
  } = options;

  const authError = checkAuth(request, auth);
  if (authError) {
    return NextResponse.json(
      {
        data: null,
        error: authError,
        meta: { model_version: MODEL_VERSION, video_count: 0 },
      },
      { status: 401 }
    );
  }

  try {
    const data = await handler();

    const videoCount =
      precomputedCount !== undefined
        ? precomputedCount
        : includeVideoCount
          ? await getVideoCount().catch(() => 0)
          : 0;

    const meta: ApiResponse<T>['meta'] = {
      model_version: MODEL_VERSION,
      video_count: videoCount,
    };
    if (page !== undefined) meta.page = page;
    if (limit !== undefined) meta.limit = limit;
    if (total !== undefined) meta.total = total;

    return NextResponse.json({ data, error: null, meta });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    const videoCount = await getVideoCount().catch(() => 0);

    return NextResponse.json(
      {
        data: null,
        error: message,
        meta: { model_version: MODEL_VERSION, video_count: videoCount },
      },
      { status: 500 }
    );
  }
}

export function parsePagination(request: NextRequest): { page: number; limit: number; offset: number } {
  const url = new URL(request.url);
  const rawPage = parseInt(url.searchParams.get('page') ?? String(DEFAULT_PAGE), 10);
  const rawLimit = parseInt(url.searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10);
  const page = Math.max(1, isNaN(rawPage) ? DEFAULT_PAGE : rawPage);
  const limit = Math.min(MAX_LIMIT, Math.max(1, isNaN(rawLimit) ? DEFAULT_LIMIT : rawLimit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}
