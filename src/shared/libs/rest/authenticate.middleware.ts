import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.interface.js';
import type { SessionStore } from './session-store.js';

export class AuthenticateMiddleware implements Middleware {
  constructor(
    private readonly sessionStore: SessionStore,
    private readonly mode: 'required' | 'optional' = 'required',
  ) {}

  public execute(request: Request, response: Response, next: NextFunction): void {
    const authorization = request.get('authorization');
    const userId = this.sessionStore.getUserId(authorization);
    response.vary('Authorization');

    if (this.mode === 'required' || authorization !== undefined) {
      response.set('Cache-Control', 'no-store');
      if (!userId) {
        throw new HttpError(StatusCodes.UNAUTHORIZED, 'Требуется действительный токен');
      }
    }

    response.locals.userId = userId;
    next();
  }
}
