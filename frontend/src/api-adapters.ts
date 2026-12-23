import { BACKEND_URL } from './api';
import { CityLocation } from './const';
import type { ApiComment, ApiOffer, ApiOfferInput, ApiOfferPreview, ApiUser } from './types/api';
import type { Comment, NewOffer, Offer, OfferCard, User } from './types/types';

const resolveImage = (image: string) => new URL(image, new URL('/', BACKEND_URL)).href;

const adaptUser = ({ name, email, type, avatarUrl }: ApiUser): User => ({
  name,
  email,
  isPro: type === 'pro',
  avatarUrl: resolveImage(avatarUrl),
});

export const adaptOfferPreview = (data: ApiOfferPreview): OfferCard => ({
  id: data.id,
  title: data.title,
  price: data.price,
  rating: data.rating,
  type: data.type,
  city: { name: data.city, location: CityLocation[data.city] },
  location: data.location,
  isPremium: data.isPremium,
  isFavorite: data.isFavorite,
  previewImage: resolveImage(data.previewImage),
});

export const adaptOffer = (data: ApiOffer): Offer => ({
  ...adaptOfferPreview(data),
  location: data.location,
  description: data.description,
  images: data.images.map(resolveImage),
  bedrooms: data.roomCount,
  maxAdults: data.guestCount,
  goods: data.amenities,
  host: adaptUser(data.author),
});

export const serializeOffer = (data: NewOffer): ApiOfferInput => ({
  title: data.title,
  description: data.description,
  city: data.city.name,
  location: data.location,
  previewImage: data.previewImage,
  images: data.images,
  type: data.type,
  price: data.price,
  isPremium: data.isPremium,
  roomCount: data.bedrooms,
  guestCount: data.maxAdults,
  amenities: data.goods,
});

export const adaptComment = (data: ApiComment): Comment => ({
  id: data.id,
  comment: data.text,
  rating: data.rating,
  date: data.publishedAt,
  user: adaptUser(data.author),
});
