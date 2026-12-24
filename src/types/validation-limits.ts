export const OFFER_LIMITS = {
  titleLength: { min: 10, max: 100 },
  descriptionLength: { min: 20, max: 1024 },
  imageCount: 6,
  roomCount: { min: 1, max: 8, integer: true },
  guestCount: { min: 1, max: 10, integer: true },
  price: { min: 100, max: 100000 },
  minAmenities: 1,
  ratingDecimalPlaces: 1,
} as const;

export const LOCATION_LIMITS = {
  latitude: { min: -90, max: 90 },
  longitude: { min: -180, max: 180 },
} as const;

export const USER_LIMITS = {
  nameLength: { min: 1, max: 15 },
  passwordLength: { min: 6, max: 12 },
} as const;

export const COMMENT_LIMITS = {
  textLength: { min: 5, max: 1024 },
} as const;

export const RATING_LIMITS = { min: 1, max: 5 } as const;
