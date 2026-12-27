import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { ComponentType, isUniqueViolation, typeLabel } from "./dto/curriculum.constants";
import { AssignCohortCurriculumDto } from "./dto/cohort.dto";
import {
  AddCurriculumSubjectDto,
  CreateCurriculumDto,
  CurriculumComponentDto,
  UpdateCurriculumDto,
} from "./dto/curriculum.dto";

// ── Shapes the admin screens expect ──

// One placed subject with its parts and credit hours
const itemInclude = {
  subject: { include: { components: true } },
  components: { include: { component: true } },
} satisfies Prisma.CurriculumSubjectInclude;

type ItemWithRelations = Prisma.CurriculumSubjectGetPayload<{ include: typeof itemInclude }>;

const cohortInclude = {
  department: true,
  academicYear: true,
  curriculum: true,
} satisfies Prisma.CohortCurriculumInclude;

type CohortWithRelations = Prisma.CohortCurriculumGetPayload<{ include: typeof cohortInclude }>;

const sumCredits = (components: { creditHours: number }[]) => components.reduce((sum, c) => sum + c.creditHours, 0);

function toItemView(item: ItemWithRelations) {
  return {
    id: item.id,
    semester: item.semester,
    subject: {
      id: item.subject.id,
      code: item.subject.code,
      name: item.subject.name,
      components: item.subject.components.map((c) => c.type as ComponentType),
    },
    components: item.components.map((c) => ({ type: c.component.type as ComponentType, creditHours: c.creditHours })),
    creditHours: sumCredits(item.components),
  };
}

interface CurriculumLike {
  id: number;
  name: string;
  version: string;
  isActive: boolean;
  department: { id: number; code: string; name: string };
  subjects: { semester: number; components: { creditHours: number }[] }[];
}

function toCurriculumView(c: CurriculumLike) {
  return {
    id: c.id,
    name: c.name,
    version: c.version,
    isActive: c.isActive,
    department: { id: c.department.id, code: c.department.code, name: c.department.name },
    subjectCount: c.subjects.length,
    semesters: [...new Set(c.subjects.map((s) => s.semester))].sort((a, b) => a - b),
    totalCredits: c.subjects.reduce((sum, s) => sum + sumCredits(s.components), 0),
  };
}

function toCohortView(c: CohortWithRelations) {
  return {
    id: c.id,
    department: { id: c.department.id, code: c.department.code, name: c.department.name },
    academicYear: { id: c.academicYear.id, name: c.academicYear.name },
    curriculum: { id: c.curriculum.id, name: c.curriculum.name, version: c.curriculum.version },
  };
}

const duplicateMessage = "This department already has a curriculum with the same name and version.";

@Injectable()
export class CurriculaService {
  constructor(private readonly prisma: PrismaService) {}

  // ══════════════════════════════════════════════════════
  // Curricula
  // ══════════════════════════════════════════════════════

  async list() {
    const curricula = await this.prisma.curriculum.findMany({
      include: { department: true, subjects: { include: { components: true } } },
      orderBy: [{ name: "asc" }, { version: "desc" }],
    });
    return curricula.map(toCurriculumView);
  }

