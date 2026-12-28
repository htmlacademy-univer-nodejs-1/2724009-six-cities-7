import { resolve } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Error as MongooseError, mongo } from 'mongoose';
import type { Config } from '../../libs/config/config.interface.js';
import { AuthenticateMiddleware } from '../../libs/rest/authenticate.middleware.js';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDtoMiddleware } from '../../libs/rest/validate-dto.middleware.js';
import { Component } from '../../types/component.js';
import { AVATAR_ROUTE, ReadAvatarMiddleware, removeAvatar, SaveAvatarMiddleware } from './avatar-upload.js';
import { CreateUserRequestDto } from './create-user.dto.js';
import { LoginUserDto } from './login-user.dto.js';
import type { UserService } from './user-service.interface.js';
import type { UserDocument } from './user.entity.js';
import { UserResponse } from './user.response.js';

@injectable()
export class UserController extends Controller {
  private readonly uploadDirectory: string;

  constructor(
    @inject(Component.UserService) private readonly userService: UserService,
    @inject(Component.Config) private readonly config: Config,
    @inject(Component.SessionStore) private readonly sessionStore: SessionStore,
  ) {
    super();
    this.uploadDirectory = resolve(this.config.get('UPLOAD_DIRECTORY'));
    const requireSession = new AuthenticateMiddleware(this.sessionStore);
    const readSession = new AuthenticateMiddleware(this.sessionStore, 'optional');
    const readAvatar = new ReadAvatarMiddleware();
    this.addRoute({
      method: 'post',
      path: '/',
      middleware: [
        readSession,
        { execute: UserController.requireAnonymous },
        readAvatar,
        new ValidateDtoMiddleware(CreateUserRequestDto),
        new SaveAvatarMiddleware(this.uploadDirectory),
      ],
      handler: this.create,
    });
    this.addRoute({ method: 'post', path: '/login', middleware: [new ValidateDtoMiddleware(LoginUserDto)], handler: this.login });
    this.addRoute({ method: 'get', path: '/login', middleware: [requireSession], handler: this.checkSession });
    this.addRoute({ method: 'delete', path: '/login', middleware: [requireSession], handler: this.logout });
    this.addRoute({
      method: 'post',
      path: '/avatar',
      middleware: [requireSession, readAvatar, new SaveAvatarMiddleware(this.uploadDirectory, true)],
      handler: this.uploadAvatar,
    });
  }

  private static requireAnonymous(_request: Request, response: Response, next: NextFunction): void {
    if (response.locals.userId) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна только анонимным клиентам');
    }

    next();
  }

  private async create(
    request: Request<Request['params'], unknown, CreateUserRequestDto>,
    response: Response,
  ): Promise<void> {
    const { name, email, password, type } = request.body;
    const filename: string | undefined = response.locals.avatarFilename;
    let user: UserDocument;

    try {
      user = await this.userService.create({
        name, email, password, type,
        avatarUrl: filename ? `${AVATAR_ROUTE}/${filename}` : undefined,
      }, this.config.get('SALT'));
    } catch (error) {
      if (filename) {
        await removeAvatar(this.uploadDirectory, filename);
      }

      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует');
      }

      if (error instanceof MongooseError.ValidationError) {
        throw new HttpError(StatusCodes.BAD_REQUEST, 'Не удалось сохранить данные пользователя');
      }

      throw error;
    }

    Controller.created(response, UserResponse.fromUser(user));
  }

  private async uploadAvatar(_request: Request, response: Response): Promise<void> {
    const userId: string = response.locals.userId;
    const filename: string = response.locals.avatarFilename;
    let user: UserDocument | null;
    try {
      user = await this.userService.updateAvatar(userId, `${AVATAR_ROUTE}/${filename}`);
      if (!user) {
        throw new HttpError(StatusCodes.NOT_FOUND, 'Пользователь не найден');
      }
    } catch (error) {
      await removeAvatar(this.uploadDirectory, filename);
      throw error;
    }

    Controller.ok(response, UserResponse.fromUser(user));
  }

  private async login(
    request: Request<Request['params'], unknown, LoginUserDto>,
    response: Response,
  ): Promise<void> {
    const user = await this.userService.verifyCredentials(request.body, this.config.get('SALT'));

    if (!user) {
      Controller.unauthorized(response, 'Неверный email или пароль');
      return;
    }

    const publicUser = UserResponse.fromUser(user);
    const token = this.sessionStore.create(publicUser.id);
    response.set('Cache-Control', 'no-store');
    Controller.ok(response, { token, user: publicUser });
  }

  private async checkSession(_request: Request, response: Response): Promise<void> {
    const userId: string = response.locals.userId;
    const user = await this.userService.findById(userId);

    if (!user) {
      Controller.unauthorized(response);
      return;
    }

    Controller.ok(response, UserResponse.fromUser(user));
  }

  private logout(request: Request, response: Response): void {
    if (!this.sessionStore.revoke(request.get('authorization'))) {
      Controller.unauthorized(response);
      return;
    }

    Controller.noContent(response);
  }
}
