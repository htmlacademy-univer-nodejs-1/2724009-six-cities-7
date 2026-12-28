import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Error as MongooseError } from 'mongoose';
import { CITIES } from '../../../types/city.type.js';
import { AuthenticateMiddleware } from '../../libs/rest/authenticate.middleware.js';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDocumentExistsMiddleware } from '../../libs/rest/validate-document-exists.middleware.js';
import { ValidateDtoMiddleware } from '../../libs/rest/validate-dto.middleware.js';
import { ValidateObjectIdMiddleware } from '../../libs/rest/validate-object-id.middleware.js';
import { Component } from '../../types/component.js';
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
    @inject(Component.SessionStore) sessionStore: SessionStore,
  ) {
    super();
    const requireSession = new AuthenticateMiddleware(sessionStore);
    const readSession = new AuthenticateMiddleware(sessionStore, 'optional');
    const validateOfferId = new ValidateObjectIdMiddleware('offerId');
    const offerExists = new ValidateDocumentExistsMiddleware('offerId', (id) => this.offerService.exists(id), OFFER_NOT_FOUND);
    const loadOffer = new ValidateDocumentExistsMiddleware(
      'offerId',
      (id, response) => this.offerService.findById(id, response.locals.userId),
      OFFER_NOT_FOUND,
    );
    this.addRoute({ method: 'get', path: '/', middleware: [readSession], handler: this.index });
    this.addRoute({
      method: 'post',
      path: '/',
      middleware: [requireSession, new ValidateDtoMiddleware(CreateOfferRequestDto)],
      handler: this.create,
    });
    this.addRoute({ method: 'get', path: '/premium', middleware: [readSession], handler: this.premium });
    this.addRoute({ method: 'get', path: '/:offerId', middleware: [validateOfferId, readSession, loadOffer], handler: this.show });
    this.addRoute({
      method: 'patch',
      path: '/:offerId',
      middleware: [validateOfferId, requireSession, new ValidateDtoMiddleware(OfferFieldsDto, true), offerExists],
      handler: this.update,
    });
    this.addRoute({ method: 'delete', path: '/:offerId', middleware: [validateOfferId, requireSession, offerExists], handler: this.remove });
  }

  private async index(request: Request, response: Response): Promise<void> {
    const rawLimit = request.query.limit;
    let limit: number | undefined;

    if (rawLimit !== undefined) {
      limit = typeof rawLimit === 'string' && /^\d+$/.test(rawLimit) ? Number(rawLimit) : NaN;

      if (!Number.isSafeInteger(limit) || limit < 1) {
        response.status(StatusCodes.BAD_REQUEST).json({ message: 'limit должен быть положительным целым числом' });
        return;
      }
    }

    const offers = await this.offerService.find(limit, response.locals.userId);
    Controller.ok(response, OfferPreviewResponse.fromOffers(offers));
  }

  private async premium(request: Request, response: Response): Promise<void> {
    const city = CITIES.find((name) => name === request.query.city);

    if (!city) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Укажи один из шести городов в параметре city' });
      return;
    }

    const offers = await this.offerService.findPremiumByCity(city, response.locals.userId);
    Controller.ok(response, OfferPreviewResponse.fromOffers(offers));
  }

  private show(_request: Request, response: Response): void {
    const offer: OfferDocument = response.locals.document;
    Controller.ok(response, OfferResponse.fromOffer(offer));
  }

  private async create(
    request: Request<Request['params'], unknown, CreateOfferRequestDto>,
    response: Response,
  ): Promise<void> {
    const data: CreateOfferDto = {
      ...request.body,
      publishedAt: new Date(request.body.publishedAt),
      author: response.locals.userId,
    };

    try {
      const created = await this.offerService.create(data);
      const offer = await this.offerService.findById(created._id.toString());

      if (!offer) {
        throw new Error('Не удалось получить созданное предложение');
      }

      Controller.created(response, OfferResponse.fromOffer(offer));
    } catch (error) {
      throw OfferController.toWriteError(error);
    }
  }

  private async update(
    request: Request<Request['params'], unknown, UpdateOfferDto>,
    response: Response,
  ): Promise<void> {
    try {
      const authorId: string = response.locals.userId;
      const offer = await this.offerService.updateById(request.params.offerId, authorId, request.body);

      if (!offer) {
        response.status(StatusCodes.NOT_FOUND).json({ message: OFFER_NOT_FOUND });
        return;
      }

      Controller.ok(response, OfferResponse.fromOffer(offer));
    } catch (error) {
      throw OfferController.toWriteError(error);
    }
  }

  private async remove(request: Request, response: Response): Promise<void> {
    try {
      const authorId: string = response.locals.userId;
      await this.offerService.deleteById(request.params.offerId, authorId);
      Controller.noContent(response);
    } catch (error) {
      throw OfferController.toWriteError(error);
    }
  }

  private static toWriteError(error: unknown): unknown {
    if (error instanceof OfferServiceError) {
      return new HttpError(OFFER_ERROR_STATUS[error.code], error.message);
    }

    if (error instanceof MongooseError.ValidationError || error instanceof MongooseError.CastError) {
      return new HttpError(StatusCodes.BAD_REQUEST, 'Не удалось сохранить данные предложения');
    }

    return error;
  }
}
