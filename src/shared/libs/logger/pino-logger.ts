import { join } from 'node:path';
import pino from 'pino';
import { injectable } from 'inversify';
import type { Logger } from './logger.interface.js';

const LOG_FILE_PATH = join('logs', 'app.log');

@injectable()
export class PinoLogger implements Logger {
  private readonly logger = pino({}, pino.multistream([
    { stream: process.stdout },
    { stream: pino.destination({ dest: LOG_FILE_PATH, mkdir: true, sync: true }) },
  ]));

  public info(message: string): void {
    this.logger.info(message);
  }

  public warn(message: string): void {
    this.logger.warn(message);
  }

  public error(message: string): void {
    this.logger.error(message);
  }

  public debug(message: string): void {
    this.logger.debug(message);
  }
}
