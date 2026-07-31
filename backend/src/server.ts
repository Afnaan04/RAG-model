import { createApp } from './app';
import { appConfig } from './config/app.config';
import { UploadService } from './services/upload.service';
import logger from './logger';

async function bootstrap(): Promise<void> {
  // Ensure upload directory exists before accepting requests
  UploadService.ensureUploadDirectory();

  const app = createApp();
  const { port, nodeEnv } = appConfig.server;

  const server = app.listen(port, () => {
    logger.info(`🚀 Enterprise RAG Assistant started`, {
      port,
      environment: nodeEnv,
      url: `http://localhost:${port}`,
    });
  });

  // Graceful shutdown
  const gracefulShutdown = (signal: string): void => {
    logger.info(`${signal} received — shutting down gracefully`);
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });

    // Force close after 30s
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30_000);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', { error: error.message, stack: error.stack });
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason });
    process.exit(1);
  });
}

bootstrap().catch((error: unknown) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', error);
  process.exit(1);
});
