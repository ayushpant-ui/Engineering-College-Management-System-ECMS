import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { parseEnd, parseStart } from "./dto/exam-dates";
import { ExamPeriodDto } from "./dto/exam-period.dto";
import { isUniqueViolation } from "./dto/exams.constants";

@Injectable()
export class ExamPeriodsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const periods = await this.prisma.examPeriod.findMany({
      include: { _count: { select: { exams: true } } },
      orderBy: { createdAt: "desc" },
    });
    return periods.map((p) => ({
      id: p.id,
      name: p.name,
      startsAt: p.startsAt,
      endsAt: p.endsAt,
      examCount: p._count.exams,
    }));
  }

  async create(dto: ExamPeriodDto) {
    const range = this.resolveRange(dto);
    try {
      const period = await this.prisma.examPeriod.create({ data: { name: dto.name.trim(), ...range } });
      return { id: period.id, name: period.name, startsAt: period.startsAt, endsAt: period.endsAt, examCount: 0 };
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException("An exam period with this name already exists.");
      throw e;
    }
  }

  async update(id: number, dto: ExamPeriodDto) {
    const existing = await this.prisma.examPeriod.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("Exam period not found.");

    const range = this.resolveRange(dto);

    // Exams already in this period must still fall inside the new dates
    if (range.startsAt || range.endsAt) {
      const outside = await this.prisma.exam.count({
        where: {
          examPeriodId: id,
          OR: [
            ...(range.startsAt ? [{ examStartsAt: { lt: range.startsAt } }] : []),
            ...(range.endsAt ? [{ examStartsAt: { gt: range.endsAt } }] : []),
          ],
        },
      });
      if (outside > 0) throw new BadRequestException("Some exams of this period start outside the new dates.");
    }

    try {
      const period = await this.prisma.examPeriod.update({
        where: { id },
        data: { name: dto.name.trim(), startsAt: range.startsAt ?? null, endsAt: range.endsAt ?? null },
        include: { _count: { select: { exams: true } } },
      });
      return { id: period.id, name: period.name, startsAt: period.startsAt, endsAt: period.endsAt, examCount: period._count.exams };
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException("An exam period with this name already exists.");
      throw e;
    }
  }

  async remove(id: number) {
    const period = await this.prisma.examPeriod.findUnique({
      where: { id },
      include: { _count: { select: { exams: true } } },
    });
    if (!period) throw new NotFoundException("Exam period not found.");
    if (period._count.exams > 0) throw new BadRequestException("This period has exams, so it can't be deleted.");

    await this.prisma.examPeriod.delete({ where: { id } });
    return { message: "Exam period deleted." };
  }

  private resolveRange(dto: ExamPeriodDto) {
    const startsAt = dto.startsAt ? parseStart(dto.startsAt, "Start date") : undefined;
    const endsAt = dto.endsAt ? parseEnd(dto.endsAt, "End date") : undefined;
    if (startsAt && endsAt && endsAt < startsAt) throw new BadRequestException("The end date must not be before the start date.");
    return { startsAt, endsAt };
  }
}