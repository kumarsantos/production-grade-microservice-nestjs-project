export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }

  if (process.env.NODE_ENV === 'production' && secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }

  return secret;
}

export type TrustProxySetting = boolean | number | string | string[];

export function getTrustProxy(): TrustProxySetting | undefined {
  const raw = process.env.TRUST_PROXY?.trim();
  if (!raw) {
    return undefined;
  }

  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  if (/^\d+$/.test(raw)) {
    return Number(raw);
  }

  const entries = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.length === 1 ? entries[0] : entries;
}

export function getRequestBodyLimit(): string | number {
  return process.env.REQUEST_BODY_LIMIT?.trim() || '100kb';
}

export interface RateLimitRule {
  windowMs: number;
  max: number;
}

export interface AuthRateLimitConfig {
  login: RateLimitRule;
  register: RateLimitRule;
  refresh: RateLimitRule;
}

export function getPositiveIntegerConfig(
  name: string,
  fallback: number,
): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

export function getAuthRateLimitConfig(): AuthRateLimitConfig {
  return {
    login: {
      windowMs: getPositiveIntegerConfig(
        'AUTH_LOGIN_RATE_LIMIT_WINDOW_MS',
        15 * 60 * 1000,
      ),
      max: getPositiveIntegerConfig('AUTH_LOGIN_RATE_LIMIT_MAX', 20),
    },
    register: {
      windowMs: getPositiveIntegerConfig(
        'AUTH_REGISTER_RATE_LIMIT_WINDOW_MS',
        60 * 60 * 1000,
      ),
      max: getPositiveIntegerConfig('AUTH_REGISTER_RATE_LIMIT_MAX', 10),
    },
    refresh: {
      windowMs: getPositiveIntegerConfig(
        'AUTH_REFRESH_RATE_LIMIT_WINDOW_MS',
        60 * 1000,
      ),
      max: getPositiveIntegerConfig('AUTH_REFRESH_RATE_LIMIT_MAX', 30),
    },
  };
}
