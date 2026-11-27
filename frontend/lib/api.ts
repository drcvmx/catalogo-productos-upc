import type { ApiErrorBody } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly detail: unknown;
  readonly body: unknown;

  constructor(status: number, message: string, detail: unknown, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.body = body;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  token?: string;
  body?: unknown;
  signal?: AbortSignal;
};

const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

function requestSecret(): string {
  const secret = process.env.NEXT_PUBLIC_JWT_SECRET;
  if (!secret) {
    throw new Error('Falta configurar NEXT_PUBLIC_JWT_SECRET en frontend/.env.local');
  }
  return secret;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    'X-Jwt-Secret': requestSecret(),
  };

  let body: string | undefined;
  if (method === 'GET') {
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
  } else {
    headers['Content-Type'] = 'application/json';
    const data =
      options.body && typeof options.body === 'object' && !Array.isArray(options.body)
        ? { ...(options.body as Record<string, unknown>) }
        : {};
    if (options.token) {
      data.token = options.token;
    }
    body = JSON.stringify(data);
  }

  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers,
    body,
    signal: options.signal,
    cache: 'no-store',
  });
  const text = await response.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }

  if (!response.ok) {
    const errorBody = payload as ApiErrorBody | string | null;
    const message =
      errorBody && typeof errorBody === 'object' && errorBody.message
        ? Array.isArray(errorBody.message)
          ? errorBody.message.join(', ')
          : errorBody.message
        : typeof errorBody === 'string'
          ? errorBody
          : response.statusText || 'Error de API';
    const detail =
      errorBody && typeof errorBody === 'object' && 'detail' in errorBody
        ? errorBody.detail
        : payload;
    throw new ApiError(response.status, message, detail, payload);
  }

  return payload as T;
}