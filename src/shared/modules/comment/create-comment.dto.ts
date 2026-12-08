import { IsNumber, Length, Max, Min } from 'class-validator';

export class CreateCommentRequestDto {
  @Length(5, 1024)
  public text!: string;

  @IsNumber()
  @Min(1)
  @Max(5)
  public rating!: number;
}

export type CreateCommentDto = CreateCommentRequestDto & {
  author: string;
  offer: string;
};
