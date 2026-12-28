import type { MockServerData, Offer } from '../../../types/index.js';
import { OFFER_LIMITS, RATING_LIMITS } from '../../../types/validation-limits.js';
import { offerToTsv } from '../../helpers/index.js';
import { parseOffer } from '../file-reader/index.js';

const REQUIRED_ARRAYS = ['titles', 'descriptions', 'cities', 'housingTypes', 'amenities', 'images', 'authors'];
const SAMPLE_IMAGE = 'img/apartment-01.jpg';
const SAMPLE_OFFER: Offer = {
  title: 'Уютная квартира',
  description: 'Квартира в центре города рядом с парком.',
  publishedAt: new Date('2026-01-01T00:00:00.000Z'),
  city: 'Paris',
  previewImage: SAMPLE_IMAGE,
  images: Array<string>(OFFER_LIMITS.imageCount).fill(SAMPLE_IMAGE),
  isPremium: false,
  isFavorite: false,
  rating: RATING_LIMITS.min,
  type: 'apartment',
  roomCount: OFFER_LIMITS.roomCount.min,
  guestCount: OFFER_LIMITS.guestCount.min,
  price: OFFER_LIMITS.price.min,
  amenities: ['Fridge'],
  author: { name: 'Alex', email: 'alex@example.test', password: 'example', type: 'regular' },
  commentCount: 0,
  location: { latitude: 48.85661, longitude: 2.351499 },
};

function validateFields(fields: Partial<Offer>): void {
  parseOffer(offerToTsv({ ...SAMPLE_OFFER, ...fields }));
}

function validateTextValues<Value extends string>(
  values: Value[],
  getFields: (value: Value) => Partial<Offer>,
): void {
  for (const value of values) {
    if (typeof value !== 'string') {
      throw new Error('Названия, описания, типы жилья, удобства и пути к изображениям должны быть строками');
    }

    validateFields(getFields(value));
  }
}

export function parseMockServerData(value: unknown): MockServerData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Сервер должен вернуть объект с заготовками');
  }

  const fields = value as Record<string, unknown>;
  for (const key of REQUIRED_ARRAYS) {
    const items = fields[key];

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error(`Заготовки: поле ${key} должно быть непустым массивом`);
    }
  }

  const data = value as MockServerData;
  if (data.images.length < OFFER_LIMITS.imageCount) {
    throw new Error(`Для генерации предложения нужно минимум ${OFFER_LIMITS.imageCount} фотографий`);
  }

  validateTextValues(data.titles, (title) => ({ title }));
  validateTextValues(data.descriptions, (description) => ({ description }));
  validateTextValues(data.housingTypes, (type) => ({ type }));
  validateTextValues(data.amenities, (amenity) => ({ amenities: [amenity] }));
  const otherImages = SAMPLE_OFFER.images.slice(1);
  validateTextValues(data.images, (image) => ({ previewImage: image, images: [image, ...otherImages] }));

  for (const city of data.cities) {
    if (typeof city !== 'object' || city === null || typeof city.name !== 'string'
      || typeof city.location !== 'object' || city.location === null
      || typeof city.location.latitude !== 'number' || typeof city.location.longitude !== 'number') {
      throw new Error('Город должен содержать название и числовые координаты');
    }

    validateFields({ city: city.name, location: city.location });
  }

  const emails = new Set<string>();
  for (const author of data.authors) {
    if (typeof author !== 'object' || author === null
      || typeof author.name !== 'string' || typeof author.email !== 'string'
      || typeof author.password !== 'string' || typeof author.type !== 'string'
      || (author.avatarUrl !== undefined && typeof author.avatarUrl !== 'string')) {
      throw new Error('Автор должен содержать строковые имя, email, пароль и тип; аватар необязателен');
    }
    if (emails.has(author.email)) {
      throw new Error('Email авторов в заготовках должны быть уникальными');
    }

    validateFields({ author });
    emails.add(author.email);
  }

  return data;
}
