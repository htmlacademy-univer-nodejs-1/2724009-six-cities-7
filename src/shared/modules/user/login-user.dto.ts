import { Transform } from 'class-transformer';
import { IsEmail, Length } from 'class-validator';
import { USER_LIMITS } from '../../../types/validation-limits.js';

export class LoginUserDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  public email!: string;

  @Length(USER_LIMITS.passwordLength.min, USER_LIMITS.passwordLength.max)
  public password!: string;
}
