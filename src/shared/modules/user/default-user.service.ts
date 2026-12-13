import { randomBytes, timingSafeEqual } from 'node:crypto';
import { isObjectIdOrHexString, Types, type Model } from 'mongoose';
import { inject, injectable } from 'inversify';
import { hashPassword } from '../../helpers/hash-password.js';
import { Component } from '../../types/component.js';
import type { CreateUserDto } from './create-user.dto.js';
import type { LoginUserDto } from './login-user.dto.js';
import type { UserDocument, UserEntity } from './user.entity.js';
import type { UserService } from './user-service.interface.js';

// Общий профиль для запросов без токена на учебном этапе 7.7.
const GUEST_ID = '000000000000000000000001';

@injectable()
export class DefaultUserService implements UserService {
  constructor(
    @inject(Component.UserModel)
    private readonly userModel: Model<UserEntity>,
  ) {}

  public async create(data: CreateUserDto, salt: string): Promise<UserDocument> {
    await this.userModel.init();
    const password = await hashPassword(data.password, salt);

    return this.userModel.create({
      name: data.name,
      email: data.email.trim().toLowerCase(),
      avatarUrl: data.avatarUrl,
      password,
      type: data.type,
      favoriteOffers: [],
    });
  }

  public async findById(id: string): Promise<UserDocument | null> {
    if (!isObjectIdOrHexString(id)) {
      return null;
    }

    return this.userModel.findById(id).exec();
  }

  public async updateAvatar(id: string, avatarUrl: string): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(
      id,
      { $set: { avatarUrl } },
      { new: true },
    ).exec();
  }

  public async getGuestId(): Promise<string> {
    if (!await this.findById(GUEST_ID)) {
      await this.userModel.updateOne({ _id: GUEST_ID }, {
        $setOnInsert: {
          name: 'Гость',
          email: `guest-${randomBytes(8).toString('hex')}@six-cities.invalid`,
          password: randomBytes(64).toString('hex'),
          type: 'regular',
        },
      }, { upsert: true }).exec();
    }

    return GUEST_ID;
  }

  public async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.trim().toLowerCase() }).exec();
  }

  public async verifyCredentials({ email, password }: LoginUserDto, salt: string): Promise<UserDocument | null> {
    const user = await this.userModel.findOne({
      email: email.trim().toLowerCase(),
      _id: { $ne: GUEST_ID },
    }).select('+password').exec();
    const actual = Buffer.from(await hashPassword(password, salt), 'hex');
    const expected = user ? Buffer.from(user.password, 'hex') : Buffer.alloc(actual.length);
    const matches = expected.length === actual.length && timingSafeEqual(actual, expected);

    return user && matches ? this.findById(user._id.toString()) : null;
  }

  public async addFavoriteOffer(userId: string, offerId: string): Promise<UserDocument | null> {
    if (!isObjectIdOrHexString(userId) || !isObjectIdOrHexString(offerId)) {
      return null;
    }

    return this.userModel.findByIdAndUpdate(
      userId,
      { $addToSet: { favoriteOffers: new Types.ObjectId(offerId) } },
      { new: true },
    ).exec();
  }

  public async removeFavoriteOffer(userId: string, offerId: string): Promise<UserDocument | null> {
    if (!isObjectIdOrHexString(userId) || !isObjectIdOrHexString(offerId)) {
      return null;
    }

    return this.userModel.findByIdAndUpdate(
      userId,
      { $pull: { favoriteOffers: new Types.ObjectId(offerId) } },
      { new: true },
    ).exec();
  }

  public async removeOfferFromFavorites(offerId: string): Promise<void> {
    await this.userModel.updateMany(
      { favoriteOffers: new Types.ObjectId(offerId) },
      { $pull: { favoriteOffers: new Types.ObjectId(offerId) } },
    ).exec();
  }
}
