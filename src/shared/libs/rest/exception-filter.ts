import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { Logger } from '../logger/logger.interface.js';
import { HttpError } from './http-error.js';

const REQUEST_ERROR_MESSAGES: Partial<Record<number, string>> = {
  [StatusCodes.BAD_REQUEST]: 'Некорректный запрос',
  [StatusCodes.REQUEST_TOO_LONG]: 'Тело запроса слишком большое',
  [StatusCodes.UNSUPPORTED_MEDIA_TYPE]: 'Неподдерживаемый формат тела запроса',
};

export class ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  public handleError(error: unknown, request: Request, response: Response, next: NextFunction): void {
    const requestInfo = `${request.method} ${request.path}`;
    const requestError = ExceptionFilter.getRequestError(error);

    if (requestError) {
      this.logger.warn(`${requestInfo} -> ${requestError.statusCode}: ${requestError.message}`);
    } else {
      const details = error instanceof Error ? error.stack ?? error.message : 'Неизвестное исключение';
      this.logger.error(`${requestInfo} -> ${StatusCodes.INTERNAL_SERVER_ERROR}: ${details}`);
    }

    if (response.headersSent) {
      return next(error);
    }

    if (requestError?.statusCode === StatusCodes.UNAUTHORIZED) {
      response.set('WWW-Authenticate', 'Bearer');
    }

    response.status(requestError?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: requestError?.message ?? 'Не удалось обработать запрос',
    });
  }

  private static getRequestError(error: unknown): HttpError | undefined {
    if (error instanceof HttpError && ExceptionFilter.isClientStatus(error.statusCode)) {
      return error;
    }

    // Ошибки разбора запроса от Express, в том числе из express.json().
    if (error instanceof Error && 'status' in error && ExceptionFilter.isClientStatus(error.status)) {
      const message = 'type' in error && error.type === 'entity.parse.failed'
        ? 'Некорректный JSON в теле запроса'
        : REQUEST_ERROR_MESSAGES[error.status] ?? 'Некорректный запрос';
      return new HttpError(error.status, message);
    }

    return undefined;
  }

  private static isClientStatus(status: unknown): status is number {
    return typeof status === 'number' && Number.isInteger(status)
      && status >= StatusCodes.BAD_REQUEST && status < StatusCodes.INTERNAL_SERVER_ERROR;
  }
}
