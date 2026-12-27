import { Controller, Get, UseGuards } from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { LookupsService } from "./lookups.service";

// GET /admin/departments (the curriculum form's department list)
@Controller("admin/departments")
@UseGuards(AdminGuard)
export class DepartmentsController {
  constructor(private readonly lookups: LookupsService) {}

  @Get()
  list() {
    return this.lookups.departments();
  }
}

// GET /admin/academic-years (admission years, used when assigning a curriculum to a cohort)
@Controller("admin/academic-years")
@UseGuards(AdminGuard)
export class AcademicYearsController {
  constructor(private readonly lookups: LookupsService) {}

  @Get()
  list() {
    return this.lookups.academicYears();
  }
}