import { Controller, Get, Param, ParseIntPipe, Req, UnauthorizedException } from "@nestjs/common";
import { ExamsService } from "./exams.service";

type StudentRequest = { student?: { id: number | string }; user?: { id: number | string } };

// What the student portal calls to list the exams open to the logged-in student.
//
// TO FINISH: attach the guard your student routes already use, for example
//     @UseGuards(YourStudentGuard)
// and make sure the student id from the token ends up on the request. Adjust the property
// name in studentId() (req.student or req.user) to match your guard.
// Until a guard sets it, every call returns 401, so it can never show anyone's exams by mistake.
@Controller("student/exams")
export class StudentExamsController {
  constructor(private readonly examsService: ExamsService) {}

  // GET /student/exams
  @Get()
  list(@Req() req: StudentRequest) {
    return this.examsService.listForStudent(this.studentId(req));
  }

  // GET /student/exams/:id
  @Get(":id")
  getOne(@Req() req: StudentRequest, @Param("id", ParseIntPipe) id: number) {
    return this.examsService.getForStudent(this.studentId(req), id);
  }

  private studentId(req: StudentRequest) {
    const id = Number(req.student?.id ?? req.user?.id);
    if (!Number.isInteger(id)) throw new UnauthorizedException();
    return id;
  }
}