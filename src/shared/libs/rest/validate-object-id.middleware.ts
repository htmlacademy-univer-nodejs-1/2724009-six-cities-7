import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { isObjectIdOrHexString } from 'mongoose';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.interface.js';

export class ValidateObjectIdMiddleware implements Middleware {
  constructor(private readonly param: string) {}

  public execute(request: Request, _response: Response, next: NextFunction): void {
    if (!isObjectIdOrHexString(request.params[this.param])) {
      throw new HttpError(StatusCodes.BAD_REQUEST, `Некорректный идентификатор ${this.param}`);
    }

    next();
  }
}
