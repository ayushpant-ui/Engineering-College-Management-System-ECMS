import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class LookupsService {
  constructor(private readonly prisma: PrismaService) {}

  // Only active departments are offered when creating curricula
  departments() {
    return this.prisma.department.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  academicYears() {
    return this.prisma.academicYear.findMany({
      select: { id: true, name: true },
      orderBy: { name: "desc" },
    });
  }
}