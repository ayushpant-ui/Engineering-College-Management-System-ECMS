// import { ConflictException, Injectable } from '@nestjs/common';
// import { PrismaService } from '../../prisma/prisma.service';
// import { CreateSubjectDto } from './dto/create-subject-dto';
// import { UpdateSubjectDTO } from './dto/update-subject-dto';
// @Injectable()
// export class SubjectsService {
//   constructor(private prisma: PrismaService) {}

// async createSubject(dto: CreateSubjectDto) {
//   const subject = await this.prisma.subject.create({
//     data: {
//       code: dto.code,
//       name: dto.name,

//       components: {
//         create: dto.components.map((type) => ({
//           type,
//         })),
//       },
//     },
//     include: {
//       components: true,
//     },
//   });

//   return {
//     message: 'Subject created successfully',
//     data: {
//       subject,
//       components: subject.components.map(
//         (component) => component.type,
//       ),
//       curriculaCount: 0,
//     },
//   };
// }

// async getAllSubjects() {
//   const subjects = await this.prisma.subject.findMany({
//     select: {
//       id: true,
//       code: true,
//       name: true,

//       components: {
//         select: {
//           type: true,
//         },
//       },

//       _count: {
//         select: {
//           curricula: true,
//         },
//       },
//     },
//     orderBy: {
//       code: 'asc',
//     },
//   });

//   return {
//     message: 'Subjects retrieved successfully',
//     data: subjects.map((subject) => ({
//       id: subject.id,
//       code: subject.code,
//       name: subject.name,

//       components: subject.components.map(
//         (component) => component.type,
//       ),

//       curriculaCount: subject._count.curricula,
//     })),
//   };
// }

// async deleteSubject(id:number){
//     await this.prisma.subject.delete({
//         where:{
//             id:id
//         }
//     })
//     return{
//         message:`Subject of id:${id} deleted Successfully`
//     }
// }

// async updateSubject(id:number,dto:UpdateSubjectDTO){
//   const subject = await this.prisma.subject.update({
//     where:{
//       id
//     },
//     data: {
//       ...(dto.code!== undefined) && {code : dto.code} , 
//       ...(dto.name!== undefined) && {name : dto.name} , 
      

//       ...(dto.components!== undefined) && {components: {
//         deleteMany: {} ,
//         create : dto.components.map((type)=> ({
//           type,
//         })),
//       }
//       }
//     },
//       include:{
//         components:true
//     },
//   });

//   return {
//     message : `Successfully Updated Subject${id}`,
//     data : subject
//   }
// }

//   async addSubjectbulk(subjects: CreateSubjectDto[]) {
//     const result = await this.prisma.subject.createMany({
//       data: subjects.map((subject) => ({
//         code: subject.code,
//         name: subject.name,

//         components: {
//           create: subject.components.map((type) => ({
//             type,
//           })),
//         },
//       })),
//     });
    
//     return {
//       message: 'Subjects created successfully',
//       data: result,
//       components: subjects.map((subject) => subject.components),
//       curriculaCount: 0,
//     };
//   }

//    async bulkCreate(subjects: CreateSubjectDto[]) {
//     if (!subjects.length) {
//       throw new ConflictException(
//         'At least one subject is required',
//       );
//     }

//     const result = await this.prisma.subject.createMany({
//       data: subjects,
//       skipDuplicates: true,
//     });

//     return {
//       message: 'Bulk subject creation completed',
//       data: {
//         requested: subjects.length,
//         created: result.count,
//         skipped: subjects.length - result.count,
//       },
//     };
//   }
// }

import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from '../../prisma/prisma.service';
import {
  ComponentType,
  isUniqueViolation,
  normalizeCode,
  typeLabel,
} from "./curriculum.constants";
import { SubjectDto } from "./dto/subject.dto";

const subjectInclude = {
  components: { select: { type: true } },
  curricula: { select: { curriculumId: true } },
} satisfies Prisma.SubjectInclude;

type SubjectWithRelations = Prisma.SubjectGetPayload<{ include: typeof subjectInclude }>;

// The shape the admin screens expect
function toView(subject: SubjectWithRelations) {
  return {
    id: subject.id,
    code: subject.code,
    name: subject.name,
    components: subject.components.map((c) => c.type as ComponentType),
    curriculaCount: new Set(subject.curricula.map((c) => c.curriculumId)).size,
  };
}

