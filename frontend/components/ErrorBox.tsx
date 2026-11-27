'use client';

import { ApiError } from '@/lib/api';

type ErrorBoxProps = {
  error: unknown;
};

export default function ErrorBox({ error }: ErrorBoxProps) {
  if (!error) return null;

  const isApiError = error instanceof ApiError;
  const status = isApiError ? error.status : undefined;
  const message = error instanceof Error ? error.message : 'Error inesperado';
  const body = isApiError ? error.body : { detail: String(error) };

  return (
    <section
      aria-live="assertive"
      className="rounded-md border border-red-200 bg-red-50 p-4 text-red-600"
    >
      <h2 className="text-sm font-semibold">
        {status ? `Error ${status}: ` : 'Error: '}
        {message}
      </h2>
      <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap text-xs text-red-700">
        {JSON.stringify(body, null, 2)}
      </pre>
    </section>
  );
}