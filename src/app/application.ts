import type { Server } from 'node:http';
import { resolve as resolvePath } from 'node:path';
import express from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import type { Logger } from '../shared/libs/logger/logger.interface.js';
import type { Config } from '../shared/libs/config/config.interface.js';
import type { DatabaseClient } from '../shared/libs/database-client/database-client.interface.js';
import type { ControllerInterface } from '../shared/libs/rest/controller.interface.js';
import { ExceptionFilter } from '../shared/libs/rest/exception-filter.js';
import { HttpError } from '../shared/libs/rest/http-error.js';
import { getMongoURI } from '../shared/helpers/get-mongo-uri.js';
import { AVATAR_ROUTE } from '../shared/modules/user/avatar-upload.js';
import { Component } from '../shared/types/component.js';

@injectable()
export class Application {
  private readonly app = express();
  private server?: Server;

  constructor(
    @inject(Component.Logger)
    private readonly logger: Logger,
    @inject(Component.Config)
    private readonly config: Config,
    @inject(Component.DatabaseClient)
    private readonly databaseClient: DatabaseClient,
    @inject(Component.OfferController)
    private readonly offerController: ControllerInterface,
    @inject(Component.UserController)
    private readonly userController: ControllerInterface,
    @inject(Component.FavoriteController)
    private readonly favoriteController: ControllerInterface,
    @inject(Component.CommentController)
    private readonly commentController: ControllerInterface,
  ) {}

  public async init(): Promise<void> {
    const port = this.config.get('PORT');
    const uri = getMongoURI({
      host: this.config.get('DB_HOST'),
      port: this.config.get('DB_PORT'),
      database: this.config.get('DB_NAME'),
      username: this.config.get('DB_USER'),
      password: this.config.get('DB_PASSWORD'),
    });

    await this.databaseClient.connect(uri);

    try {
      this.registerMiddleware();
      this.registerRoutes();
      this.registerExceptionFilter();
      this.server = await this.startServer(port);
    } catch (error) {
      await this.databaseClient.disconnect();
      throw error;
    }

    this.logger.info(`HTTP-сервер запущен на порту ${port}`);
  }

  public async close(): Promise<void> {
    const server = this.server;
    this.server = undefined;

    try {
      if (server) {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });
      }
    } finally {
      await this.databaseClient.disconnect();
    }
  }

  private registerMiddleware(): void {
    this.app.use(express.json());
  }

  private registerRoutes(): void {
    this.app.use('/img', express.static(resolvePath('markup/img')));
    const uploadDirectory = resolvePath(this.config.get('UPLOAD_DIRECTORY'));
    this.app.use(AVATAR_ROUTE, express.static(uploadDirectory, {
      index: false,
      setHeaders: (response) => response.setHeader('X-Content-Type-Options', 'nosniff'),
    }));
    this.app.use('/offers', this.offerController.router);
    this.app.use('/offers', this.commentController.router);
    this.app.use('/users', this.userController.router);
    this.app.use('/favorites', this.favoriteController.router);
  }

  private registerExceptionFilter(): void {
    const filter = new ExceptionFilter(this.logger);
    this.app.use((_request, _response, next) => next(new HttpError(StatusCodes.NOT_FOUND, 'Маршрут не найден')));
    this.app.use(filter.catch.bind(filter));
  }

  private startServer(port: number): Promise<Server> {
    return new Promise((resolve, reject) => {
      const server = this.app.listen(port, () => {
        server.off('error', reject);
        resolve(server);
      });

      server.once('error', reject);
    });
  }
}
