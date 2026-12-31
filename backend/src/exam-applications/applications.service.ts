import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CurriculaService } from "@/curricula/curricula.service";
import { describeDate } from "@/exams/dto/exam-dates";
import { getFormWindow, isUniqueViolation } from "@/exams/dto/exams.constants";
import { PrismaService } from "../../prisma/prisma.service";
import { roundMoney } from "./applications.constants";
import { applicationInclude, toStudentView } from "./application.views";
import { SubmitApplicationDto, UpdateApplicationDto } from "./dto/application.dto";

interface StudentRow {
  id: number;
  departmentId: number;
  admissionYearId: number;
  semester: number;
  status: string;
}

interface ExamRow {
  id: number;
  name: string;
  semester: number;
  examType: string;
  fee: unknown;
  backPaperFee: unknown;
  formOpensAt: Date;
  formClosesAt: Date;
  examStartsAt: Date;
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly curricula: CurriculaService
  ) {}

  // ── What the form needs ──

  async getOptions(studentId: number, examId: number) {
    const student = await this.loadStudent(studentId);
    const exam = await this.loadVisibleExam(student, examId);

    const existing = await this.prisma.examApplication.findUnique({
      where: { studentId_examId: { studentId, examId } },
      select: { id: true },
    });

    let reason: string | null = existing ? "You have already submitted the form for this exam." : this.blockReason(student, exam);
    let regularSubjects: { id: number; code: string; name: string; creditHours: number }[] = [];

    if (!reason && exam.examType === "REGULAR") {
      try {
        regularSubjects = await this.regularSubjects(student, exam);
      } catch (e) {
        reason = e instanceof Error ? e.message : "Your subjects could not be worked out.";
      }
    }

    return {
      exam: {
        id: exam.id,
        name: exam.name,
        semester: exam.semester,
        examType: exam.examType,
        examStartsAt: exam.examStartsAt,
        formClosesAt: exam.formClosesAt,
        formWindow: getFormWindow(exam),
      },
      canApply: reason === null,
      reason,
      applicationId: existing?.id ?? null,
      requiresBackPaper: exam.examType === "BACKLOG", // a backlog exam is only for re-sitting subjects
      regularSubjects,
      backPaperOptions: await this.backPaperOptions(student, exam),
      fees: { base: Number(exam.fee), backPaperUnit: Number(exam.backPaperFee) },
    };
  }

  // ── The student's own applications ──

  async list(studentId: number) {
    const applications = await this.prisma.examApplication.findMany({
      where: { studentId },
      include: applicationInclude,
      orderBy: { submittedAt: "desc" },
    });
    return applications.map(toStudentView);
  }

  async getOne(studentId: number, applicationId: string) {
    return toStudentView(await this.findOwn(studentId, applicationId));
  }

  async submit(studentId: number, examId: number, dto: SubmitApplicationDto) {
    const student = await this.loadStudent(studentId);
    const exam = await this.loadVisibleExam(student, examId);

    const reason = this.blockReason(student, exam);
    if (reason) throw new BadRequestException(reason);

    const existing = await this.prisma.examApplication.findUnique({
      where: { studentId_examId: { studentId, examId } },
      select: { id: true },
    });
    if (existing) throw new ConflictException("You have already submitted the form for this exam.");

    const { papers, fees } = await this.prepare(student, exam, dto.backPaperSubjectIds ?? []);

    try {
      const application = await this.prisma.examApplication.create({
        data: {
          studentId,
          examId,
          phone: dto.phone,
          ...fees, // the fees are copied now, so a later fee change can't alter what this student owes
          backPapers: { create: papers.map((p) => ({ subjectId: p.id })) },
        },
        include: applicationInclude,
      });
      return toStudentView(application);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException("You have already submitted the form for this exam.");
      throw e;
    }
  }

  // Corrects a pending form, or resubmits a rejected one
  async update(studentId: number, applicationId: string, dto: UpdateApplicationDto) {
    const application = await this.findOwn(studentId, applicationId);

    if (application.status === "APPROVED") throw new BadRequestException("An approved form can't be changed.");
    const paid = application.payments.some((p) => ["COMPLETE", "PENDING", "REVIEW_REQUIRED"].includes(p.status));
    if (paid) throw new BadRequestException("A payment has been started or completed, so the form can't be changed.");

    const student = await this.loadStudent(studentId);
    const exam = await this.prisma.exam.findUniqueOrThrow({ where: { id: application.examId } });
    const reason = this.blockReason(student, exam);
    if (reason) throw new BadRequestException(reason);

    const { papers, fees } = await this.prepare(student, exam, dto.backPaperSubjectIds ?? []);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.examApplicationBackPaper.deleteMany({ where: { applicationId } });
      return tx.examApplication.update({
        where: { id: applicationId },
        data: {
          phone: dto.phone,
          ...fees,
          status: "PENDING", // goes back to the exam section for review
          remark: null,
          reviewedAt: null,
          reviewedById: null,
          backPapers: { create: papers.map((p) => ({ subjectId: p.id })) },
        },
        include: applicationInclude,
      });
    });
    return toStudentView(updated);
  }

  async withdraw(studentId: number, applicationId: string) {
    const application = await this.findOwn(studentId, applicationId);

    if (application.status === "APPROVED") throw new BadRequestException("An approved form can't be withdrawn.");
    if (application.payments.length > 0) {
      throw new BadRequestException("A payment exists for this form, so it can't be withdrawn. Please contact the college office.");
    }

    await this.prisma.examApplication.delete({ where: { id: applicationId } }); // back papers go with it
    return { message: "Your exam form has been withdrawn." };
  }

  // ── Rules ──

  // Why this student can't apply right now, or null when they can
  private blockReason(student: StudentRow, exam: ExamRow): string | null {
    if (student.status !== "ACTIVE") return "Your account isn't active. Please contact the college office.";
    if (exam.examType === "REGULAR" && exam.semester !== student.semester) {
      return `This exam is for semester ${exam.semester} students.`;
    }
    if (exam.examType === "BACKLOG" && exam.semester > student.semester) {
      return `You haven't reached semester ${exam.semester} yet.`;
    }

    const window = getFormWindow(exam);
    if (window === "UPCOMING") return `The form opens on ${describeDate(exam.formOpensAt)}.`;
    if (window === "CLOSED") return `The form closed on ${describeDate(exam.formClosesAt)}.`;
    return null;
  }

  // Subjects of the exam's own semester, from the student's curriculum
  private async regularSubjects(student: StudentRow, exam: ExamRow) {
    try {
      const { items } = await this.curricula.getSemesterSubjects(student.departmentId, student.admissionYearId, exam.semester);
      if (items.length === 0) throw new BadRequestException(`No subjects are set for semester ${exam.semester} in your curriculum.`);
      return items.map((i) => ({ id: i.subject.id, code: i.subject.code, name: i.subject.name, creditHours: i.creditHours }));
    } catch (e) {
      if (e instanceof NotFoundException) throw new BadRequestException(`${e.message} Please contact the college office.`);
      throw e;
    }
  }

  /**
   * Subjects the student may re-sit: those they FAILED, taken from their curriculum.
   *  - REGULAR exam: failed subjects of earlier semesters
   *  - BACKLOG exam: failed subjects of the exam's own semester
   * "Failed" = the result counted for their GPA has a grade value of 0.
   * Change this one method if your college decides differently.
   */
  private async backPaperOptions(student: StudentRow, exam: ExamRow) {
    const cohort = await this.prisma.cohortCurriculum.findUnique({
      where: { departmentId_academicYearId: { departmentId: student.departmentId, academicYearId: student.admissionYearId } },
      select: { curriculumId: true },
    });
    if (!cohort) return [];

    const items = await this.prisma.curriculumSubject.findMany({
      where: {
        curriculumId: cohort.curriculumId,
        semester: exam.examType === "REGULAR" ? { lt: exam.semester } : { equals: exam.semester },
      },
      include: { subject: { select: { id: true, code: true, name: true } } },
    });
    if (items.length === 0) return [];

    const failed = await this.prisma.studentSubjectRecord.findMany({
      where: {
        studentId: student.id,
        subjectId: { in: items.map((i) => i.subjectId) },
        recognizedResult: { gradeValue: { lte: 0 } },
      },
      select: { subjectId: true },
    });
    const failedIds = new Set(failed.map((f) => f.subjectId));

    return items
      .filter((i) => failedIds.has(i.subjectId))
      .map((i) => ({ id: i.subject.id, code: i.subject.code, name: i.subject.name, semester: i.semester }))
      .sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code));
  }

  // Checks the chosen back papers and works out the fees
  private async prepare(student: StudentRow, exam: ExamRow, backPaperSubjectIds: number[]) {
    if (exam.examType === "REGULAR") await this.regularSubjects(student, exam); // needs an assigned curriculum

    const options = new Map((await this.backPaperOptions(student, exam)).map((o) => [o.id, o]));
    const papers = backPaperSubjectIds.map((id) => {
      const option = options.get(id);
      if (!option) throw new BadRequestException("One of the chosen subjects isn't available to you as a back paper.");
      return option;
    });

    if (exam.examType === "BACKLOG" && papers.length === 0) {
      throw new BadRequestException("Choose at least one subject to re-sit.");
    }

    const baseFee = Number(exam.fee);
    const backPaperUnitFee = Number(exam.backPaperFee);
    return {
      papers,
      fees: { baseFee, backPaperUnitFee, totalFee: roundMoney(baseFee + backPaperUnitFee * papers.length) },
    };
  }

  // ── Loading ──

  private async loadStudent(studentId: number): Promise<StudentRow> {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, departmentId: true, admissionYearId: true, semester: true, status: true },
    });
    if (!student) throw new NotFoundException("Student not found.");
    return student;
  }

  // A student only ever sees published exams of their own department
  private async loadVisibleExam(student: StudentRow, examId: number) {
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, isPublished: true, departmentId: student.departmentId },
    });
    if (!exam) throw new NotFoundException("Exam not found.");
    return exam;
  }

  private async findOwn(studentId: number, applicationId: string) {
    const application = await this.prisma.examApplication.findFirst({
      where: { id: applicationId, studentId },
      include: applicationInclude,
    });
    if (!application) throw new NotFoundException("Application not found.");
    return application;
  }
}