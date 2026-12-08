import { Expose, plainToInstance, Type } from 'class-transformer';
import { UserResponse, type UserResponseSource } from '../user/user.response.js';
import type { CommentDocument, CommentEntity } from './comment.entity.js';

type CommentWithAuthor = Omit<CommentEntity, 'author'> & { author: UserResponseSource | null };

export class CommentResponse {
  @Expose()
  public id!: string;

  @Expose()
  public text!: string;

  @Expose()
  public publishedAt!: Date;

  @Expose()
  public rating!: number;

  @Expose()
  @Type(() => UserResponse)
  public author!: UserResponse;

  public static fromComment(comment: CommentDocument): CommentResponse {
    const data = comment.toObject<CommentWithAuthor>();
    if (!data.author) {
      throw new Error('В базе отсутствует автор комментария');
    }

    return plainToInstance(CommentResponse, {
      id: comment._id.toString(),
      text: data.text,
      publishedAt: data.publishedAt,
      rating: data.rating,
      author: UserResponse.fromUser(data.author),
    }, { excludeExtraneousValues: true });
  }
}
