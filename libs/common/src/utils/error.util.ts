export interface ErrorDetails {
  message: string;
  stack?: string;
}

export function getErrorDetails(error: unknown): ErrorDetails {
  if (error instanceof Error) {
    return { message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

export function extractPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const record = error as { code?: unknown; cause?: { code?: unknown } };
  if (typeof record.code === 'string') {
    return record.code;
  }
  if (
    record.cause &&
    typeof record.cause === 'object' &&
    typeof record.cause.code === 'string'
  ) {
    return record.cause.code;
  }

  return undefined;
}
