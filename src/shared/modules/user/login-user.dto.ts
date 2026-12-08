import { Transform } from 'class-transformer';
import { IsEmail, Length } from 'class-validator';

export class LoginUserDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  public email!: string;

  @Length(6, 12)
  public password!: string;
}
