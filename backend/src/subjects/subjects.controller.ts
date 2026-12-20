// import { Controller, Get, Post,Body, UseGuards, Delete ,Param,ParseIntPipe,Patch} from '@nestjs/common';
// import { CreateSubjectDto } from './dto/create-subject-dto';
// import { SubjectsService } from './subjects.service';
// import {AdminGuard} from '../adminauth/admin.guard'
// import { UpdateSubjectDTO } from './dto/update-subject-dto';
// import { BulkCreateSubjectDto } from './dto/bulk-create-subject.dto';

// @UseGuards(AdminGuard)
// @Controller('admin')
// export class SubjectsController {
//     constructor(private subjectsService: SubjectsService) {}

//     @Post('subjects')
//     async createSubject(@Body() data: CreateSubjectDto) {
//         return await this.subjectsService.createSubject(data);
//     }

//     @Get('subjects')
//     async getAllSubjects() {
//         return await this.subjectsService.getAllSubjects();
//     }

//     @Delete('subjects/:id')
//     async deleteSubject(@Param('id',ParseIntPipe) id:number ){
//         return await this.subjectsService.deleteSubject(id);
//     }

//     @Patch('subjects/:id')
//     async updateSubject(
//         @Param('id',ParseIntPipe) id:number ,
//         @Body() dto:UpdateSubjectDTO){
//             await this.subjectsService.updateSubject(id,dto);
//         }

//     // @Post('subjects/bulk')
//     // async addSubjectBulk(@Body() data: CreateSubjectDto[]){
//     //     return await this.subjectsService.addSubjectbulk(data);
//     // }

//       @Post('subjects/bulk')
//   bulkCreate(@Body() dto: BulkCreateSubjectDto) {
//     return this.subjectsService.bulkCreate(dto.subjects);
//   }
//  }


import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "@/adminauth/admin.guard";
import { SubjectsService } from "./subjects.service";
import { BulkSubjectsDto, SubjectDto } from "./dto/subject.dto";

// Every route here needs a valid ADMIN token.
@Controller("admin/subjects")
@UseGuards(AdminGuard)
export class SubjectsController {
  constructor(private readonly subjectsService: SubjectsService) {}

  // GET /admin/subjects
  @Get()
  list() {
    return this.subjectsService.list();
  }

  // POST /admin/subjects
  @Post()
  create(@Body() dto: SubjectDto) {
    return this.subjectsService.create(dto);
  }

  // POST /admin/subjects/bulk  (all or nothing, max 100 rows)
  @Post("bulk")
  @HttpCode(HttpStatus.CREATED)
  createMany(@Body() dto: BulkSubjectsDto) {
    return this.subjectsService.createMany(dto.subjects);
  }

  // PATCH /admin/subjects/:id
  @Patch(":id")
  update(@Param("id", ParseIntPipe) id: number, @Body() dto: SubjectDto) {
    return this.subjectsService.update(id, dto);
  }

  // DELETE /admin/subjects/:id
  @Delete(":id")
  remove(@Param("id", ParseIntPipe) id: number) {
    return this.subjectsService.remove(id);
  }
}