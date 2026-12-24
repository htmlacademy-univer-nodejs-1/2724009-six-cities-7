import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDefined, IsIn, IsInt,
  IsNumber, IsObject, IsString, Length, Matches, Max, Min, ValidateNested,
} from 'class-validator';
import { AMENITIES, type Amenity } from '../../../types/amenity.type.js';
import { CITIES, type City } from '../../../types/city.type.js';
import { HOUSING_TYPES, type HousingType } from '../../../types/housing-type.type.js';
import { LOCATION_LIMITS, OFFER_LIMITS } from '../../../types/validation-limits.js';

class LocationDto {
  @IsDefined()
  @IsNumber()
  @Min(LOCATION_LIMITS.latitude.min)
  @Max(LOCATION_LIMITS.latitude.max)
  public latitude!: number;

  @IsDefined()
  @IsNumber()
  @Min(LOCATION_LIMITS.longitude.min)
  @Max(LOCATION_LIMITS.longitude.max)
  public longitude!: number;
}

export class OfferFieldsDto {
  @Length(OFFER_LIMITS.titleLength.min, OFFER_LIMITS.titleLength.max)
  public title!: string;

  @Length(OFFER_LIMITS.descriptionLength.min, OFFER_LIMITS.descriptionLength.max)
  public description!: string;

  @IsIn(CITIES)
  public city!: City;

  @IsString()
  @Matches(/\S/)
  public previewImage!: string;

  @IsArray()
  @ArrayMinSize(OFFER_LIMITS.imageCount)
  @ArrayMaxSize(OFFER_LIMITS.imageCount)
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  public images!: string[];

  @IsBoolean()
  public isPremium!: boolean;

  @IsIn(HOUSING_TYPES)
  public type!: HousingType;

  @IsInt()
  @Min(OFFER_LIMITS.roomCount.min)
  @Max(OFFER_LIMITS.roomCount.max)
  public roomCount!: number;

  @IsInt()
  @Min(OFFER_LIMITS.guestCount.min)
  @Max(OFFER_LIMITS.guestCount.max)
  public guestCount!: number;

  @IsNumber()
  @Min(OFFER_LIMITS.price.min)
  @Max(OFFER_LIMITS.price.max)
  public price!: number;

  @IsArray()
  @ArrayMinSize(OFFER_LIMITS.minAmenities)
  @ArrayUnique()
  @IsIn(AMENITIES, { each: true })
  public amenities!: Amenity[];

  @IsObject()
  @ValidateNested()
  @Type(() => LocationDto)
  public location!: LocationDto;
}
