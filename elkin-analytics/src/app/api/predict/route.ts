import { NextRequest } from 'next/server';
import { envelope } from '@/lib/api-envelope';
import { mlFetch } from '@/lib/ml-client';
import type { PredictRequest, PredictResponse } from '@/types';

// POST /api/predict
// Proxies to ML service. All ML computation stays in elkin-ml-service.
export async function POST(request: NextRequest) {
  return envelope(request, async () => {
    const body: PredictRequest = await request.json();
    return mlFetch<PredictResponse>('/predict', { method: 'POST', body: body as unknown as Record<string, unknown> });
  });
}
