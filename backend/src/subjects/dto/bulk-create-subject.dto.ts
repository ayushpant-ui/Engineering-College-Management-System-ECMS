import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';

import { CreateSubjectDto } from './create-subject-dto';

export class BulkCreateSubjectDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSubjectDto)
  subjects!: CreateSubjectDto[];
}