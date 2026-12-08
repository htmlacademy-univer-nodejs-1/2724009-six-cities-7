import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validate } from 'class-validator';
import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.interface.js';

export class ValidateDtoMiddleware implements Middleware {
  constructor(
    private readonly dto: ClassConstructor<object>,
    private readonly partial = false,
  ) {}

  public async execute(request: Request, _response: Response, next: NextFunction): Promise<void> {
    const body: unknown = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Ожидается тело запроса с полями');
    }

    const data = plainToInstance(this.dto, body);
    const errors = await validate(data, {
      whitelist: true,
      forbidNonWhitelisted: true,
      skipUndefinedProperties: this.partial,
    });

    if (errors.length > 0) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректные поля запроса');
    }

    request.body = data;
    next();
  }
}
