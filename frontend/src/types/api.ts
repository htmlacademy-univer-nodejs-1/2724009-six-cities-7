import type { CityName, Location, NewOffer, OfferCard, User } from './types';

export type ApiUser = Omit<User, 'isPro'> & {
  id: string;
  type: 'regular' | 'pro';
};

export type ApiLogin = {
  token: string;
  user: ApiUser;
};

export type ApiOfferPreview = Omit<OfferCard, 'city'> & {
  city: CityName;
};

export type ApiOffer = ApiOfferPreview & {
  location: Location;
  description: string;
  images: string[];
  roomCount: number;
  guestCount: number;
  amenities: string[];
  author: ApiUser;
};

export type ApiOfferInput = Omit<NewOffer, 'city' | 'bedrooms' | 'maxAdults' | 'goods'> & {
  city: CityName;
  roomCount: number;
  guestCount: number;
  amenities: string[];
};

export type ApiComment = {
  id: string;
  text: string;
  publishedAt: string;
  rating: number;
  author: ApiUser;
};
