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
  LoginDto,
  REFRESH_TOKEN_COOKIE,
  RegisterDto,
  clearAuthCookies,
  getAccessTokenFromRequest,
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
      await this.authService.logout(refreshToken);
    }

    clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  getUserProfile(@Req() req: Request) {
    const token = getAccessTokenFromRequest(req);
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.authService.getProfile(token);
  }
}
