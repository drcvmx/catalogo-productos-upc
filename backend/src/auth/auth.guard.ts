import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { IS_PUBLIC_KEY } from './public.decorator';

type AuthenticatedRequest = Request & {
  user?: JwtPayload & { role: Role };
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const jwtSecret = this.readHeader(request, 'x-jwt-secret');
    const token = this.readToken(request);
    if (!jwtSecret || !token) {
      throw new UnauthorizedException('Se requiere X-Jwt-Secret y un token válido');
    }

    let payload: JwtPayload & { role?: string };
    try {
      const verified = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      if (typeof verified === 'string') {
        throw new Error('El payload JWT debe ser un objeto');
      }
      payload = verified as JwtPayload & { role?: string };
    } catch {
      throw new UnauthorizedException('El token no es válido para el secreto recibido');
    }

    if (payload.role !== Role.admin && payload.role !== Role.manager) {
      throw new UnauthorizedException('El token no contiene un rol válido');
    }

    request.user = payload as JwtPayload & { role: Role };
    if (request.method !== 'GET' && payload.role !== Role.admin) {
      throw new ForbiddenException('El rol manager solo tiene permisos de lectura');
    }
    return true;
  }

  private readToken(request: AuthenticatedRequest): string | undefined {
    if (request.method === 'GET') {
      const authorization = this.readHeader(request, 'authorization');
      const match = authorization?.match(/^Bearer\s+(.+)$/i);
      return match?.[1];
    }

    const token = request.body?.token;
    return typeof token === 'string' && token.length > 0 ? token : undefined;
  }

  private readHeader(request: Request, name: string): string | undefined {
    const value = request.headers[name];
    return typeof value === 'string' ? value : undefined;
  }
}