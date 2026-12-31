import { Module } from "@nestjs/common";
import { AdminAuthModule } from "@/adminauth/adminauth.module"; // must export AdminGuard + JwtModule
import { CurriculumModule } from "@/curricula/curricula.module";
import { PrismaModule } from "../../prisma/prisma.module";
import { AdminApplicationsController } from "./admin-applications.controller";
import { ApplicationReviewService } from "./application-review.service";
import { ApplicationsService } from "./applications.service";
import { EnrollmentsService } from "./enrollments.service";
import { StudentApplicationsController } from "./student-applications.controller";

@Module({
  imports: [PrismaModule, AdminAuthModule, CurriculumModule],
  controllers: [StudentApplicationsController, AdminApplicationsController],
  providers: [ApplicationsService, ApplicationReviewService, EnrollmentsService],
  // The payments module calls EnrollmentsService.ensureEnrollment() when a payment completes
  exports: [EnrollmentsService],
})
export class ExamApplicationsModule {}