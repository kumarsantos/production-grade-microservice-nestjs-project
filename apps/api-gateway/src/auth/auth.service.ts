import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { LoginDto, RegisterDto, SERVICES_PORT } from '@app/common';

export interface AuthRegisterResponse {
  message: string;
  user: {
    id: string;
    email: string;
    username: string;
  };
}
export interface AuthLoginResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    email: string;
    username: string;
    role: string;
  };
}

export interface UserProfileResponse {
  id: string;
  email: string;
  username: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly authServiceUrl = `http://localhost:${SERVICES_PORT.AUTH_SERVICE}`;

  constructor(private readonly httpService: HttpService) {}

  async register(data: RegisterDto): Promise<AuthRegisterResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.post<AuthRegisterResponse>(
          `${this.authServiceUrl}/register`,
          data,
        ),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async login(data: LoginDto): Promise<AuthLoginResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.post<AuthLoginResponse>(
          `${this.authServiceUrl}/login`,
          data,
        ),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  async getProfile(token: string): Promise<UserProfileResponse> {
    const authHeader = token.startsWith('Bearer ') ? token : `Bearer ${token}`;

    try {
      const response = await firstValueFrom(
        this.httpService.get<UserProfileResponse>(
          `${this.authServiceUrl}/profile`,
          {
            headers: {
              Authorization: authHeader,
            },
          },
        ),
      );
      return response.data;
    } catch (error: unknown) {
      this.handleError(error);
    }
  }

  private handleError(error: unknown): never {
    if (isAxiosError(error) && error.response) {
      throw new HttpException(
        error.response.data as string | Record<string, unknown>,
        error.response.status,
      );
    }

    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    this.logger.error(`Auth HTTP client error: ${message}`, stack);

    throw new ServiceUnavailableException('Auth service is unavailable');
  }
}
