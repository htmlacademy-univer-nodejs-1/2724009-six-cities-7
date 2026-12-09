import { resolve } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Error as MongooseError, mongo } from 'mongoose';
import type { Config } from '../../libs/config/config.interface.js';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDtoMiddleware } from '../../libs/rest/validate-dto.middleware.js';
import { ValidateObjectIdMiddleware } from '../../libs/rest/validate-object-id.middleware.js';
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
    const readAvatar = new ReadAvatarMiddleware();
    this.addRoute({
      method: 'post',
      path: '/',
      middleware: [readAvatar, new ValidateDtoMiddleware(CreateUserRequestDto), new SaveAvatarMiddleware(this.uploadDirectory)],
      handler: this.create,
    });
    this.addRoute({ method: 'post', path: '/login', middleware: [new ValidateDtoMiddleware(LoginUserDto)], handler: this.login });
    this.addRoute({ method: 'get', path: '/login', handler: this.checkSession });
    this.addRoute({ method: 'delete', path: '/login', handler: this.logout });
    this.addRoute({
      method: 'post',
      path: '/:userId/avatar',
      middleware: [
        new ValidateObjectIdMiddleware('userId'),
        { execute: this.requireAvatarOwner.bind(this) },
        readAvatar,
        new SaveAvatarMiddleware(this.uploadDirectory, true),
      ],
      handler: this.uploadAvatar,
    });
  }

  private requireAvatarOwner(request: Request, response: Response, next: NextFunction): void {
    const userId = this.sessionStore.getUserId(request.get('authorization'));
    if (!userId) {
      this.unauthorized(response);
      return;
    }

    if (userId !== request.params.userId.toLowerCase()) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Можно загрузить только свой аватар');
    }

    response.set('Cache-Control', 'no-store');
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

    this.created(response, UserResponse.fromUser(user));
  }

  private async uploadAvatar(request: Request, response: Response): Promise<void> {
    const filename: string = response.locals.avatarFilename;
    let user: UserDocument | null;
    try {
      user = await this.userService.updateAvatar(request.params.userId, `${AVATAR_ROUTE}/${filename}`);
      if (!user) {
        throw new HttpError(StatusCodes.NOT_FOUND, 'Пользователь не найден');
      }
    } catch (error) {
      await removeAvatar(this.uploadDirectory, filename);
      throw error;
    }

    this.ok(response, UserResponse.fromUser(user));
  }

  private async login(
    request: Request<Request['params'], unknown, LoginUserDto>,
    response: Response,
  ): Promise<void> {
    const user = await this.userService.verifyCredentials(request.body, this.config.get('SALT'));

    if (!user) {
      this.unauthorized(response, 'Неверный email или пароль');
      return;
    }

    const publicUser = UserResponse.fromUser(user);
    const token = this.sessionStore.create(publicUser.id);
    response.set('Cache-Control', 'no-store');
    this.ok(response, { token, user: publicUser });
  }

  private async checkSession(request: Request, response: Response): Promise<void> {
    const userId = this.sessionStore.getUserId(request.get('authorization'));

    if (!userId) {
      this.unauthorized(response);
      return;
    }

    const user = await this.userService.findById(userId);

    if (!user) {
      this.unauthorized(response);
      return;
    }

    response.set('Cache-Control', 'no-store');
    this.ok(response, UserResponse.fromUser(user));
  }

  private logout(request: Request, response: Response): void {
    const authorization = request.get('authorization');
    if (authorization !== undefined && !this.sessionStore.revoke(authorization)) {
      this.unauthorized(response);
      return;
    }

    this.noContent(response);
  }
}
