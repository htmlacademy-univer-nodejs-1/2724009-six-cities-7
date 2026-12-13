import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.interface.js';

type DocumentLookup = (id: string, response: Response) => Promise<unknown>;

export class ValidateDocumentExistsMiddleware implements Middleware {
  constructor(
    private readonly param: string,
    private readonly lookup: DocumentLookup,
    private readonly message: string,
  ) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    const document = await this.lookup(request.params[this.param], response);
    if (!document) {
      throw new HttpError(StatusCodes.NOT_FOUND, this.message);
    }

    response.locals.document = document;
    next();
  }
}
