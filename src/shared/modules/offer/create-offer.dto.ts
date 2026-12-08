import { IsISO8601, Matches } from 'class-validator';
import type { Offer } from '../../../types/offer.type.js';
import { OfferFieldsDto } from './offer-fields.dto.js';

export type CreateOfferDto = Omit<Offer, 'author' | 'rating' | 'commentCount' | 'isFavorite'> & {
  author: string;
};

export class CreateOfferRequestDto extends OfferFieldsDto {
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/)
  public publishedAt!: string;
}
