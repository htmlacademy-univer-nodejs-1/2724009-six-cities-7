import { IsIn, Length } from 'class-validator';
import { USER_TYPES, type User } from '../../../types/user.type.js';
import { USER_LIMITS } from '../../../types/validation-limits.js';
import { LoginUserDto } from './login-user.dto.js';

export type CreateUserDto = User;

export class CreateUserRequestDto extends LoginUserDto {
  @Length(USER_LIMITS.nameLength.min, USER_LIMITS.nameLength.max)
  public name!: string;

  @IsIn(USER_TYPES)
  public type!: User['type'];
}
