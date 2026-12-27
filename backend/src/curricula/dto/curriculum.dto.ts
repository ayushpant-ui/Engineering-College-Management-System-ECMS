import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { COMPONENT_TYPES, MAX_SEMESTER, MIN_SEMESTER, type ComponentType } from "../curriculum.constants";

export class UpdateCurriculumDto {
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(30)
  version!: string;
}

export class CreateCurriculumDto extends UpdateCurriculumDto {
  @IsInt()
  @Min(1)
  departmentId!: number;
}

export class CurriculumComponentDto {
  @IsIn(COMPONENT_TYPES)
  type!: ComponentType;

  @IsInt()
  @Min(1)
  @Max(10)
  creditHours!: number;
}

export class UpdateCurriculumSubjectDto {
  @IsArray()
  @ArrayMinSize(1, { message: "Choose at least one component (theory or practical)." })
  @ValidateNested({ each: true })
  @Type(() => CurriculumComponentDto)
  components!: CurriculumComponentDto[];
}

export class AddCurriculumSubjectDto extends UpdateCurriculumSubjectDto {
  @IsInt()
  @Min(1)
  subjectId!: number;

  @IsInt()
  @Min(MIN_SEMESTER)
  @Max(MAX_SEMESTER)
  semester!: number;
}