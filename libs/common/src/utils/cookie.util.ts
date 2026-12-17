import type { Request, Response } from 'express';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

export function getAccessTokenTtlSeconds(): number {
  return Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900);
}

export function getRefreshTokenTtlMs(): number {
  const days = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7);
  return days * 24 * 60 * 60 * 1000;
}

function isSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE !== undefined) {
    return process.env.COOKIE_SECURE === 'true';
  }
  return process.env.NODE_ENV === 'production';
}

export function setAuthCookies(
  response: Response,
  tokens: { access_token: string; refresh_token: string },
): void {
  response.cookie(ACCESS_TOKEN_COOKIE, tokens.access_token, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: getAccessTokenTtlSeconds() * 1000,
  });

  response.cookie(REFRESH_TOKEN_COOKIE, tokens.refresh_token, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: 'strict',
    path: '/auth',
    maxAge: getRefreshTokenTtlMs(),
  });
}

export function clearAuthCookies(response: Response): void {
  response.clearCookie(ACCESS_TOKEN_COOKIE, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: 'lax',
    path: '/',
  });

  response.clearCookie(REFRESH_TOKEN_COOKIE, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: 'strict',
    path: '/auth',
  });
}

export function getCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers?.cookie;
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rawValue.join('='));
    }
  }

  return undefined;
}
