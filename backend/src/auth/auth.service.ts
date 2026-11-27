import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(
    username: string,
    password: string,
    jwtSecret: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, password: true, role: true },
    });

    if (!user) {
      throw new UnauthorizedException('El usuario no existe');
    }
    if (user.password !== password) {
      throw new UnauthorizedException('La contraseña es incorrecta');
    }

    const accessToken = jwt.sign(
      { sub: user.id, username: user.username, role: user.role as Role },
      jwtSecret,
      { algorithm: 'HS256' },
    );

    return { accessToken };
  }
}