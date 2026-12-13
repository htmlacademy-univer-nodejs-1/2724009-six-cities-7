import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Controller } from '../../libs/rest/controller.js';
import { HttpError } from '../../libs/rest/http-error.js';
import type { SessionStore } from '../../libs/rest/session-store.js';
import { ValidateDocumentExistsMiddleware } from '../../libs/rest/validate-document-exists.middleware.js';
import { ValidateDtoMiddleware } from '../../libs/rest/validate-dto.middleware.js';
import { ValidateObjectIdMiddleware } from '../../libs/rest/validate-object-id.middleware.js';
import { Component } from '../../types/component.js';
import { OfferServiceError, type OfferService } from '../offer/offer-service.interface.js';
import type { UserService } from '../user/user-service.interface.js';
import type { CommentService } from './comment-service.interface.js';
import { CommentResponse } from './comment.response.js';
import { CreateCommentRequestDto } from './create-comment.dto.js';

@injectable()
export class CommentController extends Controller {
  constructor(
    @inject(Component.CommentService) private readonly commentService: CommentService,
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.UserService) private readonly userService: UserService,
    @inject(Component.SessionStore) private readonly sessionStore: SessionStore,
  ) {
    super();
    const validateOfferId = new ValidateObjectIdMiddleware('offerId');
    const offerExists = new ValidateDocumentExistsMiddleware(
      'offerId', (id) => this.offerService.exists(id), 'Предложение не найдено',
    );
    this.addRoute({
      method: 'get',
      path: '/:offerId/comments',
      middleware: [validateOfferId, offerExists],
      handler: this.index,
    });
    this.addRoute({
      method: 'post',
      path: '/:offerId/comments',
      middleware: [
        validateOfferId,
        new ValidateDtoMiddleware(CreateCommentRequestDto),
        { execute: this.resolveViewer.bind(this) },
        offerExists,
      ],
      handler: this.create,
    });
  }

  private async index(request: Request, response: Response): Promise<void> {
    const { offerId } = request.params;
    const comments = await this.commentService.findByOfferId(offerId);
    this.ok(response, comments.map(CommentResponse.fromComment));
  }

  private resolveViewer(request: Request, response: Response, next: NextFunction): void {
    const authorization = request.get('authorization');
    const userId = this.sessionStore.getUserId(authorization);
    if (authorization !== undefined && !userId) {
      this.unauthorized(response);
      return;
    }

    response.locals.viewerId = userId;
    next();
  }

  private async create(request: Request<Request['params'], unknown, CreateCommentRequestDto>, response: Response): Promise<void> {
    const { offerId } = request.params;
    const { text, rating } = request.body;
    const userId: string | undefined = response.locals.viewerId;
    const author = userId ?? await this.userService.getGuestId();
    try {
      const comment = await this.commentService.create({ text, rating, offer: offerId, author });
      this.created(response, CommentResponse.fromComment(comment));
    } catch (error) {
      if (error instanceof OfferServiceError && error.code === 'not-found') {
        throw new HttpError(StatusCodes.NOT_FOUND, error.message);
      }

      throw error;
    }
  }
}
