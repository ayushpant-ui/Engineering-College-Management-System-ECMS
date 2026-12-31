import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { PHONE_PATTERN } from "../applications.constants";

export class SubmitApplicationDto {
  @IsString()
  @Matches(PHONE_PATTERN, { message: "phone must be a 10-digit mobile number" })
  phone!: string;

  // Subjects the student wants to re-sit. Leave empty for none.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  backPaperSubjectIds: number[] = [];
}

// A rejected or still-pending form is corrected with the same fields
export class UpdateApplicationDto extends SubmitApplicationDto {}

export class RejectApplicationDto {
  @IsString()
  @MinLength(3, { message: "Please give the student a reason." })
  @MaxLength(500)
  remark!: string;
}

export class BulkApproveDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  ids!: string[];
}