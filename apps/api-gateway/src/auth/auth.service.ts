import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import {
  AuthLoginResponse,
  AuthLogoutResponse,
  AuthRegisterResponse,
  LoginDto,
  RegisterDto,
  SERVICES_PORT,
  UserProfileResponse,
} from '@app/common';
import { forwardUpstreamRequest } from '../common/upstream-request.util';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly authServiceUrl = `http://localhost:${SERVICES_PORT.AUTH_SERVICE}`;

  constructor(private readonly httpService: HttpService) {}

  register(data: RegisterDto): Promise<AuthRegisterResponse> {
    return forwardUpstreamRequest(
      this.httpService.post<AuthRegisterResponse>(
        `${this.authServiceUrl}/register`,
        data,
      ),
      this.logger,
      'Auth',
    );
  }

  login(data: LoginDto): Promise<AuthLoginResponse> {
    return forwardUpstreamRequest(
      this.httpService.post<AuthLoginResponse>(
        `${this.authServiceUrl}/login`,
        data,
      ),
      this.logger,
      'Auth',
    );
  }

  refresh(refreshToken: string): Promise<AuthLoginResponse> {
    return forwardUpstreamRequest(
      this.httpService.post<AuthLoginResponse>(
        `${this.authServiceUrl}/refresh`,
        { refreshToken },
      ),
      this.logger,
      'Auth',
    );
  }

  logout(refreshToken: string): Promise<AuthLogoutResponse> {
    return forwardUpstreamRequest(
      this.httpService.post<AuthLogoutResponse>(
        `${this.authServiceUrl}/logout`,
        { refreshToken },
      ),
      this.logger,
      'Auth',
    );
  }

  getProfile(token: string): Promise<UserProfileResponse> {
    const authHeader = token.startsWith('Bearer ') ? token : `Bearer ${token}`;

    return forwardUpstreamRequest(
      this.httpService.get<UserProfileResponse>(
        `${this.authServiceUrl}/profile`,
        {
          headers: {
            Authorization: authHeader,
          },
        },
      ),
      this.logger,
      'Auth',
    );
  }
}
