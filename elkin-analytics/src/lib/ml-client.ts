import { ML_TIMEOUT_MS } from './constants';

const ML_BASE_URL = process.env.ML_SERVICE_URL;

interface MlRequestOptions {
  method?: 'GET' | 'POST';
  body?: Record<string, unknown>;
}

export class MlServiceError extends Error {
  constructor(
    message: string,
    public status: number,
    public isTimeout: boolean = false
  ) {
    super(message);
    this.name = 'MlServiceError';
  }
}

export async function mlFetch<T>(path: string, options: MlRequestOptions = {}): Promise<T> {
  if (!ML_BASE_URL) {
    throw new MlServiceError(
      'ML_SERVICE_URL not configured. Set it in environment variables.',
      503
    );
  }

  const { method = 'GET', body } = options;

  const cleanBaseUrl = ML_BASE_URL.replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${cleanBaseUrl}${cleanPath}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (process.env.INTERNAL_API_KEY) {
    headers['x-api-key'] = process.env.INTERNAL_API_KEY;
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(ML_TIMEOUT_MS),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => 'Unknown error');
      throw new MlServiceError(
        `ML service returned ${response.status}: ${errorBody}`,
        response.status
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof MlServiceError) throw err;

    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new MlServiceError(
        'ML service timed out. The model may be warming up — please try again in a minute.',
        504,
        true
      );
    }

    throw new MlServiceError(
      `ML service unreachable: ${err instanceof Error ? err.message : 'Unknown error'}`,
      503
    );
  }
}
