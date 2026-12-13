import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Error as MongooseError } from 'mongoose';
import { CITIES } from '../../../types/city.type.js';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDocumentExistsMiddleware } from '../../libs/rest/validate-document-exists.middleware.js';
import { ValidateDtoMiddleware } from '../../libs/rest/validate-dto.middleware.js';
import { ValidateObjectIdMiddleware } from '../../libs/rest/validate-object-id.middleware.js';
import { Component } from '../../types/component.js';
import type { UserService } from '../user/user-service.interface.js';
import { CreateOfferRequestDto, type CreateOfferDto } from './create-offer.dto.js';
import { OfferFieldsDto } from './offer-fields.dto.js';
import type { OfferDocument } from './offer.entity.js';
import { OfferServiceError, type OfferService } from './offer-service.interface.js';
import type { UpdateOfferDto } from './update-offer.dto.js';
import { OfferPreviewResponse } from './offer-preview.response.js';
import { OfferResponse } from './offer.response.js';

const OFFER_ERROR_STATUS = {
  'not-found': StatusCodes.NOT_FOUND,
  forbidden: StatusCodes.FORBIDDEN,
  'empty-update': StatusCodes.BAD_REQUEST,
};
const OFFER_NOT_FOUND = 'Предложение не найдено';

@injectable()
export class OfferController extends Controller {
  constructor(
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.SessionStore) private readonly sessionStore: SessionStore,
    @inject(Component.UserService) private readonly userService: UserService,
  ) {
    super();
    const validateOfferId = new ValidateObjectIdMiddleware('offerId');
    const offerExists = new ValidateDocumentExistsMiddleware('offerId', (id) => this.offerService.exists(id), OFFER_NOT_FOUND);
    const loadOffer = new ValidateDocumentExistsMiddleware(
      'offerId',
      (id, response) => this.offerService.findById(id, response.locals.viewerId),
      OFFER_NOT_FOUND,
    );
    const resolveViewer = { execute: this.resolveViewer.bind(this) };
    this.addRoute({ method: 'get', path: '/', handler: this.index });
    this.addRoute({
      method: 'post',
      path: '/',
      middleware: [new ValidateDtoMiddleware(CreateOfferRequestDto)],
      handler: this.create,
    });
    this.addRoute({ method: 'get', path: '/premium', handler: this.premium });
    this.addRoute({ method: 'get', path: '/:offerId', middleware: [validateOfferId, resolveViewer, loadOffer], handler: this.show });
    this.addRoute({
      method: 'patch',
      path: '/:offerId',
      middleware: [validateOfferId, new ValidateDtoMiddleware(OfferFieldsDto, true), resolveViewer, offerExists],
      handler: this.update,
    });
    this.addRoute({ method: 'delete', path: '/:offerId', middleware: [validateOfferId, resolveViewer, offerExists], handler: this.delete });
  }

  private async index(request: Request, response: Response): Promise<void> {
    const viewerId = this.getViewerId(request, response);

    if (viewerId === null) {
      return;
    }

    const rawLimit = request.query.limit;
    let limit: number | undefined;

    if (rawLimit !== undefined) {
      limit = typeof rawLimit === 'string' && /^\d+$/.test(rawLimit) ? Number(rawLimit) : NaN;

      if (!Number.isSafeInteger(limit) || limit < 1) {
        response.status(StatusCodes.BAD_REQUEST).json({ message: 'limit должен быть положительным целым числом' });
        return;
      }
    }

    const offers = await this.offerService.find(limit, viewerId);
    this.ok(response, OfferPreviewResponse.fromOffers(offers));
  }

  private async premium(request: Request, response: Response): Promise<void> {
    const viewerId = this.getViewerId(request, response);

    if (viewerId === null) {
      return;
    }

    const city = CITIES.find((name) => name === request.query.city);

    if (!city) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Укажи один из шести городов в параметре city' });
      return;
    }

    const offers = await this.offerService.findPremiumByCity(city, viewerId);
    this.ok(response, OfferPreviewResponse.fromOffers(offers));
  }

  private resolveViewer(request: Request, response: Response, next: NextFunction): void {
    const viewerId = this.getViewerId(request, response);

    if (viewerId === null) {
      return;
    }

    response.locals.viewerId = viewerId;
    next();
  }

  private show(_request: Request, response: Response): void {
    const offer: OfferDocument = response.locals.document;
    this.ok(response, OfferResponse.fromOffer(offer));
  }

  private async create(
    request: Request<Request['params'], unknown, CreateOfferRequestDto>,
    response: Response,
  ): Promise<void> {
    const viewerId = this.getViewerId(request, response);
    if (viewerId === null) {
      return;
    }

    const data: CreateOfferDto = {
      ...request.body,
      publishedAt: new Date(request.body.publishedAt),
      author: viewerId ?? await this.userService.getGuestId(),
    };

    try {
      const created = await this.offerService.create(data);
      const offer = await this.offerService.findById(created._id.toString());

      if (!offer) {
        throw new Error('Не удалось получить созданное предложение');
      }

      this.created(response, OfferResponse.fromOffer(offer));
    } catch (error) {
      throw this.toWriteError(error);
    }
  }

  private async update(
    request: Request<Request['params'], unknown, UpdateOfferDto>,
    response: Response,
  ): Promise<void> {
    try {
      const viewerId: string | undefined = response.locals.viewerId;
      const authorId = viewerId ?? await this.userService.getGuestId();
      const offer = await this.offerService.updateById(request.params.offerId, authorId, request.body);

      if (!offer) {
        response.status(StatusCodes.NOT_FOUND).json({ message: OFFER_NOT_FOUND });
        return;
      }

      this.ok(response, OfferResponse.fromOffer(offer));
    } catch (error) {
      throw this.toWriteError(error);
    }
  }

  private async delete(request: Request, response: Response): Promise<void> {
    try {
      const viewerId: string | undefined = response.locals.viewerId;
      const authorId = viewerId ?? await this.userService.getGuestId();
      await this.offerService.deleteById(request.params.offerId, authorId);
      this.noContent(response);
    } catch (error) {
      throw this.toWriteError(error);
    }
  }

  private toWriteError(error: unknown): unknown {
    if (error instanceof OfferServiceError) {
      return new HttpError(OFFER_ERROR_STATUS[error.code], error.message);
    }

    if (error instanceof MongooseError.ValidationError || error instanceof MongooseError.CastError) {
      return new HttpError(StatusCodes.BAD_REQUEST, 'Не удалось сохранить данные предложения');
    }

    return error;
  }

  private getViewerId(request: Request, response: Response): string | undefined | null {
    const authorization = request.get('authorization');
    response.vary('Authorization');

    if (authorization === undefined) {
      return undefined;
    }

    response.set('Cache-Control', 'no-store');
    const viewerId = this.sessionStore.getUserId(authorization);

    if (!viewerId) {
      this.unauthorized(response);
      return null;
    }

    return viewerId;
  }
}
