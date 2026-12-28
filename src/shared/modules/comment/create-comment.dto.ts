import { IsNumber, Length, Max, Min } from 'class-validator';
import { COMMENT_LIMITS, RATING_LIMITS } from '../../../types/validation-limits.js';

export class CreateCommentRequestDto {
  @Length(COMMENT_LIMITS.textLength.min, COMMENT_LIMITS.textLength.max)
  public text!: string;

  @IsNumber()
  @Min(RATING_LIMITS.min)
  @Max(RATING_LIMITS.max)
  public rating!: number;
}

export type CreateCommentDto = CreateCommentRequestDto & {
  author: string;
  offer: string;
};
