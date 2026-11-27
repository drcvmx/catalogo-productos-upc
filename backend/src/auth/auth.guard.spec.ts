import { ForbiddenException } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  const secret = 'guard-test-secret';
  const guard = new AuthGuard({ getAllAndOverride: () => false } as never);

  function context(role: 'admin' | 'manager', method: string) {
    const token = jwt.sign({ sub: 'user-id', role }, secret, { algorithm: 'HS256' });
    const request = {
      method,
      headers:
        method === 'GET'
          ? { 'x-jwt-secret': secret, authorization: `Bearer ${token}` }
          : { 'x-jwt-secret': secret },
      body: method === 'GET' ? {} : { token },
    };
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
  }

  it('allows admin mutations with token in the request body', () => {
    expect(guard.canActivate(context('admin', 'POST'))).toBe(true);
  });

  it('allows manager reads with a Bearer token', () => {
    expect(guard.canActivate(context('manager', 'GET'))).toBe(true);
  });

  it('rejects manager mutations with 403', () => {
    expect(() => guard.canActivate(context('manager', 'POST'))).toThrow(ForbiddenException);
  });
});