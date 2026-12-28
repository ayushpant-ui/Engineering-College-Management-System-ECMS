import { Transform, Type } from "class-transformer";
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from "class-validator";
import { EXAM_TYPES, MAX_SEMESTER, MIN_SEMESTER, type ExamTypeValue } from "./exams.constants";

// Query string filters, e.g. GET /admin/exams?departmentId=1&semester=4&isPublished=true
export class ListExamsQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() examPeriodId?: number;
  @IsOptional() @Type(() => Number) @IsInt() departmentId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(MIN_SEMESTER) @Max(MAX_SEMESTER) semester?: number;
  @IsOptional() @IsIn(EXAM_TYPES) examType?: ExamTypeValue;

  @IsOptional()
  @Transform(({ value }) => (value === "true" || value === true ? true : value === "false" || value === false ? false : value))
  @IsBoolean()
  isPublished?: boolean;
}