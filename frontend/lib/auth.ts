import { useSyncExternalStore } from 'react';
import type { JwtPayload } from './types';

const tokenKey = 'accessToken';
const tokenChangedEvent = 'catalog-access-token-changed';

function subscribeToToken(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(tokenChangedEvent, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(tokenChangedEvent, onChange);
  };
}

function getTokenSnapshot(): string | null {
  return localStorage.getItem(tokenKey);
}

function getServerTokenSnapshot(): null {
  return null;
}

export function useAccessToken(): string | null {
  return useSyncExternalStore(subscribeToToken, getTokenSnapshot, getServerTokenSnapshot);
}

export function decodeToken(token: string): JwtPayload {
  const payload = token.split('.')[1];
  if (!payload) {
    throw new Error('El token recibido no tiene un payload JWT válido');
  }
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const decoded = JSON.parse(atob(padded)) as Partial<JwtPayload>;
  if (
    typeof decoded.username !== 'string' ||
    (decoded.role !== 'admin' && decoded.role !== 'manager')
  ) {
    throw new Error('El payload JWT no contiene username y role válidos');
  }
  return decoded as JwtPayload;
}

export function saveAccessToken(accessToken: string): void {
  localStorage.setItem(tokenKey, accessToken);
  window.dispatchEvent(new Event(tokenChangedEvent));
}

export function readAccessToken(): string | null {
  return localStorage.getItem(tokenKey);
}

export function clearAccessToken(): void {
  localStorage.removeItem(tokenKey);
  window.dispatchEvent(new Event(tokenChangedEvent));
}