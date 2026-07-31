import { HTTP_STATUS, ERROR_CODES } from '../constants';

type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/**
 * Base application error — all custom errors extend this.
 */
export class BaseError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: ErrorCode,
    isOperational = true,
    details?: unknown,
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends BaseError {
  constructor(message: string, details?: unknown) {
    super(message, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, true, details);
  }
}

export class NotFoundError extends BaseError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id '${id}' not found` : `${resource} not found`;
    super(message, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, true);
  }
}

export class PineconeError extends BaseError {
  constructor(message: string, details?: unknown) {
    super(
      `Pinecone operation failed: ${message}`,
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.PINECONE_ERROR,
      true,
      details,
    );
  }
}

export class GroqError extends BaseError {
  constructor(message: string, details?: unknown) {
    super(
      `Groq LLM error: ${message}`,
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.GROQ_ERROR,
      true,
      details,
    );
  }
}

export class EmbeddingError extends BaseError {
  constructor(message: string, details?: unknown) {
    super(
      `Embedding generation failed: ${message}`,
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.EMBEDDING_ERROR,
      true,
      details,
    );
  }
}

export class UploadError extends BaseError {
  constructor(message: string, details?: unknown) {
    super(
      `File upload failed: ${message}`,
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.UPLOAD_ERROR,
      true,
      details,
    );
  }
}

export class ParserError extends BaseError {
  constructor(message: string, details?: unknown) {
    super(
      `Document parsing failed: ${message}`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ERROR_CODES.PARSER_ERROR,
      true,
      details,
    );
  }
}

export class UnauthorizedError extends BaseError {
  constructor(message = 'Unauthorized') {
    super(message, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED, true);
  }
}

export class ForbiddenError extends BaseError {
  constructor(message = 'Forbidden') {
    super(message, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN, true);
  }
}

export class RateLimitError extends BaseError {
  constructor(message = 'Too many requests') {
    super(message, HTTP_STATUS.TOO_MANY_REQUESTS, ERROR_CODES.RATE_LIMIT_ERROR, true);
  }
}

export class InternalError extends BaseError {
  constructor(message = 'Internal server error', details?: unknown) {
    super(message, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.INTERNAL_ERROR, false, details);
  }
}
