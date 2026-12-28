import { AMENITIES } from '../../../types/amenity.type.js';
import { CITIES } from '../../../types/city.type.js';
import { HOUSING_TYPES } from '../../../types/housing-type.type.js';
import type { Offer } from '../../../types/offer.type.js';
import { USER_TYPES } from '../../../types/user.type.js';
import { LOCATION_LIMITS, OFFER_LIMITS, RATING_LIMITS, USER_LIMITS } from '../../../types/validation-limits.js';

const TSV_COLUMN_COUNT = 21;
const RATING_SCALE = 10 ** OFFER_LIMITS.ratingDecimalPlaces;

type Limits = {
  min: number;
  max: number;
  integer?: boolean;
};

function parseText(value: string, field: string, limits: Limits): string {
  const text = value.trim();

  if (text.length < limits.min || text.length > limits.max) {
    throw new Error(`${field}: длина должна быть от ${limits.min} до ${limits.max} символов`);
  }

  return text;
}

function parseNumber(value: string, field: string, limits: Limits): number {
  const number = Number(value);

  if (!value.trim() || !Number.isFinite(number) || number < limits.min || number > limits.max) {
    throw new Error(`${field}: ожидается число от ${limits.min} до ${limits.max}`);
  }

  if (limits.integer && !Number.isInteger(number)) {
    throw new Error(`${field}: ожидается целое число`);
  }

  return number;
}

function parseBoolean(value: string, field: string): boolean {
  if (value !== 'true' && value !== 'false') {
    throw new Error(`${field}: ожидается true или false`);
  }

  return value === 'true';
}

function parseChoice<T extends string>(value: string, allowed: readonly T[], field: string): T {
  const choice = allowed.find((item) => item === value);

  if (choice === undefined) {
    throw new Error(`${field}: недопустимое значение «${value}»`);
  }

  return choice;
}

function parseDate(value: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Дата публикации: недопустимая дата');
  }

  return date;
}

function parseImages(value: string): string[] {
  const images = value.split(';').map((image) => image.trim());
  if (images.length !== OFFER_LIMITS.imageCount || images.some((image) => !image)) {
    throw new Error(`Фотографии: требуется ровно ${OFFER_LIMITS.imageCount} непустых путей`);
  }

  return images;
}

function parseRating(value: string): number {
  const rating = parseNumber(value, 'Рейтинг', RATING_LIMITS);
  if (!Number.isInteger(rating * RATING_SCALE)) {
    throw new Error('Рейтинг: допускается не более одного знака после точки');
  }

  return rating;
}

export function parseOffer(line: string): Offer {
  const fields = line.replace(/^\uFEFF/, '').replace(/\r$/, '').split('\t');

  if (fields.length !== TSV_COLUMN_COUNT) {
    throw new Error(`Ожидается ${TSV_COLUMN_COUNT} поле, разделённое табуляцией; получено ${fields.length}`);
  }

  const [
    title, description, date, city, previewImage, imageList,
    isPremium, isFavorite, rating, housingType, roomCount, guestCount,
    price, amenityList, name, email, avatarUrl, password, userType,
    latitude, longitude,
  ] = fields;

  const publishedAt = parseDate(date);
  const images = parseImages(imageList);

  if (!previewImage.trim()) {
    throw new Error('Превью изображения: путь не должен быть пустым');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Email автора: недопустимый адрес');
  }

  if (avatarUrl && !/\.(jpg|png)([?#].*)?$/i.test(avatarUrl)) {
    throw new Error('Аватар автора: требуется изображение .jpg или .png');
  }

  const parsedRating = parseRating(rating);

  return {
    title: parseText(title, 'Название', OFFER_LIMITS.titleLength),
    description: parseText(description, 'Описание', OFFER_LIMITS.descriptionLength),
    publishedAt,
    city: parseChoice(city, CITIES, 'Город'),
    previewImage: previewImage.trim(),
    images,
    isPremium: parseBoolean(isPremium, 'Премиум'),
    isFavorite: parseBoolean(isFavorite, 'Избранное'),
    rating: parsedRating,
    type: parseChoice(housingType, HOUSING_TYPES, 'Тип жилья'),
    roomCount: parseNumber(roomCount, 'Количество комнат', OFFER_LIMITS.roomCount),
    guestCount: parseNumber(guestCount, 'Количество гостей', OFFER_LIMITS.guestCount),
    price: parseNumber(price, 'Стоимость аренды', OFFER_LIMITS.price),
    amenities: amenityList.split(';').map((amenity) => parseChoice(amenity.trim(), AMENITIES, 'Удобства')),
    author: {
      name: parseText(name, 'Имя автора', USER_LIMITS.nameLength),
      email,
      avatarUrl: avatarUrl || undefined,
      password: parseText(password, 'Пароль автора', USER_LIMITS.passwordLength),
      type: parseChoice(userType, USER_TYPES, 'Тип пользователя'),
    },
    commentCount: 0,
    location: {
      latitude: parseNumber(latitude, 'Широта', LOCATION_LIMITS.latitude),
      longitude: parseNumber(longitude, 'Долгота', LOCATION_LIMITS.longitude),
    },
  };
}
