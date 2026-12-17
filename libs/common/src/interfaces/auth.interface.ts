import { RequestUser } from './user.interface';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  type?: string;
  jti?: string;
}

export interface TokenUser {
  id: string;
  email: string;
  username: string;
  role: string;
}

export interface IssuedTokens {
  access_token: string;
  refresh_token: string;
  user: TokenUser;
}

export type AuthLoginResponse = IssuedTokens;

export interface AuthRegisterResponse {
  message: string;
  user: {
    id: string;
    email: string;
    username: string;
  };
}

export interface AuthLogoutResponse {
  message: string;
}

export type UserProfileResponse = TokenUser;

export interface AuthenticatedRequest {
  user: RequestUser;
}
