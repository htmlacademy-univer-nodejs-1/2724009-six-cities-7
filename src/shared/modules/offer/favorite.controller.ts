import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { isObjectIdOrHexString } from 'mongoose';
import { Controller } from '../../libs/rest/controller.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { Component } from '../../types/component.js';
import type { UserService } from '../user/user-service.interface.js';
import { OfferPreviewResponse } from './offer-preview.response.js';
import type { OfferService } from './offer-service.interface.js';
import { OfferResponse } from './offer.response.js';

@injectable()
export class FavoriteController extends Controller {
  constructor(
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.UserService) private readonly userService: UserService,
    @inject(Component.SessionStore) private readonly sessionStore: SessionStore,
  ) {
    super();
    this.addRoute({ method: 'get', path: '/', handler: this.index });
    this.addRoute({ method: 'put', path: '/:offerId', handler: this.add });
    this.addRoute({ method: 'delete', path: '/:offerId', handler: this.remove });
  }

  private async index(request: Request, response: Response): Promise<void> {
    const userId = this.getUserId(request, response);

    if (!userId) {
      return;
    }

    const offers = await this.offerService.findFavorites(userId);
    this.ok(response, OfferPreviewResponse.fromOffers(offers));
  }

  private async add(request: Request, response: Response): Promise<void> {
    const target = this.getTarget(request, response);

    if (!target) {
      return;
    }

    const { userId, offerId } = target;

    if (!await this.offerService.findById(offerId)) {
      this.offerNotFound(response);
      return;
    }

    if (!await this.userService.addFavoriteOffer(userId, offerId)) {
      this.unauthorized(response);
      return;
    }

    const offer = await this.offerService.findById(offerId, userId);

    if (!offer) {
      // Предложение могло исчезнуть между проверкой и добавлением в избранное.
      await this.userService.removeFavoriteOffer(userId, offerId);
      this.offerNotFound(response);
      return;
    }

    this.ok(response, OfferResponse.fromOffer(offer));
  }

  private async remove(request: Request, response: Response): Promise<void> {
    const target = this.getTarget(request, response);

    if (!target) {
      return;
    }

    const { userId, offerId } = target;

    if (!await this.offerService.findById(offerId)) {
      this.offerNotFound(response);
      return;
    }

    if (!await this.userService.removeFavoriteOffer(userId, offerId)) {
      this.unauthorized(response);
      return;
    }

    this.noContent(response);
  }

  private getUserId(request: Request, response: Response): string | undefined {
    response.set('Cache-Control', 'no-store');
    const userId = this.sessionStore.getUserId(request.get('authorization'));

    if (!userId) {
      this.unauthorized(response);
    }

    return userId;
  }

  private getTarget(request: Request, response: Response): { userId: string; offerId: string } | undefined {
    const userId = this.getUserId(request, response);

    if (!userId) {
      return undefined;
    }

    const { offerId } = request.params;

    if (!isObjectIdOrHexString(offerId)) {
      response.status(StatusCodes.BAD_REQUEST).json({ message: 'Некорректный идентификатор предложения' });
      return undefined;
    }

    return { userId, offerId };
  }

  private offerNotFound(response: Response): void {
    response.status(StatusCodes.NOT_FOUND).json({ message: 'Предложение не найдено' });
  }
}
