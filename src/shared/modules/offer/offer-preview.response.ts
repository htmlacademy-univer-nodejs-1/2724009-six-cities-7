import { Expose, plainToInstance, Transform } from 'class-transformer';
import type { City } from '../../../types/city.type.js';
import type { HousingType } from '../../../types/housing-type.type.js';
import { DEFAULT_OFFER_RATING, type OfferDocument } from './offer.entity.js';

export class OfferPreviewResponse {
  @Expose()
  public id!: string;

  @Expose()
  public title!: string;

  @Expose()
  public price!: number;

  @Expose()
  public type!: HousingType;

  @Expose()
  public isFavorite!: boolean;

  @Expose()
  public publishedAt!: Date;

  @Expose()
  public city!: City;

  @Expose()
  public previewImage!: string;

  @Expose()
  public isPremium!: boolean;

  @Expose()
  @Transform(({ value }) => value === 0 ? DEFAULT_OFFER_RATING : value, { toClassOnly: true })
  public rating!: number;

  @Expose()
  public commentCount!: number;

  public static fromOffers(offers: OfferDocument[]): OfferPreviewResponse[] {
    return plainToInstance(OfferPreviewResponse, offers.map((offer) => ({
      ...offer.toObject(),
      id: offer._id.toString(),
    })), { excludeExtraneousValues: true });
  }
}
