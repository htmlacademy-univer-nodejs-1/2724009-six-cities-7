import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDefined, IsIn, IsInt,
  IsNumber, IsObject, IsString, Length, Matches, Max, Min, ValidateNested,
} from 'class-validator';
import { AMENITIES, type Amenity } from '../../../types/amenity.type.js';
import { CITIES, type City } from '../../../types/city.type.js';
import { HOUSING_TYPES, type HousingType } from '../../../types/housing-type.type.js';

class LocationDto {
  @IsDefined()
  @IsNumber()
  @Min(-90)
  @Max(90)
  public latitude!: number;

  @IsDefined()
  @IsNumber()
  @Min(-180)
  @Max(180)
  public longitude!: number;
}

export class OfferFieldsDto {
  @Length(10, 100)
  public title!: string;

  @Length(20, 1024)
  public description!: string;

  @IsIn(CITIES)
  public city!: City;

  @IsString()
  @Matches(/\S/)
  public previewImage!: string;

  @IsArray()
  @ArrayMinSize(6)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  public images!: string[];

  @IsBoolean()
  public isPremium!: boolean;

  @IsIn(HOUSING_TYPES)
  public type!: HousingType;

  @IsInt()
  @Min(1)
  @Max(8)
  public roomCount!: number;

  @IsInt()
  @Min(1)
  @Max(10)
  public guestCount!: number;

  @IsNumber()
  @Min(100)
  @Max(100000)
  public price!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(AMENITIES, { each: true })
  public amenities!: Amenity[];

  @IsObject()
  @ValidateNested()
  @Type(() => LocationDto)
  public location!: LocationDto;
}
