import express, { type Response } from 'express';
import asyncHandler from 'express-async-handler';
import { StatusCodes } from 'http-status-codes';
import { injectable } from 'inversify';
import type { ControllerInterface } from './controller.interface.js';
import type { Route } from './route.interface.js';

@injectable()
export abstract class Controller implements ControllerInterface {
  public readonly router = express.Router();

  protected addRoute({ method, path, middleware = [], handler }: Route): void {
    const callbacks = middleware.map((item) => asyncHandler(item.execute.bind(item)));
    this.router[method](path, ...callbacks, asyncHandler(handler.bind(this)));
  }

  protected static ok<T>(response: Response<T>, data: T): void {
    response.status(StatusCodes.OK).json(data);
  }

  protected static created<T>(response: Response<T>, data: T): void {
    response.status(StatusCodes.CREATED).json(data);
  }

  protected static noContent(response: Response): void {
    response.status(StatusCodes.NO_CONTENT).end();
  }

  protected static unauthorized(response: Response, message = 'Требуется действительный токен'): void {
    response.set('WWW-Authenticate', 'Bearer').status(StatusCodes.UNAUTHORIZED).json({ message });
  }
}
