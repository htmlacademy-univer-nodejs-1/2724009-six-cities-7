import type { Application } from './app/application.js';
import type { Logger } from './shared/libs/logger/logger.interface.js';
import { container } from './container.js';
import { Component } from './shared/types/component.js';

const logger = container.get<Logger>(Component.Logger);

try {
  const application = container.get<Application>(Component.Application);

  await application.init();

  let isStopping = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (isStopping) {
      return;
    }

    isStopping = true;
    logger.info(`Остановка приложения по сигналу ${signal}`);

    try {
      await application.close();
    } catch (error) {
      logger.error(error instanceof Error ? error.message : 'Ошибка остановки приложения');
      process.exitCode = 1;
    }
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
} catch (error) {
  logger.error(error instanceof Error ? error.message : 'Ошибка инициализации приложения');
  process.exitCode = 1;
}
