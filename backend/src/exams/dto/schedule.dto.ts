import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

export class ScheduleItemDto {
  @IsInt()
  @Min(1)
  subjectId!: number;

  // Full date-time, e.g. "2026-12-24T10:00:00+05:45"
  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  room?: string;
}

// Replaces the whole timetable. An empty list clears it.
// Needs ValidationPipe({ whitelist: true, transform: true }) in main.ts
export class SetScheduleDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ScheduleItemDto)
  items!: ScheduleItemDto[];
}