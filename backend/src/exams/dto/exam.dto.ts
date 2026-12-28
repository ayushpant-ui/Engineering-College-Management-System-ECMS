import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { EXAM_TYPES, MAX_SEMESTER, MIN_SEMESTER, type ExamTypeValue } from "./exams.constants";

export class CreateExamDto {
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @IsInt()
  @Min(MIN_SEMESTER)
  @Max(MAX_SEMESTER)
  semester!: number;

  @IsIn(EXAM_TYPES)
  examType!: ExamTypeValue;

  @IsInt()
  @Min(1)
  examPeriodId!: number;

  @IsInt()
  @Min(1)
  departmentId!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  fee!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  backPaperFee!: number;

  // "2026-12-24" (read as Nepal time) or a full ISO date-time
  @IsDateString()
  formOpensAt!: string;

  @IsDateString()
  formClosesAt!: string;

  @IsDateString()
  examStartsAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  center?: string;
}

// Same rules as CreateExamDto, but every field is optional (PATCH)
export class UpdateExamDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(150) name?: string;
  @IsOptional() @IsInt() @Min(MIN_SEMESTER) @Max(MAX_SEMESTER) semester?: number;
  @IsOptional() @IsIn(EXAM_TYPES) examType?: ExamTypeValue;
  @IsOptional() @IsInt() @Min(1) examPeriodId?: number;
  @IsOptional() @IsInt() @Min(1) departmentId?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000) fee?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1_000_000) backPaperFee?: number;
  @IsOptional() @IsDateString() formOpensAt?: string;
  @IsOptional() @IsDateString() formClosesAt?: string;
  @IsOptional() @IsDateString() examStartsAt?: string;
  @IsOptional() @IsString() @MaxLength(200) center?: string;
}