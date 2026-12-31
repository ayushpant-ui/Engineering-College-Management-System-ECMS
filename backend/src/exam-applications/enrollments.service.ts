import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { CurriculaService } from "@/curricula/curricula.service";
import { isUniqueViolation } from "@/exams/dto/exams.constants";
import { PrismaService } from "../../prisma/prisma.service";
import { formatSymbolNumber, symbolSequence } from "./applications.constants";

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly curricula: CurriculaService
  ) {}

  /**
   * The subjects a student will sit for an application:
   *  - REGULAR exam: every subject of the exam's semester in the student's curriculum, plus any back papers
   *  - BACKLOG exam: only the back papers they chose
   */
  async subjectIdsFor(application: {
    exam: { examType: string; semester: number };
    student: { departmentId: number; admissionYearId: number };
    backPapers: { subjectId: number }[];
  }) {
    const ids = new Set<number>(application.backPapers.map((b) => b.subjectId));

    if (application.exam.examType === "REGULAR") {
      try {
        const { items } = await this.curricula.getSemesterSubjects(
          application.student.departmentId,
          application.student.admissionYearId,
          application.exam.semester
        );
        items.forEach((item) => ids.add(item.subject.id));
      } catch (e) {
        // "No curriculum is assigned to this department and admission year."
        if (e instanceof NotFoundException) throw new BadRequestException(e.message);
        throw e;
      }
    }
    return [...ids];
  }

  /**
   * Enrolls the student in the exam, with a symbol number and an empty result row per subject.
   * An application becomes an enrollment once it is APPROVED and PAID, so call this after either event
   * (the admin approving it, or a payment completing). It is safe to call any number of times.
   * Returns null while the application isn't ready yet.
   */
  async ensureEnrollment(applicationId: string) {
    const application = await this.prisma.examApplication.findUnique({
      where: { id: applicationId },
      include: {
        exam: true,
        student: true,
        backPapers: true,
        payments: { select: { status: true } },
        enrollment: true,
      },
    });
    if (!application) throw new NotFoundException("Application not found.");

    if (application.enrollment) return application.enrollment;
    if (application.status !== "APPROVED") return null;
    if (!application.payments.some((p) => p.status === "COMPLETE")) return null;

    const subjectIds = await this.subjectIdsFor(application);
    if (subjectIds.length === 0) throw new BadRequestException("This application has no subjects to sit.");

    // Two approvals at the same moment could pick the same symbol number: the unique key rejects one, so retry
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const symbolNumber = await this.nextSymbolNumber(tx, application.exam);
          return tx.examEnrollment.create({
            data: {
              studentId: application.studentId,
              examId: application.examId,
              applicationId: application.id,
              symbolNumber,
              results: { create: subjectIds.map((subjectId) => ({ subjectId })) },
            },
          });
        });
      } catch (e) {
        if (!isUniqueViolation(e)) throw e;
        const created = await this.prisma.examEnrollment.findUnique({ where: { applicationId } });
        if (created) return created; // another request already enrolled the student
        if (attempt === 5) throw e;
      }
    }
    return null;
  }

  private async nextSymbolNumber(tx: Prisma.TransactionClient, exam: { id: number; examStartsAt: Date }) {
    const existing = await tx.examEnrollment.findMany({
      where: { examId: exam.id, symbolNumber: { not: null } },
      select: { symbolNumber: true },
    });
    const last = existing.reduce((max, e) => Math.max(max, symbolSequence(e.symbolNumber)), 0);
    return formatSymbolNumber(exam.examStartsAt.getUTCFullYear(), last + 1);
  }
}