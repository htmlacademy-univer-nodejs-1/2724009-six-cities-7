import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Error as MongooseError, mongo } from 'mongoose';
import multer from 'multer';
import type { Config } from '../../libs/config/config.interface.js';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDtoMiddleware } from '../../libs/rest/validate-dto.middleware.js';
import { Component } from '../../types/component.js';
import { AVATAR_ROUTE, getAvatarExtension, removeAvatar, saveAvatar, uploadAvatar } from './avatar-upload.js';
import { CreateUserRequestDto } from './create-user.dto.js';
import { LoginUserDto } from './login-user.dto.js';
import type { UserService } from './user-service.interface.js';
import type { UserDocument } from './user.entity.js';
import { UserResponse } from './user.response.js';

@injectable()
export class UserController extends Controller {
  constructor(
    @inject(Component.UserService) private readonly userService: UserService,
    @inject(Component.Config) private readonly config: Config,
    @inject(Component.SessionStore) private readonly sessionStore: SessionStore,
  ) {
    super();
    this.addRoute({
      method: 'post',
      path: '/',
      middleware: [{ execute: this.prepareRegistration.bind(this) }, new ValidateDtoMiddleware(CreateUserRequestDto)],
      handler: this.create,
    });
    this.addRoute({ method: 'post', path: '/login', middleware: [new ValidateDtoMiddleware(LoginUserDto)], handler: this.login });
    this.addRoute({ method: 'get', path: '/login', handler: this.checkSession });
    this.addRoute({ method: 'delete', path: '/login', handler: this.logout });
  }

  private prepareRegistration(request: Request, response: Response, next: NextFunction): void {
    if (!request.is('multipart/form-data')) {
      response.status(StatusCodes.UNSUPPORTED_MEDIA_TYPE).json({ message: 'Ожидается multipart/form-data' });
      return;
    }

    uploadAvatar(request, response, (error?: unknown) => {
      if (!error) {
        return next();
      }

      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        response.status(StatusCodes.REQUEST_TOO_LONG).json({ message: 'Размер аватара не должен превышать 2 МБ' });
        return;
      }

      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Не удалось прочитать форму регистрации' });
    });
  }

  private async create(
    request: Request<Request['params'], unknown, CreateUserRequestDto>,
    response: Response,
  ): Promise<void> {
    const { name, email, password, type } = request.body;
    const avatar = request.file;
    const extension = avatar && getAvatarExtension(avatar);

    if (avatar && !extension) {
      response.status(StatusCodes.UNSUPPORTED_MEDIA_TYPE).json({ message: 'Аватар должен быть изображением JPG или PNG' });
      return;
    }

    let filename: string | undefined;
    let user: UserDocument;

    try {
      if (avatar && extension) {
        filename = await saveAvatar(avatar, extension);
      }

      user = await this.userService.create({
        name, email, password, type,
        avatarUrl: filename ? `${AVATAR_ROUTE}/${filename}` : undefined,
      }, this.config.get('SALT'));
    } catch (error) {
      if (filename) {
        await removeAvatar(filename);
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
