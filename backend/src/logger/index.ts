import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { appConfig } from '../config/app.config';

const { combine, timestamp, errors, json, colorize, printf, metadata } = winston.format;

// Ensure log directory exists
const logDir = appConfig.logging.dir;
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const consoleFormat = printf(({ level, message, timestamp: ts, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `[${ts}] ${level}: ${message}${metaStr}`;
});

const fileFormat = combine(
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  metadata({ fillExcept: ['message', 'level', 'timestamp'] }),
  json(),
);

const logger = winston.createLogger({
  level: appConfig.logging.level,
  format: fileFormat,
  transports: [
    // Info logs
    new winston.transports.File({
      filename: path.join(logDir, 'info.log'),
      level: 'info',
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true,
    }),
    // Error logs
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
      tailable: true,
    }),
    // Exceptions
    new winston.transports.File({
      filename: path.join(logDir, 'exceptions.log'),
      handleExceptions: true,
      handleRejections: true,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
  exitOnError: false,
});

// Console output in non-production
if (!appConfig.server.isProduction) {
  logger.add(
    new winston.transports.Console({
      format: combine(
        colorize({ all: true }),
        timestamp({ format: 'HH:mm:ss' }),
        errors({ stack: true }),
        consoleFormat,
      ),
      handleExceptions: true,
      handleRejections: true,
    }),
  );
}

export default logger;
