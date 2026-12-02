import { Expose, plainToInstance, Type } from 'class-transformer';
import type { Amenity } from '../../../types/amenity.type.js';
import { UserResponse, type UserResponseSource } from '../user/user.response.js';
import type { OfferDocument, OfferEntity } from './offer.entity.js';
import { OfferPreviewResponse } from './offer-preview.response.js';

type OfferWithAuthor = Omit<OfferEntity, 'author'> & { author: UserResponseSource | null };

class LocationResponse {
  @Expose()
  public latitude!: number;

  @Expose()
  public longitude!: number;
}

export class OfferResponse extends OfferPreviewResponse {
  @Expose()
  public description!: string;

  @Expose()
  public images!: string[];

  @Expose()
  public roomCount!: number;

  @Expose()
  public guestCount!: number;

  @Expose()
  public amenities!: Amenity[];

  @Expose()
  @Type(() => LocationResponse)
  public location!: LocationResponse;

  @Expose()
  @Type(() => UserResponse)
  public author!: UserResponse;

  public static fromOffer(offer: OfferDocument): OfferResponse {
    const data = offer.toObject<OfferWithAuthor>();

    if (!data.author) {
      throw new Error('В базе отсутствует автор предложения');
    }

    return plainToInstance(OfferResponse, {
      ...data,
      id: offer._id.toString(),
      author: UserResponse.fromUser(data.author),
    }, { excludeExtraneousValues: true });
  }
}
