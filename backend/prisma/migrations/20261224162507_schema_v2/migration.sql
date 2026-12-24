/*
  Warnings:

  - You are about to drop the column `backPapers` on the `exam_applications` table. All the data in the column will be lost.
  - You are about to drop the column `symbolNumber` on the `exam_applications` table. All the data in the column will be lost.
  - You are about to drop the column `gradePoint` on the `result_components` table. All the data in the column will be lost.
  - You are about to drop the column `gradeValue` on the `result_components` table. All the data in the column will be lost.
  - You are about to drop the column `marksObtained` on the `result_components` table. All the data in the column will be lost.
  - You are about to drop the column `publishedBy` on the `result_publications` table. All the data in the column will be lost.
  - You are about to drop the `Contact` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Student` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `StudentAccount` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `result_audit` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[id,departmentId]` on the table `curricula` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[applicationId]` on the table `exam_enrollments` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[examId,symbolNumber]` on the table `exam_enrollments` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[examPeriodId,departmentId,semester,examType]` on the table `exams` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[receiptNumber]` on the table `payments` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `updatedAt` to the `curricula` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `departments` table without a default value. This is not possible if the table is not empty.
  - Added the required column `backPaperUnitFee` to the `exam_applications` table without a default value. This is not possible if the table is not empty.
  - Added the required column `baseFee` to the `exam_applications` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `exam_applications` table without a default value. This is not possible if the table is not empty.
  - Added the required column `departmentId` to the `exams` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'GRADUATED', 'SUSPENDED', 'DROPPED');

-- CreateEnum
CREATE TYPE "ResultField" AS ENUM ('FINAL', 'THEORY', 'PRACTICAL');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentGateway" ADD VALUE 'CASH';
ALTER TYPE "PaymentGateway" ADD VALUE 'BANK';

-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT "Student_admissionYearId_fkey";

-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT "Student_departmentId_fkey";

-- DropForeignKey
ALTER TABLE "StudentAccount" DROP CONSTRAINT "StudentAccount_studentId_fkey";

-- DropForeignKey
ALTER TABLE "exam_applications" DROP CONSTRAINT "exam_applications_studentId_fkey";

-- DropForeignKey
ALTER TABLE "exam_enrollments" DROP CONSTRAINT "exam_enrollments_studentId_fkey";

-- DropForeignKey
ALTER TABLE "result_audit" DROP CONSTRAINT "result_audit_resultComponentId_fkey";

-- DropForeignKey
ALTER TABLE "result_audit" DROP CONSTRAINT "result_audit_resultId_fkey";

-- DropForeignKey
ALTER TABLE "student_subject_records" DROP CONSTRAINT "student_subject_records_studentId_fkey";

-- DropIndex
DROP INDEX "exams_examPeriodId_semester_examType_idx";

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "curricula" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "curriculum_subject_components" ALTER COLUMN "fullMarks" DROP NOT NULL;

-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "exam_applications" DROP COLUMN "backPapers",
DROP COLUMN "symbolNumber",
ADD COLUMN     "backPaperUnitFee" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "baseFee" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "reviewedById" INTEGER,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "exam_enrollments" ADD COLUMN     "applicationId" TEXT,
ADD COLUMN     "symbolNumber" TEXT;

-- AlterTable
ALTER TABLE "exams" ADD COLUMN     "admitCardsReleasedAt" TIMESTAMP(3),
ADD COLUMN     "center" TEXT,
ADD COLUMN     "departmentId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "grade_scales" ADD COLUMN     "isPass" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "minPercentage" DROP NOT NULL,
ALTER COLUMN "maxPercentage" DROP NOT NULL;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "note" TEXT,
ADD COLUMN     "rawResponse" JSONB,
ADD COLUMN     "receiptNumber" TEXT,
ADD COLUMN     "recordedById" INTEGER,
ADD COLUMN     "refundedAmount" DECIMAL(10,2),
ALTER COLUMN "productCode" DROP NOT NULL;

-- AlterTable
ALTER TABLE "result_components" DROP COLUMN "gradePoint",
DROP COLUMN "gradeValue",
DROP COLUMN "marksObtained";

-- AlterTable
ALTER TABLE "result_publications" DROP COLUMN "publishedBy",
ADD COLUMN     "publishedById" INTEGER;

-- AlterTable
ALTER TABLE "results" ADD COLUMN     "finalGrade" TEXT,
ADD COLUMN     "gradePoint" DECIMAL(8,2),
ADD COLUMN     "gradeValue" DECIMAL(4,2);

-- AlterTable
ALTER TABLE "subjects" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- DropTable
DROP TABLE "Contact";

-- DropTable
DROP TABLE "Student";

-- DropTable
DROP TABLE "StudentAccount";

-- DropTable
DROP TABLE "result_audit";

-- CreateTable
CREATE TABLE "contact_messages" (
    "id" SERIAL NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_accounts" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "lastLoginAt" TIMESTAMP(3),
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" SERIAL NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "departmentId" INTEGER NOT NULL,
    "admissionYearId" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE',
    "profileImageUrl" TEXT,
    "profileImageKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cohort_curricula" (
    "id" SERIAL NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "academicYearId" INTEGER NOT NULL,
    "curriculumId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cohort_curricula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_schedules" (
    "id" SERIAL NOT NULL,
    "examId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "room" TEXT,

    CONSTRAINT "exam_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_application_back_papers" (
    "id" SERIAL NOT NULL,
    "applicationId" TEXT NOT NULL,
    "subjectId" INTEGER NOT NULL,

    CONSTRAINT "exam_application_back_papers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result_audits" (
    "id" SERIAL NOT NULL,
    "resultId" INTEGER NOT NULL,
    "resultComponentId" INTEGER,
    "action" "ResultAction" NOT NULL,
    "field" "ResultField",
    "oldGrade" TEXT,
    "newGrade" TEXT,
    "reason" TEXT,
    "adminId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "adminId" INTEGER,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_messages_isRead_createdAt_idx" ON "contact_messages"("isRead", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "student_accounts_studentId_key" ON "student_accounts"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "students_registrationNumber_key" ON "students"("registrationNumber");

-- CreateIndex
CREATE INDEX "students_departmentId_admissionYearId_idx" ON "students"("departmentId", "admissionYearId");

-- CreateIndex
CREATE INDEX "students_semester_idx" ON "students"("semester");

-- CreateIndex
CREATE INDEX "students_status_idx" ON "students"("status");

-- CreateIndex
CREATE INDEX "cohort_curricula_curriculumId_idx" ON "cohort_curricula"("curriculumId");

-- CreateIndex
CREATE UNIQUE INDEX "cohort_curricula_departmentId_academicYearId_key" ON "cohort_curricula"("departmentId", "academicYearId");

-- CreateIndex
CREATE INDEX "exam_schedules_examId_startsAt_idx" ON "exam_schedules"("examId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "exam_schedules_examId_subjectId_key" ON "exam_schedules"("examId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_application_back_papers_applicationId_subjectId_key" ON "exam_application_back_papers"("applicationId", "subjectId");

-- CreateIndex
CREATE INDEX "result_audits_resultId_createdAt_idx" ON "result_audits"("resultId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_adminId_createdAt_idx" ON "audit_logs"("adminId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "curricula_id_departmentId_key" ON "curricula"("id", "departmentId");

-- CreateIndex
CREATE INDEX "curriculum_subject_components_componentId_idx" ON "curriculum_subject_components"("componentId");

-- CreateIndex
CREATE INDEX "curriculum_subjects_subjectId_idx" ON "curriculum_subjects"("subjectId");

-- CreateIndex
CREATE INDEX "exam_applications_studentId_idx" ON "exam_applications"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_enrollments_applicationId_key" ON "exam_enrollments"("applicationId");

-- CreateIndex
CREATE INDEX "exam_enrollments_studentId_idx" ON "exam_enrollments"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_enrollments_examId_symbolNumber_key" ON "exam_enrollments"("examId", "symbolNumber");

-- CreateIndex
CREATE INDEX "exams_departmentId_semester_idx" ON "exams"("departmentId", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "exams_examPeriodId_departmentId_semester_examType_key" ON "exams"("examPeriodId", "departmentId", "semester", "examType");

-- CreateIndex
CREATE UNIQUE INDEX "payments_receiptNumber_key" ON "payments"("receiptNumber");

-- CreateIndex
CREATE INDEX "payments_transactionCode_idx" ON "payments"("transactionCode");

-- CreateIndex
CREATE INDEX "payments_createdAt_idx" ON "payments"("createdAt");

-- AddForeignKey
ALTER TABLE "student_accounts" ADD CONSTRAINT "student_accounts_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_admissionYearId_fkey" FOREIGN KEY ("admissionYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cohort_curricula" ADD CONSTRAINT "cohort_curricula_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cohort_curricula" ADD CONSTRAINT "cohort_curricula_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cohort_curricula" ADD CONSTRAINT "cohort_curricula_curriculumId_departmentId_fkey" FOREIGN KEY ("curriculumId", "departmentId") REFERENCES "curricula"("id", "departmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_applications" ADD CONSTRAINT "exam_applications_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_applications" ADD CONSTRAINT "exam_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_application_back_papers" ADD CONSTRAINT "exam_application_back_papers_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "exam_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_application_back_papers" ADD CONSTRAINT "exam_application_back_papers_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_enrollments" ADD CONSTRAINT "exam_enrollments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_enrollments" ADD CONSTRAINT "exam_enrollments_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "exam_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_publications" ADD CONSTRAINT "result_publications_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_subject_records" ADD CONSTRAINT "student_subject_records_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_audits" ADD CONSTRAINT "result_audits_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "results"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_audits" ADD CONSTRAINT "result_audits_resultComponentId_fkey" FOREIGN KEY ("resultComponentId") REFERENCES "result_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_audits" ADD CONSTRAINT "result_audits_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
