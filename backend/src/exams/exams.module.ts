import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { AdminAuthModule } from "@/adminauth/adminauth.module"; // must export AdminGuard + JwtModule
import { ExamPeriodsController } from "./exam-periods.controller";
import { ExamPeriodsService } from "./exam-periods.service";
import { ExamsController } from "./exams.controller";
import { ExamsService } from "./exams.service";
import { StudentExamsController } from "./student-exams.controller";

@Module({
  imports: [PrismaModule, AdminAuthModule],
  controllers: [ExamPeriodsController, ExamsController, StudentExamsController],
  providers: [ExamPeriodsService, ExamsService],
  // The exam applications module (next) uses ExamsService to check an exam's form window and fees
  exports: [ExamsService],
})
export class ExamsModule {}