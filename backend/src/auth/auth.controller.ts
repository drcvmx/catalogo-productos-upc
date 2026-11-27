import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { Public } from './public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('login')
  login(
    @Query('username') username: string | undefined,
    @Query('password') password: string | undefined,
    @Headers('x-jwt-secret') jwtSecret: string | undefined,
  ): Promise<{ accessToken: string }> {
    if (!username || !password) {
      throw new BadRequestException('username y password son obligatorios');
    }
    if (!jwtSecret) {
      throw new UnauthorizedException('El header X-Jwt-Secret es obligatorio');
    }
    return this.authService.login(username, password, jwtSecret);
  }
}