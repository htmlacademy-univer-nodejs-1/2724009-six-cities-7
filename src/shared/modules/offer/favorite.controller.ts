import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Controller } from '../../libs/rest/controller.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDocumentExistsMiddleware } from '../../libs/rest/validate-document-exists.middleware.js';
import { ValidateObjectIdMiddleware } from '../../libs/rest/validate-object-id.middleware.js';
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
    const validateOfferId = new ValidateObjectIdMiddleware('offerId');
    const offerExists = new ValidateDocumentExistsMiddleware(
      'offerId', (id) => this.offerService.exists(id), 'Предложение не найдено',
    );
    const resolveViewer = { execute: this.resolveViewer.bind(this) };
    this.addRoute({ method: 'get', path: '/', middleware: [resolveViewer], handler: this.index });
    this.addRoute({
      method: 'put', path: '/:offerId', middleware: [validateOfferId, resolveViewer, offerExists], handler: this.create,
    });
    this.addRoute({
      method: 'delete', path: '/:offerId', middleware: [validateOfferId, resolveViewer, offerExists], handler: this.delete,
    });
  }

  private async index(_request: Request, response: Response): Promise<void> {
    const userId = await this.getUserId(response);
    const offers = await this.offerService.findFavorites(userId);
    this.ok(response, OfferPreviewResponse.fromOffers(offers));
  }

  private async create(request: Request, response: Response): Promise<void> {
    const userId = await this.getUserId(response);
    const { offerId } = request.params;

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

  private async delete(request: Request, response: Response): Promise<void> {
    const userId = await this.getUserId(response);
    const { offerId } = request.params;

    if (!await this.userService.removeFavoriteOffer(userId, offerId)) {
      this.unauthorized(response);
      return;
    }

    this.noContent(response);
  }

  private resolveViewer(request: Request, response: Response, next: NextFunction): void {
    response.set('Cache-Control', 'no-store');
    const authorization = request.get('authorization');
    const userId = this.sessionStore.getUserId(authorization);
    if (authorization !== undefined && !userId) {
      this.unauthorized(response);
      return;
    }

    response.locals.viewerId = userId;
    next();
  }

  private async getUserId(response: Response): Promise<string> {
    const userId: string | undefined = response.locals.viewerId;
    return userId ?? this.userService.getGuestId();
  }

  private offerNotFound(response: Response): void {
    response.status(StatusCodes.NOT_FOUND).json({ message: 'Предложение не найдено' });
  }
}
