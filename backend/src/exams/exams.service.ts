import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { describeDate, parseDateTime, parseEnd, parseStart } from "./dto/exam-dates";
import { CreateExamDto, UpdateExamDto } from "./dto/exam.dto";
import { ListExamsQueryDto } from "./dto/list-exams.query";
import { SetScheduleDto } from "./dto/schedule.dto";
import { getFormWindow, isUniqueViolation } from "./dto/exams.constants";

// ── Shapes the screens expect ──

const examInclude = {
  examPeriod: true,
  department: true,
  _count: { select: { applications: true, enrollments: true, schedule: true } },
} satisfies Prisma.ExamInclude;

type ExamWithRelations = Prisma.ExamGetPayload<{ include: typeof examInclude }>;

interface ApplicationStats {
  pending: number;
  approved: number;
  rejected: number;
}

const emptyStats = (): ApplicationStats => ({ pending: 0, approved: 0, rejected: 0 });

function toExamView(exam: ExamWithRelations, stats: ApplicationStats = emptyStats()) {
  return {
    id: exam.id,
    name: exam.name,
    semester: exam.semester,
    examType: exam.examType,
    examPeriod: { id: exam.examPeriod.id, name: exam.examPeriod.name },
    department: { id: exam.department.id, code: exam.department.code, name: exam.department.name },
    fee: Number(exam.fee),
    backPaperFee: Number(exam.backPaperFee),
    formOpensAt: exam.formOpensAt,
    formClosesAt: exam.formClosesAt,
    examStartsAt: exam.examStartsAt,
    center: exam.center,
    isPublished: exam.isPublished,
    publishedAt: exam.publishedAt,
    admitCardsReleasedAt: exam.admitCardsReleasedAt,
    formWindow: getFormWindow(exam),
    counts: {
      applications: exam._count.applications,
      pending: stats.pending,
      approved: stats.approved,
      rejected: stats.rejected,
      enrollments: exam._count.enrollments,
      scheduledSubjects: exam._count.schedule,
    },
  };
}

const scheduleInclude = {
  subject: { select: { id: true, code: true, name: true } },
} satisfies Prisma.ExamScheduleInclude;

type ScheduleWithSubject = Prisma.ExamScheduleGetPayload<{ include: typeof scheduleInclude }>;

const toScheduleView = (item: ScheduleWithSubject) => ({
  id: item.id,
  subject: item.subject,
  startsAt: item.startsAt,
  endsAt: item.endsAt,
  room: item.room,
});

const toJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

@Injectable()
export class ExamsService {
  constructor(private readonly prisma: PrismaService) {}

  // ══════════════════════════════════════════════════════
  // Admin: exams
  // ══════════════════════════════════════════════════════

  async list(query: ListExamsQueryDto) {
    const where: Prisma.ExamWhereInput = {
      ...(query.examPeriodId ? { examPeriodId: query.examPeriodId } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.semester ? { semester: query.semester } : {}),
      ...(query.examType ? { examType: query.examType } : {}),
      ...(query.isPublished !== undefined ? { isPublished: query.isPublished } : {}),
    };

    const exams = await this.prisma.exam.findMany({
      where,
      include: examInclude,
      orderBy: [{ examStartsAt: "desc" }, { id: "desc" }],
    });
    const stats = await this.applicationStats(exams.map((e) => e.id));
    return exams.map((exam) => toExamView(exam, stats.get(exam.id)));
  }

  async getDetail(id: number) {
    const exam = await this.findExam(id);
    const [stats, schedule] = await Promise.all([
      this.applicationStats([id]),
      this.prisma.examSchedule.findMany({ where: { examId: id }, include: scheduleInclude, orderBy: { startsAt: "asc" } }),
    ]);
    return { ...toExamView(exam, stats.get(id)), schedule: schedule.map(toScheduleView) };
  }

