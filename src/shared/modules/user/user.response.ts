import { Expose, plainToInstance } from 'class-transformer';
import type { Types } from 'mongoose';
import type { User } from '../../../types/user.type.js';

export type UserResponseSource = Pick<User, 'name' | 'email' | 'avatarUrl' | 'type'> & { _id: Types.ObjectId };

export class UserResponse {
  @Expose()
  public id!: string;

  @Expose()
  public name!: string;

  @Expose()
  public email!: string;

  @Expose()
  public avatarUrl!: string;

  @Expose()
  public type!: User['type'];

  public static fromUser(user: UserResponseSource): UserResponse {
    return plainToInstance(UserResponse, {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || '/img/avatar.svg',
      type: user.type,
    }, { excludeExtraneousValues: true });
  }
}
