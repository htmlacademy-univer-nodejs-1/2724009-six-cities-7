import { IsIn, Length } from 'class-validator';
import { USER_TYPES, type User } from '../../../types/user.type.js';
import { LoginUserDto } from './login-user.dto.js';

export type CreateUserDto = User;

export class CreateUserRequestDto extends LoginUserDto {
  @Length(1, 15)
  public name!: string;

  @IsIn(USER_TYPES)
  public type!: User['type'];
}
