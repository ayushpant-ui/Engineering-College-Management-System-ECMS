import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { AdminAuthModule } from "@/adminauth/adminauth.module"; // must export AdminGuard + JwtModule
import { CurriculaController } from "./curricula.controller";
import { CurriculaService } from "./curricula.service";
import { CurriculumSubjectsController } from "./curriculum-subjects.controller";
import { AcademicYearsController, DepartmentsController } from "./lookups.controller";
import { LookupsService } from "./lookups.service";
import { SubjectsController } from "../subjects/subjects.controller";
import { SubjectsService } from "../subjects/subjects.service";

@Module({
  imports: [PrismaModule, AdminAuthModule],
  controllers: [
    DepartmentsController,
    AcademicYearsController,
    SubjectsController,
    CurriculaController,
    CurriculumSubjectsController,
  ],
  providers: [SubjectsService, CurriculaService, LookupsService],
  // Exams, admit cards and results inject CurriculaService to find a student's semester subjects
  exports: [CurriculaService, SubjectsService],
})

export class CurriculumModule {}