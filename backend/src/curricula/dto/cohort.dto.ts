import { IsInt, Min } from "class-validator";

// "Students of <department> admitted in <academic year> follow <curriculum>"
export class AssignCohortCurriculumDto {
  @IsInt()
  @Min(1)
  departmentId!: number;

  @IsInt()
  @Min(1)
  academicYearId!: number;

  @IsInt()
  @Min(1)
  curriculumId!: number;
}