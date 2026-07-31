import rateLimit from 'express-rate-limit';
import { appConfig } from '../config/app.config';
import { HTTP_STATUS, ERROR_CODES } from '../constants';
import { errorResponse } from '../utils/response';

export const generalLimiter = rateLimit({
  windowMs: appConfig.rateLimit.windowMs,
  max: appConfig.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: errorResponse(ERROR_CODES.RATE_LIMIT_ERROR, 'Too many requests, please try again later'),
  statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
});

export const uploadLimiter = rateLimit({
  windowMs: appConfig.rateLimit.windowMs,
  max: appConfig.rateLimit.uploadMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: errorResponse(ERROR_CODES.RATE_LIMIT_ERROR, 'Too many upload requests'),
  statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
});

export const chatLimiter = rateLimit({
  windowMs: appConfig.rateLimit.windowMs,
  max: appConfig.rateLimit.chatMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: errorResponse(ERROR_CODES.RATE_LIMIT_ERROR, 'Too many chat requests'),
  statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
});
