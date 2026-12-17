import type { Request } from 'express';

export function normalizeRequestPath(path: string): string {
  return path.replace(/\/+$/, '') || '/';
}

export function getRequestPath(request: Request): string {
  const rawPath = (request.originalUrl ?? request.path ?? '/').split('?')[0];
  return normalizeRequestPath(rawPath || '/');
}
