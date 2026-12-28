import { IsDateString, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class ExamPeriodDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}