  async create(dto: CreateCurriculumDto) {
    const department = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
      select: { id: true },
    });
    if (!department) throw new BadRequestException("Department not found.");

    const name = dto.name.trim();
    const version = dto.version.trim();
    await this.assertUnique(dto.departmentId, name, version);

    try {
      const curriculum = await this.prisma.curriculum.create({
        data: { name, version, departmentId: dto.departmentId },
        include: { department: true, subjects: { include: { components: true } } },
      });
      return toCurriculumView(curriculum);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException(duplicateMessage);
      throw e;
    }
  }

  async update(id: number, dto: UpdateCurriculumDto) {
    const existing = await this.prisma.curriculum.findUnique({ where: { id }, select: { departmentId: true } });
    if (!existing) throw new NotFoundException("Curriculum not found.");

    const name = dto.name.trim();
    const version = dto.version.trim();
    await this.assertUnique(existing.departmentId, name, version, id);

    try {
      const curriculum = await this.prisma.curriculum.update({
        where: { id },
        data: { name, version },
        include: { department: true, subjects: { include: { components: true } } },
      });
      return toCurriculumView(curriculum);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException(duplicateMessage);
      throw e;
    }
  }

  async remove(id: number) {
    const curriculum = await this.prisma.curriculum.findUnique({ where: { id }, select: { id: true } });
    if (!curriculum) throw new NotFoundException("Curriculum not found.");

    const [subjectCount, cohortCount] = await Promise.all([
      this.prisma.curriculumSubject.count({ where: { curriculumId: id } }),
      this.prisma.cohortCurriculum.count({ where: { curriculumId: id } }),
    ]);
    if (subjectCount > 0) throw new BadRequestException("Remove all subjects from this curriculum before deleting it.");
    if (cohortCount > 0) {
      throw new BadRequestException("This curriculum is assigned to a department and admission year. Remove that assignment first.");
    }

    await this.prisma.curriculum.delete({ where: { id } });
    return { message: "Curriculum deleted." };
  }

  async getDetail(id: number) {
    const curriculum = await this.prisma.curriculum.findUnique({
      where: { id },
      include: { department: true, subjects: { include: itemInclude } },
    });
    if (!curriculum) throw new NotFoundException("Curriculum not found.");

    return {
      curriculum: toCurriculumView(curriculum),
      items: curriculum.subjects
        .map(toItemView)
        .sort((a, b) => a.semester - b.semester || a.subject.code.localeCompare(b.subject.code)),
    };
  }

  // ══════════════════════════════════════════════════════
  // Subjects inside a curriculum
  // ══════════════════════════════════════════════════════

  async addSubject(curriculumId: number, dto: AddCurriculumSubjectDto) {
    const curriculum = await this.prisma.curriculum.findUnique({ where: { id: curriculumId }, select: { id: true } });
    if (!curriculum) throw new NotFoundException("Curriculum not found.");

    const subject = await this.prisma.subject.findUnique({ where: { id: dto.subjectId }, include: { components: true } });
    if (!subject) throw new NotFoundException("Subject not found.");

    const parts = this.resolveParts(subject, dto.components);

    const duplicate = await this.prisma.curriculumSubject.findUnique({
      where: { curriculumId_semester_subjectId: { curriculumId, semester: dto.semester, subjectId: dto.subjectId } },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException(`${subject.code} is already in semester ${dto.semester} of this curriculum.`);

    try {
      // The row and its credit-hour rows are created together
      const item = await this.prisma.curriculumSubject.create({
        data: {
          curriculumId,
          subjectId: dto.subjectId,
          semester: dto.semester,
          components: { create: parts.map((p) => ({ componentId: p.componentId, creditHours: p.creditHours })) },
        },
        include: itemInclude,
      });
      return toItemView(item);
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException(`${subject.code} is already in semester ${dto.semester} of this curriculum.`);
      }
      throw e;
    }
  }

  async updateItem(itemId: number, components: CurriculumComponentDto[]) {
    const item = await this.prisma.curriculumSubject.findUnique({
      where: { id: itemId },
      include: { subject: { include: { components: true } }, components: true },
    });
    if (!item) throw new NotFoundException("Curriculum subject not found.");

    const parts = this.resolveParts(item.subject, components);
    const keep = new Set(parts.map((p) => p.componentId));
    const removed = item.components.filter((c) => !keep.has(c.componentId));
    const recredited = item.components.filter((c) => {
      const part = parts.find((p) => p.componentId === c.componentId);
      return part !== undefined && part.creditHours !== c.creditHours;
    });

    // Results already depend on these rows: removing a part or changing its credit hours would change past GPAs
    const touched = [...removed, ...recredited];
    if (touched.length > 0) {
      const used = await this.prisma.resultComponent.count({
        where: { curriculumSubjectComponentId: { in: touched.map((c) => c.id) } },
      });
      if (used > 0) {
        throw new BadRequestException(
          "Results already exist for this subject, so its parts and credit hours can't be changed."
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      if (removed.length > 0) {
        await tx.curriculumSubjectComponent.deleteMany({ where: { id: { in: removed.map((c) => c.id) } } });
      }
      for (const part of parts) {
        await tx.curriculumSubjectComponent.upsert({
          where: { curriculumSubjectId_componentId: { curriculumSubjectId: itemId, componentId: part.componentId } },
          update: { creditHours: part.creditHours },
          create: { curriculumSubjectId: itemId, componentId: part.componentId, creditHours: part.creditHours },
        });
      }
    });

    return toItemView(await this.prisma.curriculumSubject.findUniqueOrThrow({ where: { id: itemId }, include: itemInclude }));
  }

  async removeItem(itemId: number) {
    const item = await this.prisma.curriculumSubject.findUnique({ where: { id: itemId }, select: { id: true } });
    if (!item) throw new NotFoundException("Curriculum subject not found.");

    const withResults = await this.prisma.resultComponent.count({
      where: { curriculumSubjectComponent: { curriculumSubjectId: itemId } },
    });
    if (withResults > 0) throw new BadRequestException("Results already exist for this subject, so it can't be removed.");

    await this.prisma.$transaction([
      this.prisma.curriculumSubjectComponent.deleteMany({ where: { curriculumSubjectId: itemId } }),
      this.prisma.curriculumSubject.delete({ where: { id: itemId } }),
    ]);
    return { message: "Subject removed from the curriculum." };
  }

  // ══════════════════════════════════════════════════════
  // Cohorts: which curriculum a department + admission year follows  
  // ══════════════════════════════════════════════════════

  async listCohorts() {
    const cohorts = await this.prisma.cohortCurriculum.findMany({
      include: cohortInclude,
      orderBy: [{ academicYear: { name: "desc" } }, { department: { name: "asc" } }],
    });
    return cohorts.map(toCohortView);
  }

  async assignCohort(dto: AssignCohortCurriculumDto) {
    const [department, academicYear, curriculum] = await Promise.all([
      this.prisma.department.findUnique({ where: { id: dto.departmentId }, select: { id: true } }),
      this.prisma.academicYear.findUnique({ where: { id: dto.academicYearId }, select: { id: true } }),
      this.prisma.curriculum.findUnique({ where: { id: dto.curriculumId }, select: { departmentId: true } }),
    ]);
    if (!department) throw new BadRequestException("Department not found.");
    if (!academicYear) throw new BadRequestException("Academic year not found.");
    if (!curriculum) throw new BadRequestException("Curriculum not found.");
    if (curriculum.departmentId !== dto.departmentId) {
      throw new BadRequestException("This curriculum belongs to a different department.");
    }

    const key = { departmentId: dto.departmentId, academicYearId: dto.academicYearId };
    const existing = await this.prisma.cohortCurriculum.findUnique({
      where: { departmentId_academicYearId: key },
      select: { curriculumId: true },
    });
    // Switching an existing assignment is only safe while no student has exam records
    if (existing && existing.curriculumId !== dto.curriculumId) await this.assertCohortUnused(key);

    const saved = await this.prisma.cohortCurriculum.upsert({
      where: { departmentId_academicYearId: key },
      update: { curriculumId: dto.curriculumId },
      create: { ...key, curriculumId: dto.curriculumId },
      include: cohortInclude,
    });
    return toCohortView(saved);
  }

  async removeCohort(id: number) {
    const cohort = await this.prisma.cohortCurriculum.findUnique({ where: { id } });
    if (!cohort) throw new NotFoundException("Assignment not found.");

    await this.assertCohortUnused({ departmentId: cohort.departmentId, academicYearId: cohort.academicYearId });
    await this.prisma.cohortCurriculum.delete({ where: { id } });
    return { message: "Assignment removed." };
  }

  // ── For the exams, admit cards and results modules (inject CurriculaService) ──

  // The subjects (with parts and credit hours) a cohort studies in one semester
  async getSemesterSubjects(departmentId: number, admissionYearId: number, semester: number) {
    const cohort = await this.prisma.cohortCurriculum.findUnique({
      where: { departmentId_academicYearId: { departmentId, academicYearId: admissionYearId } },
      include: { curriculum: true },
    });
    if (!cohort) {
      throw new NotFoundException("No curriculum is assigned to this department and admission year.");
    }

    const items = await this.prisma.curriculumSubject.findMany({
      where: { curriculumId: cohort.curriculumId, semester },
      include: itemInclude,
    });

    return {
      curriculum: { id: cohort.curriculum.id, name: cohort.curriculum.name, version: cohort.curriculum.version },
      items: items.map(toItemView).sort((a, b) => a.subject.code.localeCompare(b.subject.code)),
    };
  }

  async getSemesterSubjectsForStudent(studentId: number, semester?: number) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { departmentId: true, admissionYearId: true, semester: true },
    });
    if (!student) throw new NotFoundException("Student not found.");
    return this.getSemesterSubjects(student.departmentId, student.admissionYearId, semester ?? student.semester);
  }

  // ══════════════════════════════════════════════════════
  // Helpers
  // ══════════════════════════════════════════════════════

  // The database unique key is case-sensitive; "BE Computer" and "be computer" should count as the same
  private async assertUnique(departmentId: number, name: string, version: string, excludeId?: number) {
    const clash = await this.prisma.curriculum.findFirst({
      where: {
        departmentId,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        name: { equals: name, mode: "insensitive" },
        version: { equals: version, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (clash) throw new ConflictException(duplicateMessage);
  }

  private async assertCohortUnused(key: { departmentId: number; academicYearId: number }) {
    const enrolled = await this.prisma.examEnrollment.count({
      where: { student: { departmentId: key.departmentId, admissionYearId: key.academicYearId } },
    });
    if (enrolled > 0) {
      throw new BadRequestException("Students of this cohort already have exam records, so the curriculum can't be changed.");
    }
  }

  // Matches the requested parts to the subject's SubjectComponent rows (by type)
  private resolveParts(
    subject: { code: string; components: { id: number; type: string }[] },
    requested: CurriculumComponentDto[]
  ) {
    const seen = new Set<string>();
    return requested.map((item) => {
      const part = subject.components.find((c) => c.type === item.type);
      if (!part) throw new BadRequestException(`${subject.code} has no ${typeLabel[item.type]} component.`);
      if (seen.has(item.type)) throw new BadRequestException("Each component can only be added once.");
      seen.add(item.type);
      return { componentId: part.id, creditHours: item.creditHours };
    });
  }
}