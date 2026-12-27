import { Body, Controller, Delete, Param, ParseIntPipe, Patch, UseGuards } from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { CurriculaService } from "./curricula.service";
import { UpdateCurriculumSubjectDto } from "./dto/curriculum.dto";

// A subject that has been placed in a curriculum semester
@Controller("admin/curriculum-subjects")
@UseGuards(AdminGuard)
export class CurriculumSubjectsController {
  constructor(private readonly curriculaService: CurriculaService) {}

  // PATCH /admin/curriculum-subjects/:itemId   body { components: [{ type, creditHours }] }
  @Patch(":itemId")
  update(@Param("itemId", ParseIntPipe) itemId: number, @Body() dto: UpdateCurriculumSubjectDto) {
    return this.curriculaService.updateItem(itemId, dto.components);
  }

  // DELETE /admin/curriculum-subjects/:itemId
  @Delete(":itemId")
  remove(@Param("itemId", ParseIntPipe) itemId: number) {
    return this.curriculaService.removeItem(itemId);
  }
}