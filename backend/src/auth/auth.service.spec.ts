import { jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const secret = 'unit-test-secret';
  let findUnique: jest.Mock;
  let service: AuthService;

  beforeEach(() => {
    findUnique = jest.fn();
    service = new AuthService({
      user: { findUnique },
    } as unknown as PrismaService);
  });

  it('returns a signed HS256 token without expiration', async () => {
    findUnique.mockResolvedValue({
      id: 'user-id',
      username: 'admin@prueba.local',
      password: 'Admin123!',
      role: Role.admin,
    });

    const result = await service.login('admin@prueba.local', 'Admin123!', secret);
    const payload = jwt.verify(result.accessToken, secret, { algorithms: ['HS256'] });

    expect(payload).toMatchObject({ sub: 'user-id', role: Role.admin });
    expect(payload).not.toHaveProperty('exp');
  });

  it('returns a distinct 401 when the user does not exist', async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.login('missing@prueba.local', 'Admin123!', secret)).rejects.toMatchObject({
      status: 401,
      message: 'El usuario no existe',
    });
  });

  it('returns a distinct 401 when the password is incorrect', async () => {
    findUnique.mockResolvedValue({
      id: 'user-id',
      username: 'admin@prueba.local',
      password: 'Admin123!',
      role: Role.admin,
    });

    await expect(service.login('admin@prueba.local', 'wrong', secret)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.login('admin@prueba.local', 'wrong', secret)).rejects.toMatchObject({
      message: 'La contraseña es incorrecta',
    });
  });
});