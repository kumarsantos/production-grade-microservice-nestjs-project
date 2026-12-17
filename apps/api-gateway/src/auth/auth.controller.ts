import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ACCESS_TOKEN_COOKIE,
  LoginDto,
  REFRESH_TOKEN_COOKIE,
  RegisterDto,
  clearAuthCookies,
  getCookie,
  setAuthCookies,
} from '@app/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() payload: RegisterDto) {
    return this.authService.register(payload);
  }

  @Post('login')
  async login(
    @Body() payload: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(payload);
    setAuthCookies(res, result);
    return { user: result.user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = getCookie(req, REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
      clearAuthCookies(res);
      throw new UnauthorizedException('Refresh token missing');
    }

    try {
      const result = await this.authService.refresh(refreshToken);
      setAuthCookies(res, result);
      return { user: result.user };
    } catch (error: unknown) {
      clearAuthCookies(res);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new InternalServerErrorException('Token refresh failed');
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = getCookie(req, REFRESH_TOKEN_COOKIE);
    if (refreshToken) {
      await this.authService.logout(refreshToken).catch(() => undefined);
    }

    clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  getUserProfile(@Req() req: Request) {
    const cookieToken = getCookie(req, ACCESS_TOKEN_COOKIE);
    const header = req.headers.authorization;
    const bearerToken = header?.startsWith('Bearer ')
      ? header.slice('Bearer '.length)
      : undefined;

    return this.authService.getProfile(cookieToken ?? bearerToken ?? '');
  }
}
