import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";
import { COMPONENT_TYPES, type ComponentType } from "../curriculum.constants";

export class SubjectDto {
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 \-_./]*$/, { message: "code may only contain letters, numbers, spaces and - _ / ." })
  code!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @IsArray()
  @ArrayMinSize(1, { message: "Choose at least one component." })
  @ArrayUnique()
  @IsIn(COMPONENT_TYPES, { each: true })
  components!: ComponentType[];
}

// Needs ValidationPipe({ whitelist: true, transform: true }) in main.ts
export class BulkSubjectsDto {
  @IsArray()
  @ArrayMinSize(1, { message: "Add at least one subject." })
  @ArrayMaxSize(100, { message: "Add at most 100 subjects at a time." })
  @ValidateNested({ each: true })
  @Type(() => SubjectDto)
  subjects!: SubjectDto[];
}