@Injectable()
export class SubjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const subjects = await this.prisma.subject.findMany({ include: subjectInclude, orderBy: { code: "asc" } });
    return subjects.map(toView);
  }

  async create(dto: SubjectDto) {
    try {
      const subject = await this.prisma.subject.create({
        data: {
          code: normalizeCode(dto.code),
          name: dto.name.trim(),
          components: { create: dto.components.map((type) => ({ type })) },
        },
        include: subjectInclude,
      });
      return toView(subject);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException("A subject with this code already exists.");
      throw e;
    }
  }

  // All or nothing: every problem row is reported at once and nothing is saved.
  async createMany(dtos: SubjectDto[]) {
    const codes = dtos.map((dto) => normalizeCode(dto.code));

    const existing = await this.prisma.subject.findMany({
      where: { code: { in: codes } },
      select: { code: true },
    });
    const taken = new Set(existing.map((s) => s.code));

    const rowErrors: Record<string, string> = {};
    const firstRowOf = new Map<string, number>();
    codes.forEach((code, i) => {
      if (taken.has(code)) rowErrors[i] = "A subject with this code already exists.";
      else if (firstRowOf.has(code)) rowErrors[i] = `Same code as row ${firstRowOf.get(code)! + 1}.`;
      if (!firstRowOf.has(code)) firstRowOf.set(code, i);
    });

    if (Object.keys(rowErrors).length > 0) {
      // The frontend marks each row using rowErrors (keys are zero-based row positions)
      throw new BadRequestException({
        message: "Some subjects couldn't be added. Nothing was saved.",
        rowErrors,
      });
    }

    try {
      const created = await this.prisma.$transaction(
        dtos.map((dto, i) =>
          this.prisma.subject.create({
            data: {
              code: codes[i],
              name: dto.name.trim(),
              components: { create: dto.components.map((type) => ({ type })) },
            },
            include: subjectInclude,
          })
        )
      );
      return created.map(toView);
    } catch (e) {
      // Someone else created one of the codes between our check and the insert
      if (isUniqueViolation(e)) throw new ConflictException("A subject with one of these codes was just created. Please try again.");
      throw e;
    }
  }

  async update(id: number, dto: SubjectDto) {
    const subject = await this.prisma.subject.findUnique({ where: { id }, include: { components: true } });
    if (!subject) throw new NotFoundException("Subject not found.");

    const wanted = dto.components;
    const removed = subject.components.filter((c) => !wanted.includes(c.type as ComponentType));
    const added = wanted.filter((type) => !subject.components.some((c) => c.type === type));

    // A part can't be removed while a curriculum gives it credit hours
    for (const part of removed) {
      const used = await this.prisma.curriculumSubjectComponent.count({ where: { componentId: part.id } });
      if (used > 0) {
        throw new BadRequestException(
          `The ${typeLabel[part.type as ComponentType]} part is used in a curriculum. Remove it there first.`
        );
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.subject.update({ where: { id }, data: { code: normalizeCode(dto.code), name: dto.name.trim() } });
        if (removed.length > 0) await tx.subjectComponent.deleteMany({ where: { id: { in: removed.map((c) => c.id) } } });
        if (added.length > 0) await tx.subjectComponent.createMany({ data: added.map((type) => ({ subjectId: id, type })) });
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException("A subject with this code already exists.");
      throw e;
    }

    return toView(await this.prisma.subject.findUniqueOrThrow({ where: { id }, include: subjectInclude }));
  }

  async remove(id: number) {
    const subject = await this.prisma.subject.findUnique({ where: { id }, select: { id: true } });
    if (!subject) throw new NotFoundException("Subject not found.");

    const [inCurricula, withResults] = await Promise.all([
      this.prisma.curriculumSubject.count({ where: { subjectId: id } }),
      this.prisma.result.count({ where: { subjectId: id } }),
    ]);
    if (inCurricula > 0) throw new BadRequestException("This subject is part of a curriculum, so it can't be deleted.");
    if (withResults > 0) throw new BadRequestException("This subject has results, so it can't be deleted.");

    await this.prisma.$transaction([
      this.prisma.subjectComponent.deleteMany({ where: { subjectId: id } }),
      this.prisma.subject.delete({ where: { id } }),
    ]);
    return { message: "Subject deleted." };
  }
}