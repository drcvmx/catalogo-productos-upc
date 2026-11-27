'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import ErrorBox from '@/components/ErrorBox';
import { request } from '@/lib/api';
import { decodeToken, saveAccessToken } from '@/lib/auth';

type LoginResponse = { accessToken: string };

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const path = `/auth/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;
      const response = await request<LoginResponse>(path);
      decodeToken(response.accessToken);
      saveAccessToken(response.accessToken);
      router.replace('/products');
    } catch (loginError: unknown) {
      setError(loginError);
    } finally {
      setPending(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 font-sans text-slate-900">
      <section className="w-full max-w-sm rounded-md border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold">Catálogo UPC</h1>
        <p className="mt-1 text-sm text-slate-500">Inicia sesión para continuar.</p>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="username">
              Usuario
            </label>
            <input
              autoComplete="username"
              className={inputClass}
              id="username"
              onChange={(event) => setUsername(event.target.value)}
              required
              type="email"
              value={username}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="password">
              Contraseña
            </label>
            <input
              autoComplete="current-password"
              className={inputClass}
              id="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
          <ErrorBox error={error} />
          <button
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50"
            disabled={pending}
            type="submit"
          >
            {pending ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>
      </section>
    </main>
  );
}