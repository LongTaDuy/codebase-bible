export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, code = 'BAD_REQUEST', details = null) {
  return new AppError(message, 400, code, details);
}

export function notFound(message, code = 'NOT_FOUND', details = null) {
  return new AppError(message, 404, code, details);
}

export function forbidden(message, code = 'FORBIDDEN', details = null) {
  return new AppError(message, 403, code, details);
}

export function tooManyRequests(message, code = 'RATE_LIMIT', details = null) {
  return new AppError(message, 429, code, details);
}
