import { getRandomInteger, getRandomItem } from '../../helpers/index.js';
import type { MockServerData, Offer } from '../../../types/index.js';
import { OFFER_LIMITS, RATING_LIMITS } from '../../../types/validation-limits.js';

const RATING_SCALE = 10 ** OFFER_LIMITS.ratingDecimalPlaces;

export class OfferGenerator {
  constructor(private readonly mockData: MockServerData) {}

  public generate(): Offer {
    const city = getRandomItem(this.mockData.cities);
    const images = this.mockData.images.slice(0, OFFER_LIMITS.imageCount);

    if (images.length !== OFFER_LIMITS.imageCount) {
      throw new Error(`Для генерации предложения нужно минимум ${OFFER_LIMITS.imageCount} фотографий`);
    }

    const amenities = this.mockData.amenities.filter(() => getRandomInteger(0, 1) === 1);

    if (amenities.length === 0) {
      amenities.push(getRandomItem(this.mockData.amenities));
    }

    return {
      title: getRandomItem(this.mockData.titles),
      description: getRandomItem(this.mockData.descriptions),
      publishedAt: new Date(),
      city: city.name,
      previewImage: getRandomItem(images),
      images,
      isPremium: getRandomInteger(0, 1) === 1,
      isFavorite: false,
      rating: getRandomInteger(RATING_LIMITS.min * RATING_SCALE, RATING_LIMITS.max * RATING_SCALE) / RATING_SCALE,
      type: getRandomItem(this.mockData.housingTypes),
      roomCount: getRandomInteger(OFFER_LIMITS.roomCount.min, OFFER_LIMITS.roomCount.max),
      guestCount: getRandomInteger(OFFER_LIMITS.guestCount.min, OFFER_LIMITS.guestCount.max),
      price: getRandomInteger(OFFER_LIMITS.price.min, OFFER_LIMITS.price.max),
      amenities,
      author: { ...getRandomItem(this.mockData.authors) },
      commentCount: 0,
      location: { ...city.location },
    };
  }
}