  async create(dto: CreateExamDto, adminId: number) {
    const dates = this.resolveDates(dto);
    await this.assertReferences(dto.departmentId, dto.examPeriodId, dates.examStartsAt);

    try {
      const exam = await this.prisma.exam.create({
        data: {
          name: dto.name.trim(),
          semester: dto.semester,
          examType: dto.examType,
          examPeriodId: dto.examPeriodId,
          departmentId: dto.departmentId,
          fee: dto.fee,
          backPaperFee: dto.backPaperFee,
          center: dto.center?.trim() || null,
          ...dates,
        },
        include: examInclude,
      });
      await this.audit(adminId, "EXAM_CREATE", exam.id, null, this.snapshot(exam));
      return toExamView(exam);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException(this.duplicateMessage);
      throw e;
    }
  }

  async update(id: number, dto: UpdateExamDto, adminId: number) {
    const existing = await this.findExam(id);

    const departmentChanged = dto.departmentId !== undefined && dto.departmentId !== existing.departmentId;
    const semesterChanged = dto.semester !== undefined && dto.semester !== existing.semester;
    const typeChanged = dto.examType !== undefined && dto.examType !== existing.examType;
    const periodChanged = dto.examPeriodId !== undefined && dto.examPeriodId !== existing.examPeriodId;

    // Who the exam is for can't change once students have applied
    if ((departmentChanged || semesterChanged || typeChanged || periodChanged) && existing._count.applications > 0) {
      throw new BadRequestException(
        "This exam already has applications, so its department, semester, type and period can't be changed."
      );
    }
    // The timetable only makes sense for one department and semester
    if ((departmentChanged || semesterChanged) && existing._count.schedule > 0) {
      throw new BadRequestException("Clear the timetable before changing the department or semester.");
    }

    const dates = this.resolveDates({
      formOpensAt: dto.formOpensAt ?? existing.formOpensAt.toISOString(),
      formClosesAt: dto.formClosesAt ?? existing.formClosesAt.toISOString(),
      examStartsAt: dto.examStartsAt ?? existing.examStartsAt.toISOString(),
    });

    await this.assertReferences(
      dto.departmentId ?? existing.departmentId,
      dto.examPeriodId ?? existing.examPeriodId,
      dates.examStartsAt
    );

    // Timetable entries can't be earlier than the exam's start
    if (existing._count.schedule > 0) {
      const early = await this.prisma.examSchedule.count({ where: { examId: id, startsAt: { lt: dates.examStartsAt } } });
      if (early > 0) throw new BadRequestException("Some timetable entries are before the new start date. Adjust the timetable first.");
    }

    const before = this.snapshot(existing);
    try {
      const exam = await this.prisma.exam.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.semester !== undefined && { semester: dto.semester }),
          ...(dto.examType !== undefined && { examType: dto.examType }),
          ...(dto.examPeriodId !== undefined && { examPeriodId: dto.examPeriodId }),
          ...(dto.departmentId !== undefined && { departmentId: dto.departmentId }),
          ...(dto.fee !== undefined && { fee: dto.fee }), // existing applications keep the fee they were given
          ...(dto.backPaperFee !== undefined && { backPaperFee: dto.backPaperFee }),
          ...(dto.center !== undefined && { center: dto.center.trim() || null }),
          ...dates,
        },
        include: examInclude,
      });
      await this.audit(adminId, "EXAM_UPDATE", id, before, this.snapshot(exam));
      const stats = await this.applicationStats([id]);
      return toExamView(exam, stats.get(id));
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException(this.duplicateMessage);
      throw e;
    }
  }

  async remove(id: number, adminId: number) {
    const exam = await this.findExam(id);
    const publication = await this.prisma.resultPublication.count({ where: { examId: id } });

    if (exam._count.applications > 0 || exam._count.enrollments > 0 || publication > 0) {
      throw new BadRequestException("This exam has applications or results, so it can't be deleted.");
    }

    await this.prisma.exam.delete({ where: { id } }); // the timetable is removed with it
    await this.audit(adminId, "EXAM_DELETE", id, this.snapshot(exam), null);
    return { message: "Exam deleted." };
  }

  // ══════════════════════════════════════════════════════
  // Admin: visibility and admit cards
  // ══════════════════════════════════════════════════════

  // "Published" = students can see the exam and fill its form
  async publish(id: number, adminId: number) {
    const exam = await this.findExam(id);
    if (exam.isPublished) throw new BadRequestException("This exam is already published.");

    return this.applyState(adminId, "EXAM_PUBLISH", exam, { isPublished: true, publishedAt: new Date() });
  }

  async unpublish(id: number, adminId: number) {
    const exam = await this.findExam(id);
    if (!exam.isPublished) throw new BadRequestException("This exam isn't published.");
    if (exam._count.applications > 0) {
      throw new BadRequestException("Students have already applied, so the exam can't be hidden.");
    }
    if (exam.admitCardsReleasedAt) throw new BadRequestException("Hide the admit cards first.");

    return this.applyState(adminId, "EXAM_UNPUBLISH", exam, { isPublished: false, publishedAt: null });
  }

  async releaseAdmitCards(id: number, adminId: number) {
    const exam = await this.findExam(id);
    if (!exam.isPublished) throw new BadRequestException("Publish the exam before releasing admit cards.");
    if (exam.admitCardsReleasedAt) throw new BadRequestException("Admit cards are already released.");
    if (exam._count.schedule === 0) throw new BadRequestException("Add the exam timetable before releasing admit cards.");
    if (!exam.center) throw new BadRequestException("Set the exam center before releasing admit cards.");

    return this.applyState(adminId, "ADMIT_CARDS_RELEASE", exam, { admitCardsReleasedAt: new Date() });
  }

  async hideAdmitCards(id: number, adminId: number) {
    const exam = await this.findExam(id);
    if (!exam.admitCardsReleasedAt) throw new BadRequestException("Admit cards aren't released.");

    return this.applyState(adminId, "ADMIT_CARDS_HIDE", exam, { admitCardsReleasedAt: null });
  }

  // ══════════════════════════════════════════════════════
  // Admin: timetable
  // ══════════════════════════════════════════════════════

  // Subjects the timetable can use: those placed in this semester of the department's active curricula
  async candidateSubjects(id: number) {
    const exam = await this.findExam(id);
    const items = await this.prisma.curriculumSubject.findMany({
      where: { semester: exam.semester, curriculum: { departmentId: exam.departmentId, isActive: true } },
      include: { subject: { include: { components: { select: { type: true } } } } },
    });

    const unique = new Map<number, { id: number; code: string; name: string; components: string[] }>();
    for (const item of items) {
      unique.set(item.subject.id, {
        id: item.subject.id,
        code: item.subject.code,
        name: item.subject.name,
        components: item.subject.components.map((c) => c.type),
      });
    }
    return [...unique.values()].sort((a, b) => a.code.localeCompare(b.code));
  }

  async setSchedule(id: number, dto: SetScheduleDto, adminId: number) {
    const exam = await this.findExam(id);

    const subjectIds = dto.items.map((i) => i.subjectId);
    if (new Set(subjectIds).size !== subjectIds.length) {
      throw new BadRequestException("Each subject can only appear once in the timetable.");
    }

    const allowed = new Map((await this.candidateSubjects(id)).map((s) => [s.id, s]));
    const subjects = await this.prisma.subject.findMany({ where: { id: { in: subjectIds } }, select: { id: true, code: true } });
    const codeOf = new Map(subjects.map((s) => [s.id, s.code]));

    const items = dto.items.map((item) => {
      const code = codeOf.get(item.subjectId);
      if (!code) throw new BadRequestException("A subject in the timetable doesn't exist.");
      if (!allowed.has(item.subjectId)) {
        throw new BadRequestException(
          `${code} isn't part of any active curriculum of this department for semester ${exam.semester}.`
        );
      }

      const startsAt = parseDateTime(item.startsAt, `${code} start`);
      const endsAt = parseDateTime(item.endsAt, `${code} end`);
      if (endsAt <= startsAt) throw new BadRequestException(`${code} must end after it starts.`);
      if (startsAt < exam.examStartsAt) {
        throw new BadRequestException(`${code} is before the exam start date (${describeDate(exam.examStartsAt)}).`);
      }
      return { code, subjectId: item.subjectId, startsAt, endsAt, room: item.room?.trim() || null };
    });

    // The same students sit every subject, so two papers can't overlap
    const ordered = [...items].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    for (let i = 1; i < ordered.length; i++) {
      if (ordered[i].startsAt < ordered[i - 1].endsAt) {
        throw new BadRequestException(`${ordered[i - 1].code} and ${ordered[i].code} overlap.`);
      }
    }

    await this.prisma.$transaction([
      this.prisma.examSchedule.deleteMany({ where: { examId: id } }),
      this.prisma.examSchedule.createMany({
        data: items.map(({ subjectId, startsAt, endsAt, room }) => ({ examId: id, subjectId, startsAt, endsAt, room })),
      }),
    ]);
    await this.audit(adminId, "EXAM_SCHEDULE_SET", id, null, { subjects: items.map((i) => i.code) });

    const saved = await this.prisma.examSchedule.findMany({
      where: { examId: id },
      include: scheduleInclude,
      orderBy: { startsAt: "asc" },
    });
    return saved.map(toScheduleView);
  }

  // ══════════════════════════════════════════════════════
  // Student: published exams for their department and semester
  // ══════════════════════════════════════════════════════

  async listForStudent(studentId: number) {
    const where = await this.visibleToStudent(studentId);
    const exams = await this.prisma.exam.findMany({
      where,
      include: { examPeriod: true, schedule: { include: scheduleInclude, orderBy: { startsAt: "asc" } } },
      orderBy: { examStartsAt: "desc" },
    });
    return exams.map((exam) => this.toStudentView(exam));
  }

  async getForStudent(studentId: number, examId: number) {
    const where = await this.visibleToStudent(studentId);
    const exam = await this.prisma.exam.findFirst({
      where: { AND: [where, { id: examId }] },
      include: { examPeriod: true, schedule: { include: scheduleInclude, orderBy: { startsAt: "asc" } } },
    });
    if (!exam) throw new NotFoundException("Exam not found.");
    return this.toStudentView(exam);
  }

  // ══════════════════════════════════════════════════════
  // Helpers
  // ══════════════════════════════════════════════════════

  private readonly duplicateMessage =
    "An exam of this type already exists for this department, semester and exam period.";

  private async findExam(id: number) {
    const exam = await this.prisma.exam.findUnique({ where: { id }, include: examInclude });
    if (!exam) throw new NotFoundException("Exam not found.");
    return exam;
  }

  private async applyState(
    adminId: number,
    action: string,
    before: ExamWithRelations,
    data: Prisma.ExamUpdateInput
  ) {
    const exam = await this.prisma.exam.update({ where: { id: before.id }, data, include: examInclude });
    await this.audit(adminId, action, exam.id, this.snapshot(before), this.snapshot(exam));
    const stats = await this.applicationStats([exam.id]);
    return toExamView(exam, stats.get(exam.id));
  }

  private async applicationStats(examIds: number[]) {
    const stats = new Map<number, ApplicationStats>();
    if (examIds.length === 0) return stats;

    const groups = await this.prisma.examApplication.groupBy({
      by: ["examId", "status"],
      where: { examId: { in: examIds } },
      _count: { _all: true },
    });
    for (const group of groups) {
      const entry = stats.get(group.examId) ?? emptyStats();
      if (group.status === "PENDING") entry.pending = group._count._all;
      else if (group.status === "APPROVED") entry.approved = group._count._all;
      else if (group.status === "REJECTED") entry.rejected = group._count._all;
      stats.set(group.examId, entry);
    }
    return stats;
  }

  private resolveDates(input: { formOpensAt: string; formClosesAt: string; examStartsAt: string }) {
    const formOpensAt = parseStart(input.formOpensAt, "Form opening date");
    const formClosesAt = parseEnd(input.formClosesAt, "Form closing date");
    const examStartsAt = parseStart(input.examStartsAt, "Exam start date");

    if (formClosesAt < formOpensAt) throw new BadRequestException("The form must close after it opens.");
    if (formClosesAt >= examStartsAt) throw new BadRequestException("The form must close before the exam starts.");
    return { formOpensAt, formClosesAt, examStartsAt };
  }

  private async assertReferences(departmentId: number, examPeriodId: number, examStartsAt: Date) {
    const [department, period] = await Promise.all([
      this.prisma.department.findUnique({ where: { id: departmentId }, select: { isActive: true } }),
      this.prisma.examPeriod.findUnique({ where: { id: examPeriodId } }),
    ]);
    if (!department || !department.isActive) throw new BadRequestException("Department not found or inactive.");
    if (!period) throw new BadRequestException("Exam period not found.");

    if ((period.startsAt && examStartsAt < period.startsAt) || (period.endsAt && examStartsAt > period.endsAt)) {
      throw new BadRequestException(
        `The exam must start within its exam period (${period.startsAt ? describeDate(period.startsAt) : "…"} to ${period.endsAt ? describeDate(period.endsAt) : "…"}).`
      );
    }
  }

  // Which published exams a student may see
  private async visibleToStudent(studentId: number): Promise<Prisma.ExamWhereInput> {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { departmentId: true, semester: true },
    });
    if (!student) throw new NotFoundException("Student not found.");

    return {
      isPublished: true,
      departmentId: student.departmentId,
      OR: [
        { examType: "REGULAR", semester: student.semester }, // regular exam of their own semester
        { examType: "BACKLOG", semester: { lte: student.semester } }, // backlog exams of semesters they have reached
        { applications: { some: { studentId } } }, // anything they already applied for
      ],
    };
  }

  private toStudentView(
    exam: Prisma.ExamGetPayload<{
      include: { examPeriod: true; schedule: { include: typeof scheduleInclude } };
    }>
  ) {
    return {
      id: exam.id,
      name: exam.name,
      semester: exam.semester,
      examType: exam.examType,
      examPeriod: { id: exam.examPeriod.id, name: exam.examPeriod.name },
      fee: Number(exam.fee),
      backPaperFee: Number(exam.backPaperFee),
      formOpensAt: exam.formOpensAt,
      formClosesAt: exam.formClosesAt,
      examStartsAt: exam.examStartsAt,
      center: exam.center,
      formWindow: getFormWindow(exam),
      admitCardsReleased: exam.admitCardsReleasedAt !== null,
      schedule: exam.schedule.map(toScheduleView),
    };
  }

  private snapshot(exam: ExamWithRelations) {
    return {
      name: exam.name,
      semester: exam.semester,
      examType: exam.examType,
      examPeriodId: exam.examPeriodId,
      departmentId: exam.departmentId,
      fee: Number(exam.fee),
      backPaperFee: Number(exam.backPaperFee),
      formOpensAt: exam.formOpensAt,
      formClosesAt: exam.formClosesAt,
      examStartsAt: exam.examStartsAt,
      center: exam.center,
      isPublished: exam.isPublished,
      admitCardsReleasedAt: exam.admitCardsReleasedAt,
    };
  }

  private audit(adminId: number, action: string, examId: number, before: unknown, after: unknown) {
    return this.prisma.auditLog.create({
      data: {
        adminId,
        action,
        entity: "Exam",
        entityId: String(examId),
        before: before === null ? undefined : toJson(before),
        after: after === null ? undefined : toJson(after),
      },
    });
  }
}