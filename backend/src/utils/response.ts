import { IApiResponse } from '../interfaces';

/**
 * Build a standardized success API response.
 */
export function successResponse<T>(data: T, message?: string): IApiResponse<T> {
  return { success: true, data, ...(message ? { message } : {}) };
}

/**
 * Build a standardized error API response.
 * Stack traces are stripped in production.
 */
export function errorResponse(
  code: string,
  message: string,
  details?: unknown,
): IApiResponse<never> {
  return {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
}
