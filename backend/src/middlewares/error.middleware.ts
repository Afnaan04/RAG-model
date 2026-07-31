import { Request, Response, NextFunction } from 'express';
import { BaseError } from '../errors';
import { errorResponse } from '../utils/response';
import { HTTP_STATUS, ERROR_CODES } from '../constants';
import logger from '../logger';
import { appConfig } from '../config/app.config';

/**
 * Global Express error handler.
 * Catches all errors forwarded via next(error).
 * Strips stack traces in production.
 */
export function errorMiddleware(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof BaseError && error.isOperational) {
    logger.warn(`Operational error: ${error.message}`, {
      code: error.code,
      statusCode: error.statusCode,
      details: error.details,
    });

    const details = appConfig.server.isProduction ? undefined : error.details;

    res.status(error.statusCode).json(errorResponse(error.code, error.message, details));
    return;
  }

  // Unexpected / programming error
  logger.error('Unhandled error', {
    message: error.message,
    stack: error.stack,
  });

  const message = appConfig.server.isProduction
    ? 'An unexpected error occurred. Please try again later.'
    : error.message;

  res
    .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    .json(errorResponse(ERROR_CODES.INTERNAL_ERROR, message));
}

/**
 * 404 handler for unmatched routes.
 */
export function notFoundMiddleware(req: Request, res: Response): void {
  res
    .status(HTTP_STATUS.NOT_FOUND)
    .json(
      errorResponse(ERROR_CODES.NOT_FOUND, `Route not found: ${req.method} ${req.originalUrl}`),
    );
}
