import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { adminApplicationInclude, toAdminDetail, toAdminRow } from "./application.views";
import { ListApplicationsQueryDto } from "./dto/list-applications.query";
import { EnrollmentsService } from "./enrollments.service";

@Injectable()
export class ApplicationReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentsService
  ) {}

  async listForExam(examId: number, query: ListApplicationsQueryDto) {
    const exam = await this.prisma.exam.findUnique({ where: { id: examId }, select: { id: true, name: true } });
    if (!exam) throw new NotFoundException("Exam not found.");

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.ExamApplicationWhereInput = {
      examId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.paid === true ? { payments: { some: { status: "COMPLETE" } } } : {}),
      ...(query.paid === false ? { payments: { none: { status: "COMPLETE" } } } : {}),
      ...(search
        ? {
            student: {
              OR: [
                { fullName: { contains: search, mode: "insensitive" } },
                { registrationNumber: { contains: search, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    };

    const [items, total, byStatus, paid] = await Promise.all([
      this.prisma.examApplication.findMany({
        where,
        include: adminApplicationInclude,
        orderBy: [{ student: { registrationNumber: "asc" } }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.examApplication.count({ where }),
      this.prisma.examApplication.groupBy({ by: ["status"], where: { examId }, _count: { _all: true } }),
      this.prisma.examApplication.count({ where: { examId, payments: { some: { status: "COMPLETE" } } } }),
    ]);

    const countOf = (status: string) => byStatus.find((g) => g.status === status)?._count._all ?? 0;

    return {
      exam,
      items: items.map(toAdminRow),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      // totals for the whole exam, ignoring the filters
      summary: {
        pending: countOf("PENDING"),
        approved: countOf("APPROVED"),
        rejected: countOf("REJECTED"),
        paid,
      },
    };
  }

  async getOne(id: string) {
    const application = await this.prisma.examApplication.findUnique({ where: { id }, include: adminApplicationInclude });
    if (!application) throw new NotFoundException("Application not found.");
    return toAdminDetail(application);
  }

  async approve(id: string, adminId: number) {
    await this.approveOne(id, adminId);
    return this.getOne(id);
  }

  // Approves what it can and reports the rest, so one bad row doesn't block the others
  async approveMany(examId: number, ids: string[], adminId: number) {
    const found = new Set(
      (await this.prisma.examApplication.findMany({ where: { id: { in: ids }, examId }, select: { id: true } })).map((a) => a.id)
    );

    let approved = 0;
    const failed: { id: string; reason: string }[] = [];

    for (const id of ids) {
      if (!found.has(id)) {
        failed.push({ id, reason: "Not found for this exam." });
        continue;
      }
      try {
        await this.approveOne(id, adminId);
        approved += 1;
      } catch (e) {
        failed.push({ id, reason: e instanceof Error ? e.message : "Could not approve." });
      }
    }
    return { approved, failed };
  }

  async reject(id: string, adminId: number, remark: string) {
    const application = await this.prisma.examApplication.findUnique({
      where: { id },
      include: { enrollment: { select: { id: true } } },
    });
    if (!application) throw new NotFoundException("Application not found.");
    if (application.status === "REJECTED") throw new BadRequestException("This application is already rejected.");
    if (application.enrollment) {
      throw new BadRequestException("The student is already enrolled for this exam, so the application can't be rejected.");
    }

    await this.prisma.examApplication.update({
      where: { id },
      data: { status: "REJECTED", remark: remark.trim(), reviewedAt: new Date(), reviewedById: adminId },
    });
    await this.audit(adminId, "APPLICATION_REJECT", id, { status: application.status }, { status: "REJECTED", remark: remark.trim() });
    return this.getOne(id);
  }

  // ── Internals ──

  private async approveOne(id: string, adminId: number) {
    const application = await this.prisma.examApplication.findUnique({
      where: { id },
      include: { exam: true, student: true, backPapers: true },
    });
    if (!application) throw new NotFoundException("Application not found.");
    if (application.status === "APPROVED") throw new BadRequestException("This application is already approved.");
    if (application.student.status !== "ACTIVE") {
      throw new BadRequestException("The student isn't active, so the form can't be approved.");
    }

    // Make sure the student's subjects can be worked out BEFORE approving (it needs an assigned curriculum)
    const subjectIds = await this.enrollments.subjectIdsFor(application);
    if (subjectIds.length === 0) throw new BadRequestException("This application has no subjects to sit.");

    await this.prisma.examApplication.update({
      where: { id },
      data: { status: "APPROVED", remark: null, reviewedAt: new Date(), reviewedById: adminId },
    });
    await this.audit(adminId, "APPLICATION_APPROVE", id, { status: application.status }, { status: "APPROVED" });

    // Enrolls the student now if the fee is already paid. Otherwise the payment module does it when the fee arrives.
    await this.enrollments.ensureEnrollment(id);
  }

  private audit(adminId: number, action: string, applicationId: string, before: unknown, after: unknown) {
    return this.prisma.auditLog.create({
      data: {
        adminId,
        action,
        entity: "ExamApplication",
        entityId: applicationId,
        before: JSON.parse(JSON.stringify(before)) as Prisma.InputJsonValue,
        after: JSON.parse(JSON.stringify(after)) as Prisma.InputJsonValue,
      },
    });
  }
}