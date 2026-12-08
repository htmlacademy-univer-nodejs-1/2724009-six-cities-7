import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Error as MongooseError, isObjectIdOrHexString } from 'mongoose';
import type { City } from '../../../types/city.type.js';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { Component } from '../../types/component.js';
import type { CreateOfferRequestDto, CreateOfferDto } from './create-offer.dto.js';
import { OfferServiceError, type OfferService } from './offer-service.interface.js';
import type { UpdateOfferDto } from './update-offer.dto.js';
import { OfferPreviewResponse } from './offer-preview.response.js';
import { OfferResponse } from './offer.response.js';

const CITIES: readonly City[] = ['Paris', 'Cologne', 'Brussels', 'Amsterdam', 'Hamburg', 'Dusseldorf'];
const OFFER_ERROR_STATUS = {
  'not-found': StatusCodes.NOT_FOUND,
  forbidden: StatusCodes.FORBIDDEN,
  'empty-update': StatusCodes.BAD_REQUEST,
};

@injectable()
export class OfferController extends Controller {
  constructor(
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.SessionStore) private readonly sessionStore: SessionStore,
  ) {
    super();
    this.addRoute({ method: 'get', path: '/', handler: this.index });
    this.addRoute({ method: 'post', path: '/', handler: this.create });
    this.addRoute({ method: 'get', path: '/premium', handler: this.premium });
    this.addRoute({ method: 'get', path: '/:offerId', handler: this.show });
    this.addRoute({ method: 'patch', path: '/:offerId', handler: this.update });
    this.addRoute({ method: 'delete', path: '/:offerId', handler: this.remove });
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

  private async show(request: Request, response: Response): Promise<void> {
    const viewerId = this.getViewerId(request, response);

    if (viewerId === null) {
      return;
    }

    const { offerId } = request.params;

    if (!isObjectIdOrHexString(offerId)) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Некорректный идентификатор предложения' });
      return;
    }

    const offer = await this.offerService.findById(offerId, viewerId);

    if (!offer) {
      response.status(StatusCodes.NOT_FOUND).json({ message: 'Предложение не найдено' });
      return;
    }

    this.ok(response, OfferResponse.fromOffer(offer));
  }

  private async create(
    request: Request<Request['params'], unknown, CreateOfferRequestDto | undefined>,
    response: Response,
  ): Promise<void> {
    const author = this.sessionStore.getUserId(request.get('authorization'));

    if (!author) {
      this.unauthorized(response);
      return;
    }

    const body = request.body;
    const publishedAt = new Date(typeof body?.publishedAt === 'string' ? body.publishedAt : NaN);

    if (!body || Number.isNaN(publishedAt.getTime())) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Передай JSON с датой публикации publishedAt' });
      return;
    }

    const data: CreateOfferDto = {
      title: body.title,
      description: body.description,
      publishedAt,
      city: body.city,
      previewImage: body.previewImage,
      images: body.images,
      isPremium: body.isPremium,
      type: body.type,
      roomCount: body.roomCount,
      guestCount: body.guestCount,
      price: body.price,
      amenities: body.amenities,
      location: body.location,
      author,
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
    request: Request<Request['params'], unknown, UpdateOfferDto | undefined>,
    response: Response,
  ): Promise<void> {
    const target = this.getWriteTarget(request, response);

    if (!target) {
      return;
    }

    const body = request.body;

    if (!body || typeof body !== 'object' || Array.isArray(body) || 'publishedAt' in body) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Передай JSON с изменяемыми полями. Дата публикации сохраняется.' });
      return;
    }

    try {
      const offer = await this.offerService.updateById(target.offerId, target.authorId, body);

      if (!offer) {
        response.status(StatusCodes.NOT_FOUND).json({ message: 'Предложение не найдено' });
        return;
      }

      this.ok(response, OfferResponse.fromOffer(offer));
    } catch (error) {
      throw this.toWriteError(error);
    }
  }

  private async remove(request: Request, response: Response): Promise<void> {
    const target = this.getWriteTarget(request, response);

    if (!target) {
      return;
    }

    try {
      await this.offerService.deleteById(target.offerId, target.authorId);
      this.noContent(response);
    } catch (error) {
      throw this.toWriteError(error);
    }
  }

  private getWriteTarget(request: Request, response: Response): { offerId: string; authorId: string } | undefined {
    const authorId = this.sessionStore.getUserId(request.get('authorization'));

    if (!authorId) {
      this.unauthorized(response);
      return undefined;
    }

    const { offerId } = request.params;

    if (!isObjectIdOrHexString(offerId)) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Некорректный идентификатор предложения' });
      return undefined;
    }

    return { offerId, authorId };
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
