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

type CookieSameSite = 'lax' | 'strict' | 'none';

function isSecureCookie(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return true;
  }
  return process.env.COOKIE_SECURE === 'true';
}

function getCookieDomain(): string | undefined {
  const domain = process.env.COOKIE_DOMAIN?.trim();
  return domain || undefined;
}

function getCookieSameSite(
  envName: string,
  fallback: CookieSameSite,
): CookieSameSite {
  const value = process.env[envName]?.trim().toLowerCase();
  if (!value) {
    return fallback;
  }
  if (value === 'lax' || value === 'strict' || value === 'none') {
    return value;
  }
  throw new Error(`${envName} must be one of: lax, strict, none`);
}

function getCookieBaseOptions(sameSite: CookieSameSite, path: string) {
  const domain = getCookieDomain();
  return {
    httpOnly: true,
    secure: isSecureCookie() || sameSite === 'none',
    sameSite,
    path,
    ...(domain ? { domain } : {}),
  };
}

function getAccessCookieBaseOptions() {
  return getCookieBaseOptions(
    getCookieSameSite('COOKIE_SAME_SITE_ACCESS', 'lax'),
    '/',
  );
}

function getRefreshCookieBaseOptions() {
  return getCookieBaseOptions(
    getCookieSameSite('COOKIE_SAME_SITE_REFRESH', 'strict'),
    '/auth',
  );
}

export function validateCookieConfig(): void {
  getAccessCookieBaseOptions();
  getRefreshCookieBaseOptions();
}

export function setAuthCookies(
  response: Response,
  tokens: { access_token: string; refresh_token: string },
): void {
  response.cookie(ACCESS_TOKEN_COOKIE, tokens.access_token, {
    ...getAccessCookieBaseOptions(),
    maxAge: getAccessTokenTtlSeconds() * 1000,
  });

  response.cookie(REFRESH_TOKEN_COOKIE, tokens.refresh_token, {
    ...getRefreshCookieBaseOptions(),
    maxAge: getRefreshTokenTtlMs(),
  });
}

export function clearAuthCookies(response: Response): void {
  response.clearCookie(ACCESS_TOKEN_COOKIE, getAccessCookieBaseOptions());
  response.clearCookie(REFRESH_TOKEN_COOKIE, getRefreshCookieBaseOptions());
}

export function getCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers?.cookie;
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rawValue.join('='));
      } catch {
        return undefined;
      }
    }
  }

  return undefined;
}

export function getAccessTokenFromRequest(
  request: Request,
): string | undefined {
  const cookieToken = getCookie(request, ACCESS_TOKEN_COOKIE);
  if (cookieToken) {
    return cookieToken;
  }

  const header = request.headers?.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length);
  }

  return undefined;
}
