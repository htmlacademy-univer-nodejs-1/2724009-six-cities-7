import { Expose, plainToInstance } from 'class-transformer';
import type { City } from '../../../types/city.type.js';
import type { HousingType } from '../../../types/housing-type.type.js';
import type { OfferDocument } from './offer.entity.js';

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
